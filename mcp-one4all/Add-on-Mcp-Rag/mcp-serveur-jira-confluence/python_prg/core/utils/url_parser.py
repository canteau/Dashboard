"""
Parser d'URLs Confluence

Ce module centralise la logique de parsing d'URLs Confluence,
évitant la duplication entre le serveur MCP et le serveur HTTP.
"""

import re
from urllib.parse import urlparse
from typing import Dict, Optional


class ConfluenceURLParser:
    """Parser d'URLs Confluence avec support multi-formats"""

    # Patterns regex pour les différents formats d'URL Confluence
    PATTERN_PAGE_WITH_ID = r'/spaces/([^/]+)/pages/(\d+)'  # /spaces/KEY/pages/ID
    PATTERN_SPACE = r'/spaces/([^/]+)'                      # /spaces/KEY
    PATTERN_DISPLAY = r'/display/([^/]+)'                   # /display/KEY (legacy)

    SUPPORTED_FORMATS = [
        "https://confluence.com/spaces/SPACEKEY/pages/123456/...",
        "https://confluence.com/spaces/SPACEKEY/...",
        "https://confluence.com/display/SPACEKEY/..."
    ]

    @staticmethod
    def parse_url(url: str) -> Dict[str, Optional[str]]:
        """
        Parse une URL Confluence et extrait space_key et page_id.

        Args:
            url: URL Confluence complète
                Exemples:
                - https://confluence.com/spaces/SRXIA/pages/547956322/Page+Title
                - https://confluence.com/spaces/SRXIA/overview
                - https://confluence.com/display/SRXIA/Page+Title

        Returns:
            dict: Informations extraites de l'URL
                {
                    "url_type": "page" | "space" | "unknown",
                    "space_key": str | None,
                    "page_id": str | None,
                    "base_url": str,
                    "success": bool,
                    "error": str | None  # Présent uniquement si success=False
                }

        Examples:
            >>> parser = ConfluenceURLParser()
            >>> result = parser.parse_url("https://confluence.com/spaces/SRXIA/pages/123/Title")
            >>> result['space_key']
            'SRXIA'
            >>> result['page_id']
            '123'
            >>> result['url_type']
            'page'
        """
        # Parser l'URL
        try:
            parsed_url = urlparse(url)
        except Exception as e:
            return {
                "url_type": "unknown",
                "space_key": None,
                "page_id": None,
                "base_url": "",
                "success": False,
                "error": f"URL invalide: {str(e)}"
            }

        space_key = None
        page_id = None
        url_type = "unknown"

        # Tenter d'extraire avec le pattern 1 (page avec ID)
        match = re.search(ConfluenceURLParser.PATTERN_PAGE_WITH_ID, parsed_url.path)
        if match:
            space_key = match.group(1)
            page_id = match.group(2)
            url_type = "page"
        else:
            # Tenter avec pattern 2 (espace seulement)
            match = re.search(ConfluenceURLParser.PATTERN_SPACE, parsed_url.path)
            if match:
                space_key = match.group(1)
                url_type = "space"
            else:
                # Tenter avec pattern 3 (format legacy /display/)
                match = re.search(ConfluenceURLParser.PATTERN_DISPLAY, parsed_url.path)
                if match:
                    space_key = match.group(1)
                    url_type = "space"

        # Vérifier si on a réussi à extraire un space_key
        if not space_key:
            return {
                "url_type": "unknown",
                "space_key": None,
                "page_id": None,
                "base_url": f"{parsed_url.scheme}://{parsed_url.netloc}",
                "success": False,
                "error": "Impossible de parser l'URL. Format non reconnu."
            }

        # Succès: retourner les informations parsées
        return {
            "url_type": url_type,
            "space_key": space_key,
            "page_id": page_id,
            "base_url": f"{parsed_url.scheme}://{parsed_url.netloc}",
            "success": True,
            "error": None
        }

    @staticmethod
    def get_supported_formats() -> list:
        """
        Retourne la liste des formats d'URL supportés.

        Returns:
            list: Liste des exemples de formats supportés
        """
        return ConfluenceURLParser.SUPPORTED_FORMATS.copy()
