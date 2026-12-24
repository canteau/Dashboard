# Cache de session MCP

## 📁 Description

Ce répertoire contient le cache persistant pour les agents MCP (Gradio, Copilot local).

Le cache stocke les pages et espaces Confluence récemment consultés pour :
- ✅ Améliorer les performances (pas besoin de re-chercher)
- ✅ Fournir un contexte aux requêtes suivantes
- ✅ Persister entre les redémarrages de l'agent

---

## 📄 Fichier de cache

### `mcp_session_cache.json`

Structure du fichier :

```json
{
  "last_updated": "2026-03-01T18:45:00.123456",
  "ttl_hours": 24,
  "pages": {
    "123456": {
      "title": "Documentation API",
      "space": "DEV",
      "url": "https://confluence.example.com/pages/123456",
      "cached_at": "2026-03-01T18:30:00.123456"
    }
  },
  "spaces": {
    "DEV": {
      "name": "Développement",
      "cached_at": "2026-03-01T18:30:00.123456"
    }
  },
  "last_search_results": ["123456", "789012"]
}
```

---

## ⏰ TTL (Time To Live)

**Durée de vie par défaut** : 24 heures

### Nettoyage automatique

Le cache est nettoyé automatiquement au démarrage de Gradio :
- ✅ Fichier complet expiré → Supprimé
- ✅ Entrées individuelles expirées → Ignorées lors du chargement
- ✅ Entrées valides → Chargées en mémoire

### Configuration

Pour changer le TTL, modifier dans `gradio_unified_agent.py` :

```python
self.cache_ttl_hours = 24  # Changer à 48, 72, etc.
```

---

## 🔄 Fonctionnement

### 1. Au démarrage de Gradio

```
[CACHE] 📂 CHARGEMENT: Aucun cache sur disque, démarrage avec cache vide
```

Ou si cache existant :

```
[CACHE] ✅ CHARGEMENT: Cache chargé depuis disque (12 pages, 5 espaces, âge: 3.2h)
```

### 2. Lors d'une recherche Confluence

```
[CACHE] 💾 AJOUT PAGES: 5 page(s) ajoutée(s) au cache (Total: 17 pages en mémoire)
[CACHE] 💾 SAUVEGARDE: Cache sauvegardé sur disque (17 pages, 5 espaces)
```

### 3. Lors du vidage manuel (bouton "Vider le cache")

```
[CACHE] 🗑️ VIDAGE: Cache vidé (17 pages, 5 espaces supprimés)
[CACHE] 🗑️ DISQUE: Fichier de cache supprimé du disque
```

---

## 🎯 Utilisation

### Via l'interface Gradio

**Bouton "💾 Vider le cache"** :
- Vide le cache en mémoire
- Supprime le fichier sur disque
- Affiche un message de confirmation

### Via les logs

Tous les événements du cache sont loggés dans :
```
logs/mcp_log_YYYYMMDD.log
```

Exemple :
```bash
# Voir les événements du cache
grep "CACHE" logs/mcp_log_20260301.log

# Suivre en temps réel
tail -f logs/mcp_log_$(date +%Y%m%d).log | grep CACHE
```

---

## 🧹 Maintenance

### Suppression manuelle

```bash
# Supprimer le cache
rm cache/mcp_session_cache.json

# Vider complètement le répertoire
rm -rf cache/*
```

### Analyse du cache

```bash
# Voir le contenu du cache
cat cache/mcp_session_cache.json | jq .

# Compter les pages en cache
cat cache/mcp_session_cache.json | jq '.pages | length'

# Voir l'âge du cache
cat cache/mcp_session_cache.json | jq '.last_updated'
```

---

## 📊 Statistiques

### Taille du cache

Le fichier JSON peut atteindre quelques Ko à plusieurs Mo selon :
- Nombre de pages consultées
- Longueur des titres et URLs
- Nombre d'espaces

**Taille typique** :
- 10 pages : ~2 KB
- 100 pages : ~15 KB
- 1000 pages : ~150 KB

### Performances

| Opération | Temps |
|-----------|-------|
| Chargement au démarrage | ~10-50ms |
| Sauvegarde après recherche | ~5-20ms |
| Vidage du cache | <1ms |

---

## 🔐 Sécurité

⚠️ **Attention** :
- Le cache contient les titres et URLs des pages consultées
- Ne contient PAS le contenu des pages
- Ne contient PAS de tokens ou credentials
- Accessible en lecture par tous les utilisateurs du serveur

Si nécessaire, sécuriser l'accès :
```bash
chmod 700 cache/
chmod 600 cache/*.json
```

---

## 🐛 Dépannage

### Le cache ne se charge pas

```bash
# Vérifier les permissions
ls -la cache/

# Vérifier la syntaxe JSON
cat cache/mcp_session_cache.json | jq . > /dev/null && echo "JSON valide" || echo "JSON invalide"

# Régénérer le cache
rm cache/mcp_session_cache.json
# Relancer l'agent et faire une recherche
```

### Le cache est corrompu

```bash
# Sauvegarder l'ancien
mv cache/mcp_session_cache.json cache/mcp_session_cache.json.bak

# Relancer l'agent (créera un nouveau cache vide)
```

### Le cache ne s'auto-sauvegarde pas

Vérifier les logs :
```bash
grep "SAUVEGARDE" logs/mcp_log_$(date +%Y%m%d).log
```

Si vide, vérifier :
- Permissions d'écriture sur `cache/`
- Espace disque disponible
- Logs d'erreur dans le terminal Gradio

---

## 📝 Notes techniques

### Format de timestamp

Les timestamps utilisent le format ISO 8601 :
```python
datetime.now().isoformat()
# Exemple: "2026-03-01T18:45:23.123456"
```

### Compatibilité

✅ Compatible avec :
- Linux
- macOS
- Windows

Le format JSON est portable entre tous les OS.

---

**Version** : 1.1
**Dernière mise à jour** : 2026-06-02
