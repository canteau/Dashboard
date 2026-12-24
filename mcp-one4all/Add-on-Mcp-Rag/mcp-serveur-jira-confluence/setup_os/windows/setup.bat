@echo off
REM Lanceur setup pour Windows
REM Appelle le script PowerShell d'installation dans setup_os\windows\

setlocal

REM Obtenir le répertoire du script
set "SCRIPT_DIR=%~dp0"
set "PS_SCRIPT=%SCRIPT_DIR%setup.ps1"

REM Generer un petit wrapper d'activation Windows si absent
set "ACTIVATE_WRAPPER=%SCRIPT_DIR%activate.bat"
if not exist "%ACTIVATE_WRAPPER%" (
    (
        echo @echo off
        echo REM Script d'activation auto-generate
        echo if exist "%%~dp0venv\Scripts\activate.bat" ^(
        echo    call "%%~dp0venv\Scripts\activate.bat"
        echo ^) else if exist "%%~dp0python_embed\python.exe" ^(
        echo    REM Utiliser Python embeddable: ajouter Scripts au PATH pour la session
        echo    set "PATH=%%~dp0python_embed\Scripts;%%PATH%%"
        echo    set "PYTHONHOME=%%~dp0python_embed"
        echo    echo [OK] Python embeddable configure pour cette session
        echo ^) else ^(
        echo    echo [WARNING] Aucun venv ni python_embed trouve. Lancez setup.ps1 pour installer Python.
        echo ^)
    ) > "%ACTIVATE_WRAPPER%"
)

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
