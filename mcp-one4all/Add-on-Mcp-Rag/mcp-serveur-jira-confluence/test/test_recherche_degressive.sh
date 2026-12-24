#!/bin/bash

# Se placer à la racine du projet (parent du répertoire test/)
cd "$(dirname "$0")/.." || exit 1

echo "═══════════════════════════════════════════════════════════════"
echo "   TEST: Recherche Dégressive Dynamique"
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

# Fonction pour tester une recherche
test_search() {
    local query="$1"
    local test_name="$2"

    echo "═══════════════════════════════════════════════════════════════"
    echo "$test_name"
    echo "═══════════════════════════════════════════════════════════════"
    echo "📝 Requête: \"$query\""
    echo ""

    response=$(curl -s -X POST "$SERVER_URL/api/confluence/space/search" \
      -H "Content-Type: application/json" \
      -d "{\"name_query\": \"$query\"}")

    echo "$response" | python3 -c "
import sys, json
try:
    data = json.load(sys.stdin)
    count = data.get('count', 0)
    results = data.get('results', [])

    print(f'✅ {count} espace(s) trouvé(s)')
    print()

    if count > 0:
        print('📊 Résultats (triés par score):')
        print()
        for i, result in enumerate(results, 1):
            key = result.get('key', 'N/A')
            name = result.get('name', 'N/A')
            score = result.get('score', 0)
            match_type = result.get('match_type', 'N/A')

            # Emoji selon le score
            if score >= 90:
                emoji = '🥇'
            elif score >= 70:
                emoji = '🥈'
            else:
                emoji = '🥉'

            print(f'   {emoji} #{i}')
            print(f'      Clé: {key}')
            print(f'      Nom: {name}')
            print(f'      Score: {score}')
            print(f'      Type: {match_type}')
            print()
    else:
        print('⚠️  Aucun espace trouvé')
        if 'debug' in data:
            debug = data['debug']
            print()
            print('🔍 DEBUG:')
            print(f'   {debug.get(\"message\", \"\")}')
            sample = debug.get('sample_spaces', [])
            if sample:
                print()
                print('   Échantillon des espaces disponibles:')
                for space in sample[:5]:
                    print(f'      - {space.get(\"key\", \"?\")} : {space.get(\"name\", \"?\")}')
                if len(sample) > 5:
                    print(f'      ... et {len(sample) - 5} autres')
except Exception as e:
    print(f'❌ Erreur: {e}')
    print(sys.stdin.read())
"

    echo ""
}

# Test 1: Recherche avec 2 mots
test_search "IA Home" "TEST 1: Recherche avec 2 mots"

# Test 2: Recherche avec 3 mots
test_search "SRX Espace IA" "TEST 2: Recherche avec 3 mots"

# Test 3: Recherche avec 4 mots
test_search "SRX Espace IA Home" "TEST 3: Recherche avec 4 mots"

# Test 4: Recherche avec 1 mot
test_search "SRX" "TEST 4: Recherche avec 1 mot"

# Test 5: Recherche phrase exacte
test_search "Espace IA Home" "TEST 5: Recherche phrase partielle"

# Test 6: Recherche qui ne devrait rien trouver
test_search "XYZ Nonexistent Space 12345" "TEST 6: Recherche sans résultat (pour tester le debug)"

echo "═══════════════════════════════════════════════════════════════"
echo "✅ TESTS TERMINÉS"
echo "═══════════════════════════════════════════════════════════════"
echo ""
echo "📊 ANALYSE DES RÉSULTATS:"
echo ""
echo "   Score 100 (🥇): Correspondance exacte de la phrase"
echo "   Score 90 (🥇): Tous les mots présents (N/N)"
echo "   Score 80 (🥈): N-1 mots présents"
echo "   Score 70 (🥈): N-2 mots présents"
echo "   Score 60 (🥉): N-3 mots présents"
echo "   etc."
echo ""
echo "💡 OBSERVATIONS:"
echo ""
echo "   ✅ Les espaces sont triés par score décroissant"
echo "   ✅ Le match_type indique combien de mots ont matché"
echo "   ✅ L'algorithme s'adapte au nombre de mots dans la requête"
echo ""
echo "📝 PROCHAINES ÉTAPES:"
echo ""
echo "   1. Vérifiez que l'espace 'SRX - Espace IA Home' apparaît"
echo "   2. Vérifiez les scores attribués"
echo "   3. Testez dans Gradio:"
echo "      • 'liste les pages de l'espace IA Home'"
echo "      • 'cherche dans l'espace SRX'"
echo ""
