@echo off
REM Appele par le MSI a la DESINSTALLATION (pas lors d'une mise a jour) : supprime tout ce qui reste dans le dossier
REM d'installation (donnees, coffre, modele LLM, environnements Python, journaux). Il se recopie dans %TEMP% et attend la fin
REM de la desinstallation avant de supprimer le dossier (un script ne peut pas effacer le dossier dans lequel il se trouve).
setlocal
if "%~1"=="--run" goto run
set "COPY=%TEMP%\dashboard-clean-%RANDOM%.cmd"
copy /y "%~f0" "%COPY%" >nul
start "" /min cmd /c ""%COPY%" --run "%~dp0""
exit /b 0

:run
set "TARGET=%~2"
REM garde-fou : uniquement le dossier d'installation par utilisateur
if /i not "%TARGET:~-20%"=="\Programs\Dashboard\" goto end
ping -n 9 127.0.0.1 >nul
rd /s /q "%TARGET%" >nul 2>&1
if exist "%TARGET%" ( ping -n 6 127.0.0.1 >nul & rd /s /q "%TARGET%" >nul 2>&1 )
:end
(goto) 2>nul & del "%~f0"
