#!/usr/bin/env python3
"""
Test du module ConfluenceURLParser
Vérifie que le parser fonctionne correctement avec différents formats d'URL
"""

import sys
import os

# Ajouter le répertoire racine au PYTHONPATH (remonter au parent de test/)
PROJECT_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, PROJECT_ROOT)

from core.utils.url_parser import ConfluenceURLParser

def test_parser():
    """Teste le parser avec différents formats d'URL"""

    test_cases = [
        {
            "name": "URL avec page_id",
            "url": "https://confluence.example.com/spaces/SRXIA/pages/547956322/SRX+-+Espace+IA+Home",
            "expected": {
                "url_type": "page",
                "space_key": "SRXIA",
                "page_id": "547956322",
                "success": True
            }
        },
        {
            "name": "URL d'espace simple",
            "url": "https://confluence.example.com/spaces/SRXIA/overview",
            "expected": {
                "url_type": "space",
                "space_key": "SRXIA",
                "page_id": None,
                "success": True
            }
        },
        {
            "name": "URL format legacy /display/",
            "url": "https://confluence.example.com/display/SRXIA/Page+Title",
            "expected": {
                "url_type": "space",
                "space_key": "SRXIA",
                "page_id": None,
                "success": True
            }
        },
        {
            "name": "URL invalide",
            "url": "https://confluence.example.com/invalid/path",
            "expected": {
                "success": False
            }
        }
    ]

    print("=" * 60)
    print("Test du ConfluenceURLParser")
    print("=" * 60)

    passed = 0
    failed = 0

    for test in test_cases:
        print(f"\n🧪 Test: {test['name']}")
        print(f"   URL: {test['url']}")

        result = ConfluenceURLParser.parse_url(test['url'])

        # Vérifier les résultats
        success = True
        for key, expected_value in test['expected'].items():
            actual_value = result.get(key)
            if actual_value != expected_value:
                print(f"   ❌ {key}: attendu={expected_value}, obtenu={actual_value}")
                success = False

        if success:
            print(f"   ✅ Test réussi")
            print(f"   Résultat: url_type={result.get('url_type')}, "
                  f"space_key={result.get('space_key')}, "
                  f"page_id={result.get('page_id')}")
            passed += 1
        else:
            print(f"   ❌ Test échoué")
            failed += 1

    print("\n" + "=" * 60)
    print(f"Résultats: {passed} tests réussis, {failed} tests échoués")
    print("=" * 60)

    return failed == 0

if __name__ == "__main__":
    success = test_parser()
    sys.exit(0 if success else 1)
