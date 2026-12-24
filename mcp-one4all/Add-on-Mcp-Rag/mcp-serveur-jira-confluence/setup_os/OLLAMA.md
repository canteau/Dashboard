# Script de gestion Ollama

Ce script centralise toutes les opérations liées à Ollama pour éviter la duplication de code.

Path : `setup_os/linux/ollama.sh` (identique pour Windows via le dossier `setup_os/windows`)

## 🎯 Objectif

- **Séparation des préoccupations** : Toute la logique Ollama est dans `ollama.sh`
- **Réutilisabilité** : Le script Python appelle simplement `ollama.sh`
- **Maintenabilité** : Un seul endroit à modifier pour les opérations Ollama
- **Testabilité** : Facile de tester les commandes indépendamment

## 📋 Commandes disponibles

### Installation

```bash
./ollama.sh install
```
Installe Ollama sur le système si pas déjà installé.

### Statut

```bash
./ollama.sh status
```
Vérifie si Ollama est installé et actif.
- Exit 0 : OK
- Exit 1 : Non installé
- Exit 2 : Installé mais pas actif

### Démarrage/Arrêt

```bash
./ollama.sh start    # Démarre le service
./ollama.sh stop     # Arrête le service
```

### Gestion des modèles

```bash
./ollama.sh list                    # Liste les modèles installés
./ollama.sh pull qwen2.5:1.5b       # Télécharge un modèle
./ollama.sh check-model qwen2.5:1.5b # Vérifie si installé (exit 0 si OK)
./ollama.sh info qwen2.5:1.5b       # Affiche les infos du modèle
```

### Préchargement

```bash
./ollama.sh preload qwen2.5:1.5b
```
Charge le modèle en mémoire pour des réponses plus rapides.

### Test

```bash
./ollama.sh test qwen2.5:1.5b
```
Envoie une requête simple pour vérifier que le modèle fonctionne.

## 🔧 Utilisation dans le code Python

### Avant (code dupliqué)

```python
def check_agents_availability(self):
    try:
        requests.get(f"{self.agents['ollama']['url']}/api/tags", timeout=2)
        self.agents['ollama']['available'] = True
    except:
        self.agents['ollama']['available'] = False

def preload_ollama(self):
    try:
        payload = {
            "model": self.agents['ollama']['model'],
            "messages": [{"role": "user", "content": "test"}],
            "stream": False
        }
        requests.post(f"{self.agents['ollama']['url']}/api/chat",
                     json=payload, timeout=180)
    except Exception as e:
        print(f"Erreur: {e}")
```

### Après (appel au script)

```python
def check_agents_availability(self):
    script_path = os.path.join(os.path.dirname(__file__), "ollama.sh")
    result = subprocess.run([script_path, 'status'],
                          capture_output=True, timeout=3)
    self.agents['ollama']['available'] = (result.returncode == 0)

def preload_ollama(self):
    script_path = os.path.join(os.path.dirname(__file__), "ollama.sh")
    subprocess.run([script_path, 'preload', self.agents['ollama']['model']],
                  timeout=180)
```

## 🎨 Codes de sortie

| Code | Signification |
|------|---------------|
| 0 | Succès |
| 1 | Erreur générale (non installé, erreur d'exécution) |
| 2 | Installé mais pas actif (status uniquement) |

## 📊 Avantages

✅ **Moins de code Python** : Plus besoin de dupliquer la logique Ollama
✅ **Plus maintenable** : Un seul script à modifier
✅ **Plus testable** : Testez les commandes directement dans le terminal
✅ **Plus lisible** : Le code Python est plus simple
✅ **Réutilisable** : Le script peut être utilisé par d'autres outils

## 🔗 Intégration

Le script est automatiquement utilisé par :
- `gradio_unified_agent.py` : Vérification du statut et préchargement
- `run.sh` : Démarrage automatique d'Ollama
- `setup.sh` : Installation initiale (à venir)

## 🛠️ Variables d'environnement

```bash
export OLLAMA_URL="http://localhost:11434"  # URL personnalisée
```

## 📝 Exemples d'utilisation

### Workflow complet

```bash
# 1. Installation
./ollama.sh install

# 2. Démarrage
./ollama.sh start

# 3. Téléchargement d'un modèle léger
./ollama.sh pull qwen2.5:1.5b

# 4. Test du modèle
./ollama.sh test qwen2.5:1.5b

# 5. Préchargement en mémoire
./ollama.sh preload qwen2.5:1.5b

# 6. Vérification du statut
./ollama.sh status && echo "Prêt à utiliser !"
```

### Utilisation dans un script bash

```bash
#!/bin/bash

# Vérifier si Ollama est disponible
if ./ollama.sh status; then
    echo "Ollama est prêt"
else
    echo "Démarrage d'Ollama..."
    ./ollama.sh start
fi

# Vérifier si le modèle est installé
if ! ./ollama.sh check-model qwen2.5:1.5b; then
    echo "Installation du modèle..."
    ./ollama.sh pull qwen2.5:1.5b
fi
```

## 🔍 Debugging

Pour voir les commandes curl en détails :

```bash
set -x  # Active le mode debug
./ollama.sh test qwen2.5:1.5b
set +x  # Désactive le mode debug
```

## 📚 Documentation complète

Pour voir toutes les options :

```bash
./ollama.sh help
```