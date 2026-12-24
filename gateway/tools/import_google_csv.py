"""Import unique (hors Dashboard) d'un export CSV Google/Chrome dans le coffre.

Usage : gateway/.venv/bin/python gateway/tools/import_google_csv.py ~/Téléchargements/export_google.csv
L'export se fait soi-même : passwords.google.com > Paramètres > Exporter. Colonnes : name,url,username,password,note.
Le CSV contient les mots de passe en clair : à supprimer ensuite (le script propose de l'écraser puis de l'effacer).
"""
import csv
import getpass
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from vault import FILE, VaultError, vault  # noqa: E402


def main(path: str) -> None:
    src = Path(path).expanduser()
    master = getpass.getpass("Mot de passe maître du coffre : ")
    try:
        vault.unlock(master) if FILE.is_file() else vault.setup(master)
    except VaultError as e:
        sys.exit(f"Erreur : {e}")
    known = {(e["url"], e["username"]) for e in vault.list()}
    added = skipped = 0
    with src.open(encoding="utf-8-sig", newline="") as f:
        for row in csv.DictReader(f):
            r = {(k or "").strip().lower(): v for k, v in row.items()}
            if not (r.get("password") or r.get("username")) or (r.get("url", "").strip(), r.get("username", "").strip()) in known:
                skipped += 1
                continue
            vault.add({**r, "category": "Google"})
            known.add((r.get("url", "").strip(), r.get("username", "").strip()))
            added += 1
    print(f"{added} secret(s) importé(s), {skipped} ignoré(s).")
    if input(f"Écraser puis supprimer {src} ? [o/N] ").lower() == "o":
        src.write_bytes(b"\0" * src.stat().st_size)
        src.unlink()
        print("CSV supprimé.")


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    main(sys.argv[1])
