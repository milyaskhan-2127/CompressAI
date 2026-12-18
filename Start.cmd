@echo off
setlocal
pushd "%~dp0" || exit /b 1

if not exist ".venv\Scripts\python.exe" (
    echo Setting up CompressAI for the first time...
    powershell.exe -NoProfile -ExecutionPolicy Bypass -File "scripts\setup.ps1"
    if errorlevel 1 goto failed
)

".venv\Scripts\python.exe" "scripts\local.py" start %*
if errorlevel 1 goto failed
popd
exit /b 0

:failed
echo.
echo CompressAI could not start. See the message above.
popd
pause
exit /b 1
