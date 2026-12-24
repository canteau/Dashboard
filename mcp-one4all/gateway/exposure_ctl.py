#!/usr/bin/env python3
"""Pilotage et controle de la politique d'exposition du gateway.

    Add-on-Mcp-Rag/.venv/bin/python3 gateway/exposure_ctl.py <commande>

  status                       etat effectif (recherche d'outils, serveurs retires/en ask, surcharges clients)
  on | off                     active / desactive la recherche d'outils (A CHAUD, prochain tools/list)
  pause | resume               desactive TOUTE la politique (tout expose, rien en ask) / la restaure
  server <nom> on|off|ask      serveur actif / retire / actif avec approbation
  tool <motif> on|off|ask      motif fnmatch (nom enfant ou complet) : actif / retire / approbation
  check [--quick]              controle complet (exit 1 si un controle echoue)

Toute modification : sauvegarde (exposure.json.bak), ecriture atomique, puis `check` ; si le
controle echoue, l'ancienne politique est RESTAUREE automatiquement (--no-check pour l'eviter).
Aucun acces reseau. Lance le gateway reel en local (stdio) pour les controles.
"""
import argparse
import asyncio
import fnmatch
import json
import os
import re
import shutil
import sys
import tempfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
GATEWAY = HERE / "gateway_server.py"
EXPOSURE = HERE / "exposure.json"
BACKUP = HERE / "exposure.json.bak"
PAUSED = HERE / "exposure.json.paused"
KNOWN = {"tool_search": str, "always_visible": list, "disable_servers": list, "disable_tools": list,
         "ask_servers": list, "ask_tools": list, "usage_log": bool, "sleep_after_s": (int, float), "sleep_exclude": list,
         "client_profiles": dict, "auto_min_tokens": int}
SEARCH_MODES = ("", "off", "browse", "auto")
SEARCHING = ("browse",)   # modes ou le client ne voit que l'outil de decouverte + call_tool

OK, WARN, FAIL = "OK  ", "WARN", "FAIL"


# --- politique ------------------------------------------------------------------------------
def load() -> dict:
    return json.loads(EXPOSURE.read_text()) if EXPOSURE.is_file() else {}


def save(data: dict) -> None:
    tmp = EXPOSURE.with_name(EXPOSURE.name + ".tmp")
    tmp.write_text(json.dumps(data, indent=2, ensure_ascii=False) + "\n")
    tmp.replace(EXPOSURE)


def _add(data, key, value):
    lst = list(data.get(key, []))
    if value not in lst:
        lst.append(value)
    data[key] = lst


def _remove(data, key, value):
    data[key] = [x for x in data.get(key, []) if x != value]


def set_server(data, name, mode):
    for k in ("disable_servers", "ask_servers"):
        _remove(data, k, name)
    if mode == "off":
        _add(data, "disable_servers", name)
    elif mode == "ask":
        _add(data, "ask_servers", name)


def set_tool(data, pattern, mode):
    for k in ("disable_tools", "ask_tools"):
        _remove(data, k, pattern)
    if mode == "off":
        _add(data, "disable_tools", pattern)
    elif mode == "ask":
        _add(data, "ask_tools", pattern)


# --- controles ------------------------------------------------------------------------------
class Report:
    def __init__(self):
        self.rows = []

    def add(self, level, msg):
        self.rows.append((level, msg))
        print(f"  [{level}] {msg}")

    @property
    def failed(self):
        return any(level == FAIL for level, _ in self.rows)


def check_file(rep: Report) -> dict:
    if not EXPOSURE.is_file():
        rep.add(WARN, "exposure.json absent : aucune politique (tout expose)")
        return {}
    try:
        data = json.loads(EXPOSURE.read_text())
    except ValueError as e:
        rep.add(FAIL, f"exposure.json invalide : {e}")
        return {}
    if not isinstance(data, dict):
        rep.add(FAIL, "exposure.json doit etre un objet JSON")
        return {}
    bad = [k for k, t in KNOWN.items() if k in data and not isinstance(data[k], t)]
    unknown = [k for k in data if k not in KNOWN]
    if str(data.get("tool_search", "")).lower() not in SEARCH_MODES:
        bad.append("tool_search (auto|browse|off)")
    prof = data.get("client_profiles")
    if isinstance(prof, dict):
        bad += [f"client_profiles.{k} (off|browse)" for k, v in prof.items()
                if str(v).lower() not in ("off", "browse", "on", "false", "0", "none", "")]
    if bad:
        rep.add(FAIL, f"types/valeurs invalides : {bad}")
    else:
        rep.add(OK, "exposure.json valide")
    if unknown:
        rep.add(WARN, f"cles inconnues ignorees par le gateway : {unknown}")
    return data


def client_overrides(rep: Report):
    base = Path(os.environ.get("XDG_CONFIG_HOME") or Path.home() / ".config")
    if sys.platform == "win32":
        base = Path(os.environ.get("APPDATA", base))
    cfgs = [(base / "Claude" / "claude_desktop_config.json", "mcpServers"), (base / "Code" / "User" / "mcp.json", "servers"),
            (base / "github-copilot" / "mcp_servers.json", "mcpServers")]
    found = False
    for path, key in cfgs:
        if not path.is_file():
            continue
        try:
            env = json.loads(path.read_text()).get(key, {}).get("mcp-one4all", {}).get("env") or {}
        except ValueError:
            continue
        ov = {k: v for k, v in env.items() if k.startswith("MCP_ONE4ALL_")}
        if ov:
            found = True
            rep.add(WARN, f"{path.parent.name}: surcharge locale {ov} (comportement different des autres clients)")
    if not found:
        rep.add(OK, "aucun client ne surcharge la politique (comportement uniforme)")


def _env(policy, extra=None):
    env = {k: v for k, v in os.environ.items() if not k.startswith("MCP_ONE4ALL_")}
    env["MCP_ONE4ALL_USAGE_LOG"] = "off"          # les controles ne polluent pas le journal d'usage
    env["MCP_ONE4ALL_EXPOSURE_FILE"] = str(policy)
    # droits « toujours autoriser » de l'utilisateur ignores : le controle teste la garde, pas ses choix
    env["MCP_ONE4ALL_GRANTS_FILE"] = str(Path(tempfile.gettempdir()) / "exposure_ctl_no_grants.json")
    env.update(extra or {})
    return env


async def _session(policy, extra=None, client_name=None):
    from fastmcp import Client
    from fastmcp.client.transports import StdioTransport
    kw = {}
    if client_name:
        from mcp.types import Implementation
        kw["client_info"] = Implementation(name=client_name, version="0")
    return Client(StdioTransport(command=sys.executable, args=[str(GATEWAY)], env=_env(policy, extra)), **kw)


async def check_runtime(rep: Report, policy: dict, quick: bool):
    # 1. catalogue complet, sans politique : reference de ce qui existe
    async with await _session(os.devnull, {"MCP_ONE4ALL_TOOL_SEARCH": "off"}) as c:
        full_tools = await c.list_tools()
        full = sorted(t.name for t in full_tools)
    if not full:
        rep.add(FAIL, "le gateway n'expose aucun outil (aucun MCP monte ?)")
        return
    prefixes = {}
    servers_dirs = [p for p in HERE.parent.iterdir() if p.is_dir() and (p / ".venv").is_dir()]
    names = set()
    for d in servers_dirs:
        for mj in d.glob("*/mcp.json"):
            try:
                names |= set(json.loads(mj.read_text()).get("servers", {}))
            except ValueError:
                rep.add(FAIL, f"{mj.parent.name}/mcp.json invalide")
    for n in names:
        prefixes[n] = [t for t in full if t.startswith(n + "_")]
        if not prefixes[n]:
            rep.add(FAIL, f"serveur « {n} » declare mais aucun outil monte (echec de demarrage ?)")
    rep.add(OK, f"catalogue complet : {len(full)} outils, {len(names)} serveurs ({', '.join(sorted(names))})")

    # 2. politique reelle
    disabled = [s for s in policy.get("disable_servers", []) if s in prefixes]
    async with await _session(EXPOSURE) as c:
        listed = sorted(t.name for t in await c.list_tools())
        mode = str(policy.get("tool_search", "")).lower()
        if mode == "auto":
            # client inconnu (ce controle) : profil "default" ; la taille du catalogue joue aussi
            prof = policy.get("client_profiles") if isinstance(policy.get("client_profiles"), dict) else {}
            mode = str(prof.get("default", "browse")).lower()
            floor = policy.get("auto_min_tokens", 8000)
            gone_srv = tuple(x + "_" for x in policy.get("disable_servers", []))
            size = sum(len(json.dumps({"n": t.name, "d": t.description, "p": t.inputSchema}, ensure_ascii=False))
                       for t in full_tools if not t.name.startswith(gone_srv)) // 4
            if mode in SEARCHING and size < floor:
                mode = "off"
                rep.add(OK, f"auto : catalogue de {size} tokens < seuil {floor} : recherche inutile, inactive")
            else:
                rep.add(OK, f"auto : client inconnu -> {mode} (catalogue ~{size} tokens, seuil {floor})")
        disc = "browse_tools"
        if mode in SEARCHING:
            expect = sorted({disc, "call_tool", *policy.get("always_visible", [])})
            if listed == expect:
                rep.add(OK, f"recherche d'outils active : {len(listed)} outils visibles ({', '.join(listed)})")
            else:
                rep.add(FAIL, f"liste inattendue en mode recherche : {listed} (attendu {expect})")
            # 3. serveurs retires : introuvables ; serveurs actifs : trouvables
            for srv, tools in prefixes.items():
                txt = (await c.call_tool("browse_tools", {"server": srv})).content[0].text
                found = tools[0] in txt
                if srv in policy.get("disable_servers", []):
                    rep.add(OK if not found else FAIL, f"« {srv} » retire : {'introuvable' if not found else 'ENCORE TROUVABLE'}")
                else:
                    rep.add(OK if found else FAIL, f"« {srv} » actif : {'trouvable par la recherche' if found else 'INTROUVABLE'}")
        else:
            gone = [t for t in full if any(t.startswith(s + "_") for s in disabled)]
            leaked = [t for t in listed if t in gone]
            rep.add(OK if not leaked else FAIL, f"recherche inactive : {len(listed)} outils listes" +
                    (f", FUITE d'outils retires : {leaked[:3]}" if leaked else ""))
        # 4. outils retires : appel refuse
        for pat in policy.get("disable_tools", []):
            hit = [t for t in full if fnmatch.fnmatchcase(t, pat) or any(fnmatch.fnmatchcase(t[len(s) + 1:], pat) for s in prefixes if t.startswith(s + "_"))]
            if hit:
                try:
                    r = await c.call_tool(hit[0], {})
                    blocked = False
                except Exception:
                    blocked = True
                rep.add(OK if blocked else FAIL, f"outil retire « {hit[0]} » : appel {'refuse' if blocked else 'POSSIBLE'}")

    # 4b. profils clients (mode auto) : chaque client nomme recoit le mode prevu
    prof = policy.get("client_profiles") if isinstance(policy.get("client_profiles"), dict) else {}
    if str(policy.get("tool_search", "")).lower() == "auto":
        for client, want in prof.items():
            if client == "default":
                continue
            want = str(want).lower()
            async with await _session(EXPOSURE, None, client) as c:
                names = [t.name for t in await c.list_tools()]
            searching = "browse_tools" in names
            expect_search = want in ("browse", "on")
            rep.add(OK if searching == expect_search else FAIL,
                    f"profil « {client} » -> {want} : {len(names)} outils listes"
                    + ("" if searching == expect_search else f" (attendu {'recherche' if expect_search else 'catalogue'})"))

    # 5. garde d'approbation : sans affichage, un serveur "ask" doit REFUSER (aucune action reelle)
    ask = [s for s in policy.get("ask_servers", []) if s in prefixes and s not in disabled]
    if ask:
        probe = next((t for t in prefixes[ask[0]] if any(k in t for k in ("list", "test", "get"))), None)
        if probe:
            async with await _session(EXPOSURE, {"DISPLAY": "", "WAYLAND_DISPLAY": ""}) as c:
                try:
                    if mode in SEARCHING:
                        r = await c.call_tool("call_tool", {"name": probe, "arguments": {}})
                    else:
                        r = await c.call_tool(probe, {})
                    ok = bool(r.is_error)
                    txt = str(r.content)
                except Exception as e:
                    ok, txt = True, str(e)
            guard = "Approbation requise" in txt or "refus" in txt.lower()
            rep.add(OK if ok and guard else FAIL, f"garde « ask » sur « {ask[0]} » : {'appel refuse sans boite' if ok and guard else 'NON GARDE : ' + txt[:80]}")
        else:
            rep.add(WARN, f"garde « ask » de « {ask[0]} » non testable (aucun outil de lecture identifie)")


def run_check(quick=False) -> bool:
    print("CONTROLE de la politique d'exposition")
    rep = Report()
    policy = check_file(rep)
    if not rep.failed:
        client_overrides(rep)
        try:
            asyncio.run(check_runtime(rep, policy, quick))
        except Exception as e:
            rep.add(FAIL, f"controle interrompu : {type(e).__name__}: {e}")
    print("RESULTAT : " + ("ECHEC" if rep.failed else "tout est OK") +
          f" ({sum(l == OK for l, _ in rep.rows)} OK, {sum(l == WARN for l, _ in rep.rows)} avertissements, {sum(l == FAIL for l, _ in rep.rows)} echecs)")
    return not rep.failed


# --- commandes ------------------------------------------------------------------------------
def apply(mutator, no_check=False, quick=True) -> int:
    before = EXPOSURE.read_text() if EXPOSURE.is_file() else None
    if before is not None:
        BACKUP.write_text(before)
    data = load()
    mutator(data)
    save(data)
    print("politique mise a jour (sauvegarde : exposure.json.bak)")
    if no_check:
        return 0
    if run_check(quick=quick):
        print("Prise en compte : a chaud au prochain tools/list du client ; reconnecter le client (/mcp) s'il garde la liste en cache.")
        return 0
    if before is None:
        EXPOSURE.unlink(missing_ok=True)
    else:
        EXPOSURE.write_text(before)
    print("ECHEC du controle : ancienne politique RESTAUREE.")
    return 1


def cmd_status():
    data = load()
    mode = str(data.get("tool_search") or "off").lower()
    print(f"Politique : {EXPOSURE}" + ("  [EN PAUSE : exposure.json.paused existe]" if PAUSED.is_file() else ""))
    if mode == "auto":
        prof = data.get("client_profiles") if isinstance(data.get("client_profiles"), dict) else {}
        print(f"  recherche d'outils : AUTO selon le client {prof or '{}'} ; seuil de catalogue {data.get('auto_min_tokens', 8000)} tokens")
    else:
        print(f"  recherche d'outils : {'ACTIVE (' + mode + ')' if mode == 'browse' else 'inactive (catalogue complet)'}")
    for key, label in (("disable_servers", "serveurs retires"), ("ask_servers", "serveurs en ask"), ("disable_tools", "outils retires"),
                       ("ask_tools", "outils en ask"), ("always_visible", "toujours visibles")):
        print(f"  {label:20}: {data.get(key) or '-'}")
    rep = Report()
    client_overrides(rep)


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--no-check", action="store_true", help="ne controle pas apres une modification")
    sub = ap.add_subparsers(dest="cmd", required=True)
    sub.add_parser("status")
    sub.add_parser("on")
    sub.add_parser("off")
    sub.add_parser("auto")
    sub.add_parser("clients")
    sub.add_parser("pause")
    sub.add_parser("resume")
    c = sub.add_parser("check")
    c.add_argument("--quick", action="store_true", help="sans les controles les plus longs")
    s = sub.add_parser("server")
    s.add_argument("name")
    s.add_argument("mode", choices=("on", "off", "ask"))
    t = sub.add_parser("tool")
    t.add_argument("pattern")
    t.add_argument("mode", choices=("on", "off", "ask"))
    a = ap.parse_args()

    if a.cmd == "status":
        cmd_status()
        return 0
    if a.cmd == "check":
        return 0 if run_check(quick=a.quick) else 1
    if a.cmd == "pause":
        if PAUSED.is_file():
            print("deja en pause")
            return 0
        if EXPOSURE.is_file():
            shutil.move(str(EXPOSURE), str(PAUSED))
        print("politique en pause : tout est expose, rien n'est en ask (reprendre : resume)")
        return 0
    if a.cmd == "clients":
        log = HERE / "usage.log.jsonl"
        seen = {}
        if log.is_file():
            for line in log.read_text(encoding="utf-8").splitlines():
                try:
                    e = json.loads(line)
                except ValueError:
                    continue
                if e.get("kind") == "client":
                    seen[(e["client"], e["mode"], e["tools"])] = e["t"]
        if not seen:
            print("aucun client enregistre (ouvrir un client, lister les outils, relancer)")
            return 0
        print(f"{'client (clientInfo.name)':32}{'mode recu':12}{'outils':>8}  dernier contact")
        for (c, m, n), t in sorted(seen.items(), key=lambda kv: kv[1]):
            print(f"{c:32}{m:12}{n:>8}  {t}")
        return 0
    if a.cmd == "resume":
        if not PAUSED.is_file():
            print("pas en pause")
            return 0
        shutil.move(str(PAUSED), str(EXPOSURE))
        return 0 if run_check(quick=True) else 1
    if a.cmd == "on":
        return apply(lambda d: d.__setitem__("tool_search", "browse"), a.no_check, quick=False)
    if a.cmd == "auto":
        def _auto(d):
            d["tool_search"] = "auto"
            d.setdefault("client_profiles", {"claude-code": "off", "default": "browse"})
            d.setdefault("auto_min_tokens", 8000)
        return apply(_auto, a.no_check, quick=False)
    if a.cmd == "off":
        return apply(lambda d: d.__setitem__("tool_search", "off"), a.no_check)
    if a.cmd == "server":
        return apply(lambda d: set_server(d, a.name, a.mode), a.no_check)
    if a.cmd == "tool":
        return apply(lambda d: set_tool(d, a.pattern, a.mode), a.no_check)


if __name__ == "__main__":
    sys.exit(main())
