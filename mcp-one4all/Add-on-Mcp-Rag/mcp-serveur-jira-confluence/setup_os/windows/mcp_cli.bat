@echo off
REM Lanceur MCP CLI pour Windows
REM Configure Claude CLI ou Copilot CLI avec les serveurs MCP

setlocal

REM Obtenir le répertoire du script
set "SCRIPT_DIR=%~dp0"
set "PS_SCRIPT=%SCRIPT_DIR%mcp_cli.ps1"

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
