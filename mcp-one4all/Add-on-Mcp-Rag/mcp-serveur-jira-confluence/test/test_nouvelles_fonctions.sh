#!/bin/bash

# Se placer à la racine du projet (parent du répertoire test/)
cd "$(dirname "$0")/.." || exit 1

echo "═══════════════════════════════════════════════════════════════"
echo "   TEST DES NOUVELLES FONCTIONS DE RECHERCHE CONFLUENCE"
echo "═══════════════════════════════════════════════════════════════"
echo ""

SERVER_URL="http://localhost:5000"

echo "📋 Vérification du serveur..."
if ! curl -s "$SERVER_URL/health" > /dev/null; then
    echo "❌ Le serveur n'est pas accessible sur $SERVER_URL"
    echo "   Lancez d'abord: python3 python_prg/confluence_http_server.py"
    exit 1
fi
echo "✅ Serveur accessible"
echo ""

echo "═══════════════════════════════════════════════════════════════"
echo "1. RECHERCHE D'ESPACE PAR NOM"
echo "═══════════════════════════════════════════════════════════════"
echo ""
echo "Recherche de l'espace contenant 'IA Home'..."
echo ""

response=$(curl -s -X POST "$SERVER_URL/api/confluence/space/search" \
  -H "Content-Type: application/json" \
  -d '{"name_query": "IA Home"}')

echo "$response" | python3 -m json.tool 2>/dev/null || echo "$response"

# Extraire la clé de l'espace s'il existe
SPACE_KEY=$(echo "$response" | python3 -c "import sys, json; data=json.load(sys.stdin); print(data['results'][0]['key'] if data.get('results') else '')" 2>/dev/null)

if [ ! -z "$SPACE_KEY" ]; then
    echo ""
    echo "✅ Espace trouvé: $SPACE_KEY"
    echo ""

    echo "═══════════════════════════════════════════════════════════════"
    echo "2. LISTE DES PAGES DANS L'ESPACE $SPACE_KEY"
    echo "═══════════════════════════════════════════════════════════════"
    echo ""
    echo "Récupération des pages de l'espace $SPACE_KEY..."
    echo ""

    curl -s "$SERVER_URL/api/confluence/space/$SPACE_KEY/pages?limit=10" | \
        python3 -c "
import sys, json
data = json.load(sys.stdin)
if 'results' in data:
    print(f\"📄 Nombre de pages: {len(data['results'])}\")
    print()
    for page in data['results']:
        print(f\"  • {page['title']}")
        print(f\"    ID: {page['id']}")
        print(f\"    URL: {page.get('_links', {}).get('webui', 'N/A')}")
        print()
else:
    print(json.dumps(data, indent=2))
" 2>/dev/null

    echo ""
    echo "═══════════════════════════════════════════════════════════════"
    echo "3. CONTENU COMPLET DE L'ESPACE $SPACE_KEY"
    echo "═══════════════════════════════════════════════════════════════"
    echo ""

    curl -s "$SERVER_URL/api/confluence/space/$SPACE_KEY/content?limit=5" | \
        python3 -c "
import sys, json
data = json.load(sys.stdin)
if 'space' in data:
    space = data['space']
    print(f\"📂 Espace: {space.get('name', 'N/A')}")
    print(f\"🔑 Clé: {space.get('key', 'N/A')}")
    print(f\"📝 Type: {space.get('type', 'N/A')}")
    print()
    if 'content' in data and 'results' in data['content']:
        print(f\"📊 Contenu ({len(data['content']['results'])} éléments):\"
        for item in data['content']['results'][:5]:
            print(f\"  • {item.get('title', 'N/A')} (ID: {item.get('id', 'N/A')})\")
else:
    print(json.dumps(data, indent=2))
" 2>/dev/null

    echo ""
    echo "═══════════════════════════════════════════════════════════════"
    echo "4. RECHERCHE DANS L'ESPACE $SPACE_KEY"
    echo "═══════════════════════════════════════════════════════════════"
    echo ""
    echo "Recherche de 'intelligence' dans l'espace $SPACE_KEY..."
    echo ""

    curl -s -X POST "$SERVER_URL/api/confluence/space/$SPACE_KEY/search" \
      -H "Content-Type: application/json" \
      -d "{\"search_query\": \"intelligence\", \"limit\": 5}" | \
        python3 -c "
import sys, json
data = json.load(sys.stdin)
if 'results' in data:
    print(f\"🔍 Résultats trouvés: {len(data['results'])}\")
    print()
    for result in data['results']:
        print(f\"  • {result.get('title', 'N/A')}")
        print(f\"    ID: {result.get('id', 'N/A')}")
        print()
else:
    print(json.dumps(data, indent=2))
" 2>/dev/null

else
    echo ""
    echo "⚠️  Aucun espace trouvé avec 'IA Home'"
    echo "    Vérifiez le nom de l'espace dans votre Confluence"
    echo ""
    echo "Pour tester avec un autre espace, utilisez:"
    echo "  curl -X POST $SERVER_URL/api/confluence/space/search \\"
    echo "    -H 'Content-Type: application/json' \\"
    echo "    -d '{\"name_query\": \"VOTRE_RECHERCHE\"}'"
fi

echo ""
echo "═══════════════════════════════════════════════════════════════"
echo "EXEMPLES D'UTILISATION AVEC CURL"
echo "═══════════════════════════════════════════════════════════════"
echo ""
echo "1. Rechercher un espace par nom:"
echo "   curl -X POST $SERVER_URL/api/confluence/space/search \\"
echo "     -H 'Content-Type: application/json' \\"
echo "     -d '{\"name_query\": \"IA Home\"}'"
echo ""
echo "2. Lister les pages d'un espace (remplacez SRX par votre clé):"
echo "   curl '$SERVER_URL/api/confluence/space/SRX/pages?limit=20'"
echo ""
echo "3. Obtenir le contenu complet d'un espace:"
echo "   curl '$SERVER_URL/api/confluence/space/SRX/content?limit=50'"
echo ""
echo "4. Chercher dans un espace spécifique:"
echo "   curl -X POST $SERVER_URL/api/confluence/space/SRX/search \\"
echo "     -H 'Content-Type: application/json' \\"
echo "     -d '{\"search_query\": \"intelligence artificielle\", \"limit\": 10}'"
echo ""
echo "═══════════════════════════════════════════════════════════════"
echo "✅ TEST TERMINÉ"
echo "═══════════════════════════════════════════════════════════════"
