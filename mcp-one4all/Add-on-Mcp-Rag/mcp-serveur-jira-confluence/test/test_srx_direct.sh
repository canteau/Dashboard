#!/bin/bash

# Se placer à la racine du projet (parent du répertoire test/)
cd "$(dirname "$0")/.." || exit 1

echo "═══════════════════════════════════════════════════════════════"
echo "   TEST DIRECT: Espace SRX - Espace IA Home"
echo "═══════════════════════════════════════════════════════════════"
echo ""

SERVER_URL="http://localhost:5000"

echo "📋 Vérification du serveur..."
if ! curl -s "$SERVER_URL/health" > /dev/null; then
    echo "❌ Le serveur n'est pas accessible sur $SERVER_URL"
    echo ""
    echo "🔧 Lancez d'abord le serveur:"
    echo "   python3 python_prg/confluence_http_server.py"
    echo ""
    exit 1
fi
echo "✅ Serveur accessible"
echo ""

echo "═══════════════════════════════════════════════════════════════"
echo "TEST 1: Vérifier que l'espace SRX existe"
echo "═══════════════════════════════════════════════════════════════"
echo ""

response=$(curl -s "$SERVER_URL/api/confluence/space/SRX")

echo "$response" | python3 -c "
import sys, json
try:
    data = json.load(sys.stdin)
    if 'error' in data:
        print('❌ Espace SRX non trouvé ou erreur:')
        print(f\"   {data.get('error', 'Erreur inconnue')}\")
        print()
        print('💡 CAUSES POSSIBLES:')
        print('   1. La clé de l\'espace n\'est pas \"SRX\"')
        print('   2. Vous n\'avez pas accès à cet espace')
        print('   3. L\'espace n\'existe pas')
        print()
        print('🔧 SOLUTION: Lancez ./debug_espaces.sh pour voir tous les espaces')
    else:
        print('✅ Espace SRX trouvé!')
        print(f'   🔑 Clé: {data.get(\"key\", \"N/A\")}')
        print(f'   📝 Nom: {data.get(\"name\", \"N/A\")}')
        print(f'   🏷️  Type: {data.get(\"type\", \"N/A\")}')

        if 'IA' in data.get('name', '').upper() or 'INTELLIGENCE' in data.get('name', '').upper():
            print('   ✅ Contient bien \"IA\" dans le nom')
        else:
            print(f'   ⚠️  Le nom ne contient pas \"IA\": \"{data.get(\"name\", \"N/A\")}\"')
except Exception as e:
    print(f'❌ Erreur lors du parsing: {e}')
    print(sys.stdin.read())
"

if echo "$response" | python3 -c "import sys,json; data=json.load(sys.stdin); exit(0 if 'key' in data else 1)" 2>/dev/null; then
    echo ""
    echo "═══════════════════════════════════════════════════════════════"
    echo "TEST 2: Lister les pages de l'espace SRX"
    echo "═══════════════════════════════════════════════════════════════"
    echo ""

    curl -s "$SERVER_URL/api/confluence/space/SRX/pages?limit=10" | python3 -c "
import sys, json
try:
    data = json.load(sys.stdin)
    if 'results' in data:
        count = len(data['results'])
        print(f'✅ {count} page(s) trouvée(s) dans l\'espace SRX')
        print()

        if count > 0:
            print('📄 Aperçu des pages:')
            for i, page in enumerate(data['results'][:5], 1):
                title = page.get('title', 'N/A')
                page_id = page.get('id', 'N/A')
                print(f'   {i}. {title} (ID: {page_id})')

            if count > 5:
                print(f'   ... et {count - 5} autres pages')
        else:
            print('⚠️  L\'espace SRX existe mais ne contient aucune page')
    else:
        print('❌ Erreur lors de la récupération des pages')
        print(json.dumps(data, indent=2))
except Exception as e:
    print(f'❌ Erreur: {e}')
"

    echo ""
    echo "═══════════════════════════════════════════════════════════════"
    echo "TEST 3: Rechercher dans l'espace SRX"
    echo "═══════════════════════════════════════════════════════════════"
    echo ""

    curl -s -X POST "$SERVER_URL/api/confluence/space/SRX/search" \
      -H "Content-Type: application/json" \
      -d '{"search_query": "intelligence", "limit": 5}' | python3 -c "
import sys, json
try:
    data = json.load(sys.stdin)
    if 'results' in data:
        count = len(data['results'])
        print(f'✅ {count} page(s) contenant \"intelligence\" trouvée(s)')
        print()

        if count > 0:
            for i, page in enumerate(data['results'], 1):
                title = page.get('title', 'N/A')
                print(f'   {i}. {title}')
        else:
            print('⚠️  Aucune page contenant \"intelligence\" trouvée dans SRX')
    else:
        print('❌ Erreur lors de la recherche')
        print(json.dumps(data, indent=2))
except Exception as e:
    print(f'❌ Erreur: {e}')
"

    echo ""
    echo "═══════════════════════════════════════════════════════════════"
    echo "✅ TESTS TERMINÉS"
    echo "═══════════════════════════════════════════════════════════════"
    echo ""
    echo "📝 MAINTENANT DANS GRADIO:"
    echo ""
    echo "   Vous pouvez dire:"
    echo "   • \"liste les pages de l'espace IA Home\""
    echo "   • \"pages dans l'espace SRX\""
    echo "   • \"cherche intelligence dans l'espace IA\""
    echo ""
    echo "   Le système utilisera automatiquement la clé SRX ✅"
    echo ""
else
    echo ""
    echo "═══════════════════════════════════════════════════════════════"
    echo "❌ ESPACE SRX NON ACCESSIBLE"
    echo "═══════════════════════════════════════════════════════════════"
    echo ""
    echo "🔧 Actions à faire:"
    echo ""
    echo "1. Lancez le script de debug pour voir tous les espaces:"
    echo "   ./debug_espaces.sh"
    echo ""
    echo "2. Trouvez la VRAIE clé de l'espace IA dans la liste"
    echo ""
    echo "3. Mettez à jour le prompt avec la bonne clé"
    echo ""
fi
