@echo off
REM Script d'activation auto-generate
if exist "%~dp0venv\Scripts\activate.bat" (
   call "%~dp0venv\Scripts\activate.bat"
) else if exist "%~dp0python_embed\python.exe" (
   REM Utiliser Python embeddable: ajouter Scripts au PATH pour la session
   set "PATH=%~dp0python_embed\Scripts;%PATH%"
   set "PYTHONHOME=%~dp0python_embed"
   echo [OK] Python embeddable configure pour cette session
) else (
   echo [WARNING] Aucun venv ni python_embed trouve. Lancez setup.ps1 pour installer Python.
)
