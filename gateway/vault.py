"""Coffre de secrets : chiffré au repos (AES-256-GCM), clé dérivée du mot de passe maître (scrypt).

- Fichier `data/vault.enc` (droits 600) : seul du JSON chiffré + sel + nonce, aucune donnée en clair.
- La clé n'existe qu'en mémoire du processus, effacée au verrouillage ou après `IDLE_LOCK` s sans usage.
- Les listes ne contiennent jamais les mots de passe : il faut demander l'entrée par id (`get`).
"""
import base64
import json
import logging
import os
import threading
import time
import uuid
from pathlib import Path

from cryptography.exceptions import InvalidTag
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from cryptography.hazmat.primitives.kdf.scrypt import Scrypt

log = logging.getLogger(__name__)

FILE = Path(__file__).parent / "data" / "vault.enc"
IDLE_LOCK = 300  # verrouillage automatique après 5 min d'inactivité
SYS_CAT = "__dashboard"  # secrets techniques du Dashboard (MCP, mail, LLM) : listés en lecture/modification du mot de passe seulement (pas de suppression)
FIELDS = ("name", "url", "username", "password", "totp", "note", "category")
KDF = {"n": 2**15, "r": 8, "p": 1}


class VaultError(Exception):
    def __init__(self, msg: str, status: int = 400):
        super().__init__(msg)
        self.status = status


def _b64(b: bytes) -> str:
    return base64.b64encode(b).decode()


def _derive(password: str, salt: bytes) -> bytes:
    return Scrypt(salt=salt, length=32, **KDF).derive(password.encode())


class Vault:
    def __init__(self):
        self._lock = threading.RLock()
        self._key: bytes | None = None
        self._salt: bytes = b""
        self._entries: list[dict] = []
        self._touched = 0.0
        self._failures = 0
        self._expiring = False
        self.on_lock: list = []  # rappels exécutés juste avant l'effacement de la clé (clé encore disponible)
        self.on_unlock: list = []

    # --- état ---
    def _expire(self):
        """Inactivité : verrouillage dans un thread à part (les rappels ne doivent pas tourner sous le verrou du coffre)."""
        if self._key and not self._expiring and time.time() - self._touched > IDLE_LOCK:
            self._expiring = True
            threading.Thread(target=self._auto_lock, daemon=True, name="vault-idle-lock").start()

    def _auto_lock(self):
        try:
            self.lock()
        finally:
            self._expiring = False

    def status(self) -> dict:
        with self._lock:
            self._expire()
            return {"exists": FILE.is_file(), "unlocked": self._key is not None, "idle_lock": IDLE_LOCK}

    def _require(self):
        self._expire()
        if self._key is None:
            raise VaultError("coffre verrouillé", 401)
        self._touched = time.time()

    # --- cycle de vie ---
    def setup(self, password: str):
        with self._lock:
            if FILE.is_file():
                raise VaultError("coffre déjà créé")
            if len(password) < 8:
                raise VaultError("mot de passe maître : 8 caractères minimum")
            self._salt = os.urandom(16)
            self._key = _derive(password, self._salt)
            self._entries = []
            self._touched = time.time()
            self._save()
        for cb in list(self.on_unlock):
            try:
                cb()
            except Exception:  # noqa: BLE001
                log.exception("rappel de déverrouillage en échec (migration des secrets à reprendre)")

    def unlock(self, password: str):
        with self._lock:
            if not FILE.is_file():
                raise VaultError("coffre inexistant", 404)
            if self._failures:
                time.sleep(min(2 ** self._failures, 30))  # frein à la force brute
            doc = json.loads(FILE.read_text(encoding="utf-8"))
            salt = base64.b64decode(doc["salt"])
            key = _derive(password, salt)
            try:
                plain = AESGCM(key).decrypt(base64.b64decode(doc["nonce"]), base64.b64decode(doc["data"]), b"dashboard-vault-v1")
            except InvalidTag:
                self._failures += 1
                raise VaultError("mot de passe maître incorrect", 403)
            self._failures = 0
            self._salt, self._key = salt, key
            self._entries = json.loads(plain)
            self._touched = time.time()
        for cb in list(self.on_unlock):
            try:
                cb()
            except Exception:  # noqa: BLE001
                log.exception("rappel de déverrouillage en échec (migration des secrets à reprendre)")

    def is_unlocked(self) -> bool:
        with self._lock:
            self._expire()
            return self._key is not None

    def lock(self):
        # rappels hors du verrou du coffre (ils prennent leur propre verrou puis lisent le coffre : sinon interblocage possible)
        if self._key is not None:
            for cb in list(self.on_lock):
                try:
                    cb()
                except Exception:  # noqa: BLE001 - un rappel défaillant ne doit jamais empêcher le verrouillage
                    log.exception("rappel de verrouillage en échec")
        with self._lock:
            self._key = None
            self._entries = []

    def _save(self):
        nonce = os.urandom(12)  # nouveau nonce à chaque écriture
        data = AESGCM(self._key).encrypt(nonce, json.dumps(self._entries, ensure_ascii=False).encode(), b"dashboard-vault-v1")
        doc = {"version": 1, "kdf": "scrypt", "kdf_params": KDF, "salt": _b64(self._salt), "nonce": _b64(nonce), "data": _b64(data)}
        FILE.parent.mkdir(exist_ok=True)
        tmp = FILE.with_suffix(".tmp")
        fd = os.open(tmp, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
        with os.fdopen(fd, "w", encoding="utf-8") as f:
            f.write(json.dumps(doc))
        tmp.replace(FILE)
        os.chmod(FILE, 0o600)

    # --- entrées ---
    @staticmethod
    def _clean(d: dict) -> dict:
        out = {k: str(d.get(k) or "").strip()[:2000] if k != "password" else str(d.get(k) or "")[:2000] for k in FIELDS}
        if out["category"] == SYS_CAT:  # réservé aux secrets gérés par le Dashboard
            out["category"] = ""
        if not out["name"]:
            out["name"] = out["url"] or out["username"] or "(sans nom)"
        return out

    def list(self) -> list[dict]:
        with self._lock:
            self._require()
            return [{"id": e["id"], **{k: e[k] for k in ("name", "url", "username", "category")}, "updated": e.get("updated", 0),
                     "system": e.get("category") == SYS_CAT}
                    for e in sorted(self._entries, key=lambda e: e["name"].lower())]

    @staticmethod
    def _ekey(e: dict) -> str:
        return e.get("key") or e["name"]  # anciennes entrées techniques : le nom était la clé

    @staticmethod
    def _public(e: dict) -> dict:
        return {k: v for k, v in e.items() if k not in ("key", "data")}  # `data` : champs techniques jamais exposés à l'interface

    def _find(self, id: str) -> dict:
        self._require()
        for e in self._entries:
            if e["id"] == id:
                return e
        raise VaultError("secret introuvable", 404)

    def get(self, id: str) -> dict:
        with self._lock:
            return self._public(self._find(id))

    def add(self, d: dict) -> dict:
        with self._lock:
            self._require()
            e = {"id": uuid.uuid4().hex, **self._clean(d), "updated": int(time.time())}
            self._entries.append(e)
            self._save()
            return self._public(e)

    def update(self, id: str, d: dict) -> dict:
        with self._lock:
            e = self._find(id)
            if e.get("category") == SYS_CAT:  # secret technique : seul le mot de passe est modifiable
                e.update(password=str(d.get("password") or "")[:2000], updated=int(time.time()))
                self._save()
                return self._public(e)
            e.update(self._clean({**e, **d}), updated=int(time.time()))
            self._save()
            return self._public(e)

    # --- secrets techniques (clé -> valeur), réservés à la Gateway ---
    def secret_get(self, key: str) -> str | None:
        with self._lock:
            self._require()
            for e in self._entries:
                if e.get("category") == SYS_CAT and self._ekey(e) == key:
                    return e["password"]
            return None

    def secret_entry(self, key: str) -> dict | None:
        """Entrée technique complète (zones lisibles + `data` interne) ; réservé à la Gateway."""
        with self._lock:
            self._require()
            for e in self._entries:
                if e.get("category") == SYS_CAT and self._ekey(e) == key:
                    return dict(e)
            return None

    def secret_put(self, key: str, value: str, *, label: str = "", url: str = "", username: str = "", note: str = "", data: dict | None = None) -> None:
        """Crée/met à jour une entrée technique. `label`, `url`, `username`, `note` = zones lisibles dans la tuile Coffre ;
        `data` = champs internes (jamais exposés). La clé de recherche reste `key`."""
        with self._lock:
            self._require()
            meta = {"name": label or key, "url": url, "username": username, "note": note, "key": key, "data": data or {}}
            for e in self._entries:
                if e.get("category") == SYS_CAT and self._ekey(e) == key:
                    if e["password"] == value and all(e.get(k) == v for k, v in meta.items()):
                        return
                    e.update(password=value, updated=int(time.time()), **meta)
                    break
            else:
                self._entries.append({"id": uuid.uuid4().hex, "password": value, "category": SYS_CAT, "updated": int(time.time()), **meta})
            self._save()

    def secret_del(self, prefix: str) -> None:
        """Supprime le secret `prefix` et tous ceux qui commencent par `prefix` + « : »."""
        with self._lock:
            self._require()
            keep = [e for e in self._entries if not (e.get("category") == SYS_CAT and (self._ekey(e) == prefix or self._ekey(e).startswith(prefix + ":")))]
            if len(keep) != len(self._entries):
                self._entries = keep
                self._save()

    def remove(self, id: str):
        with self._lock:
            if self._find(id).get("category") == SYS_CAT:
                raise VaultError("secret géré par un MCP : retire le MCP ou réinitialise ses identifiants")
            self._entries = [e for e in self._entries if e["id"] != id]
            self._save()


vault = Vault()
