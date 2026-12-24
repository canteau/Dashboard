from __future__ import annotations

import base64
import os
import threading
import time
from pathlib import Path
from tempfile import gettempdir
from typing import Literal

import mss
import mss.tools
import pyautogui
import pywinctl as pywin
from fastmcp import FastMCP

# Indications de cache ttlMs/cacheScope (spec MCP 2026-07-28), dossier cache .shared.
# Tolerant : si le MCP est utilise hors de ce depot, on emet simplement sans hint.
try:
    import sys as _sys
    from pathlib import Path as _Path
    _sys.path.insert(0, str(_Path(__file__).resolve().parents[3] / ".shared"))
    from mcp_compat import cache_kwargs, install_error_semantics
except ImportError:
    def cache_kwargs(*_a, **_k):
        return {}

    def install_error_semantics(_mcp):
        pass

pyautogui.FAILSAFE = True
pyautogui.PAUSE = float(os.getenv("MCP_DESKTOP_PYAUTOGUI_PAUSE", "0.05"))

mcp = FastMCP("desktop-control", **cache_kwargs())
install_error_semantics(mcp)  # echecs d\'outils -> isError (spec 2026-07-28)
_ACTION_LOCK = threading.Lock()


def _ensure_enabled() -> None:
    enabled = os.getenv("MCP_DESKTOP_ENABLE", "").strip().lower()
    if enabled not in {"1", "true", "yes", "on"}:
        raise RuntimeError(
            "Desktop control is disabled. Set MCP_DESKTOP_ENABLE=1 to allow mouse/keyboard/screenshot actions."
        )


def _focus_window_locked(
    title_contains: str,
    timeout_ms: int = 5000,
    retry_interval_ms: int = 150,
) -> str:
    if not title_contains.strip():
        raise ValueError("title_contains must not be empty.")

    deadline = time.monotonic() + max(timeout_ms, 0) / 1000
    retry_seconds = max(retry_interval_ms, 50) / 1000
    title_query = title_contains.strip()
    candidates: list[str] = []

    while True:
        windows = pywin.getWindowsWithTitle(
            title_query,
            condition=pywin.Re.CONTAINS,
            flags=pywin.Re.IGNORECASE,
        )
        if windows:
            target = windows[0]
            if target.isMinimized:
                target.restore()
                time.sleep(0.1)
            target.activate()
            time.sleep(0.15)

            active = pywin.getActiveWindow()
            active_title = active.title.strip() if active and active.title else ""
            if title_query.lower() in active_title.lower():
                return active_title

        if time.monotonic() >= deadline:
            if not candidates:
                candidates = [title for title in pywin.getAllTitles() if title.strip()][:10]
            raise RuntimeError(
                f"Unable to focus a window containing '{title_query}'. "
                f"Top visible titles sample: {candidates}"
            )

        time.sleep(retry_seconds)


def _capture_screen_locked(include_base64: bool, output_path: str | None) -> dict[str, str | int]:
    with mss.mss() as sct:
        monitor = sct.monitors[1]
        shot = sct.grab(monitor)
        png_bytes = mss.tools.to_png(shot.rgb, shot.size)

    target = Path(output_path).expanduser() if output_path else Path(gettempdir()) / "mcp-desktop-screen.png"
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_bytes(png_bytes)

    result: dict[str, str | int] = {
        "path": str(target),
        "width": shot.width,
        "height": shot.height,
        "mime_type": "image/png",
    }
    if include_base64:
        result["base64_png"] = base64.b64encode(png_bytes).decode("ascii")
    return result


@mcp.tool()
def screen_info() -> dict[str, int]:
    """Return screen size and current mouse pointer position."""
    _ensure_enabled()
    with _ACTION_LOCK:
        width, height = pyautogui.size()
        x, y = pyautogui.position()
    return {"width": width, "height": height, "mouse_x": x, "mouse_y": y}


@mcp.tool()
def mouse_move(x: int, y: int, duration_ms: int = 0) -> dict[str, int]:
    """Move the mouse pointer to absolute screen coordinates."""
    _ensure_enabled()
    with _ACTION_LOCK:
        pyautogui.moveTo(x, y, duration=max(duration_ms, 0) / 1000)
        px, py = pyautogui.position()
    return {"mouse_x": px, "mouse_y": py}


@mcp.tool()
def mouse_click(
    button: Literal["left", "middle", "right"] = "left",
    clicks: int = 1,
    interval_ms: int = 0,
) -> dict[str, str | int]:
    """Click with the selected mouse button at the current pointer position."""
    _ensure_enabled()
    safe_clicks = max(clicks, 1)
    with _ACTION_LOCK:
        pyautogui.click(button=button, clicks=safe_clicks, interval=max(interval_ms, 0) / 1000)
        x, y = pyautogui.position()
    return {"status": "ok", "button": button, "clicks": safe_clicks, "mouse_x": x, "mouse_y": y}


@mcp.tool()
def mouse_scroll(amount: int) -> dict[str, int]:
    """Scroll the mouse wheel (positive: up, negative: down)."""
    _ensure_enabled()
    with _ACTION_LOCK:
        pyautogui.scroll(amount)
    return {"status": amount}


@mcp.tool()
def keyboard_type(text: str, interval_ms: int = 0) -> dict[str, int]:
    """Type text using the current keyboard layout."""
    _ensure_enabled()
    with _ACTION_LOCK:
        pyautogui.write(text, interval=max(interval_ms, 0) / 1000)
    return {"typed_chars": len(text)}


@mcp.tool()
def keyboard_press(key: str) -> dict[str, str]:
    """Press a single key (example: enter, esc, tab, f5)."""
    _ensure_enabled()
    with _ACTION_LOCK:
        pyautogui.press(key)
    return {"pressed": key}


@mcp.tool()
def keyboard_hotkey(keys: list[str]) -> dict[str, list[str]]:
    """Press a key chord (example: ['ctrl', 'c'])."""
    _ensure_enabled()
    if not keys:
        raise ValueError("keys must contain at least one key.")
    with _ACTION_LOCK:
        pyautogui.hotkey(*keys)
    return {"hotkey": keys}


@mcp.tool()
def focus_window(
    title_contains: str,
    timeout_ms: int = 5000,
    retry_interval_ms: int = 150,
) -> dict[str, str]:
    """Focus a window by partial title and fail if focus is not confirmed."""
    _ensure_enabled()
    with _ACTION_LOCK:
        active_title = _focus_window_locked(
            title_contains=title_contains,
            timeout_ms=timeout_ms,
            retry_interval_ms=retry_interval_ms,
        )
    return {"focused_title": active_title}


@mcp.tool()
def keyboard_type_in_window(
    title_contains: str,
    text: str,
    submit_enter: bool = False,
    select_all_before: bool = False,
    interval_ms: int = 0,
    timeout_ms: int = 5000,
) -> dict[str, str | int]:
    """Focus a window, then type text in a single atomic sequence."""
    _ensure_enabled()
    with _ACTION_LOCK:
        active_title = _focus_window_locked(title_contains=title_contains, timeout_ms=timeout_ms)
        if select_all_before:
            pyautogui.hotkey("ctrl", "a")
            time.sleep(0.05)
        pyautogui.write(text, interval=max(interval_ms, 0) / 1000)
        if submit_enter:
            pyautogui.press("enter")
    return {"focused_title": active_title, "typed_chars": len(text)}


@mcp.tool()
def ui_context(
    include_base64: bool = False,
    output_path: str | None = None,
) -> dict[str, str | int]:
    """Return actionable UI context: active window, mouse position and screenshot metadata."""
    _ensure_enabled()
    with _ACTION_LOCK:
        width, height = pyautogui.size()
        mouse_x, mouse_y = pyautogui.position()
        active = pywin.getActiveWindow()
        active_title = active.title.strip() if active and active.title else ""
        context: dict[str, str | int] = {
            "screen_width": width,
            "screen_height": height,
            "mouse_x": mouse_x,
            "mouse_y": mouse_y,
            "active_window_title": active_title,
        }
        if active:
            left, top = active.left, active.top
            context.update(
                {
                    "active_window_left": left,
                    "active_window_top": top,
                    "active_window_width": active.width,
                    "active_window_height": active.height,
                    "mouse_in_active_window": int(
                        left <= mouse_x < left + active.width and top <= mouse_y < top + active.height
                    ),
                }
            )
        context.update(_capture_screen_locked(include_base64=include_base64, output_path=output_path))
    return context


@mcp.tool()
def capture_screen(
    include_base64: bool = True,
    output_path: str | None = None,
) -> dict[str, str | int]:
    """Capture the primary screen as PNG and return metadata (and optionally base64 content)."""
    _ensure_enabled()
    with _ACTION_LOCK:
        return _capture_screen_locked(include_base64=include_base64, output_path=output_path)


def main() -> None:
    mcp.run()


if __name__ == "__main__":
    main()
