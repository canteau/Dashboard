#!/usr/bin/env python3
"""
Script de test de connexion à Confluence
Vérifie que la configuration est correcte et que l'API est accessible
"""

import json
import os
import requests
import sys

# Chemin du fichier de configuration (racine du projet = un niveau au-dessus)
PROJECT_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CONFIG_FILE = os.path.join(PROJECT_ROOT, "config", "confluence_config.json")
# Fallback vers l'ancien emplacement pour rétrocompatibilité
if not os.path.exists(CONFIG_FILE):
    CONFIG_FILE = os.path.join(PROJECT_ROOT, "confluence_config.json")

def load_config():
    """Charge la configuration depuis le fichier JSON"""
    try:
        if not os.path.exists(CONFIG_FILE):
            print(f"❌ ERREUR: Fichier de configuration non trouvé: {CONFIG_FILE}")
            print()
            print("📝 Créez le fichier confluence_config.json avec:")
            print("{")
            print('  "base_url": "https://confluence.example.com",')
            print('  "email": "votre.email@example.com",')
            print('  "api_token": "votre_token_confluence",')
            print('  "default_limit": 25')
            print("}")
            return None

        with open(CONFIG_FILE, 'r', encoding='utf-8') as f:
            config = json.load(f)

        return config
    except Exception as e:
        print(f"❌ ERREUR lors du chargement de la configuration: {e}")
        return None

def test_connection(config):
    """Teste la connexion à Confluence"""

    print("=" * 70)
    print("   Test de connexion à Confluence")
    print("=" * 70)
    print()

    # Vérifier la configuration
    print("📋 Configuration:")
    print(f"   URL: {config.get('base_url', 'Non configuré')}")
    print(f"   Email: {config.get('email', 'Non configuré')}")

    if config.get('api_token'):
        token_preview = config['api_token'][:10] + "..." + config['api_token'][-4:]
        print(f"   Token: {token_preview}")
    else:
        print("   Token: ❌ Non configuré")

    print()

    # Vérifier que tous les paramètres sont présents
    required_fields = ['base_url', 'email', 'api_token']
    missing_fields = [field for field in required_fields if not config.get(field)]

    if missing_fields:
        print(f"❌ ERREUR: Paramètres manquants: {', '.join(missing_fields)}")
        return False

    # Tester la connexion
    print("🔄 Test de connexion en cours...")
    print()

    try:
        url = f"{config['base_url']}/rest/api/user/current"
        headers = {
            "Authorization": f"Bearer {config['api_token']}",
            "Accept": "application/json",
            "Content-Type": "application/json"
        }

        response = requests.get(url, headers=headers, timeout=10)

        if response.status_code == 200:
            user_data = response.json()

            print("✅ CONNEXION RÉUSSIE!")
            print()
            print("👤 Informations utilisateur:")
            print(f"   Nom: {user_data.get('displayName', 'N/A')}")
            print(f"   Email: {user_data.get('email', 'N/A')}")
            print(f"   Type: {user_data.get('type', 'N/A')}")
            print(f"   Username: {user_data.get('username', 'N/A')}")
            print()

            # Test de recherche simple
            print("🔍 Test de recherche...")
            search_url = f"{config['base_url']}/rest/api/content/search"
            search_params = {
                "cql": "type = page order by created desc",
                "limit": 5
            }

            search_response = requests.get(search_url, headers=headers, params=search_params, timeout=10)

            if search_response.status_code == 200:
                search_data = search_response.json()
                total_results = search_data.get('totalSize', 0)

                print(f"✅ Recherche réussie: {total_results} pages trouvées")

                if search_data.get('results'):
                    print()
                    print("📄 Dernières pages créées:")
                    for i, page in enumerate(search_data['results'][:3], 1):
                        print(f"   {i}. {page.get('title', 'Sans titre')}")
                        print(f"      ID: {page.get('id')}")
                        if page.get('space'):
                            print(f"      Espace: {page['space'].get('key', 'N/A')}")
            else:
                print(f"⚠️  Recherche échouée (code {search_response.status_code})")

            print()
            print("=" * 70)
            print("✅ TOUS LES TESTS SONT RÉUSSIS!")
            print("=" * 70)
            return True

        elif response.status_code == 401:
            print("❌ ERREUR D'AUTHENTIFICATION")
            print()
            print("Le token API est invalide ou expiré.")
            print()
            print("Solutions:")
            print("1. Vérifiez que votre token API est correct")
            print("2. Régénérez un nouveau token sur Confluence")
            print("3. Mettez à jour confluence_config.json")
            return False

        elif response.status_code == 403:
            print("❌ ERREUR DE PERMISSIONS")
            print()
            print("Votre compte n'a pas les permissions nécessaires.")
            print()
            print("Contactez votre administrateur Confluence.")
            return False

        else:
            print(f"❌ ERREUR HTTP {response.status_code}")
            print()
            print(f"Réponse du serveur: {response.text[:200]}")
            return False

    except requests.exceptions.Timeout:
        print("❌ ERREUR: Timeout de connexion")
        print()
        print("Le serveur Confluence ne répond pas.")
        print()
        print("Vérifiez:")
        print("1. Votre connexion internet")
        print("2. L'URL de Confluence dans confluence_config.json")
        print(f"3. Que {config['base_url']} est accessible")
        return False

    except requests.exceptions.ConnectionError:
        print("❌ ERREUR: Impossible de se connecter")
        print()
        print("Vérifiez:")
        print("1. Votre connexion internet")
        print("2. L'URL dans confluence_config.json")
        print(f"3. Que {config['base_url']} est correct")
        return False

    except Exception as e:
        print(f"❌ ERREUR INATTENDUE: {str(e)}")
        return False

def main():
    """Point d'entrée principal"""
    config = load_config()

    if not config:
        sys.exit(1)

    success = test_connection(config)

    if not success:
        print()
        print("💡 Aide:")
        print("   - Documentation: README.md")
        print("   - Configuration: confluence_config.json")
        print()
        sys.exit(1)

    sys.exit(0)

if __name__ == "__main__":
    main()
