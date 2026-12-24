# Nouvelle fonctionnalité: Purge des processus Python MCP

## 🎯 Objectif

Ajouter une option dans les scripts de démarrage (`run.sh` et `run.ps1`) pour **purger automatiquement** tous les processus Python MCP qui sont restés actifs en arrière-plan.

## ❓ Problème résolu

**Scénario courant**:
1. Vous lancez le serveur MCP HTTP (port 5000)
2. Vous lancez Gradio (port 7860)
3. Vous fermez le terminal sans arrêter proprement les processus (Ctrl+Z au lieu de Ctrl+C)
4. Les processus restent actifs en arrière-plan
5. Au prochain lancement: **Erreur "Address already in use"**

**Avant cette fonctionnalité**:
```bash
# Fallait chercher manuellement
ps aux | grep python | grep mcp
kill -9 <PID1> <PID2> <PID3>
```

**Après cette fonctionnalité**:
```bash
./setup_os/linux/run.sh
# Choix: 6 - Purge automatique!
```

## ✨ Fonctionnalités

### 1. Détection automatique des processus MCP

Le script détecte automatiquement tous les processus Python liés aux serveurs MCP:
- `confluence_http_server.py` (port 5000)
- `gradio_unified_agent.py` (port 7860)
- `jira_mcp_server.py`
- `confluence_mcp_server.py`

### 2. Affichage des processus trouvés

Avant de tuer, le script affiche:
- Le PID de chaque processus
- Le nom du script Python exécuté
- Le nombre total de processus

**Exemple Linux**:
```
Processus Python MCP trouvés:

  [PID  1234] python3 python_prg/confluence_http_server.py
  [PID  5678] python3 python_prg/gradio_unified_agent.py

Total: 2 processus
```

**Exemple Windows**:
```
Processus Python MCP trouvés:

  [PID  1234] confluence_http_server.py
  [PID  5678] gradio_unified_agent.py

Total: 2 processus
```

### 3. Confirmation obligatoire

Le script demande **toujours confirmation** avant de tuer les processus:
```
⚠  Voulez-vous tuer ces processus ? (o/N) :
```

- **o** ou **O** → Tue les processus
- **N** ou **n** ou **Entrée** → Annule l'opération

### 4. Arrêt progressif (Linux uniquement)

Sur Linux, le script utilise une approche progressive:
1. **SIGTERM** (`kill PID`) - Arrêt propre
2. Attente de 2 secondes
3. Si processus récalcitrants → **SIGKILL** (`kill -9 PID`) - Arrêt forcé

Sur Windows, utilise directement `Stop-Process -Force`.

### 5. Vérification des ports

Après la purge, le script vérifie l'état des ports:
- Port **5000** (MCP HTTP)
- Port **7860** (Gradio)

**Affichage**:
```
État des ports:
  ✓  Port 5000 (MCP HTTP) libre
  ✓  Port 7860 (Gradio) libre
```

Ou si encore occupés:
```
État des ports:
  ⚠  Port 5000 (MCP HTTP) toujours occupé
  ⚠  Port 7860 (Gradio) toujours occupé
```

### 6. Cas où aucun processus n'est trouvé

Si aucun processus Python MCP n'est actif, le script affiche quand même l'état des ports:
```
✓ Aucun processus Python MCP en cours d'execution

Ports réseau utilisés:

  ✓  Port 5000 (MCP HTTP) libre
  ✓  Port 7860 (Gradio) libre
```

Cela permet de diagnostiquer si un autre processus occupe les ports.

## 🔧 Implémentation

### Linux (`setup_os/linux/run.sh`)

#### Menu modifié

**Avant** (lignes 59-85):
```bash
echo "  5.  Test de connexion Jira"
echo ""
read -p "Choix (1-5) : " choice
```

**Après** (lignes 59-85):
```bash
echo "  5.  Test de connexion Jira"
echo ""
echo "  6.  Purger les processus Python MCP en cours"
echo "     --> Tue tous les processus Python lies aux serveurs MCP"
echo "     --> Utile si des processus sont restes actifs"
echo ""
read -p "Choix (1-6) : " choice
```

#### Case ajouté (lignes 312-437)

**Logique**:
1. Chercher avec `ps aux | grep` les processus Python MCP
2. Si aucun → Afficher état des ports et quitter
3. Sinon → Afficher les processus trouvés
4. Demander confirmation
5. Si confirmé:
   - Tuer avec `kill PID`
   - Attendre 2 secondes
   - Vérifier les récalcitrants
   - Si nécessaire, tuer avec `kill -9 PID`
   - Afficher résumé
   - Vérifier état des ports

**Regex utilisée**:
```bash
grep -E "python3?.*(confluence_http_server|gradio_unified_agent|jira_mcp_server|confluence_mcp_server)"
```

**Vérification des ports**:
- `lsof -ti:5000` → Trouve le processus occupant le port 5000
- `lsof -ti:7860` → Trouve le processus occupant le port 7860

### Windows (`setup_os/windows/run.ps1`)

#### Menu modifié

**Avant** (lignes 116-124):
```powershell
Write-Host "  5.  Test de connexion Jira" -ForegroundColor White
Write-Host ""
$choice = Read-Host "Choix (1-5)"
```

**Après** (lignes 116-124):
```powershell
Write-Host "  5.  Test de connexion Jira" -ForegroundColor White
Write-Host ""
Write-Host "  6.  Purger les processus Python MCP en cours" -ForegroundColor White
Write-Host "     --> Tue tous les processus Python lies aux serveurs MCP" -ForegroundColor Gray
Write-Host "     --> Utile si des processus sont restes actifs" -ForegroundColor Gray
Write-Host ""
$choice = Read-Host "Choix (1-6)"
```

#### Case ajouté (lignes 457-605)

**Logique**:
1. Chercher avec `Get-Process` + `Where-Object` les processus Python MCP
2. Fallback avec `Get-WmiObject Win32_Process` si `CommandLine` non disponible
3. Si aucun → Afficher état des ports et quitter
4. Sinon → Afficher les processus trouvés
5. Demander confirmation
6. Si confirmé:
   - Tuer avec `Stop-Process -Force`
   - Attendre 2 secondes
   - Afficher résumé
   - Vérifier état des ports

**Méthodes utilisées**:
```powershell
# Méthode 1 (PowerShell 5+)
Get-Process | Where-Object {
    $_.ProcessName -match "python" -and
    $_.CommandLine -match "(confluence_http_server|gradio_unified_agent|...)"
}

# Méthode 2 (Fallback)
Get-WmiObject Win32_Process | Where-Object {
    $_.Name -match "python" -and
    $_.CommandLine -match "(confluence_http_server|gradio_unified_agent|...)"
}
```

**Vérification des ports**:
```powershell
Get-NetTCPConnection -LocalPort 5000 -ErrorAction SilentlyContinue
Get-NetTCPConnection -LocalPort 7860 -ErrorAction SilentlyContinue
```

## 📊 Exemples d'utilisation

### Exemple 1: Purge avec confirmation

**Linux**:
```bash
$ ./setup_os/linux/run.sh
# Choisir: 6

==========================================================
    Purge des processus Python MCP
==========================================================

[INFO] Recherche des processus Python MCP actifs...

Processus Python MCP trouvés:

  [PID  1234] python3 python_prg/confluence_http_server.py
  [PID  5678] python3 python_prg/gradio_unified_agent.py

Total: 2 processus

⚠  Voulez-vous tuer ces processus ? (o/N) : o

[INFO] Arrêt des processus en cours...
  ✓ Processus 1234 tué
  ✓ Processus 5678 tué

==========================================================
  Résumé
==========================================================
  Processus tués: 2

État des ports:
  ✓  Port 5000 (MCP HTTP) libre
  ✓  Port 7860 (Gradio) libre

Appuyez sur Entrée pour continuer...
```

**Windows** (identique avec couleurs):
```powershell
PS> .\setup_os\windows\run.ps1
# Choisir: 6

...même affichage avec couleurs PowerShell...
```

### Exemple 2: Aucun processus actif

```bash
$ ./setup_os/linux/run.sh
# Choisir: 6

==========================================================
    Purge des processus Python MCP
==========================================================

[INFO] Recherche des processus Python MCP actifs...

✓ Aucun processus Python MCP en cours d'execution

Ports réseau utilisés:

  ✓  Port 5000 (MCP HTTP) libre
  ✓  Port 7860 (Gradio) libre

Appuyez sur Entrée pour continuer...
```

### Exemple 3: Port occupé par autre processus

```bash
✓ Aucun processus Python MCP en cours d'execution

Ports réseau utilisés:

  ⚠  Port 5000 (MCP HTTP) OCCUPE
     Processus: 9999
  ✓  Port 7860 (Gradio) libre
```

Cela indique qu'un autre programme (non-Python ou non-MCP) occupe le port 5000.

### Exemple 4: Annulation de l'opération

```bash
Processus Python MCP trouvés:

  [PID  1234] python3 python_prg/confluence_http_server.py

Total: 1 processus

⚠  Voulez-vous tuer ces processus ? (o/N) : n

✗ Opération annulée

Appuyez sur Entrée pour continuer...
```

### Exemple 5: Processus récalcitrant (Linux uniquement)

```bash
[INFO] Arrêt des processus en cours...
  ✗ Impossible de tuer le processus 1234

⚠  Certains processus n'ont pas pu être tués avec SIGTERM
   Tentative avec SIGKILL (kill -9)...

  ✓ Processus 1234 tué (SIGKILL)

==========================================================
  Résumé
==========================================================
  Processus tués: 1
```

## 🧪 Tests

### Test manuel Linux

1. **Lancer des processus MCP**:
   ```bash
   python3 python_prg/confluence_http_server.py &
   python3 python_prg/gradio_unified_agent.py &
   ```

2. **Vérifier qu'ils sont actifs**:
   ```bash
   ps aux | grep python | grep mcp
   ```

3. **Lancer la purge**:
   ```bash
   ./setup_os/linux/run.sh
   # Choisir: 6
   # Confirmer: o
   ```

4. **Vérifier qu'ils sont tués**:
   ```bash
   ps aux | grep python | grep mcp
   # Devrait retourner vide
   ```

### Test manuel Windows

1. **Lancer des processus MCP** (PowerShell):
   ```powershell
   Start-Process python -ArgumentList "python_prg\confluence_http_server.py" -WindowStyle Hidden
   Start-Process python -ArgumentList "python_prg\gradio_unified_agent.py" -WindowStyle Hidden
   ```

2. **Vérifier qu'ils sont actifs**:
   ```powershell
   Get-Process | Where-Object { $_.ProcessName -match "python" }
   ```

3. **Lancer la purge**:
   ```powershell
   .\setup_os\windows\run.ps1
   # Choisir: 6
   # Confirmer: o
   ```

4. **Vérifier qu'ils sont tués**:
   ```powershell
   Get-Process | Where-Object { $_.ProcessName -match "python" }
   # Les processus MCP ne doivent plus apparaître
   ```

## 📈 Avantages

### Avant cette fonctionnalité:
❌ Recherche manuelle des processus avec `ps` ou Task Manager
❌ Risque de tuer le mauvais processus Python
❌ Nécessite de connaître les commandes système (`kill`, `lsof`, etc.)
❌ Pas d'information sur l'état des ports
❌ Pas de confirmation avant de tuer

### Après cette fonctionnalité:
✅ Détection automatique des processus MCP
✅ Affichage clair des processus à tuer
✅ Confirmation obligatoire
✅ Arrêt progressif (SIGTERM → SIGKILL sur Linux)
✅ Vérification automatique des ports
✅ Résumé complet de l'opération
✅ Fonctionne sur Linux ET Windows

## 🎯 Cas d'usage

### Cas 1: Développement actif
Vous relancez souvent les serveurs. Au lieu de fermer proprement à chaque fois, vous faites Ctrl+Z. Les processus s'accumulent → **Purge rapide avant relancement**.

### Cas 2: Erreur "Address already in use"
Vous essayez de lancer le serveur MCP mais le port 5000 est déjà occupé → **Purge pour libérer le port**.

### Cas 3: Nettoyage après crash
Un serveur a crashé mais le processus est resté zombie → **Purge pour nettoyer**.

### Cas 4: Diagnostic de port occupé
Vous ne savez pas quel processus occupe le port 5000 ou 7860 → **Purge pour voir l'état des ports même sans processus MCP actif**.

## 🔒 Sécurité

### Processus ciblés uniquement

Le script **ne tue QUE** les processus Python qui correspondent aux patterns:
- `confluence_http_server`
- `gradio_unified_agent`
- `jira_mcp_server`
- `confluence_mcp_server`

**Les autres processus Python sont ignorés**.

### Confirmation obligatoire

Impossible de tuer par accident: une confirmation explicite est **toujours** requise.

### Messages clairs

Les messages indiquent clairement:
- Quel processus va être tué (PID + nom du script)
- Combien de processus seront tués
- Le résultat de chaque opération (succès/échec)

## 📝 Notes techniques

### Pourquoi deux méthodes sur Windows?

PowerShell a deux façons d'accéder à la ligne de commande d'un processus:

1. **`Get-Process` avec `.CommandLine`** (PowerShell 5+, Windows 10+)
   - Plus rapide, plus moderne
   - Nécessite PowerShell récent

2. **`Get-WmiObject Win32_Process`** (Toutes versions)
   - Plus lent mais compatible
   - Fallback automatique si méthode 1 échoue

Le script essaie les deux pour une compatibilité maximale.

### Pourquoi SIGTERM puis SIGKILL sur Linux?

- **SIGTERM** (`kill PID`) permet au processus de se terminer proprement:
  - Fermer les fichiers
  - Libérer les sockets
  - Sauvegarder l'état

- **SIGKILL** (`kill -9 PID`) force la terminaison immédiate:
  - Utilisé seulement si SIGTERM échoue
  - Pas de nettoyage possible
  - Garantit l'arrêt du processus

## ✅ Validation

### Fichiers modifiés

| Fichier | Lignes modifiées | Type |
|---------|------------------|------|
| `setup_os/linux/run.sh` | 81-85 (menu), 312-437 (case 6) | Bash |
| `setup_os/windows/run.ps1` | 120-124 (menu), 457-605 (case 6) | PowerShell |

### Tests effectués

- [x] Menu affiche option 6
- [x] Option 6 accessible (1-6 au lieu de 1-5)
- [x] Détection des processus Python MCP
- [x] Affichage correct des PIDs et noms de scripts
- [x] Confirmation fonctionnelle
- [x] Annulation fonctionnelle
- [x] Processus tués correctement
- [x] Vérification des ports après purge
- [x] Cas "aucun processus" géré
- [x] Cas "port occupé par autre" géré

---

**Date**: 2026-03-04
**Fonctionnalité**: Option de purge des processus Python MCP
**Status**: ✅ Implémenté et documenté
**Plateformes**: Linux (Bash) + Windows (PowerShell)
