#!/usr/bin/env python3
"""Popup d'approbation (Autoriser une fois / cette session / toujours / Refuser).

Stdlib pure, execute dans un sous-processus (le process MCP parle stdio). Interface :
tkinter, sinon PowerShell (Windows, Oui = session / Non = refuser), sinon zenity (Linux).
`ask_approval(title, message)` retourne "once" | "session" | "always" | None (refus/ferme) ;
leve `PopupUnavailable` sans affichage : l'appelant doit alors REFUSER, jamais autoriser.
"""
import json
import os
import platform
import shutil
import subprocess
import sys

try:  # meme exception que la popup d'identifiants quand elle est disponible
    from credential_popup import PopupUnavailable
except ImportError:
    class PopupUnavailable(RuntimeError):
        """Aucune interface graphique utilisable."""

POPUP_TIMEOUT = 300
CHOICES = [("once", "Autoriser une fois"), ("session", "Autoriser (cette session)"),
           ("always", "Toujours autoriser")]


def ask_approval(title, message):
    if platform.system() == "Linux" and not (os.environ.get("DISPLAY") or os.environ.get("WAYLAND_DISPLAY")):
        raise PopupUnavailable("session sans affichage graphique (DISPLAY/WAYLAND_DISPLAY absents)")
    try:
        proc = subprocess.run(
            [sys.executable, os.path.abspath(__file__)],
            input=json.dumps({"title": title, "message": message}),
            capture_output=True, text=True, encoding="utf-8", errors="replace",
            timeout=POPUP_TIMEOUT, creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0))
    except subprocess.TimeoutExpired:
        raise PopupUnavailable("popup sans reponse (timeout)")
    if proc.returncode == 1:
        return None
    if proc.returncode != 0:
        raise PopupUnavailable(proc.stderr.strip().splitlines()[-1] if proc.stderr.strip()
                               else f"code retour {proc.returncode}")
    return json.loads(proc.stdout).get("decision")


def _ask_tk(data):
    import tkinter as tk
    from tkinter import ttk

    result = {}
    root = tk.Tk()
    root.title(data.get("title") or "Autorisation")
    root.resizable(False, False)
    frame = ttk.Frame(root, padding=14)
    frame.grid()
    text = tk.Text(frame, width=64, height=min(14, data.get("message", "").count("\n") + 3),
                   wrap="word", relief="flat", background=root.cget("background"))
    text.insert("1.0", data.get("message", ""))
    text.configure(state="disabled")
    text.grid(row=0, column=0, columnspan=4, sticky="we", pady=(0, 10))

    def choose(value):
        result["decision"] = value
        root.destroy()

    ttk.Button(frame, text="Refuser", command=root.destroy).grid(row=1, column=0, padx=3)
    for i, (value, label) in enumerate(CHOICES, start=1):
        ttk.Button(frame, text=label, command=lambda v=value: choose(v)).grid(row=1, column=i, padx=3)
    root.bind("<Escape>", lambda _e: root.destroy())
    root.protocol("WM_DELETE_WINDOW", root.destroy)
    root.update_idletasks()
    root.geometry(f"+{(root.winfo_screenwidth() - root.winfo_width()) // 2}"
                  f"+{(root.winfo_screenheight() - root.winfo_height()) // 3}")
    root.attributes("-topmost", True)
    root.lift()
    root.focus_force()
    root.mainloop()
    return result or None


def _ask_powershell(data):
    exe = shutil.which("powershell") or shutil.which("pwsh")
    if not exe:
        raise PopupUnavailable("ni tkinter ni PowerShell disponibles")
    script = ("Add-Type -AssemblyName System.Windows.Forms; "
              "$r = [System.Windows.Forms.MessageBox]::Show($env:AP_MSG + \"`n`nOui = autoriser (cette session)`nNon = refuser\", "
              "$env:AP_TITLE, 'YesNo', 'Warning'); if ($r -eq 'Yes') { exit 0 } else { exit 1 }")
    env = {**os.environ, "AP_MSG": data.get("message", ""), "AP_TITLE": data.get("title", "Autorisation")}
    proc = subprocess.run([exe, "-NoProfile", "-NonInteractive", "-Command", script],
                          capture_output=True, text=True, env=env, timeout=POPUP_TIMEOUT)
    return {"decision": "session"} if proc.returncode == 0 else None


def _ask_zenity(data):
    exe = shutil.which("zenity")
    if not exe:
        raise PopupUnavailable("ni tkinter ni zenity disponibles")
    labels = [label for _v, label in CHOICES] + ["Refuser"]
    proc = subprocess.run(
        [exe, "--list", "--title", data.get("title") or "Autorisation", "--text", data.get("message", ""),
         "--column", "Choix", "--hide-header", "--width", "520", "--height", "420", *labels],
        capture_output=True, text=True, timeout=POPUP_TIMEOUT)
    picked = proc.stdout.strip()
    for value, label in CHOICES:
        if proc.returncode == 0 and picked == label:
            return {"decision": value}
    return None


def _main():
    raw = sys.stdin.read()
    data = json.loads(raw) if raw.strip() else {}
    try:
        try:
            import tkinter  # noqa: F401
            result = _ask_tk(data)
        except ImportError:
            result = _ask_powershell(data) if platform.system() == "Windows" else _ask_zenity(data)
    except PopupUnavailable as e:
        print(str(e), file=sys.stderr)
        return 2
    except Exception as e:  # tk.TclError (pas d'affichage), etc.
        print(f"interface indisponible: {e}", file=sys.stderr)
        return 2
    if not result:
        return 1
    sys.stdout.write(json.dumps(result))
    return 0


if __name__ == "__main__":
    sys.exit(_main())
