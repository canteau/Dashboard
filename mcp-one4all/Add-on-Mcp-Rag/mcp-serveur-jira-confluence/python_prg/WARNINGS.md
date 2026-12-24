# Warnings Gradio

Note sur les warnings de dépreciation lors du démarrage de `gradio_unified_agent.py`.

---

## 📋 Contexte

Lors du démarrage de l'interface Gradio, vous pouviez observer des warnings de dépreciation :

```
DeprecationWarning: websockets.legacy is deprecated
DeprecationWarning: websockets.server.WebSocketServerProtocol is deprecated
DeprecationWarning: 'HTTP_422_UNPROCESSABLE_ENTITY' is deprecated
Pandas4Warning: 'future.no_silent_downcasting' is deprecated
Pandas4Warning: The copy keyword is deprecated
```

## ✅ Ces warnings sont NORMAUX et MAINTENANT FILTRÉS

Ces warnings proviennent des **dépendances internes de Gradio**, pas de notre code :

1. **websockets.legacy** - Module déprécié utilisé par uvicorn
2. **uvicorn** (serveur ASGI de Gradio) utilise une API dépréciée de `websockets`
3. **gradio/routes.py** utilise encore `HTTP_422_UNPROCESSABLE_ENTITY`
4. **gradio/queueing.py** utilise pandas avec des paramètres dépréciés (`copy`, `infer_objects`)

## 🔧 Solution appliquée (filtrage système)

### Filtrage au niveau système dans `run.sh` / `run.ps1` ⭐

**La solution simple et efficace** : Les warnings sont supprimés au niveau système via la variable d'environnement `PYTHONWARNINGS=ignore` :

**Linux** :
```bash
PYTHONWARNINGS=ignore python3 gradio_unified_agent.py
```

**Windows** :
```powershell
$env:PYTHONWARNINGS='ignore'
python gradio_unified_agent.py
```

Cette approche :
- ✅ **Console 100% propre** sans aucun warning
- ✅ Capture **tous** les warnings avant même que Python charge les modules
- ✅ Solution simple, sans modification du code Python
- ✅ Facile à activer/désactiver en modifiant le script de lancement

### Pourquoi au niveau système ?

Le filtrage au niveau système (`PYTHONWARNINGS=ignore`) est la meilleure solution car :

1. **Plus efficace** : Supprime les warnings avant le chargement des modules
2. **Plus propre** : Pas de code de filtrage dans les fichiers Python
3. **Plus simple** : Une seule variable d'environnement
4. **Plus flexible** : Facile à désactiver pour le debug (retirer `PYTHONWARNINGS=ignore`)

### Versions des dépendances

Les dépendances sont à jour dans `deps/req_python_deps.txt` :

```txt
gradio>=6.6.0
uvicorn[standard]>=0.32.0
websockets>=14.0
pandas>=3.0.0
```

## 📊 Vérification

Toutes les versions sont récentes. Les warnings subsistent car **Gradio n'a pas encore mis à jour son code** pour les nouvelles APIs de ses dépendances.

## 🎯 Impact sur notre code

**Aucun impact** :
- Notre code n'utilise pas directement ces APIs dépréciées
- Les warnings n'affectent pas le fonctionnement
- L'interface Gradio fonctionne parfaitement

## 🔮 Quand ces warnings disparaîtront ?

Lorsque l'équipe Gradio mettra à jour leur code pour :
- Utiliser la nouvelle API websockets
- Remplacer `HTTP_422_UNPROCESSABLE_ENTITY` par `HTTP_422_UNPROCESSABLE_CONTENT`
- Mettre à jour les appels pandas

En attendant, le filtrage système via `PYTHONWARNINGS=ignore` dans les scripts de lancement garde la console propre.

---

**TL;DR** : Les warnings viennent de Gradio, pas de notre code. Ils sont filtrés automatiquement. ✅
