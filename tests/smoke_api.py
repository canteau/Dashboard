"""Fumée de l'API réelle de la Gateway, sur une COPIE du projet et sans Internet (lancé par ../test.sh)."""
import os
import sys
import time
from pathlib import Path

GW = Path.cwd()
sys.path.insert(0, str(GW))
os.environ["DASHBOARD_TOKEN"] = "test-token"
assert not (GW / "data" / "vault.enc").exists(), "refus : ce test ne tourne que sur une copie vierge"

import server  # noqa: E402
from starlette.testclient import TestClient  # noqa: E402

H = {"X-Dashboard-Token": "test-token"}
bad = []


def check(label, ok, detail=""):
    if not ok:
        bad.append(f"{label} {detail}"[:300])


with TestClient(server.mcp.streamable_http_app(), raise_server_exceptions=False) as c:
    routes = sorted({r.path for r in server.mcp._custom_starlette_routes if "GET" in (r.methods or ()) and "{" not in r.path})
    check("routes GET trouvées", len(routes) > 15, str(len(routes)))
    for path in routes:
        t0 = time.time()
        r = c.get(path, headers=H)
        # 500 = exception non prévue ; 502/503 avec {"error"} = panne annoncée proprement
        check(f"GET {path}", r.status_code != 500 and time.time() - t0 < 90, f"{r.status_code} en {time.time() - t0:.0f} s {r.text[:150]}")
    print(f"{len(routes)} routes GET interrogées")

    check("route protégée sans jeton", c.get("/api/mail/accounts").status_code == 403)
    r = c.get("/api/weather?lat=45.75&lon=4.85&unit=celsius", headers=H)
    check("météo sans réseau : erreur lisible", r.status_code == 502 and "error" in r.json(), r.text[:150])

    acc = {"email": "a@example.com", "password": "x", "in_host": "imap.example.com", "smtp_host": "smtp.example.com"}
    r = c.post("/api/mail/accounts/add", json=acc, headers=H)
    check("coffre fermé : compte mail refusé", r.status_code == 401, f"{r.status_code} {r.text[:150]}")
    r = c.post("/api/reports/secret", json={"id": "r1", "name": "Authorization", "value": "x"}, headers=H)
    check("coffre fermé : en-tête secret refusé", r.status_code >= 400, str(r.status_code))
    r = c.post("/api/vault/setup", json={"password": "mot-de-passe-de-test"}, headers=H)
    check("création du coffre", r.status_code == 200, r.text[:150])
    r = c.post("/api/reports/secret", json={"id": "r1", "name": "Authorization", "value": "x"}, headers=H)
    check("coffre ouvert : en-tête secret accepté", r.status_code == 200, r.text[:150])
    r = c.post("/api/mail/accounts/add", json=acc, headers=H)
    check("mail sans réseau : erreur lisible", r.status_code == 502 and "IMAP" in r.text, f"{r.status_code} {r.text[:150]}")

    layout = [{"id": "t1", "type": "note", "title": "Essai", "x": 1, "y": 2, "w": 300, "h": 200}]
    c.put("/api/layout", json=layout, headers=H)
    check("disposition relue", c.get("/api/layout", headers=H).json() == layout)

for b in bad:
    print("ECHEC", b)
print(f"{len(bad)} échec(s)")
os._exit(1 if bad else 0)
