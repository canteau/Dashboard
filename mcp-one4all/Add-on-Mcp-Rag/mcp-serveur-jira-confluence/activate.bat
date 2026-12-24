@echo off
if exist "%~dp0venv\Scripts\activate.bat" (
   call "%~dp0venv\Scripts\activate.bat"
   echo [OK] Venv active
) else if exist "%~dp0python_embed\python.exe" (
   set "PATH=%~dp0python_embed;%~dp0python_embed\Scripts;%PATH%"
   echo [OK] Python embeddable active
) else (
   echo [ERREUR] Aucun environnement Python trouve
)
