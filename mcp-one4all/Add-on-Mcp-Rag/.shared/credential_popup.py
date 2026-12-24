#!/usr/bin/env python3
"""Popup d'identifiants partage par les MCP (Linux + Windows, stdlib pure).

Usage depuis un MCP :

    sys.path.insert(0, str(Path(__file__).resolve().parents[1] / ".shared"))
    from credential_popup import request_valid_credentials

    ok = request_valid_credentials(
        title="GitLab", message="Acces refuse (HTTP 403)", username="alice",
        validate=lambda user, secret: None if tester(user, secret) else "refuse",
        save=lambda user, secret, remember: ecrire_config(user, secret),
    )

Principe : l'utilisateur saisit identifiant + mot de passe (ou token) ; ils sont
testes par `validate` ; `save` n'est appele QUE si le test reussit. En cas
d'echec la popup reapparait avec l'erreur (max_attempts fois).

La popup tourne dans un sous-processus (le process du MCP parle MCP sur stdio,
tkinter ne doit pas y toucher). Protocole : JSON en stdin, JSON en stdout.
Codes retour : 0 ok, 1 annule, 2 interface indisponible.

Interfaces, par ordre : tkinter ; sinon PowerShell Get-Credential (Windows) ;
sinon zenity (Linux). Le mot de passe ne transite que par stdin/stdout du
sous-processus, jamais par argv ni par stderr.
"""

import json
import os
import platform
import shutil
import subprocess
import sys
import threading

POPUP_TIMEOUT = 300
_lock = threading.Lock()


class PopupUnavailable(RuntimeError):
    """Aucune interface graphique utilisable (session sans affichage, tkinter absent...)."""


def is_auth_status(status) -> bool:
    """401 (identifiants invalides) et 403 (acces refuse) declenchent la popup."""
    return status in (401, 403)


# --- cote appelant ---------------------------------------------------------

def prompt_credentials(title, message="", username="", ask_username=True,
                       secret_label="Mot de passe", offer_remember=False, error=""):
    """Affiche la popup. Retourne {"username","secret","remember"} ou None si annule."""
    if platform.system() == "Linux" and not (os.environ.get("DISPLAY") or os.environ.get("WAYLAND_DISPLAY")):
        raise PopupUnavailable("session sans affichage graphique (DISPLAY/WAYLAND_DISPLAY absents)")
    payload = {
        "title": title, "message": message, "username": username,
        "ask_username": ask_username, "secret_label": secret_label,
        "offer_remember": offer_remember, "error": error,
    }
    try:
        proc = subprocess.run(
            [sys.executable, os.path.abspath(__file__)],
            input=json.dumps(payload),
            capture_output=True, text=True, encoding="utf-8", errors="replace",
            timeout=POPUP_TIMEOUT,
            creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0),
        )
    except subprocess.TimeoutExpired:
        raise PopupUnavailable("popup sans reponse (timeout)")
    if proc.returncode == 1:
        return None
    if proc.returncode != 0:
        raise PopupUnavailable(proc.stderr.strip().splitlines()[-1] if proc.stderr.strip()
                               else f"code retour {proc.returncode}")
    return json.loads(proc.stdout)


def request_valid_credentials(title, validate, save, message="", username="",
                              ask_username=True, secret_label="Mot de passe",
                              offer_remember=False, max_attempts=3):
    """Boucle popup -> validate -> save.

    validate(username, secret) -> None si accepte, sinon texte d'erreur (une
    exception est aussi traitee comme un refus). save(username, secret,
    remember) n'est appele qu'apres validation reussie.
    Retourne (username, secret) ou None si l'utilisateur annule ou epuise ses essais.
    Leve PopupUnavailable si aucune interface n'est disponible.
    """
    with _lock:  # une seule popup a la fois, meme si plusieurs outils echouent en parallele
        error = ""
        for _ in range(max_attempts):
            answer = prompt_credentials(
                title, message=message, username=username, ask_username=ask_username,
                secret_label=secret_label, offer_remember=offer_remember, error=error)
            if answer is None:
                return None
            username = answer["username"] if ask_username else username
            secret = answer["secret"]
            try:
                problem = validate(username, secret)
            except Exception as e:  # reseau, TLS... : on le montre, l'utilisateur peut reessayer
                problem = str(e)
            if not problem:
                save(username, secret, answer.get("remember", False))
                return username, secret
            error = str(problem)
        return None


def prompt_fields(title, fields, message="", error=""):
    """Popup a champs libres (creation d'une config : URL, identifiant, secret...).

    fields : liste de {"key", "label", "secret": bool, "value": str}. Retourne {key: valeur} ou None si annule.
    """
    if platform.system() == "Linux" and not (os.environ.get("DISPLAY") or os.environ.get("WAYLAND_DISPLAY")):
        raise PopupUnavailable("session sans affichage graphique (DISPLAY/WAYLAND_DISPLAY absents)")
    payload = {"title": title, "message": message, "error": error, "fields": fields}
    try:
        proc = subprocess.run(
            [sys.executable, os.path.abspath(__file__)], input=json.dumps(payload),
            capture_output=True, text=True, encoding="utf-8", errors="replace", timeout=POPUP_TIMEOUT,
            creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0))
    except subprocess.TimeoutExpired:
        raise PopupUnavailable("popup sans reponse (timeout)")
    if proc.returncode == 1:
        return None
    if proc.returncode != 0:
        raise PopupUnavailable(proc.stderr.strip().splitlines()[-1] if proc.stderr.strip() else f"code retour {proc.returncode}")
    return json.loads(proc.stdout)


def request_valid_config(title, fields, validate, save, message="", max_attempts=3):
    """Config ABSENTE : boucle popup (champs libres) -> validate -> save.

    validate(values) -> None si le service ACCEPTE (reponse HTTP 200 / connexion reussie), sinon texte d'erreur.
    save(values) n'est appele QU'APRES validation reussie : une config invalide n'est jamais ecrite.
    Retourne le dict de valeurs, ou None si annule / essais epuises. Leve PopupUnavailable sans interface.
    """
    with _lock:
        error = ""
        current = [dict(f) for f in fields]
        for _ in range(max_attempts):
            answer = prompt_fields(title, current, message=message, error=error)
            if answer is None:
                return None
            for f in current:  # on garde la saisie non secrete pour le nouvel essai
                if not f.get("secret"):
                    f["value"] = answer.get(f["key"], f.get("value", ""))
            try:
                problem = validate(answer)
            except Exception as e:
                problem = str(e)
            if not problem:
                save(answer)
                return answer
            error = str(problem)
        return None


# --- cote sous-processus : l'interface -------------------------------------

def _ask_tk_fields(data):
    import tkinter as tk
    from tkinter import ttk

    root = tk.Tk()
    root.title(data.get("title") or "Configuration")
    root.resizable(False, False)
    frame = ttk.Frame(root, padding=14)
    frame.grid()
    row = 0
    for key, color in (("error", "#b00020"), ("message", None)):
        if data.get(key):
            ttk.Label(frame, text=data[key], wraplength=380, justify="left", **({"foreground": color} if color else {})).grid(
                row=row, column=0, columnspan=2, sticky="w", pady=(0, 8))
            row += 1
    vars_, entries = {}, []
    for f in data["fields"]:
        ttk.Label(frame, text=f.get("label") or f["key"]).grid(row=row, column=0, sticky="w", pady=3, padx=(0, 8))
        v = tk.StringVar(value=f.get("value", ""))
        e = ttk.Entry(frame, textvariable=v, width=38, show="*" if f.get("secret") else "")
        e.grid(row=row, column=1, pady=3)
        vars_[f["key"]] = v
        entries.append(e)
        row += 1
    result = {}

    def ok(_=None):
        vals = {k: v.get().strip() if not any(f["key"] == k and f.get("secret") for f in data["fields"]) else v.get() for k, v in vars_.items()}
        if not all(vals.values()):
            return  # tous les champs sont obligatoires
        result.update(vals)
        root.destroy()

    buttons = ttk.Frame(frame)
    buttons.grid(row=row, column=0, columnspan=2, sticky="e", pady=(10, 0))
    ttk.Button(buttons, text="Valider", command=ok).pack(side="right")
    ttk.Button(buttons, text="Annuler", command=root.destroy).pack(side="right", padx=6)
    root.bind("<Return>", ok)
    root.bind("<Escape>", lambda _e: root.destroy())
    root.update_idletasks()
    root.geometry(f"+{(root.winfo_screenwidth() - root.winfo_width()) // 2}+{(root.winfo_screenheight() - root.winfo_height()) // 3}")
    root.attributes("-topmost", True)
    root.lift()
    root.focus_force()
    first = next((e for e, f in zip(entries, data["fields"]) if not f.get("value")), entries[0])
    first.focus_set()
    root.mainloop()
    return result or None


def _ask_zenity_fields(data):
    exe = shutil.which("zenity")
    if not exe:
        raise PopupUnavailable("ni tkinter ni zenity disponibles")
    sep = "\x1f"
    cmd = [exe, "--forms", "--title", data.get("title") or "Configuration",
           "--text", "\n".join(x for x in (data.get("error"), data.get("message")) if x), "--separator", sep]
    for f in data["fields"]:
        cmd += ["--add-password" if f.get("secret") else "--add-entry", f.get("label") or f["key"]]
    proc = subprocess.run(cmd, capture_output=True, text=True, timeout=POPUP_TIMEOUT)
    if proc.returncode != 0:
        return None
    parts = proc.stdout.rstrip("\n").split(sep)
    if len(parts) != len(data["fields"]) or not all(parts):
        return None
    return {f["key"]: p for f, p in zip(data["fields"], parts)}


def _ask_tk(data):
    import tkinter as tk
    from tkinter import ttk

    result = {}
    root = tk.Tk()
    root.title(data.get("title") or "Authentification")
    root.resizable(False, False)
    frame = ttk.Frame(root, padding=14)
    frame.grid()
    row = 0
    if data.get("error"):
        ttk.Label(frame, text=data["error"], foreground="#b00020", wraplength=360,
                  justify="left").grid(row=row, column=0, columnspan=2, sticky="w", pady=(0, 8))
        row += 1
    if data.get("message"):
        ttk.Label(frame, text=data["message"], wraplength=360, justify="left").grid(
            row=row, column=0, columnspan=2, sticky="w", pady=(0, 8))
        row += 1
    user = tk.StringVar(value=data.get("username", ""))
    secret = tk.StringVar()
    user_entry = None
    if data.get("ask_username", True):
        ttk.Label(frame, text="Identifiant").grid(row=row, column=0, sticky="w", pady=3)
        user_entry = ttk.Entry(frame, textvariable=user, width=34)
        user_entry.grid(row=row, column=1, pady=3)
        row += 1
    ttk.Label(frame, text=data.get("secret_label") or "Mot de passe").grid(row=row, column=0, sticky="w", pady=3)
    secret_entry = ttk.Entry(frame, textvariable=secret, show="*", width=34)
    secret_entry.grid(row=row, column=1, pady=3)
    row += 1
    remember = tk.BooleanVar(value=True)
    if data.get("offer_remember"):
        ttk.Checkbutton(frame, text="Memoriser (trousseau systeme)", variable=remember).grid(
            row=row, column=0, columnspan=2, sticky="w", pady=4)
        row += 1

    def ok(_=None):
        if not secret.get() or (user_entry is not None and not user.get().strip()):
            return
        result.update(username=user.get().strip(), secret=secret.get(), remember=remember.get())
        root.destroy()

    buttons = ttk.Frame(frame)
    buttons.grid(row=row, column=0, columnspan=2, sticky="e", pady=(10, 0))
    ttk.Button(buttons, text="Valider", command=ok).pack(side="right")
    ttk.Button(buttons, text="Annuler", command=root.destroy).pack(side="right", padx=6)
    root.bind("<Return>", ok)
    root.bind("<Escape>", lambda _e: root.destroy())
    root.update_idletasks()
    root.geometry(f"+{(root.winfo_screenwidth() - root.winfo_width()) // 2}"
                  f"+{(root.winfo_screenheight() - root.winfo_height()) // 3}")
    root.attributes("-topmost", True)
    root.lift()
    root.focus_force()
    (user_entry if user_entry is not None and not user.get() else secret_entry).focus_set()
    root.mainloop()
    return result or None


def _ask_powershell(data):
    """Windows sans tkinter : fenetre native Get-Credential. Textes passes par l'environnement."""
    exe = shutil.which("powershell") or shutil.which("pwsh")
    if not exe:
        raise PopupUnavailable("ni tkinter ni PowerShell disponibles")
    script = (
        "$c = Get-Credential -UserName $env:CP_USER -Message $env:CP_MSG; "
        "if (-not $c) { exit 1 }; "
        "[Console]::Out.Write((@{username=$c.UserName; secret=$c.GetNetworkCredential().Password} "
        "| ConvertTo-Json -Compress))"
    )
    message = "\n".join(x for x in (data.get("error"), data.get("message")) if x) or data.get("title", "")
    env = {**os.environ, "CP_USER": data.get("username", ""), "CP_MSG": message}
    proc = subprocess.run([exe, "-NoProfile", "-NonInteractive", "-Command", script],
                          capture_output=True, text=True, encoding="utf-8", errors="replace",
                          env=env, timeout=POPUP_TIMEOUT)
    if proc.returncode != 0 or not proc.stdout.strip():
        return None
    out = json.loads(proc.stdout)
    out["remember"] = False
    return out


def _ask_zenity(data):
    exe = shutil.which("zenity")
    if not exe:
        raise PopupUnavailable("ni tkinter ni zenity disponibles")
    sep = "\x1f"
    cmd = [exe, "--forms", "--title", data.get("title") or "Authentification",
           "--text", "\n".join(x for x in (data.get("error"), data.get("message")) if x),
           "--separator", sep]
    if data.get("ask_username", True):
        cmd += ["--add-entry", "Identifiant"]
    cmd += ["--add-password", data.get("secret_label") or "Mot de passe"]
    proc = subprocess.run(cmd, capture_output=True, text=True, timeout=POPUP_TIMEOUT)
    if proc.returncode != 0:
        return None
    parts = proc.stdout.rstrip("\n").split(sep)
    if data.get("ask_username", True):
        return {"username": parts[0].strip(), "secret": parts[1] if len(parts) > 1 else "", "remember": False}
    return {"username": data.get("username", ""), "secret": parts[0], "remember": False}


def _main():
    raw = sys.stdin.read()
    data = json.loads(raw) if raw.strip() else {}
    try:
        try:
            import tkinter  # noqa: F401
            result = _ask_tk_fields(data) if data.get("fields") else _ask_tk(data)
        except ImportError:
            if data.get("fields"):
                result = _ask_zenity_fields(data) if platform.system() != "Windows" else (_ for _ in ()).throw(PopupUnavailable("formulaire de configuration : tkinter requis"))
            else:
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
