@echo off
REM Lanceur run pour Windows
REM Appelle le script PowerShell de lancement dans setup_os\windows\

setlocal

REM Obtenir le répertoire du script
set "SCRIPT_DIR=%~dp0"
set "PS_SCRIPT=%SCRIPT_DIR%run.ps1"

REM Vérifier que le script PowerShell existe
if not exist "%PS_SCRIPT%" (
    echo [ERREUR] Script PowerShell introuvable: %PS_SCRIPT%
    pause
    exit /b 1
)

REM Lancer le script PowerShell
powershell -ExecutionPolicy Bypass -NoProfile -File "%PS_SCRIPT%"

endlocal
exit /b %ERRORLEVEL%
