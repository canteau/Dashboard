#!/usr/bin/env python3
"""Popups tkinter du MCP SSH (Linux + Windows).

Lance en sous-processus par server.py : tkinter ne doit pas partager le
process stdio du serveur MCP. Protocole : mode en argv[1], JSON en stdin,
JSON en stdout. Code retour 1 = annule, 2 = interface indisponible.

Modes :
- "add"      : formulaire d'une machine (nom obligatoire, ip, port, user, cle, mot de passe)
- "manage"   : liste des configs, ajout / modification / suppression / choix
"""

import json
import sys
import uuid

try:
    import tkinter as tk
    from tkinter import messagebox, ttk
except Exception as e:  # tkinter absent
    print(f"tkinter indisponible: {e}", file=sys.stderr)
    sys.exit(2)


def _center(win):
    win.update_idletasks()
    w, h = win.winfo_width(), win.winfo_height()
    x = (win.winfo_screenwidth() - w) // 2
    y = (win.winfo_screenheight() - h) // 3
    win.geometry(f"+{x}+{y}")
    win.attributes("-topmost", True)
    win.lift()
    win.focus_force()


def _hidden_root():
    root = tk.Tk()
    root.withdraw()
    return root


def host_form(parent, title, initial, others, message=""):
    """Formulaire d'une machine. `others` = noms deja pris. Retourne un dict ou None."""
    result = {}
    win = tk.Toplevel(parent)
    win.title(title)
    win.resizable(False, False)
    frame = ttk.Frame(win, padding=14)
    frame.grid()
    if message:
        ttk.Label(frame, text=message).grid(row=0, column=0, columnspan=2, pady=(0, 10), sticky="w")

    editing = bool(initial.get("id"))
    vars_ = {
        "name": tk.StringVar(value=initial.get("name", "")),
        "ip": tk.StringVar(value=initial.get("ip", "")),
        "port": tk.StringVar(value=str(initial.get("port", 22))),
        "username": tk.StringVar(value=initial.get("username", "")),
        "key_file": tk.StringVar(value=initial.get("key_file", "")),
        "password": tk.StringVar(),
    }
    legacy = tk.BooleanVar(value=bool(initial.get("legacy")))
    rows = [
        ("Nom (obligatoire, unique)", "name", ""),
        ("IP / hote", "ip", ""),
        ("Port", "port", ""),
        ("Utilisateur", "username", ""),
        ("Fichier cle (optionnel)", "key_file", ""),
        ("Mot de passe" + (" (vide = inchange)" if editing else " (optionnel)"), "password", "*"),
    ]
    first = None
    for i, (text, key, show) in enumerate(rows, start=1):
        ttk.Label(frame, text=text).grid(row=i, column=0, sticky="w", pady=3)
        e = ttk.Entry(frame, textvariable=vars_[key], width=34, show=show)
        e.grid(row=i, column=1, pady=3, padx=(8, 0))
        first = first or e
    ttk.Checkbutton(frame, text="Serveur ancien (RHEL 6 / OpenSSH < 7.2)", variable=legacy).grid(
        row=len(rows) + 1, column=0, columnspan=2, sticky="w", pady=(4, 0))

    def ok(_=None):
        name = vars_["name"].get().strip()
        ip = vars_["ip"].get().strip()
        if not name:
            messagebox.showerror("Erreur", "Le nom est obligatoire", parent=win)
            return
        if name.casefold() in {n.casefold() for n in others}:
            messagebox.showerror("Erreur", f"Le nom '{name}' existe deja", parent=win)
            return
        if not ip:
            messagebox.showerror("Erreur", "IP / hote obligatoire", parent=win)
            return
        try:
            port = int(vars_["port"].get().strip() or 22)
            if not 1 <= port <= 65535:
                raise ValueError
        except ValueError:
            messagebox.showerror("Erreur", "Port invalide (1-65535)", parent=win)
            return
        result.update(
            id=initial.get("id") or uuid.uuid4().hex[:8],
            name=name, ip=ip, port=port,
            username=vars_["username"].get().strip(),
            key_file=vars_["key_file"].get().strip(),
            password=vars_["password"].get(),
            legacy=legacy.get(),
        )
        win.destroy()

    btns = ttk.Frame(frame)
    btns.grid(row=len(rows) + 2, column=0, columnspan=2, pady=(12, 0), sticky="e")
    ttk.Button(btns, text="Valider", command=ok).pack(side="right")
    ttk.Button(btns, text="Annuler", command=win.destroy).pack(side="right", padx=6)
    win.bind("<Return>", ok)
    win.bind("<Escape>", lambda _e: win.destroy())
    _center(win)
    first.focus_set()
    win.transient(parent)
    win.grab_set()
    parent.wait_window(win)
    return result or None


def ask_add(data):
    root = _hidden_root()
    try:
        answer = host_form(
            root, "MCP SSH - nouvelle machine", data.get("initial", {}), data.get("others", []),
            data.get("message") or "Machine SSH detectee : confirmer nom, ip et port.")
    finally:
        root.destroy()
    return answer


def ask_manage(data):
    hosts = [dict(h) for h in data.get("hosts", [])]
    passwords = {}
    result = {}
    root = tk.Tk()
    root.title("MCP SSH - configurations")
    frame = ttk.Frame(root, padding=14)
    frame.grid(sticky="nsew")
    ttk.Label(
        frame,
        text=data.get("message") or "Configurations SSH. Choisir la machine a utiliser, ou modifier / supprimer / ajouter.",
    ).grid(row=0, column=0, columnspan=2, pady=(0, 8), sticky="w")

    tree = ttk.Treeview(frame, columns=("name", "id"), show="headings", height=8, selectmode="browse")
    for col, text, width in (("name", "Nom", 240), ("id", "ID", 100)):
        tree.heading(col, text=text)
        tree.column(col, width=width, anchor="w")
    tree.grid(row=1, column=0, sticky="nsew")
    side = ttk.Frame(frame)
    side.grid(row=1, column=1, sticky="n", padx=(10, 0))

    def refresh(select_id=None):
        tree.delete(*tree.get_children())
        for h in hosts:
            tree.insert("", "end", iid=h["id"], values=(h["name"], h["id"]))
        target = select_id or data.get("selected_id")
        if target in {h["id"] for h in hosts}:
            tree.selection_set(target)
        elif hosts:
            tree.selection_set(hosts[0]["id"])

    def names_except(hid=None):
        return [h["name"] for h in hosts if h["id"] != hid]

    def store(form):
        pwd = form.pop("password", "")
        if pwd:
            passwords[form["id"]] = pwd

    def add():
        form = host_form(root, "Nouvelle machine", {}, names_except())
        if form:
            store(form)
            hosts.append(form)
            refresh(form["id"])

    def edit(_=None):
        sel = tree.selection()
        if not sel:
            return
        cur = next(h for h in hosts if h["id"] == sel[0])
        form = host_form(root, f"Modifier {cur['name']}", cur, names_except(cur["id"]))
        if form:
            store(form)
            hosts[hosts.index(cur)] = form
            refresh(form["id"])

    def delete():
        sel = tree.selection()
        if not sel:
            return
        cur = next(h for h in hosts if h["id"] == sel[0])
        if messagebox.askyesno("Supprimer", f"Supprimer la config '{cur['name']}' ?", parent=root):
            hosts.remove(cur)
            passwords.pop(cur["id"], None)
            refresh()

    def finish(use):
        sel = tree.selection()
        if use and not sel:
            messagebox.showinfo("Choix", "Selectionner une machine", parent=root)
            return
        result.update(hosts=hosts, passwords=passwords, selected_id=sel[0] if use else None)
        root.destroy()

    for text, cmd in (("Ajouter", add), ("Modifier", edit), ("Supprimer", delete)):
        ttk.Button(side, text=text, command=cmd, width=12).pack(pady=2)
    bottom = ttk.Frame(frame)
    bottom.grid(row=2, column=0, columnspan=2, pady=(12, 0), sticky="e")
    ttk.Button(bottom, text="Utiliser", command=lambda: finish(True)).pack(side="right")
    ttk.Button(bottom, text="Enregistrer", command=lambda: finish(False)).pack(side="right", padx=6)
    ttk.Button(bottom, text="Annuler", command=root.destroy).pack(side="right")
    tree.bind("<Double-Button-1>", lambda _e: finish(True))
    root.bind("<Escape>", lambda _e: root.destroy())
    refresh()
    _center(root)
    root.mainloop()
    return result or None


MODES = {"add": ask_add, "manage": ask_manage}


def main():
    mode = sys.argv[1] if len(sys.argv) > 1 else ""
    if mode not in MODES:
        print(f"mode inconnu: {mode}", file=sys.stderr)
        return 2
    raw = sys.stdin.read()
    data = json.loads(raw) if raw.strip() else {}
    try:
        result = MODES[mode](data)
    except tk.TclError as e:  # pas d'affichage (DISPLAY absent)
        print(f"affichage indisponible: {e}", file=sys.stderr)
        return 2
    if result is None:
        return 1
    print(json.dumps(result))
    return 0


if __name__ == "__main__":
    sys.exit(main())
