#!/bin/bash
echo "═══════════════════════════════════════════════════════════════"
echo "   DEBUG: LISTE DE TOUS LES ESPACES CONFLUENCE"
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
echo "TOUS LES ESPACES DISPONIBLES"
echo "═══════════════════════════════════════════════════════════════"
echo ""

curl -s "$SERVER_URL/api/confluence/spaces?limit=100" | python3 << 'PYEOF'
import sys, json

data = json.load(sys.stdin)

if 'results' in data:
    print(f"📊 Nombre total d'espaces: {len(data['results'])}")
    print()
    print("Liste complète:")
    print("-" * 80)

    for i, space in enumerate(data['results'], 1):
        key = space.get('key', 'N/A')
        name = space.get('name', 'N/A')
        space_type = space.get('type', 'N/A')
        print(f"{i:3d}. 🔑 {key:15s} | 📝 {name}")

    print()
    print("=" * 80)
    print("RECHERCHE D'ESPACES CONTENANT 'IA' OU 'INTELLIGENCE'")
    print("=" * 80)
    print()

    found_ia = []
    for space in data['results']:
        name_lower = space.get('name', '').lower()
        if 'ia' in name_lower or 'intelligence' in name_lower or 'ai' in name_lower:
            found_ia.append(space)

    if found_ia:
        print(f"✅ {len(found_ia)} espace(s) trouvé(s):")
        print()
        for space in found_ia:
            print(f"  🔑 Clé: {space.get('key')}")
            print(f"  📝 Nom: {space.get('name')}")
            print(f"  🏷️  Type: {space.get('type')}")
            print()
    else:
        print("❌ Aucun espace contenant 'IA' ou 'intelligence' trouvé")
        print()
        print("💡 CONSEIL: Cherchez manuellement dans la liste ci-dessus")
        print("   Le nom exact peut être différent de ce que vous pensez")

    print()
    print("=" * 80)
    print("TEST DE RECHERCHE AVEC DIFFÉRENTES REQUÊTES")
    print("=" * 80)
    print()

    test_queries = [
        "IA Home",
        "IA",
        "Espace IA",
        "SRX",
        "Home"
    ]

    import unicodedata

    def normalize(text):
        text = unicodedata.normalize('NFD', text)
        text = ''.join(char for char in text if unicodedata.category(char) != 'Mn')
        return text.lower().strip()

    for query in test_queries:
        query_normalized = normalize(query)
        query_words = query_normalized.split()

        matches = []
        for space in data['results']:
            space_name = space.get('name', '')
            space_name_normalized = normalize(space_name)

            # Test correspondance
            if query_normalized in space_name_normalized:
                matches.append((space, "exact"))
            elif all(word in space_name_normalized for word in query_words if len(word) > 1):
                matches.append((space, "all_words"))

        print(f"Requête: \"{query}\"")
        if matches:
            print(f"  ✅ {len(matches)} résultat(s):")
            for space, match_type in matches[:3]:
                print(f"     • {space.get('key')} - {space.get('name')} ({match_type})")
        else:
            print(f"  ❌ Aucun résultat")
        print()

else:
    print("❌ Erreur lors de la récupération des espaces")
    print(json.dumps(data, indent=2))
PYEOF

echo ""
echo "═══════════════════════════════════════════════════════════════"
echo "COMMENT UTILISER L'ESPACE TROUVÉ"
echo "═══════════════════════════════════════════════════════════════"
echo ""
echo "Si vous avez trouvé votre espace, utilisez sa CLÉ (key) dans:"
echo ""
echo "1. Via l'API REST:"
echo "   curl http://localhost:5000/api/confluence/space/VOTRE_CLE/pages?limit=50"
echo ""
echo "2. Via Gradio, dites au LLM:"
echo "   \"liste les pages de l'espace VOTRE_CLE\""
echo ""
echo "3. Ou utilisez le nom exact:"
echo "   \"cherche les pages dans l'espace [NOM EXACT TROUVÉ CI-DESSUS]\""
echo ""
echo "═══════════════════════════════════════════════════════════════"
