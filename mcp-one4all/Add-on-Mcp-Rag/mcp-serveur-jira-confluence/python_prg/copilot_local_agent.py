#!/usr/bin/env python3
"""
Agent local Copilot CLI avec outils MCP intégrés
Similaire à Claude Desktop mais pour Copilot CLI
"""

import sys
import json
import subprocess
import os
from typing import Optional, Dict, Any
import requests

# Importer les fonctions du serveur MCP
sys.path.insert(0, os.path.dirname(__file__))
from confluence_mcp_server import (
    load_config,
    confluence_test_connection,
    confluence_search,
    confluence_get_page,
    confluence_list_spaces,
    confluence_get_space,
    confluence_create_page,
    confluence_update_page,
    confluence_get_page_children,
    confluence_create_page_from_file,
    file_create,
    file_read,
    file_list,
    config
)

# Charger la configuration
load_config()

# Déterminer le PROJECT_ROOT pour charger les prompts
PROJECT_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

# Prompts par défaut (fallback)
DEFAULT_PROMPTS = {
    "context_prompt_template": """Tu as accès à des outils MCP Confluence. Voici les outils disponibles :

{tools_list}

Pour utiliser un outil, réponds avec le format JSON :
{{"tool": "nom_outil", "parameters": {{"param1": "valeur1", ...}}}}

Question de l'utilisateur : {user_question}
"""
}

def load_prompts():
    """Charge les prompts depuis le module Python avec fallback"""
    try:
        # Import dynamique du module de prompts
        prompts_path = os.path.join(PROJECT_ROOT, "config")
        if prompts_path not in sys.path:
            sys.path.insert(0, prompts_path)

        from prompts import copilot_prompts

        prompts = {
            "context_prompt_template": copilot_prompts.CONTEXT_PROMPT_TEMPLATE
        }
        print(f"[INFO] Prompts chargés depuis config/prompts/copilot_prompts.py")
        return prompts

    except ImportError as e:
        print(f"[WARNING] Impossible d'importer copilot_prompts: {e}")
        print(f"[WARNING] Utilisation des prompts par défaut")
        return DEFAULT_PROMPTS
    except AttributeError as e:
        print(f"[ERREUR] Variable manquante dans copilot_prompts: {e}")
        print(f"[WARNING] Utilisation des prompts par défaut (fallback)")
        return DEFAULT_PROMPTS
    except Exception as e:
        print(f"[ERREUR] Échec du chargement des prompts: {e}")
        print(f"[WARNING] Utilisation des prompts par défaut (fallback)")
        return DEFAULT_PROMPTS

class CopilotMCPAgent:
    """Agent local qui combine Copilot CLI avec les outils MCP"""

    def __init__(self):
        self.tools = self._register_tools()
        # Charger les prompts externalisés
        self.prompts = load_prompts()

    def _register_tools(self) -> Dict[str, Dict[str, Any]]:
        """Enregistre tous les outils MCP disponibles"""
        return {
            "confluence_test_connection": {
                "function": confluence_test_connection,
                "description": "Teste la connexion à Confluence",
                "parameters": {}
            },
            "confluence_search": {
                "function": confluence_search,
                "description": "Recherche dans Confluence avec CQL",
                "parameters": {
                    "cql": "Requête CQL (ex: 'type=page AND space=DEV')",
                    "limit": "Nombre de résultats (optionnel)"
                }
            },
            "confluence_get_page": {
                "function": confluence_get_page,
                "description": "Récupère une page Confluence par ID",
                "parameters": {
                    "page_id": "ID de la page",
                    "expand": "Champs à étendre (optionnel)"
                }
            },
            "confluence_list_spaces": {
                "function": confluence_list_spaces,
                "description": "Liste les espaces Confluence",
                "parameters": {
                    "limit": "Nombre de résultats (optionnel)"
                }
            },
            "confluence_get_space": {
                "function": confluence_get_space,
                "description": "Récupère un espace Confluence",
                "parameters": {
                    "space_key": "Clé de l'espace (ex: 'DEV')"
                }
            },
            "confluence_create_page": {
                "function": confluence_create_page,
                "description": "Crée une page Confluence",
                "parameters": {
                    "space_key": "Clé de l'espace",
                    "title": "Titre de la page",
                    "content": "Contenu HTML",
                    "parent_id": "ID de la page parente (optionnel)"
                }
            },
            "confluence_update_page": {
                "function": confluence_update_page,
                "description": "Met à jour une page Confluence",
                "parameters": {
                    "page_id": "ID de la page",
                    "title": "Nouveau titre",
                    "content": "Nouveau contenu HTML",
                    "version": "Numéro de version actuelle"
                }
            },
            "confluence_get_page_children": {
                "function": confluence_get_page_children,
                "description": "Récupère les pages enfants",
                "parameters": {
                    "page_id": "ID de la page parente"
                }
            },
            "confluence_create_page_from_file": {
                "function": confluence_create_page_from_file,
                "description": "Crée une page depuis un fichier",
                "parameters": {
                    "filepath": "Chemin du fichier",
                    "space_key": "Clé de l'espace",
                    "title": "Titre de la page",
                    "parent_id": "ID de la page parente (optionnel)"
                }
            },
            "file_create": {
                "function": file_create,
                "description": "Crée un fichier local",
                "parameters": {
                    "filepath": "Chemin du fichier",
                    "content": "Contenu du fichier"
                }
            },
            "file_read": {
                "function": file_read,
                "description": "Lit un fichier local",
                "parameters": {
                    "filepath": "Chemin du fichier"
                }
            },
            "file_list": {
                "function": file_list,
                "description": "Liste les fichiers d'un répertoire",
                "parameters": {
                    "directory": "Chemin du répertoire (défaut: '.')"
                }
            }
        }

    def list_tools(self) -> str:
        """Liste tous les outils disponibles"""
        tools_info = []
        for name, info in self.tools.items():
            params_str = ", ".join([f"{k}: {v}" for k, v in info["parameters"].items()])
            tools_info.append(f"- {name}: {info['description']}")
            if params_str:
                tools_info.append(f"  Paramètres: {params_str}")
        return "\n".join(tools_info)

    def execute_tool(self, tool_name: str, **kwargs) -> str:
        """Execute un outil MCP"""
        if tool_name not in self.tools:
            return f"[ERREUR] Outil inconnu: {tool_name}"

        try:
            tool_func = self.tools[tool_name]["function"]
            result = tool_func(**kwargs)
            return result
        except Exception as e:
            return f"[ERREUR] Exécution de {tool_name}: {str(e)}"

    def build_context_prompt(self, user_question: str) -> str:
        """Construit le prompt avec le contexte MCP pour Copilot"""
        # Préparer les variables pour interpolation
        variables = {
            'tools_list': self.list_tools(),
            'user_question': user_question
        }

        # Utiliser le template externalisé
        try:
            return self.prompts['context_prompt_template'].format(**variables)
        except KeyError as e:
            print(f"[ERREUR] Interpolation du prompt: {e}")
            return DEFAULT_PROMPTS['context_prompt_template'].format(**variables)
        except Exception as e:
            print(f"[ERREUR] Prompt context: {e}")
            return DEFAULT_PROMPTS['context_prompt_template'].format(**variables)

    def interactive_session(self):
        """Lance une session interactive avec Copilot"""
        print("=" * 60)
        print("Agent Local Copilot + MCP Confluence")
        print("=" * 60)
        print()
        print(f"Configuration Confluence : {config.get('base_url', 'Non configuré')}")
        print(f"Outils MCP disponibles : {len(self.tools)}")
        print()
        print("Commandes spéciales :")
        print("  /tools    - Liste les outils MCP disponibles")
        print("  /test     - Teste la connexion Confluence")
        print("  /help     - Affiche cette aide")
        print("  /quit     - Quitter")
        print()
        print("Posez votre question (Copilot aura accès aux outils MCP) :")
        print()

        while True:
            try:
                user_input = input("\n💬 Vous: ").strip()

                if not user_input:
                    continue

                # Commandes spéciales
                if user_input == "/quit":
                    print("\nAu revoir !")
                    break
                elif user_input == "/tools":
                    print("\n📋 Outils MCP disponibles :\n")
                    print(self.list_tools())
                    continue
                elif user_input == "/test":
                    print("\n🔍 Test de connexion Confluence :")
                    result = self.execute_tool("confluence_test_connection")
                    print(result)
                    continue
                elif user_input == "/help":
                    print("\n📖 Aide :")
                    print("Posez des questions en langage naturel.")
                    print("L'agent peut utiliser les outils MCP pour répondre.")
                    continue

                # Construire le contexte avec les outils MCP
                full_prompt = self.build_context_prompt(user_input)

                # Lancer Copilot avec le contexte
                print("\n🤖 Copilot (avec outils MCP) :")
                try:
                    # Utiliser copilot en mode non-interactif
                    result = subprocess.run(
                        ["copilot", "-p", full_prompt],
                        capture_output=True,
                        text=True,
                        timeout=30
                    )

                    output = result.stdout.strip()

                    # Vérifier si Copilot a demandé d'utiliser un outil
                    if "tool" in output and "{" in output:
                        try:
                            # Extraire la commande JSON
                            import re
                            json_match = re.search(r'\{[^}]+\}', output)
                            if json_match:
                                tool_call = json.loads(json_match.group())
                                tool_name = tool_call.get("tool")
                                params = tool_call.get("parameters", {})

                                print(f"\n🔧 Exécution de l'outil : {tool_name}")
                                tool_result = self.execute_tool(tool_name, **params)
                                print(f"\n📊 Résultat :\n{tool_result}")
                        except:
                            pass

                    print(output)

                    if result.stderr:
                        print(f"\n⚠️  Erreur : {result.stderr}")

                except subprocess.TimeoutExpired:
                    print("⏱️  Timeout - Copilot n'a pas répondu à temps")
                except FileNotFoundError:
                    print("❌ Erreur : Le binaire 'copilot' n'est pas trouvé dans le PATH")
                    print("   Assurez-vous que Copilot CLI est installé")
                    break
                except Exception as e:
                    print(f"❌ Erreur : {str(e)}")

            except KeyboardInterrupt:
                print("\n\nInterrompu par l'utilisateur")
                break
            except EOFError:
                break

def main():
    """Point d'entrée principal"""
    import argparse

    parser = argparse.ArgumentParser(
        description="Agent local Copilot CLI avec outils MCP Confluence intégrés"
    )
    parser.add_argument(
        "-i", "--interactive",
        action="store_true",
        help="Lance en mode interactif"
    )
    parser.add_argument(
        "-q", "--question",
        type=str,
        help="Pose une question directe"
    )
    parser.add_argument(
        "--list-tools",
        action="store_true",
        help="Liste les outils MCP disponibles"
    )
    parser.add_argument(
        "--test",
        action="store_true",
        help="Teste la connexion Confluence"
    )

    args = parser.parse_args()

    agent = CopilotMCPAgent()

    if args.list_tools:
        print("Outils MCP disponibles :\n")
        print(agent.list_tools())
    elif args.test:
        print("Test de connexion Confluence :")
        result = agent.execute_tool("confluence_test_connection")
        print(result)
    elif args.question:
        # Mode question unique
        prompt = agent.build_context_prompt(args.question)
        try:
            result = subprocess.run(
                ["copilot", "-p", prompt],
                capture_output=True,
                text=True,
                timeout=30
            )
            print(result.stdout)
        except Exception as e:
            print(f"Erreur : {str(e)}")
    else:
        # Mode interactif par défaut
        agent.interactive_session()

if __name__ == "__main__":
    main()
