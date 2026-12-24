from __future__ import annotations

import argparse
import json
import os
import re
import sys
import time
from dataclasses import dataclass
from typing import Any
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

from mcp_desktop_control.server import (
    capture_screen,
    focus_window,
    keyboard_hotkey,
    keyboard_press,
    keyboard_type,
    keyboard_type_in_window,
    mouse_click,
    mouse_move,
    mouse_scroll,
    ui_context,
)


ACTION_TOOLS = {
    "focus_window": focus_window,
    "keyboard_type_in_window": keyboard_type_in_window,
    "keyboard_hotkey": keyboard_hotkey,
    "keyboard_press": keyboard_press,
    "keyboard_type": keyboard_type,
    "mouse_move": mouse_move,
    "mouse_click": mouse_click,
    "mouse_scroll": mouse_scroll,
    "capture_screen": capture_screen,
}


@dataclass
class VisionInput:
    goal: str
    ui: dict[str, Any]
    step: int
    max_steps: int


def _http_json(
    method: str,
    url: str,
    headers: dict[str, str],
    payload: dict[str, Any],
    timeout: int = 60,
) -> dict[str, Any]:
    body = json.dumps(payload).encode("utf-8")
    request = Request(url=url, method=method, data=body)
    for key, value in headers.items():
        request.add_header(key, value)
    request.add_header("Content-Type", "application/json")
    try:
        with urlopen(request, timeout=timeout) as response:
            return json.loads(response.read().decode("utf-8"))
    except HTTPError as exc:
        error_text = exc.read().decode("utf-8", errors="replace")
        raise RuntimeError(f"HTTP {exc.code} calling {url}: {error_text}") from exc
    except URLError as exc:
        raise RuntimeError(f"Network error calling {url}: {exc}") from exc


def _extract_json(text: str) -> dict[str, Any]:
    fenced = re.search(r"```(?:json)?\s*(\{.*\})\s*```", text, flags=re.DOTALL | re.IGNORECASE)
    candidate = fenced.group(1) if fenced else text.strip()
    decoder = json.JSONDecoder()
    try:
        obj, _ = decoder.raw_decode(candidate)
        if isinstance(obj, dict):
            return obj
    except json.JSONDecodeError:
        pass

    start = candidate.find("{")
    while start != -1:
        try:
            obj, end = decoder.raw_decode(candidate[start:])
            if isinstance(obj, dict):
                return obj
            start = candidate.find("{", start + max(end, 1))
        except json.JSONDecodeError:
            start = candidate.find("{", start + 1)
    raise ValueError("Model response did not contain a valid JSON object.")


def _build_prompt(vision: VisionInput) -> str:
    title = str(vision.ui.get("active_window_title", ""))
    return (
        "Tu es un agent d'automatisation desktop. "
        "Analyse l'image et l'etat UI pour avancer vers l'objectif.\n\n"
        f"Objectif: {vision.goal}\n"
        f"Etape: {vision.step + 1}/{vision.max_steps}\n"
        f"Fenetre active: {title}\n"
        f"Souris: ({vision.ui.get('mouse_x')}, {vision.ui.get('mouse_y')})\n"
        f"Ecran: {vision.ui.get('screen_width')}x{vision.ui.get('screen_height')}\n\n"
        "Retourne UNIQUEMENT un JSON valide avec ce schema:\n"
        "{\n"
        '  "done": boolean,\n'
        '  "reason": "string court",\n'
        '  "actions": [\n'
        '    {"tool": "focus_window|keyboard_type_in_window|keyboard_hotkey|keyboard_press|keyboard_type|mouse_move|mouse_click|mouse_scroll|capture_screen", "args": {}}\n'
        "  ]\n"
        "}\n\n"
        "Regles:\n"
        "- max 3 actions par etape.\n"
        "- Si pas assez d'information, propose capture_screen.\n"
        "- Si l'objectif est atteint, done=true et actions=[].\n"
    )


class VisionAdapter:
    def analyze(self, vision: VisionInput) -> dict[str, Any]:
        raise NotImplementedError


class ClaudeAdapter(VisionAdapter):
    def __init__(self) -> None:
        self.api_key = os.getenv("ANTHROPIC_API_KEY", "").strip()
        self.model = os.getenv("VISION_CLAUDE_MODEL", "claude-sonnet-4-5")
        self.base_url = os.getenv("VISION_CLAUDE_BASE_URL", "https://api.anthropic.com")
        if not self.api_key:
            raise RuntimeError("ANTHROPIC_API_KEY is required for provider=claude.")

    def analyze(self, vision: VisionInput) -> dict[str, Any]:
        payload = {
            "model": self.model,
            "max_tokens": 900,
            "messages": [
                {
                    "role": "user",
                    "content": [
                        {"type": "text", "text": _build_prompt(vision)},
                        {
                            "type": "image",
                            "source": {
                                "type": "base64",
                                "media_type": "image/png",
                                "data": str(vision.ui["base64_png"]),
                            },
                        },
                    ],
                }
            ],
        }
        response = _http_json(
            method="POST",
            url=f"{self.base_url.rstrip('/')}/v1/messages",
            headers={
                "x-api-key": self.api_key,
                "anthropic-version": "2023-06-01",
            },
            payload=payload,
        )
        text_blocks = [block.get("text", "") for block in response.get("content", []) if block.get("type") == "text"]
        return _extract_json("\n".join(text_blocks))


class OpenAICompatibleAdapter(VisionAdapter):
    def __init__(self) -> None:
        self.api_key = (
            os.getenv("VISION_OPENAI_API_KEY", "").strip()
            or os.getenv("GITHUB_TOKEN", "").strip()
            or os.getenv("OPENAI_API_KEY", "").strip()
        )
        self.model = os.getenv("VISION_OPENAI_MODEL", "gpt-4.1")
        self.base_url = os.getenv("VISION_OPENAI_BASE_URL", "https://models.inference.ai.azure.com")
        if not self.api_key:
            raise RuntimeError(
                "Set VISION_OPENAI_API_KEY (or GITHUB_TOKEN / OPENAI_API_KEY) for provider=openai-compatible."
            )

    def analyze(self, vision: VisionInput) -> dict[str, Any]:
        payload = {
            "model": self.model,
            "temperature": 0.1,
            "messages": [
                {
                    "role": "user",
                    "content": [
                        {"type": "text", "text": _build_prompt(vision)},
                        {
                            "type": "image_url",
                            "image_url": {"url": f"data:image/png;base64,{vision.ui['base64_png']}"},
                        },
                    ],
                }
            ],
        }
        url = f"{self.base_url.rstrip('/')}/chat/completions"
        response = _http_json(
            method="POST",
            url=url,
            headers={"Authorization": f"Bearer {self.api_key}"},
            payload=payload,
        )
        text = (
            response.get("choices", [{}])[0]
            .get("message", {})
            .get("content", "")
        )
        return _extract_json(text)


class OllamaAdapter(VisionAdapter):
    def __init__(self) -> None:
        self.model = os.getenv("VISION_OLLAMA_MODEL", "llava")
        self.base_url = os.getenv("VISION_OLLAMA_BASE_URL", "http://127.0.0.1:11434")

    def analyze(self, vision: VisionInput) -> dict[str, Any]:
        payload = {
            "model": self.model,
            "stream": False,
            "messages": [
                {
                    "role": "user",
                    "content": _build_prompt(vision),
                    "images": [vision.ui["base64_png"]],
                }
            ],
        }
        response = _http_json(
            method="POST",
            url=f"{self.base_url.rstrip('/')}/api/chat",
            headers={},
            payload=payload,
            timeout=120,
        )
        text = response.get("message", {}).get("content", "")
        return _extract_json(text)


def _make_adapter(provider: str) -> VisionAdapter:
    if provider == "claude":
        return ClaudeAdapter()
    if provider in {"openai-compatible", "copilot"}:
        return OpenAICompatibleAdapter()
    if provider == "ollama":
        return OllamaAdapter()
    raise ValueError(f"Unsupported provider: {provider}")


def _execute_actions(actions: list[dict[str, Any]]) -> list[dict[str, Any]]:
    results: list[dict[str, Any]] = []
    for action in actions[:3]:
        tool_name = str(action.get("tool", "")).strip()
        args = action.get("args", {})
        if tool_name not in ACTION_TOOLS:
            results.append({"tool": tool_name, "error": "unsupported_tool"})
            continue
        if not isinstance(args, dict):
            results.append({"tool": tool_name, "error": "args_must_be_object"})
            continue
        try:
            result = ACTION_TOOLS[tool_name](**args)
            results.append({"tool": tool_name, "ok": True, "result": result})
        except Exception as exc:  # explicit surfacing for the loop output
            results.append({"tool": tool_name, "ok": False, "error": str(exc)})
    return results


def run_loop(provider: str, goal: str, max_steps: int, step_delay_ms: int) -> int:
    adapter = _make_adapter(provider)
    print(f"[vision-agent] provider={provider} max_steps={max_steps}")
    for step in range(max_steps):
        ui = ui_context(include_base64=True)
        plan = adapter.analyze(VisionInput(goal=goal, ui=ui, step=step, max_steps=max_steps))
        done = bool(plan.get("done"))
        reason = str(plan.get("reason", ""))
        actions = plan.get("actions", [])
        if not isinstance(actions, list):
            raise RuntimeError("Model response 'actions' must be a list.")
        print(f"[step {step + 1}] done={done} reason={reason}")
        if done:
            return 0
        results = _execute_actions(actions)
        print(json.dumps({"actions": actions, "results": results}, ensure_ascii=True))
        if step_delay_ms > 0:
            time.sleep(step_delay_ms / 1000)
    return 2


def _parse_args(argv: list[str]) -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Multi-provider vision orchestrator for MCP desktop actions.")
    parser.add_argument("--provider", choices=["claude", "copilot", "openai-compatible", "ollama"], required=True)
    parser.add_argument("--goal", required=True, help="Automation goal in natural language.")
    parser.add_argument("--max-steps", type=int, default=8, help="Maximum perception/action iterations.")
    parser.add_argument("--step-delay-ms", type=int, default=400, help="Sleep after each action batch.")
    return parser.parse_args(argv)


def main() -> None:
    os.environ.setdefault("MCP_DESKTOP_ENABLE", "1")
    args = _parse_args(sys.argv[1:])
    exit_code = run_loop(
        provider=args.provider,
        goal=args.goal,
        max_steps=max(args.max_steps, 1),
        step_delay_ms=max(args.step_delay_ms, 0),
    )
    raise SystemExit(exit_code)


if __name__ == "__main__":
    main()
