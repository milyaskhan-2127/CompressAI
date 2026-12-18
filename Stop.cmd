@echo off
setlocal
pushd "%~dp0" || exit /b 1

if not exist ".venv\Scripts\python.exe" (
    echo CompressAI has not been set up in this folder.
    popd
    exit /b 0
)

".venv\Scripts\python.exe" "scripts\local.py" stop
if errorlevel 1 goto failed
popd
exit /b 0

:failed
popd
pause
exit /b 1
