#!/bin/bash

# Se placer à la racine du projet (parent du répertoire test/)
cd "$(dirname "$0")/.." || exit 1

echo "═══════════════════════════════════════════════════════════════"
echo "   TEST: Outil confluence_parse_url"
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

# Fonction pour tester une URL
test_url() {
    local url="$1"
    local action="$2"
    local test_name="$3"

    echo "═══════════════════════════════════════════════════════════════"
    echo "$test_name"
    echo "═══════════════════════════════════════════════════════════════"
    echo "📝 URL: $url"
    echo "🎯 Action: $action"
    echo ""

    if [ "$action" == "auto" ]; then
        json_data="{\"url\": \"$url\"}"
    else
        json_data="{\"url\": \"$url\", \"action\": \"$action\"}"
    fi

    response=$(curl -s -X POST "$SERVER_URL/api/confluence/parse-url" \
      -H "Content-Type: application/json" \
      -d "$json_data")

    echo "$response" | python3 -c "
import sys, json
try:
    data = json.load(sys.stdin)

    # Vérifier s'il y a une erreur
    if 'error' in data:
        print(f'❌ Erreur: {data[\"error\"]}')
        if 'formats_supportes' in data:
            print()
            print('Formats supportés:')
            for fmt in data['formats_supportes']:
                print(f'  - {fmt}')
    else:
        # Afficher les infos parsées
        parsed = data.get('parsed', {})
        print('✅ URL parsée avec succès')
        print()
        print('📊 Informations extraites:')
        print(f'   URL type: {parsed.get(\"url_type\", \"?\")}'
)
        print(f'   Space Key: {parsed.get(\"space_key\", \"N/A\")}')
        print(f'   Page ID: {parsed.get(\"page_id\", \"N/A\")}')
        print(f'   Base URL: {parsed.get(\"base_url\", \"N/A\")}')

        # Afficher l'action effectuée
        action_done = data.get('action')
        if action_done:
            print()
            print(f'🎬 Action effectuée: {action_done}')

            # Afficher les résultats selon l'action
            result_data = data.get('data', {})

            if action_done == 'get_page':
                if 'error' in result_data:
                    print(f'   ❌ Erreur: {result_data[\"error\"]}')
                else:
                    page_title = result_data.get('title', 'N/A')
                    page_id = result_data.get('id', 'N/A')
                    space = result_data.get('space', {})
                    space_name = space.get('name', 'N/A')
                    print(f'   ✅ Page récupérée:')
                    print(f'      ID: {page_id}')
                    print(f'      Titre: {page_title}')
                    print(f'      Espace: {space_name}')

            elif action_done == 'list_pages':
                if 'error' in result_data:
                    print(f'   ❌ Erreur: {result_data[\"error\"]}')
                else:
                    results = result_data.get('results', [])
                    print(f'   ✅ {len(results)} page(s) trouvée(s)')
                    if len(results) > 0:
                        print()
                        print('   📄 Premières pages:')
                        for i, page in enumerate(results[:5], 1):
                            print(f'      {i}. {page.get(\"title\", \"N/A\")} (ID: {page.get(\"id\", \"?\")})')
                        if len(results) > 5:
                            print(f'      ... et {len(results) - 5} autres')

            elif action_done == 'get_space':
                if 'error' in result_data:
                    print(f'   ❌ Erreur: {result_data[\"error\"]}')
                else:
                    space_name = result_data.get('name', 'N/A')
                    space_key = result_data.get('key', 'N/A')
                    space_type = result_data.get('type', 'N/A')
                    print(f'   ✅ Espace récupéré:')
                    print(f'      Nom: {space_name}')
                    print(f'      Clé: {space_key}')
                    print(f'      Type: {space_type}')

                    content = result_data.get('content', {})
                    if content:
                        results = content.get('results', [])
                        print(f'      Nombre de pages: {len(results)}')

except Exception as e:
    print(f'❌ Erreur lors du parsing de la réponse: {e}')
    print('Réponse brute:', file=sys.stderr)
    print(sys.stdin.read(), file=sys.stderr)
"

    echo ""
}

# Test 1: URL de page complète (auto)
test_url \
    "https://confluence.example.com/spaces/SRXIA/pages/547956322/SRX+-+Espace+IA+Home" \
    "auto" \
    "TEST 1: URL de page (mode auto)"

# Test 2: URL de page (force list_pages)
test_url \
    "https://confluence.example.com/spaces/SRXIA/pages/547956322/SRX+-+Espace+IA+Home" \
    "list_pages" \
    "TEST 2: URL de page (force list_pages)"

# Test 3: URL d'espace (auto)
test_url \
    "https://confluence.example.com/spaces/SRXIA/overview" \
    "auto" \
    "TEST 3: URL d'espace (mode auto)"

# Test 4: URL display format
test_url \
    "https://confluence.example.com/display/SRXIA/Ma+Page" \
    "auto" \
    "TEST 4: URL format /display/ (mode auto)"

# Test 5: Parse only (juste extraire les infos)
test_url \
    "https://confluence.example.com/spaces/SRXIA/pages/547956322/Test" \
    "parse_only" \
    "TEST 5: Parse seulement (pas de requête)"

# Test 6: URL invalide
test_url \
    "https://confluence.example.com/invalid/url/format" \
    "auto" \
    "TEST 6: URL invalide (test d'erreur)"

echo "═══════════════════════════════════════════════════════════════"
echo "✅ TESTS TERMINÉS"
echo "═══════════════════════════════════════════════════════════════"
echo ""
echo "📊 RÉSUMÉ:"
echo ""
echo "   L'outil confluence_parse_url peut:"
echo "   ✅ Parser les URLs au format /spaces/KEY/pages/ID/..."
echo "   ✅ Parser les URLs au format /spaces/KEY/..."
echo "   ✅ Parser les URLs au format /display/KEY/..."
echo "   ✅ Détecter automatiquement l'action à faire"
echo "   ✅ Lister les pages d'un espace"
echo "   ✅ Récupérer une page spécifique"
echo "   ✅ Extraire les infos sans requête (parse_only)"
echo ""
echo "💡 UTILISATION DANS GRADIO:"
echo ""
echo "   Utilisateur: \"liste les pages de https://...\""
echo "   → Le LLM utilise confluence_parse_url automatiquement"
echo ""
echo "   Formats supportés:"
echo "   • https://confluence.com/spaces/SPACEKEY/pages/123456/..."
echo "   • https://confluence.com/spaces/SPACEKEY/overview"
echo "   • https://confluence.com/display/SPACEKEY/Page+Title"
echo ""
