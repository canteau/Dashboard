@echo off
REM Lance le Dashboard (Windows). Premier lancement : installe tout (venv, dependances, modele LLM, front).
setlocal
cd /d "%~dp0"

if not exist gateway\.venv\Scripts\python.exe (
  echo [launch] creation du venv Python...
  python -m venv gateway\.venv || goto :err
  gateway\.venv\Scripts\pip install -q -r gateway\requirements.txt || goto :err
)

set ADDON=mcp-one4all\Add-on-Mcp-Rag
if not exist %ADDON%\.venv\Scripts\python.exe (
  echo [launch] venv du MCP ^(mcp-one4all^)...
  python -m venv %ADDON%\.venv || goto :err
  %ADDON%\.venv\Scripts\pip install -q -r %ADDON%\requirements-fastmcp4.lock.txt || goto :err
)

if not exist gateway\models\qwen2.5-3b-instruct-q4_k_m.gguf (
  echo [launch] telechargement du modele LLM ^(~2 Go^)...
  gateway\.venv\Scripts\python gateway\download_model.py || goto :err
)

cd frontend
if not exist node_modules ( call npm install --silent || goto :err )
if not exist dist ( call npm run build --silent || goto :err )

echo [launch] demarrage...
call npx electron . %*
exit /b %errorlevel%

:err
echo [launch] echec. Voir les messages ci-dessus.
exit /b 1
