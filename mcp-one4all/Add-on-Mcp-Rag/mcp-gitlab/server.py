#!/usr/bin/env python3
"""Read-only GitLab REST API tools for the MCP One4All gateway."""

import json
import re
import os
import sys
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path
from typing import Any

from fastmcp import FastMCP

# Indications de cache ttlMs/cacheScope (spec MCP 2026-07-28), dossier cache .shared.
# Tolerant : si le MCP est utilise hors de ce depot, on emet simplement sans hint.
try:
    import sys as _sys
    from pathlib import Path as _Path
    _sys.path.insert(0, str(_Path(__file__).resolve().parents[1] / ".shared"))
    from mcp_compat import cache_kwargs, install_error_semantics
except ImportError:
    def cache_kwargs(*_a, **_k):
        return {}

    def install_error_semantics(_mcp):
        pass

# Popup d'identifiants partagee (dossier cache .shared, frere de ce MCP).
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / ".shared"))
from credential_popup import PopupUnavailable, is_auth_status, request_valid_config, request_valid_credentials  # noqa: E402

CONFIG_FILE = Path(__file__).with_name("config.json")
# Dashboard : config propre à une tuile (identifiants distincts) fournie dans un dossier temporaire par exécution
if os.environ.get("DASHBOARD_CONFIG_DIR") and (Path(os.environ["DASHBOARD_CONFIG_DIR"]) / "gitlab_config.json").exists():
    CONFIG_FILE = Path(os.environ["DASHBOARD_CONFIG_DIR"]) / "gitlab_config.json"
REQUEST_TIMEOUT = 30
MAX_PER_PAGE = 100

mcp = FastMCP("gitlab", **cache_kwargs())
install_error_semantics(mcp)  # echecs d\'outils -> isError (spec 2026-07-28)


_PLACEHOLDER = re.compile(r"^(VOTRE|YOUR)[_ -]|example\.com", re.I)


def _read_config() -> dict:
    try:
        config = json.loads(CONFIG_FILE.read_text(encoding="utf-8"))
    except FileNotFoundError:
        return {}
    except json.JSONDecodeError as exc:
        raise RuntimeError(f"GitLab config is invalid JSON: {exc}") from exc
    return config if isinstance(config, dict) else {}


def _config_complete(config: dict) -> bool:
    return all(str(config.get(k, "")).strip() and not _PLACEHOLDER.search(str(config.get(k, ""))) for k in ("url", "username", "token"))


def _write_config(config: dict) -> None:
    CONFIG_FILE.parent.mkdir(parents=True, exist_ok=True)
    tmp = CONFIG_FILE.with_name(CONFIG_FILE.name + ".tmp")
    tmp.write_text(json.dumps(config, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    try:
        os.chmod(tmp, 0o600)
    except OSError:
        pass  # Windows : droits POSIX sans effet
    os.replace(tmp, CONFIG_FILE)


def _api_base(url: str) -> str:
    url = url.strip().rstrip("/")
    return url if urllib.parse.urlsplit(url).path.rstrip("/").endswith("/api/v4") else url + "/api/v4"


def _bootstrap_config(existing: dict) -> bool:
    """Config absente ou incomplete : popup URL + identifiant + token. config.json n'est (re)cree QUE si GitLab repond 200."""
    def validate(v: dict) -> str | None:
        parsed = urllib.parse.urlsplit(v["url"].strip())
        if parsed.scheme not in ("http", "https") or not parsed.netloc:
            return "L'URL doit etre absolue (http:// ou https://)."
        try:
            data = _fetch(_api_base(v["url"]), v["token"], "user")  # HTTP 200 attendu
        except urllib.error.HTTPError as exc:
            return f"GitLab refuse ces identifiants (HTTP {exc.code})."
        except urllib.error.URLError as exc:
            return f"GitLab injoignable : {exc.reason}"
        if str(data.get("username", "")).casefold() != v["username"].casefold():
            return "Ce token n'appartient pas a cet identifiant."
        return None

    def save(v: dict) -> None:
        _write_config({"url": v["url"].strip().rstrip("/"), "username": v["username"], "token": v["token"]})

    def value(k: str) -> str:
        x = str(existing.get(k, ""))
        return "" if _PLACEHOLDER.search(x) else x

    try:
        return request_valid_config(
            title="GitLab - configuration",
            message="GitLab n'est pas configure. Saisir l'URL, l'identifiant et le token : la configuration n'est enregistree que si GitLab les accepte.",
            fields=[{"key": "url", "label": "URL GitLab", "value": value("url")},
                    {"key": "username", "label": "Identifiant", "value": value("username")},
                    {"key": "token", "label": "Token d'acces", "secret": True}],
            validate=validate, save=save) is not None
    except PopupUnavailable:
        return False


def _load_config() -> tuple[str, str, str]:
    config = _read_config()
    if not _config_complete(config):
        if _bootstrap_config(config):
            config = _read_config()
        elif not config:
            raise RuntimeError(f"GitLab non configure : saisir URL, identifiant et token dans la fenetre d'authentification (ou creer {CONFIG_FILE}).")

    url = str(config.get("url", "")).strip().rstrip("/")
    token = str(config.get("token", "")).strip()
    username = str(config.get("username", "")).strip()
    parsed = urllib.parse.urlsplit(url)
    if parsed.scheme not in ("http", "https") or not parsed.netloc:
        raise RuntimeError("GitLab config 'url' must be an absolute HTTP(S) URL.")
    if not token:
        raise RuntimeError("GitLab config 'token' is empty.")
    if not username:
        raise RuntimeError("GitLab config 'username' is empty.")

    return _api_base(url), token, username


def _fetch(api_base: str, token: str, path: str, params: dict[str, Any] | None = None) -> Any:
    query = urllib.parse.urlencode(params or {}, doseq=True)
    url = api_base + "/" + path.lstrip("/")
    if query:
        url += "?" + query

    request = urllib.request.Request(
        url,
        headers={
            "Accept": "application/json",
            "PRIVATE-TOKEN": token,
            "User-Agent": "mcp-one4all-gitlab",
        },
        method="GET",
    )
    with urllib.request.urlopen(request, timeout=REQUEST_TIMEOUT) as response:
        return json.loads(response.read().decode("utf-8"))


def _save_credentials(username: str, token: str) -> None:
    """Ecrit identifiant + token dans config.json (remplacement atomique, droits 600)."""
    config = json.loads(CONFIG_FILE.read_text(encoding="utf-8"))
    config["username"] = username
    config["token"] = token
    tmp = CONFIG_FILE.with_name(CONFIG_FILE.name + ".tmp")
    tmp.write_text(json.dumps(config, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    try:
        os.chmod(tmp, 0o600)
    except OSError:
        pass  # Windows : droits POSIX sans effet
    os.replace(tmp, CONFIG_FILE)


def _reauthenticate(status: int) -> bool:
    """Popup identifiant + token apres un refus. Enregistre seulement si GitLab les accepte."""
    api_base, _, username = _load_config()

    def validate(user: str, token: str) -> str | None:
        try:
            data = _fetch(api_base, token, "user")
        except urllib.error.HTTPError as exc:
            return f"GitLab refuse ces identifiants (HTTP {exc.code})."
        except urllib.error.URLError as exc:
            return f"GitLab injoignable : {exc.reason}"
        if str(data.get("username", "")).casefold() != user.casefold():
            return "Ce token n'appartient pas a cet identifiant."
        return None

    try:
        return request_valid_credentials(
            title="GitLab - authentification",
            message=f"GitLab a refuse l'acces (HTTP {status}). Saisir l'identifiant et le token a jour.",
            username=username,
            secret_label="Token d'acces",
            validate=validate,
            save=lambda user, token, _remember: _save_credentials(user, token),
        ) is not None
    except PopupUnavailable:
        return False


def _request(path: str, params: dict[str, Any] | None = None, _retried: bool = False) -> Any:
    api_base, token, _ = _load_config()
    try:
        return _fetch(api_base, token, path, params)
    except urllib.error.HTTPError as exc:
        if is_auth_status(exc.code) and not _retried and _reauthenticate(exc.code):
            return _request(path, params, _retried=True)
        body = exc.read().decode("utf-8", errors="replace")
        raise RuntimeError(
            f"GitLab API returned HTTP {exc.code} for {path}: {body[:1000]}"
        ) from exc
    except urllib.error.URLError as exc:
        raise RuntimeError(f"GitLab API connection failed for {path}: {exc.reason}") from exc
    except json.JSONDecodeError as exc:
        raise RuntimeError(f"GitLab API returned invalid JSON for {path}.") from exc


def _project_path(project: str) -> str:
    project = project.strip()
    if not project:
        raise ValueError("project must be a numeric ID or a namespace/project path.")
    return urllib.parse.quote(project, safe="")


def _pagination(per_page: int, page: int) -> dict[str, int]:
    if not 1 <= per_page <= MAX_PER_PAGE:
        raise ValueError(f"per_page must be between 1 and {MAX_PER_PAGE}.")
    if page < 1:
        raise ValueError("page must be at least 1.")
    return {"per_page": per_page, "page": page}


def _validate_state(state: str, allowed: set[str]) -> str:
    value = state.strip().lower()
    if value not in allowed:
        raise ValueError("state must be one of: " + ", ".join(sorted(allowed)) + ".")
    return value


@mcp.tool()
def test_connection() -> dict[str, Any]:
    """Check the token and ensure it belongs to the configured GitLab username."""
    _, _, configured_username = _load_config()
    user = _request("user")
    actual_username = str(user.get("username", ""))
    if actual_username.casefold() != configured_username.casefold():
        raise RuntimeError(
            "GitLab token identity mismatch: config username does not match /user."
        )
    return {
        "success": True,
        "username": actual_username,
        "name": user.get("name"),
        "web_url": user.get("web_url"),
    }


@mcp.tool()
def list_projects(search: str = "", membership: bool = True,
                  per_page: int = 20, page: int = 1) -> list[dict[str, Any]]:
    """List accessible GitLab projects, optionally filtering by project name."""
    params: dict[str, Any] = {
        **_pagination(per_page, page),
        "membership": str(membership).lower(),
        "simple": "true",
    }
    if search.strip():
        params["search"] = search.strip()
    return _request("projects", params)


@mcp.tool()
def get_project(project: str) -> dict[str, Any]:
    """Get a project by numeric ID or URL-encoded namespace/project path."""
    return _request(f"projects/{_project_path(project)}")


@mcp.tool()
def list_issues(project: str, state: str = "opened", per_page: int = 20,
                page: int = 1) -> list[dict[str, Any]]:
    """List issues in a project; state may be opened, closed, or all."""
    state = _validate_state(state, {"all", "closed", "opened"})
    params = {**_pagination(per_page, page), "state": state}
    return _request(f"projects/{_project_path(project)}/issues", params)


@mcp.tool()
def get_issue(project: str, issue_iid: int) -> dict[str, Any]:
    """Get a project issue by its IID (not the global issue ID)."""
    if issue_iid < 1:
        raise ValueError("issue_iid must be positive.")
    return _request(f"projects/{_project_path(project)}/issues/{issue_iid}")


@mcp.tool()
def list_merge_requests(project: str, state: str = "opened", per_page: int = 20,
                        page: int = 1) -> list[dict[str, Any]]:
    """List merge requests in a project; state may be opened, closed, merged, or all."""
    state = _validate_state(state, {"all", "closed", "merged", "opened"})
    params = {**_pagination(per_page, page), "state": state}
    return _request(f"projects/{_project_path(project)}/merge_requests", params)


@mcp.tool()
def get_merge_request(project: str, merge_request_iid: int) -> dict[str, Any]:
    """Get a project merge request by its IID."""
    if merge_request_iid < 1:
        raise ValueError("merge_request_iid must be positive.")
    return _request(
        f"projects/{_project_path(project)}/merge_requests/{merge_request_iid}"
    )


@mcp.tool()
def list_pipelines(project: str, ref: str = "", per_page: int = 20,
                   page: int = 1) -> list[dict[str, Any]]:
    """List project pipelines, optionally filtered by branch or tag name."""
    params: dict[str, Any] = _pagination(per_page, page)
    if ref.strip():
        params["ref"] = ref.strip()
    return _request(f"projects/{_project_path(project)}/pipelines", params)


if __name__ == "__main__":
    mcp.run()
