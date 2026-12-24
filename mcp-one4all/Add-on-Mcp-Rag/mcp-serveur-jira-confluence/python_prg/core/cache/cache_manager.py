#!/usr/bin/env python3
"""
CacheManager - Gestion du cache de session Confluence
Responsabilités:
- Cache en mémoire et sur disque
- TTL et expiration automatique
- Sauvegarde/chargement persistant
- Injection du contexte de cache dans les prompts
"""

import json
from datetime import datetime
from pathlib import Path
from typing import Dict, List, Optional, Any


class CacheManager:
    """Gestionnaire de cache pour les pages et espaces Confluence"""

    def __init__(self, cache_dir: str = "cache", ttl_hours: int = 24, log_dir: str = "logs"):
        """
        Initialise le gestionnaire de cache

        Args:
            cache_dir: Répertoire de stockage du cache
            ttl_hours: Durée de vie du cache en heures
            log_dir: Répertoire des fichiers de log
        """
        self.cache_dir = Path(cache_dir)
        self.cache_dir.mkdir(exist_ok=True)
        self.cache_file = self.cache_dir / "mcp_session_cache.json"
        self.cache_ttl_hours = ttl_hours

        self.log_dir = Path(log_dir)
        self.log_dir.mkdir(exist_ok=True)

        # Cache de session pour le contexte de conversation
        self.session_cache = {
            "pages": {},  # {page_id: {title, space, url, cached_at}}
            "spaces": {},  # {space_key: {name, cached_at}}
            "last_search_results": []  # Liste des derniers IDs trouvés
        }

        # Charger le cache depuis le disque s'il existe
        self.load_from_disk()

    def log_event(self, event_type: str, details: str):
        """
        Log les événements du cache dans le terminal et le fichier de log

        Args:
            event_type: Type d'événement (ex: "💾 SAUVEGARDE", "🗑️ VIDAGE")
            details: Description détaillée de l'événement
        """
        timestamp = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
        log_message = f"[CACHE] {event_type}: {details}"

        # Afficher dans le terminal
        print(log_message)

        # Écrire dans le fichier de log
        log_file = self.log_dir / f"mcp_log_{datetime.now().strftime('%Y%m%d')}.log"
        with open(log_file, 'a', encoding='utf-8') as f:
            f.write(f"\n[{timestamp}] {log_message}\n")

    def clear(self):
        """Réinitialise le cache de session pour une nouvelle conversation"""
        pages_count = len(self.session_cache['pages'])
        spaces_count = len(self.session_cache['spaces'])

        self.session_cache = {
            "pages": {},
            "spaces": {},
            "last_search_results": []
        }

        self.log_event("🗑️ VIDAGE", f"Cache vidé ({pages_count} pages, {spaces_count} espaces supprimés)")

        # Supprimer le fichier de cache sur disque
        if self.cache_file.exists():
            self.cache_file.unlink()
            self.log_event("🗑️ DISQUE", "Fichier de cache supprimé du disque")

    def save_to_disk(self):
        """Sauvegarde le cache de session sur le disque"""
        try:
            cache_data = {
                "last_updated": datetime.now().isoformat(),
                "ttl_hours": self.cache_ttl_hours,
                "pages": self.session_cache['pages'],
                "spaces": self.session_cache['spaces'],
                "last_search_results": self.session_cache['last_search_results']
            }

            with open(self.cache_file, 'w', encoding='utf-8') as f:
                json.dump(cache_data, f, indent=2, ensure_ascii=False)

            pages_count = len(self.session_cache['pages'])
            spaces_count = len(self.session_cache['spaces'])
            self.log_event("💾 SAUVEGARDE", f"Cache sauvegardé sur disque ({pages_count} pages, {spaces_count} espaces)")

        except Exception as e:
            print(f"[ERREUR] Impossible de sauvegarder le cache: {e}")

    def load_from_disk(self):
        """Charge le cache depuis le disque si disponible et non expiré"""
        try:
            if not self.cache_file.exists():
                self.log_event("📂 CHARGEMENT", "Aucun cache sur disque, démarrage avec cache vide")
                return

            with open(self.cache_file, 'r', encoding='utf-8') as f:
                cache_data = json.load(f)

            # Vérifier l'expiration du cache
            last_updated = datetime.fromisoformat(cache_data.get('last_updated', ''))
            age_hours = (datetime.now() - last_updated).total_seconds() / 3600

            if age_hours > self.cache_ttl_hours:
                self.log_event("⏰ EXPIRATION", f"Cache expiré ({age_hours:.1f}h > {self.cache_ttl_hours}h), cache vidé")
                # Supprimer le fichier expiré
                self.cache_file.unlink()
                return

            # Nettoyer les entrées expirées individuellement
            current_time = datetime.now()
            pages_loaded = 0
            spaces_loaded = 0

            # Charger les pages
            for page_id, page_data in cache_data.get('pages', {}).items():
                if 'cached_at' in page_data:
                    cached_at = datetime.fromisoformat(page_data['cached_at'])
                    page_age_hours = (current_time - cached_at).total_seconds() / 3600
                    if page_age_hours <= self.cache_ttl_hours:
                        self.session_cache['pages'][page_id] = page_data
                        pages_loaded += 1
                else:
                    # Anciennes entrées sans timestamp (compatibilité)
                    page_data['cached_at'] = last_updated.isoformat()
                    self.session_cache['pages'][page_id] = page_data
                    pages_loaded += 1

            # Charger les espaces
            for space_key, space_data in cache_data.get('spaces', {}).items():
                if 'cached_at' in space_data:
                    cached_at = datetime.fromisoformat(space_data['cached_at'])
                    space_age_hours = (current_time - cached_at).total_seconds() / 3600
                    if space_age_hours <= self.cache_ttl_hours:
                        self.session_cache['spaces'][space_key] = space_data
                        spaces_loaded += 1
                else:
                    # Anciennes entrées sans timestamp
                    space_data['cached_at'] = last_updated.isoformat()
                    self.session_cache['spaces'][space_key] = space_data
                    spaces_loaded += 1

            # Charger les derniers résultats
            self.session_cache['last_search_results'] = cache_data.get('last_search_results', [])

            if pages_loaded > 0 or spaces_loaded > 0:
                self.log_event("✅ CHARGEMENT", f"Cache chargé depuis disque ({pages_loaded} pages, {spaces_loaded} espaces, âge: {age_hours:.1f}h)")
            else:
                self.log_event("📂 CHARGEMENT", "Cache sur disque vide ou expiré")

        except Exception as e:
            print(f"[ERREUR] Impossible de charger le cache: {e}")
            self.log_event("❌ ERREUR", f"Erreur de chargement du cache: {e}")

    def update_from_mcp_result(self, mcp_result: Dict[str, Any], tool_name: str):
        """
        Met à jour le cache avec les résultats MCP

        Args:
            mcp_result: Résultat de l'appel MCP
            tool_name: Nom de l'outil MCP utilisé
        """
        try:
            if not isinstance(mcp_result, dict):
                return

            # Essayer d'extraire le texte du résultat (format HTTP ou format Copilot local)
            result_text = ""

            # Format HTTP standard (avec content)
            content = mcp_result.get('content', [])
            if content and isinstance(content, list):
                for item in content:
                    if isinstance(item, dict) and item.get('type') == 'text':
                        result_text = item.get('text', '')
                        break

            # Format Copilot local (résultat direct)
            if not result_text and 'result' in mcp_result:
                result_text = mcp_result.get('result', '')

            # Si le résultat est déjà un dict avec results, l'utiliser directement
            if not result_text and 'results' in mcp_result:
                result_text = json.dumps(mcp_result)

            if not result_text:
                return

            # Parser le JSON si c'est une recherche ou liste de pages
            if tool_name in ['confluence_search', 'confluence_search_pages', 'confluence_list_spaces']:
                try:
                    # Si result_text est déjà un dict, l'utiliser
                    if isinstance(result_text, dict):
                        data = result_text
                    else:
                        data = json.loads(result_text)

                    # Stocker les pages
                    if 'results' in data and isinstance(data['results'], list):
                        page_ids = []
                        pages_added = 0
                        for page in data['results']:
                            page_id = str(page.get('id', ''))
                            if page_id:
                                page_ids.append(page_id)
                                # Gérer différents formats de liens
                                page_url = ''
                                if '_links' in page and 'webui' in page['_links']:
                                    page_url = page['_links']['webui']
                                elif 'url' in page:
                                    page_url = page['url']

                                page_title = page.get('title', '')
                                self.session_cache['pages'][page_id] = {
                                    'title': page_title,
                                    'space': page.get('space', {}).get('key', '') if isinstance(page.get('space'), dict) else page.get('space', ''),
                                    'url': page_url,
                                    'cached_at': datetime.now().isoformat()
                                }
                                pages_added += 1

                        self.session_cache['last_search_results'] = page_ids

                        if pages_added > 0:
                            self.log_event("💾 AJOUT PAGES", f"{pages_added} page(s) ajoutée(s) au cache (Total: {len(self.session_cache['pages'])} pages en mémoire)")
                            # Sauvegarder automatiquement sur disque
                            self.save_to_disk()

                    # Stocker les espaces
                    if 'results' in data and tool_name == 'confluence_list_spaces':
                        spaces_added = 0
                        for space in data['results']:
                            space_key = space.get('key', '')
                            if space_key:
                                self.session_cache['spaces'][space_key] = {
                                    'name': space.get('name', ''),
                                    'cached_at': datetime.now().isoformat()
                                }
                                spaces_added += 1

                        if spaces_added > 0:
                            self.log_event("💾 AJOUT ESPACES", f"{spaces_added} espace(s) ajouté(s) au cache (Total: {len(self.session_cache['spaces'])} espaces en mémoire)")
                            # Sauvegarder automatiquement sur disque
                            self.save_to_disk()
                except (json.JSONDecodeError, AttributeError):
                    pass

        except Exception as e:
            self.log_event("❌ ERREUR", f"Erreur lors de la mise à jour du cache: {e}")

    def get_context_for_prompt(self, filter_tools: str = 'confluence') -> str:
        """
        Génère un contexte textuel depuis le cache pour l'injecter dans le prompt

        Args:
            filter_tools: 'confluence' ou 'jira' - le cache est uniquement pour Confluence

        Returns:
            Contexte formaté pour injection dans le prompt système
        """
        # Le cache est uniquement pour Confluence, ne pas l'injecter en mode Jira
        if filter_tools == 'jira':
            return ""

        if not any([self.session_cache['pages'], self.session_cache['spaces']]):
            return ""

        pages_count = len(self.session_cache['pages'])
        spaces_count = len(self.session_cache['spaces'])
        self.log_event("📤 INJECTION", f"Injection du cache Confluence dans le prompt ({pages_count} pages, {spaces_count} espaces)")

        context_parts = ["\n=== CONTEXTE DE SESSION (PAGES DÉJÀ TROUVÉES) ==="]
        context_parts.append("🧠 Tu as déjà trouvé ces pages dans cette conversation. Utilise ces infos pour répondre rapidement!")
        context_parts.append("")

        if self.session_cache['pages']:
            context_parts.append("📄 PAGES EN MÉMOIRE:")
            for page_id, info in list(self.session_cache['pages'].items())[:10]:  # Max 10 pages
                context_parts.append(f"  • ID: {page_id}")
                context_parts.append(f"    Titre: {info['title']}")
                context_parts.append(f"    Espace: {info['space']}")
                if info['url']:
                    context_parts.append(f"    Lien: {info['url']}")
                context_parts.append("")

        if self.session_cache['spaces']:
            context_parts.append("🗂️ ESPACES EN MÉMOIRE:")
            for space_key, info in self.session_cache['spaces'].items():
                context_parts.append(f"  • Clé: {space_key} | Nom: {info['name']}")
            context_parts.append("")

        context_parts.append("💡 COMMENT UTILISER CES INFOS:")
        context_parts.append("  - Si l'utilisateur demande 'donne-moi le lien', utilise le lien ci-dessus")
        context_parts.append("  - Si l'utilisateur demande des détails sur une page mentionnée, utilise son ID pour get_page_content")
        context_parts.append("  - Ne refais PAS de recherche si l'info est déjà en mémoire!")
        context_parts.append("")
        context_parts.append("=== FIN DU CONTEXTE DE SESSION ===\n")

        return "\n".join(context_parts)

    def get_pages_count(self) -> int:
        """Retourne le nombre de pages en cache"""
        return len(self.session_cache['pages'])

    def get_spaces_count(self) -> int:
        """Retourne le nombre d'espaces en cache"""
        return len(self.session_cache['spaces'])

    def get_last_search_results(self) -> List[str]:
        """Retourne les IDs des dernières pages trouvées"""
        return self.session_cache['last_search_results']
