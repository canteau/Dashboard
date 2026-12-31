"""Client mail générique (IMAP ou POP3 + SMTP), pour la tuile « Client mail ».

- Comptes UNIQUEMENT dans le coffre chiffré (clé `mailacct:<id>` : mot de passe, identifiant, serveur et résumé dans les zones lisibles de la tuile Coffre ; le reste du compte en données internes) : aucun
  fichier du projet. Coffre verrouillé = comptes inaccessibles (erreur 401). Les listes renvoyées au front n'ont jamais le mot de passe.
- IMAP : tout reste sur le serveur (dossiers, lu/non lu, déplacer, supprimer). Rien n'est rapatrié.
- POP3 : `download` = false → lecture directe sur le serveur, rien n'est copié ; `download` = true → « Relever »
  copie les nouveaux messages dans `data/mail/<compte>/` (.eml) puis les supprime du serveur.
"""
import base64
import email
import email.policy
import email.utils
import imaplib
import json
import poplib
import re
import smtplib
import ssl
import threading
import uuid
from email.message import EmailMessage
from email.header import decode_header, make_header
from pathlib import Path

DATA = Path(__file__).parent / "data"
STORE = DATA / "mail"
TIMEOUT = 20
FIELDS = ("name", "email", "protocol", "in_host", "in_port", "in_ssl", "smtp_host", "smtp_port", "smtp_security",
          "username", "password", "download")
_lock = threading.RLock()


class MailError(Exception):
    def __init__(self, msg: str, status: int = 400):
        super().__init__(msg)
        self.status = status


# ---------- comptes ----------

def _ids() -> list[str]:
    import mcp_runtime
    return [i.split(":", 1)[1] for i in mcp_runtime.ids("mailacct:")]


def _load() -> list[dict]:
    """Comptes complets (serveurs, adresse, identifiant, mot de passe) : ils n'existent que dans le coffre chiffré."""
    from vault import vault
    ids = _ids()
    if not ids:
        return []
    if not vault.is_unlocked():
        raise MailError("coffre verrouillé : déverrouille-le pour utiliser les comptes mail", 401)
    out = []
    with _lock:
        for i in ids:
            e = vault.secret_entry(f"mailacct:{i}")
            if not e:
                continue
            if e.get("data"):
                out.append({**e["data"], "username": e.get("username", ""), "password": e.get("password", ""), "id": i})
                continue
            try:  # ancien format : compte entier en JSON dans la zone « mot de passe »
                a = json.loads(e.get("password") or "")
                if not isinstance(a, dict):
                    continue
            except ValueError:
                continue
            a["id"] = i
            out.append(a)
            _put(a)  # convertit seulement ce compte ; jamais de suppression d'un autre
    return out


def _put(a: dict) -> None:
    """Écrit un compte dans le coffre : mot de passe et identifiant dans leurs zones, résumé lisible, reste en données internes."""
    import mcp_runtime
    proto = str(a.get("protocol") or "imap").upper()
    port = f":{a['in_port']}" if a.get("in_port") else ""
    smtp = f" · SMTP {a['smtp_host']}:{a.get('smtp_port', '')} ({a.get('smtp_security', '')})" if a.get("smtp_host") else ""
    data = {k: v for k, v in a.items() if k not in ("id", "password", "username")}  # zones lisibles ci-dessous : identifiant et mot de passe
    mcp_runtime.put(f"mailacct:{a['id']}", a.get("password") or "", data=data,
                    label=f"Mail · {a.get('name') or a.get('email') or a['id']}", url=f"{proto} {a.get('in_host', '')}{port}",
                    username=a.get("username") or a.get("email") or "",
                    note=f"Adresse : {a.get('email', '')}{smtp}{' · SSL' if a.get('in_ssl') else ''}")


def _save(accounts: list[dict]) -> None:
    import mcp_runtime
    from vault import vault
    if not vault.is_unlocked():
        raise MailError("coffre verrouillé : déverrouille-le pour enregistrer un compte mail", 401)
    keep = {a["id"] for a in accounts}
    for a in accounts:
        _put(a)
    for old in _ids():
        if old not in keep:
            mcp_runtime.delete(f"mailacct:{old}")


def _public(a: dict) -> dict:
    return {k: v for k, v in a.items() if k != "password"} | {"has_password": bool(a.get("password"))}


def _get(account_id: str) -> dict:
    for a in _load():
        if a["id"] == account_id:
            return a
    raise MailError("compte inconnu", 404)


def _clean(d: dict) -> dict:
    a = {k: d.get(k) for k in FIELDS}
    a["protocol"] = "pop3" if a["protocol"] == "pop3" else "imap"
    for k in ("name", "email", "in_host", "smtp_host", "username"):
        a[k] = str(a[k] or "").strip()
    if not (a["in_host"] and a["smtp_host"] and a["email"]):
        raise MailError("adresse, serveur entrant et serveur SMTP obligatoires")
    a["username"] = a["username"] or a["email"]
    a["name"] = a["name"] or a["email"]
    a["in_ssl"] = a["in_ssl"] is not False
    default = {("imap", True): 993, ("imap", False): 143, ("pop3", True): 995, ("pop3", False): 110}[(a["protocol"], a["in_ssl"])]
    a["in_port"] = int(a["in_port"] or default)
    a["smtp_security"] = a["smtp_security"] if a["smtp_security"] in ("ssl", "starttls", "none") else "starttls"
    a["smtp_port"] = int(a["smtp_port"] or {"ssl": 465, "starttls": 587, "none": 25}[a["smtp_security"]])
    a["download"] = bool(a["download"]) and a["protocol"] == "pop3"
    a["password"] = str(a["password"] or "")
    return a


def list_accounts() -> list[dict]:
    return [_public(a) for a in _load()]


def _require_unsealed() -> None:
    from vault import vault
    if not vault.is_unlocked():  # avant tout test réseau : inutile d'essayer ce qu'on ne pourra pas enregistrer
        raise MailError("toute écriture dans le coffre n'est possible que s'il est descellé", 401)


def add_account(d: dict) -> dict:
    _require_unsealed()
    a = _clean(d)
    test(a)  # connexion réelle avant d'enregistrer : erreur claire si hôte/identifiants faux
    a["id"] = uuid.uuid4().hex[:10]
    with _lock:
        _save(_load() + [a])
    return _public(a)


def update_account(account_id: str, d: dict) -> dict:
    _require_unsealed()
    old = _get(account_id)
    merged = {**old, **d}
    if not d.get("password"):
        merged["password"] = old["password"]  # champ vide = conserver
    a = _clean(merged)
    test(a)
    a["id"] = account_id
    with _lock:
        _save([a if x["id"] == account_id else x for x in _load()])
    return _public(a)


def remove_account(account_id: str) -> None:
    with _lock:
        _save([a for a in _load() if a["id"] != account_id])
    d = STORE / account_id
    if d.is_dir():
        for p in d.rglob("*"):
            if p.is_file():
                p.unlink()


# ---------- connexions ----------

def _ctx() -> ssl.SSLContext:
    return ssl.create_default_context()


def _imap(a: dict) -> imaplib.IMAP4:
    try:
        c = imaplib.IMAP4_SSL(a["in_host"], a["in_port"], ssl_context=_ctx(), timeout=TIMEOUT) if a["in_ssl"] \
            else imaplib.IMAP4(a["in_host"], a["in_port"], timeout=TIMEOUT)
        c.login(a["username"], a["password"])
        return c
    except (imaplib.IMAP4.error, OSError) as e:
        raise MailError(f"IMAP : {e}", 502)


def _pop(a: dict) -> poplib.POP3:
    try:
        c = poplib.POP3_SSL(a["in_host"], a["in_port"], timeout=TIMEOUT, context=_ctx()) if a["in_ssl"] \
            else poplib.POP3(a["in_host"], a["in_port"], timeout=TIMEOUT)
        c.user(a["username"])
        c.pass_(a["password"])
        return c
    except (poplib.error_proto, OSError) as e:
        raise MailError(f"POP3 : {e}", 502)


def _smtp(a: dict) -> smtplib.SMTP:
    try:
        if a["smtp_security"] == "ssl":
            c = smtplib.SMTP_SSL(a["smtp_host"], a["smtp_port"], timeout=TIMEOUT, context=_ctx())
        else:
            c = smtplib.SMTP(a["smtp_host"], a["smtp_port"], timeout=TIMEOUT)
            c.ehlo()
            if a["smtp_security"] == "starttls":
                c.starttls(context=_ctx())
                c.ehlo()
        if a["password"]:
            c.login(a["username"], a["password"])
        return c
    except (smtplib.SMTPException, OSError) as e:
        raise MailError(f"SMTP : {e}", 502)


def test(a: dict) -> None:
    if a["protocol"] == "imap":
        _imap(a).logout()
    else:
        _pop(a).quit()
    _smtp(a).quit()


# ---------- lecture ----------

def _dec(v) -> str:
    try:
        return str(make_header(decode_header(str(v or ""))))
    except Exception:
        return str(v or "")


def _addr(v) -> str:
    return ", ".join(f"{_dec(n)} <{m}>" if n else m for n, m in email.utils.getaddresses([_dec(v)]))


def _summary(msg, uid: str, seen: bool, flagged: bool = False) -> dict:
    name, mail = email.utils.parseaddr(_dec(msg.get("From")))
    try:
        date = email.utils.parsedate_to_datetime(msg.get("Date")).isoformat()
    except Exception:
        date = ""
    return {"uid": uid, "from": name or mail, "from_addr": mail, "subject": _dec(msg.get("Subject")) or "(sans objet)",
            "date": date, "seen": seen, "flagged": flagged}


MAX_HTML = 2_000_000    # au-delà, seul le texte est affiché
MAX_INLINE = 5_000_000  # total des images intégrées recopiées dans la page
INLINE_TYPES = ("image/png", "image/jpeg", "image/gif", "image/webp", "image/bmp")


def _inline_images(html: str, images: dict) -> str:
    """Remplace « cid:… » par l'image elle-même : aucune connexion n'est nécessaire pour l'afficher."""
    used = 0
    for cid, (ctype, data) in images.items():
        ref = f"cid:{cid}"
        if ref not in html or used + len(data) > MAX_INLINE:
            continue
        used += len(data)
        uri = f"data:{ctype};base64,{base64.b64encode(data).decode()}"
        html = re.sub(re.escape(ref) + r"(?=[\s\"'>)&]|$)", lambda _m: uri, html)
    return html


def _body(msg) -> dict:
    text, html, atts, images = "", "", [], {}
    for part in msg.walk():
        if part.is_multipart():
            continue
        ctype, fn = part.get_content_type(), part.get_filename()
        cid = str(part.get("Content-ID") or "").strip().strip("<>")
        if cid and ctype in INLINE_TYPES:
            images[cid] = (ctype, part.get_payload(decode=True) or b"")
        if fn or part.get_content_disposition() == "attachment":
            atts.append({"name": _dec(fn) or "pièce jointe", "type": ctype, "size": len(part.get_payload(decode=True) or b"")})
        elif ctype == "text/plain" and not text:
            text = part.get_content()
        elif ctype == "text/html" and not html:
            html = part.get_content()
    if not text and html:  # pas de version texte : on la dérive (lecture « texte seul », réponse, impression)
        text = re.sub(r"<(script|style).*?</\1>", "", html, flags=re.S | re.I)
        text = re.sub(r"<br\s*/?>|</p>|</div>|</tr>", "\n", text, flags=re.I)
        text = re.sub(r"<[^>]+>", "", text)
        import html as h
        text = re.sub(r"\n{3,}", "\n\n", h.unescape(text)).strip()
    shown = "" if len(html) > MAX_HTML else _inline_images(html, images)
    return {"text": text, "html": shown, "attachments": atts}


def _full(msg, uid: str, seen: bool, flagged: bool = False) -> dict:
    return _summary(msg, uid, seen, flagged) | {"to": _addr(msg.get("To")), "cc": _addr(msg.get("Cc")),
                                                 "message_id": msg.get("Message-ID", ""), **_body(msg)}


def _parse(raw: bytes):
    return email.message_from_bytes(raw, policy=email.policy.default)


def _q(folder: str) -> str:
    return '"' + folder.replace("\\", "\\\\").replace('"', '\\"') + '"'


def folders(account_id: str) -> list[dict]:
    a = _get(account_id)
    if a["protocol"] == "pop3":
        return [{"name": "INBOX", "label": "Boîte de réception"}]
    c = _imap(a)
    try:
        _, data = c.list()
        out = []
        for line in data or []:
            s = line.decode("ascii", "replace") if isinstance(line, bytes) else str(line)
            m = re.match(r'\((?P<fl>[^)]*)\) "?(?P<sep>[^" ]*)"? (?P<n>.+)$', s)
            if not m or "\\Noselect" in m["fl"]:
                continue
            raw = m["n"].strip().strip('"')
            out.append({"name": raw, "label": _imap_utf7(raw), "special": _special(m["fl"], raw)})
        out.sort(key=lambda f: (f["name"].upper() != "INBOX", f["label"].lower()))
        return out
    finally:
        _quit(c)


def _imap_utf7(s: str) -> str:
    def dec(m):
        b = m.group(1)
        if not b:
            return "&"
        b = b.replace(",", "/")
        b += "=" * (-len(b) % 4)
        import base64
        return base64.b64decode(b).decode("utf-16-be", "ignore")
    return re.sub(r"&([^-]*)-", dec, s)


def _special(flags: str, name: str) -> str:
    f, n = flags.lower(), name.lower()
    for key, words in (("trash", ("\\trash", "trash", "corbeille", "deleted")), ("sent", ("\\sent", "sent", "envoy")),
                       ("drafts", ("\\drafts", "draft", "brouillon")), ("junk", ("\\junk", "spam", "junk", "indésirable"))):
        if any(w in f or w in n for w in words):
            return key
    return ""


def _quit(c) -> None:
    try:
        c.logout() if isinstance(c, imaplib.IMAP4) else c.quit()
    except Exception:
        pass


def _local_dir(a: dict) -> Path:
    d = STORE / a["id"]
    d.mkdir(parents=True, exist_ok=True)
    return d


def _local_msgs(a: dict) -> list[tuple[str, Path]]:
    return sorted(((p.stem, p) for p in _local_dir(a).glob("*.eml")), key=lambda t: t[1].stat().st_mtime, reverse=True)


def messages(account_id: str, folder: str = "INBOX", offset: int = 0, limit: int = 30, query: str = "") -> dict:
    a = _get(account_id)
    limit = max(1, min(int(limit), 100))
    offset = max(0, int(offset))
    q = query.strip().lower()
    if a["protocol"] == "pop3":
        if a["download"]:
            items = []
            for uid, p in _local_msgs(a):
                s = _summary(_parse(p.read_bytes()), uid, p.with_suffix(".seen").exists())
                if not q or q in f"{s['from']} {s['from_addr']} {s['subject']}".lower():
                    items.append(s)
            return {"total": len(items), "messages": items[offset:offset + limit]}
        c = _pop(a)
        try:
            n = len(c.list()[1])
            ids = list(range(n, 0, -1))
            uidl = {int(l.split()[0]): l.split()[1].decode() for l in c.uidl()[1]}
            items = []
            for i in ids[offset:offset + limit] if not q else ids[:200]:
                hdr = _parse(b"\r\n".join(c.top(i, 0)[1]))
                s = _summary(hdr, uidl.get(i, str(i)), False)
                if not q or q in f"{s['from']} {s['from_addr']} {s['subject']}".lower():
                    items.append(s)
            return {"total": n if not q else len(items), "messages": items if not q else items[offset:offset + limit]}
        finally:
            _quit(c)
    c = _imap(a)
    try:
        if c.select(_q(folder), readonly=True)[0] != "OK":
            raise MailError("dossier introuvable", 404)
        crit = ["TEXT", _q(query.strip())] if q else ["ALL"]
        _, d = c.uid("SEARCH", None, *crit)
        uids = d[0].split()[::-1]
        page = uids[offset:offset + limit]
        items = []
        if page:
            _, data = c.uid("FETCH", b",".join(page).decode(), "(FLAGS BODY.PEEK[HEADER.FIELDS (FROM SUBJECT DATE)])")
            by = {}
            for item in data:
                if isinstance(item, tuple):
                    meta = item[0].decode()
                    uid = re.search(r"UID (\d+)", meta)[1]
                    by[uid] = (_parse(item[1]), "\\Seen" in meta, "\\Flagged" in meta)
            items = [_summary(*by[u.decode()][:1], u.decode(), *by[u.decode()][1:]) for u in page if u.decode() in by]
        return {"total": len(uids), "messages": items}
    finally:
        _quit(c)


def get_message(account_id: str, folder: str, uid: str) -> dict:
    a = _get(account_id)
    uid = str(uid)
    if a["protocol"] == "pop3":
        if a["download"]:
            p = _local_dir(a) / f"{_safe(uid)}.eml"
            if not p.exists():
                raise MailError("message introuvable", 404)
            p.with_suffix(".seen").touch()
            return _full(_parse(p.read_bytes()), uid, True)
        c = _pop(a)
        try:
            i = _pop_index(c, uid)
            return _full(_parse(b"\r\n".join(c.retr(i)[1])), uid, True)
        finally:
            _quit(c)
    c = _imap(a)
    try:
        c.select(_q(folder))  # lecture/écriture : l'ouverture marque le message comme lu
        _, data = c.uid("FETCH", uid, "(FLAGS BODY[])")
        for item in data:
            if isinstance(item, tuple):
                return _full(_parse(item[1]), uid, True, "\\Flagged" in item[0].decode())
        raise MailError("message introuvable", 404)
    finally:
        _quit(c)


def _safe(uid: str) -> str:
    return re.sub(r"[^A-Za-z0-9._-]", "_", uid)[:120]


def _pop_index(c, uid: str) -> int:
    for l in c.uidl()[1]:
        n, u = l.decode().split()[:2]
        if u == uid:
            return int(n)
    raise MailError("message introuvable sur le serveur", 404)


# ---------- actions ----------

def delete(account_id: str, folder: str, uid: str) -> None:
    """IMAP : déplace vers la corbeille si elle existe, sinon supprime. Dans la corbeille : suppression définitive."""
    a = _get(account_id)
    uid = str(uid)
    if a["protocol"] == "pop3":
        if a["download"]:
            for ext in (".eml", ".seen"):
                (_local_dir(a) / f"{_safe(uid)}{ext}").unlink(missing_ok=True)
            return
        c = _pop(a)
        try:
            c.dele(_pop_index(c, uid))
        finally:
            _quit(c)  # le QUIT valide les suppressions
        return
    trash = next((f["name"] for f in folders(account_id) if f.get("special") == "trash"), None)
    c = _imap(a)
    try:
        c.select(_q(folder))
        if trash and trash != folder:
            if c.uid("COPY", uid, _q(trash))[0] == "OK":
                c.uid("STORE", uid, "+FLAGS", "(\\Deleted)")
                c.expunge()
                return
        c.uid("STORE", uid, "+FLAGS", "(\\Deleted)")
        c.expunge()
    finally:
        _quit(c)


def set_flag(account_id: str, folder: str, uid: str, flag: str, on: bool) -> None:
    a = _get(account_id)
    if a["protocol"] == "pop3":
        if a["download"] and flag == "seen":
            s = (_local_dir(a) / f"{_safe(str(uid))}.seen")
            s.touch() if on else s.unlink(missing_ok=True)
        return
    name = {"seen": "\\Seen", "flagged": "\\Flagged"}.get(flag)
    if not name:
        raise MailError("drapeau inconnu")
    c = _imap(a)
    try:
        c.select(_q(folder))
        c.uid("STORE", str(uid), "+FLAGS" if on else "-FLAGS", f"({name})")
    finally:
        _quit(c)


def move(account_id: str, folder: str, uid: str, to: str) -> None:
    a = _get(account_id)
    if a["protocol"] != "imap":
        raise MailError("déplacer : IMAP uniquement")
    c = _imap(a)
    try:
        c.select(_q(folder))
        if c.uid("COPY", str(uid), _q(to))[0] != "OK":
            raise MailError("dossier de destination refusé")
        c.uid("STORE", str(uid), "+FLAGS", "(\\Deleted)")
        c.expunge()
    finally:
        _quit(c)


def sync(account_id: str) -> dict:
    """POP3 avec rapatriement : copie en local les nouveaux messages puis les supprime du serveur."""
    a = _get(account_id)
    if a["protocol"] != "pop3" or not a["download"]:
        raise MailError("relève : POP3 avec rapatriement uniquement")
    c = _pop(a)
    got = 0
    try:
        for l in c.uidl()[1]:
            n, uid = l.decode().split()[:2]
            raw = b"\r\n".join(c.retr(int(n))[1])
            (_local_dir(a) / f"{_safe(uid)}.eml").write_bytes(raw)
            c.dele(int(n))
            got += 1
    finally:
        _quit(c)
    return {"retrieved": got}


MAX_SEND_HTML = 8_000_000
_DATA_IMG = re.compile(r'src="data:(image/(?:png|jpeg|gif|webp|bmp));base64,([A-Za-z0-9+/=\s]+)"')


def _build(a: dict, to: list, cc: list, d: dict) -> EmailMessage:
    """Le message à envoyer : texte, et version HTML si la rédaction est mise en forme (images intégrées jointes en « cid »)."""
    html = str(d.get("html") or "")
    if len(html) > MAX_SEND_HTML:
        raise MailError("message trop volumineux : retirez le message d'origine joint")
    m = EmailMessage()
    m["From"] = email.utils.formataddr((a["name"] if a["name"] != a["email"] else "", a["email"]))
    m["To"] = ", ".join(to)
    if cc:
        m["Cc"] = ", ".join(cc)
    m["Subject"] = str(d.get("subject", ""))
    m["Date"] = email.utils.formatdate(localtime=True)
    m["Message-ID"] = email.utils.make_msgid(domain=a["email"].split("@")[-1])
    if d.get("in_reply_to"):
        m["In-Reply-To"] = m["References"] = str(d["in_reply_to"])
    m.set_content(str(d.get("body", "")))
    if not html:
        return m
    images = []

    def _cid(match):
        cid = email.utils.make_msgid()[1:-1]
        images.append((cid, match[1].split("/")[1], base64.b64decode(match[2])))
        return f'src="cid:{cid}"'

    m.add_alternative(_DATA_IMG.sub(_cid, html), subtype="html")
    part = m.get_payload()[1]
    for cid, sub, data in images:
        part.add_related(data, "image", sub, cid=f"<{cid}>")
    return m


def send(account_id: str, d: dict) -> None:
    a = _get(account_id)
    to = [x for _, x in email.utils.getaddresses([d.get("to", "")]) if x]
    cc = [x for _, x in email.utils.getaddresses([d.get("cc", "")]) if x]
    bcc = [x for _, x in email.utils.getaddresses([d.get("bcc", "")]) if x]
    if not to:
        raise MailError("destinataire manquant")
    m = _build(a, to, cc, d)
    c = _smtp(a)
    try:
        c.send_message(m, from_addr=a["email"], to_addrs=to + cc + bcc)
    except (smtplib.SMTPException, OSError) as e:
        raise MailError(f"SMTP : {e}", 502)
    finally:
        _quit(c)
    if a["protocol"] == "imap":  # copie dans « Envoyés » (au mieux : l'envoi a réussi quoi qu'il arrive)
        try:
            sent = next((f["name"] for f in folders(account_id) if f.get("special") == "sent"), None)
            if sent:
                ic = _imap(a)
                try:
                    ic.append(_q(sent), "\\Seen", None, m.as_bytes())
                finally:
                    _quit(ic)
        except Exception:
            pass
