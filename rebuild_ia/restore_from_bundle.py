#!/usr/bin/env python3
"""Recrée le projet à partir des annexes `sources/*.md` (sans IA, à l'identique).

    python3 rebuild_ia/restore_from_bundle.py /chemin/de/destination      # dossier vide de préférence

Vérifie le sha256 de chaque fichier. N'écrit que sous la destination (chemins relatifs validés). Ne crée ni identifiants,
ni données (`gateway/data/`), ni modèle LLM, ni venv, ni node_modules : voir REBUILD.md, section « Après la restauration ».
"""
import hashlib
import re
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent / "sources"
PAT = re.compile(r"^<!-- FILE: (?P<path>\S+) sha256=(?P<sha>[0-9a-f]{64}) -->\n(?P<fence>`{3,})[^\n]*\n(?P<body>.*?)\n(?P=fence)$", re.S | re.M)


def main(dest: str) -> int:
    out = Path(dest).resolve()
    out.mkdir(parents=True, exist_ok=True)
    n = bad = 0
    for md in sorted(HERE.glob("*.md")):
        for m in PAT.finditer(md.read_text(encoding="utf-8")):
            target = (out / m["path"]).resolve()
            if out not in target.parents:
                print("REFUSÉ (chemin hors destination) :", m["path"]); bad += 1; continue
            if hashlib.sha256(m["body"].encode()).hexdigest() != m["sha"]:
                print("HASH INVALIDE :", m["path"]); bad += 1; continue
            target.parent.mkdir(parents=True, exist_ok=True)
            target.write_text(m["body"], encoding="utf-8")
            n += 1
    for sh in ("launch.sh", "install.sh", "packaging/build-deb.sh", "packaging/debian/postinst", "packaging/debian/prerm", "packaging/debian/postrm", "packaging/debian/dashboard"):
        if (out / sh).is_file():
            (out / sh).chmod(0o755)
    print(f"{n} fichiers restaurés dans {out}" + (f", {bad} erreurs" if bad else ""))
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1]) if len(sys.argv) == 2 else print(__doc__) or 2)
