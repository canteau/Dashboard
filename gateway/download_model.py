"""Télécharge un GGUF dans gateway/models/ (reprise possible).

    python download_model.py          # modèle 3B (défaut)
    python download_model.py 1.5b     # modèle 1.5B (plus rapide, ~1,1 Go) : celui installé par le paquet .deb
Les modèles et leurs URL sont ceux de llm.py (MODELS).
"""
import sys
import urllib.request

import llm

key = sys.argv[1] if len(sys.argv) > 1 else "3b"
if key not in llm.MODELS:
    sys.exit(f"modèle inconnu : {key} (choix : {', '.join(llm.MODELS)})")
URL = llm.MODELS[key]["url"]
DEST = llm.MODELS_DIR / llm.MODELS[key]["file"]

llm.repair_partial()
if DEST.is_file():
    llm.verify_models()
    if not DEST.is_file():
        sys.exit("modèle corrompu, supprimé : relancer pour le télécharger")
    print("déjà présent", DEST, file=sys.stderr)
    sys.exit(0)
DEST.parent.mkdir(exist_ok=True)
tmp = DEST.with_suffix(".part")
done = tmp.stat().st_size if tmp.exists() else 0
req = urllib.request.Request(URL, headers={"Range": f"bytes={done}-"} if done else {})
with urllib.request.urlopen(req) as r, open(tmp, "ab" if done and r.status == 206 else "wb") as f:
    total = int(r.headers.get("Content-Length") or 0) + (done if r.status == 206 else 0)
    got = done if r.status == 206 else 0
    last = -1
    while chunk := r.read(1 << 20):
        f.write(chunk)
        got += len(chunk)
        pct = got * 100 // total if total else 0
        if pct != last:
            print(f"  {pct} % ({got >> 20} / {total >> 20} Mo)", file=sys.stderr, flush=True)
            last = pct
if total and got < total:
    sys.exit(f"téléchargement interrompu ({got >> 20} / {total >> 20} Mo) : relancer pour reprendre")
tmp.rename(DEST)
llm.write_md5(DEST)
print("OK", DEST, file=sys.stderr)
