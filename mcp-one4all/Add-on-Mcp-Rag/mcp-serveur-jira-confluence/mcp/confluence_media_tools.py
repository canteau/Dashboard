"""
Outils MCP complementaires pour Confluence : recuperer / pousser / remplacer des images,
mettre a jour une page depuis un fichier et exporter une page (+ sous-pages) sur disque.

Enregistres sur l'instance FastMCP du serveur principal via register_media_tools(mcp, ctx),
ou ctx est le module confluence_mcp_server (fournit config, make_request, helpers).
"""

import io
import json
import os
import re
from typing import Optional

import requests
from auth_retry import authed_request


def _safe_name(name: str) -> str:
    """Nom de fichier sur (sans chemin)"""
    return os.path.basename(name).replace("\x00", "") or "attachment"


def _list_all_attachments(ctx, page_id: str) -> list:
    """Liste toutes les pieces jointes d'une page (pagination geree)"""
    items, start = [], 0
    while True:
        res = ctx.make_request(
            f"/rest/api/content/{page_id}/child/attachment",
            params={"expand": "version,metadata,extensions", "limit": 100, "start": start},
        )
        if "error" in res:
            raise RuntimeError(res["error"])
        batch = res.get("results", [])
        items.extend(batch)
        if len(batch) < 100:
            break
        start += len(batch)
    return items


def _list_children(ctx, page_id: str) -> list:
    """Liste les pages enfants directes d'une page (pagination geree)"""
    items, start = [], 0
    while True:
        res = ctx.make_request(
            f"/rest/api/content/{page_id}/child/page",
            params={"limit": 100, "start": start},
        )
        if "error" in res:
            raise RuntimeError(res["error"])
        batch = res.get("results", [])
        items.extend(batch)
        if len(batch) < 100:
            break
        start += len(batch)
    return items


def _download_bytes(ctx, att: dict) -> bytes:
    """Telecharge le contenu binaire d'une piece jointe"""
    link = att.get("_links", {}).get("download")
    if not link:
        raise RuntimeError("Lien de telechargement absent")
    url = f"{ctx.config['base_url']}{link}"
    def send():  # en-tetes relus a chaque envoi : le token peut changer apres la popup
        return requests.get(url, headers={
            "Authorization": f"Bearer {ctx.config['api_token']}",
            "Accept": "*/*",
            "X-Atlassian-Token": "no-check",
        }, timeout=120)

    resp = authed_request("Confluence", ctx.config, ctx.save_config, "/rest/api/space?limit=1", send,
                          {"X-Atlassian-Token": "no-check"})
    resp.raise_for_status()
    return resp.content


def _save(ctx, att: dict, dest_dir: str) -> str:
    os.makedirs(dest_dir, exist_ok=True)
    path = os.path.join(dest_dir, _safe_name(att.get("title", "attachment")))
    with open(path, "wb") as f:
        f.write(_download_bytes(ctx, att))
    return os.path.abspath(path)


def register_media_tools(mcp, ctx):
    """Declare les outils supplementaires sur l'instance FastMCP"""

    @mcp.tool()
    def confluence_download_attachment(
        page_id: str, filename: str, dest_dir: str = "downloads"
    ) -> str:
        """Telecharge une piece jointe (image, PDF...) d'une page Confluence dans un dossier local

        Args:
            page_id: ID de la page Confluence
            filename: Nom exact de la piece jointe (ex: 'image-2026-6-5_15-54-0.png')
            dest_dir: Dossier local de destination (defaut: 'downloads')
        """
        try:
            res = ctx.make_request(
                f"/rest/api/content/{page_id}/child/attachment",
                params={"filename": filename, "expand": "version,metadata,extensions"},
            )
            if "error" in res:
                return f"[ERREUR] Recherche piece jointe: {res['error']}"
            results = res.get("results", [])
            if not results:
                return f"[ERREUR] Piece jointe '{filename}' introuvable sur la page {page_id}"
            path = _save(ctx, results[0], dest_dir)
            return f"[OK] Telecharge: {path}\nTaille: {os.path.getsize(path)} octets"
        except Exception as e:
            return f"[ERREUR] Telechargement: {e}"

    @mcp.tool()
    def confluence_download_page_images(
        page_id: str,
        dest_dir: str = "downloads",
        include_children: bool = False,
        only_images: bool = True,
    ) -> str:
        """Telecharge toutes les images d'une page (et optionnellement de ses sous-pages)

        Args:
            page_id: ID de la page Confluence
            dest_dir: Dossier local de destination (defaut: 'downloads').
                      Avec include_children, un sous-dossier par page (<dest_dir>/<page_id>/).
            include_children: Inclure recursivement les pages enfants
            only_images: Ne telecharger que les pieces jointes image/* (defaut: True)
        """
        report, errors = [], []

        def process(pid: str, target: str):
            try:
                for att in _list_all_attachments(ctx, pid):
                    media = att.get("metadata", {}).get("mediaType", "") or att.get(
                        "extensions", {}
                    ).get("mediaType", "")
                    if only_images and not media.startswith("image/"):
                        continue
                    try:
                        report.append(f"{pid}: {_save(ctx, att, target)}")
                    except Exception as e:
                        errors.append(f"{pid}/{att.get('title')}: {e}")
            except Exception as e:
                errors.append(f"{pid}: {e}")
            if include_children:
                kids = ctx.make_request(f"/rest/api/content/{pid}/child/page")
                for kid in kids.get("results", []) if isinstance(kids, dict) else []:
                    process(kid["id"], os.path.join(dest_dir, kid["id"]))

        process(page_id, os.path.join(dest_dir, page_id) if include_children else dest_dir)

        lines = [f"[OK] {len(report)} fichier(s) telecharge(s)"] + [f"  {r}" for r in report]
        if errors:
            lines += [f"[ERREURS] {len(errors)}"] + [f"  {e}" for e in errors]
        return "\n".join(lines)

    @mcp.tool()
    def confluence_export_page(
        page_id: str,
        dest_dir: str = "export",
        include_children: bool = True,
    ) -> str:
        """Exporte une page Confluence (et ses sous-pages, recursivement) sur disque :
        contenu (Storage Format) + images, prets a etre assembles en PDF/Word.

        Structure produite dans dest_dir :
          index.json                      ordre de lecture (parcours en profondeur) : titre, id, niveau, dossier
          <NN>_<page_id>/page.html        contenu Storage Format de la page
          <NN>_<page_id>/meta.json        titre, id, parent, niveau, version, url
          <NN>_<page_id>/images/<nom>     images jointes de la page

        Args:
            page_id: ID de la page racine
            dest_dir: Dossier local de destination (chemin absolu conseille, defaut: 'export')
            include_children: Inclure recursivement les sous-pages (defaut: True)
        """
        os.makedirs(dest_dir, exist_ok=True)
        index, errors, counter = [], [], [0]

        def process(pid: str, parent_id: Optional[str], level: int):
            page = ctx.make_request(
                f"/rest/api/content/{pid}", params={"expand": "body.storage,version"}
            )
            if "error" in page:
                errors.append(f"{pid}: {page['error']}")
                return
            counter[0] += 1
            folder = f"{counter[0]:02d}_{pid}"
            page_dir = os.path.join(dest_dir, folder)
            img_dir = os.path.join(page_dir, "images")
            os.makedirs(img_dir, exist_ok=True)

            with open(os.path.join(page_dir, "page.html"), "w", encoding="utf-8") as f:
                f.write(page.get("body", {}).get("storage", {}).get("value", ""))

            images = []
            try:
                for att in _list_all_attachments(ctx, pid):
                    media = att.get("metadata", {}).get("mediaType", "") or att.get(
                        "extensions", {}
                    ).get("mediaType", "")
                    if not media.startswith("image/"):
                        continue
                    try:
                        _save(ctx, att, img_dir)
                        images.append(att.get("title"))
                    except Exception as e:
                        errors.append(f"{pid}/{att.get('title')}: {e}")
            except Exception as e:
                errors.append(f"{pid} (pieces jointes): {e}")

            meta = {
                "id": pid,
                "title": page.get("title"),
                "parent_id": parent_id,
                "level": level,
                "version": page.get("version", {}).get("number"),
                "url": f"{ctx.config['base_url']}/pages/viewpage.action?pageId={pid}",
                "images": images,
                "folder": folder,
            }
            with open(os.path.join(page_dir, "meta.json"), "w", encoding="utf-8") as f:
                json.dump(meta, f, indent=2, ensure_ascii=False)
            index.append(meta)

            if include_children:
                try:
                    for kid in _list_children(ctx, pid):
                        process(kid["id"], pid, level + 1)
                except Exception as e:
                    errors.append(f"{pid} (sous-pages): {e}")

        process(page_id, None, 0)

        with open(os.path.join(dest_dir, "index.json"), "w", encoding="utf-8") as f:
            json.dump(index, f, indent=2, ensure_ascii=False)

        lines = [
            f"[OK] {len(index)} page(s) exportee(s) dans {os.path.abspath(dest_dir)}",
            f"Images: {sum(len(m['images']) for m in index)}",
        ]
        for m in index:
            lines.append(f"  {'  ' * m['level']}- {m['title']} (id {m['id']}, {len(m['images'])} image(s))")
        if errors:
            lines += [f"[ERREURS] {len(errors)}"] + [f"  {e}" for e in errors]
        return "\n".join(lines)

    @mcp.tool()
    def confluence_get_image(page_id: str, filename: str, max_width: int = 1024):
        """Recupere une image d'une page Confluence et la renvoie directement (visible par l'IA)

        Args:
            page_id: ID de la page Confluence
            filename: Nom exact de l'image jointe
            max_width: Largeur max en pixels (l'image est reduite si plus large, defaut 1024)
        """
        try:
            from fastmcp.utilities.types import Image
        except Exception:  # pragma: no cover
            from mcp.server.fastmcp import Image

        res = ctx.make_request(
            f"/rest/api/content/{page_id}/child/attachment",
            params={"filename": filename, "expand": "version,metadata,extensions"},
        )
        if "error" in res:
            return f"[ERREUR] Recherche piece jointe: {res['error']}"
        results = res.get("results", [])
        if not results:
            return f"[ERREUR] Piece jointe '{filename}' introuvable sur la page {page_id}"
        try:
            data = _download_bytes(ctx, results[0])
        except Exception as e:
            return f"[ERREUR] Telechargement: {e}"

        fmt = (os.path.splitext(filename)[1].lstrip(".") or "png").lower()
        if fmt == "jpg":
            fmt = "jpeg"
        try:
            from PIL import Image as PILImage

            img = PILImage.open(io.BytesIO(data))
            if img.width > max_width:
                ratio = max_width / img.width
                img = img.resize((max_width, int(img.height * ratio)))
            buf = io.BytesIO()
            if fmt == "jpeg":
                img.convert("RGB").save(buf, "JPEG", quality=85)
            else:
                img.save(buf, "PNG", optimize=True)
                fmt = "png"
            data = buf.getvalue()
        except ImportError:
            if len(data) > 1_000_000:
                return "[ERREUR] Image trop lourde (>1 Mo) : installer Pillow (pip install pillow) pour la reduire"
        return Image(data=data, format=fmt)

    @mcp.tool()
    def confluence_replace_attachment(
        page_id: str,
        filepath: str,
        comment: Optional[str] = None,
        filename: Optional[str] = None,
    ) -> str:
        """Pousse une image/fichier sur une page : cree la piece jointe, ou la remplace
        (nouvelle version) si une piece jointe du meme nom existe deja.

        Args:
            page_id: ID de la page Confluence cible
            filepath: Chemin local du fichier
            comment: Commentaire de version (optionnel)
            filename: Nom a donner a la piece jointe (defaut: nom du fichier local).
                      Utiliser le nom d'une piece jointe existante pour la remplacer.
        """
        if not os.path.exists(filepath):
            return f"[ERREUR] Fichier non trouve: {filepath}"
        result, replaced = ctx.upload_or_replace(page_id, filepath, comment, filename)
        if "error" in result:
            return f"[ERREUR] Envoi piece jointe: {result['error']}"
        att = result["results"][0] if result.get("results") else result
        title = att.get("title", filename or os.path.basename(filepath))
        version = att.get("version", {}).get("number", "?")
        action = "remplacee" if replaced else "creee"
        return (
            f"[OK] Piece jointe {action}: {title} (version {version}, id {att.get('id', '?')})\n"
            f'Macro: <ac:image><ri:attachment ri:filename="{title}" /></ac:image>'
        )

    @mcp.tool()
    def confluence_update_page_from_file(
        page_id: str, filepath: str, title: Optional[str] = None
    ) -> str:
        """Met a jour une page Confluence existante a partir d'un fichier local (.md, .html, texte).
        Le numero de version est gere automatiquement. Le titre actuel est conserve si non fourni.

        Args:
            page_id: ID de la page a modifier
            filepath: Fichier source (.md converti en HTML, .html utilise tel quel)
            title: Nouveau titre (optionnel)
        """
        if not os.path.exists(filepath):
            return f"[ERREUR] Fichier non trouve: {filepath}"
        with open(filepath, "r", encoding="utf-8") as f:
            raw = f.read()
        if filepath.endswith(".md"):
            content = ctx.markdown_to_html(raw)
        elif filepath.endswith((".html", ".htm")):
            content = raw
        else:
            content = f"<pre>{raw}</pre>"
        content = re.sub(
            r"\{image:([^}]+)\}",
            lambda m: f'<ac:image><ri:attachment ri:filename="{os.path.basename(m.group(1))}" /></ac:image>',
            content,
        )
        if title is None:
            current = ctx.make_request(f"/rest/api/content/{page_id}")
            if "error" in current:
                return f"[ERREUR] Lecture page: {current['error']}"
            title = current.get("title", "")
        return ctx.update_page_impl(page_id, title, content)
