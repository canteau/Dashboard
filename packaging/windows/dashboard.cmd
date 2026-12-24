@echo off
REM Lanceur du Dashboard installe par le MSI (raccourcis Menu Demarrer et Bureau).
REM 1) premier lancement / mise a jour : first-run.ps1 cree les environnements Python et telecharge le modele LLM ;
REM 2) demarre Electron. Les donnees (tuiles, coffre, reglages) restent dans le dossier d'installation (par utilisateur).
setlocal
set "DIR=%~dp0"
set "DIR=%DIR:~0,-1%"
if /i "%~1"=="--version" ( for /f "usebackq delims=" %%v in ("%DIR%\VERSION") do ( echo dashboard %%v & exit /b 0 ) )
powershell -NoProfile -ExecutionPolicy Bypass -File "%DIR%\first-run.ps1" -Dir "%DIR%"
if errorlevel 1 ( echo. & echo [dashboard] Installation incomplete. Corrige le probleme ci-dessus puis relance. & pause & exit /b 1 )
start "" "%DIR%\frontend\node_modules\electron\dist\electron.exe" "%DIR%\frontend" %*
exit /b 0
