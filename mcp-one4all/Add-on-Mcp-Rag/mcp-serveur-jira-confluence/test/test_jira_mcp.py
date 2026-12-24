#!/usr/bin/env python3
"""
Script de test complet pour le serveur MCP Jira
"""

import sys
import os

# Ajouter le répertoire mcp au path (remonter au parent de test/, puis aller dans mcp/)
PROJECT_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(PROJECT_ROOT, 'mcp'))

from jira_mcp_server import jira_test_connection, jira_search_issues, load_config

def print_separator(title=""):
    """Affiche un séparateur visuel"""
    print("\n" + "="*70)
    if title:
        print(f"  {title}")
        print("="*70)

def test_connection():
    """Test 1: Vérification de la connexion"""
    print_separator("TEST 1: Connexion à Jira")
    result = jira_test_connection()
    print(result)
    return "[OK]" in result

def test_search_basic():
    """Test 2: Recherche basique (5 derniers tickets)"""
    print_separator("TEST 2: Recherche des 5 derniers tickets créés")
    result = jira_search_issues(jql="order by created DESC", maxResults=5)
    print(result)
    return "ERREUR" not in result

def test_search_without_limit():
    """Test 3: Recherche sans limite (utilise default_limit)"""
    print_separator("TEST 3: Recherche sans limite spécifiée")
    result = jira_search_issues(jql="order by created DESC")
    print(result)
    print("(Utilise la limite par défaut de la config)")
    return "ERREUR" not in result

def test_search_assigned():
    """Test 4: Recherche des tickets assignés à l'utilisateur courant"""
    print_separator("TEST 4: Tickets assignés à moi")
    result = jira_search_issues(jql="assignee = currentUser() order by updated DESC", maxResults=10)
    print(result)
    return "ERREUR" not in result

def test_search_status():
    """Test 5: Recherche par statut"""
    print_separator("TEST 5: Tickets non terminés")
    result = jira_search_issues(jql="status != Done order by created DESC", maxResults=10)
    print(result)
    return "ERREUR" not in result

def test_search_empty():
    """Test 6: Recherche vide (tous les tickets)"""
    print_separator("TEST 6: Tous les tickets (limité à 3)")
    result = jira_search_issues(jql="", maxResults=3)
    print(result)
    return "ERREUR" not in result

def main():
    """Lance tous les tests"""
    print("\n" + "█"*70)
    print("█" + " "*68 + "█")
    print("█" + "  TEST COMPLET DU SERVEUR MCP JIRA".center(68) + "█")
    print("█" + " "*68 + "█")
    print("█"*70)

    # Charger la configuration
    print("\n📋 Chargement de la configuration...")
    load_config()

    # Exécuter les tests
    tests = [
        ("Connexion", test_connection),
        ("Recherche basique", test_search_basic),
        ("Recherche sans limite", test_search_without_limit),
        ("Tickets assignés", test_search_assigned),
        ("Recherche par statut", test_search_status),
        ("Recherche vide", test_search_empty)
    ]

    results = []
    for test_name, test_func in tests:
        try:
            success = test_func()
            results.append((test_name, success))
        except Exception as e:
            print(f"\n❌ EXCEPTION: {e}")
            results.append((test_name, False))

    # Résumé final
    print_separator("RÉSUMÉ DES TESTS")
    passed = sum(1 for _, success in results if success)
    total = len(results)

    for test_name, success in results:
        status = "✅ PASS" if success else "❌ FAIL"
        print(f"{status} - {test_name}")

    print(f"\n{'='*70}")
    print(f"  Résultat: {passed}/{total} tests réussis")
    print(f"{'='*70}\n")

    return 0 if passed == total else 1

if __name__ == "__main__":
    sys.exit(main())
