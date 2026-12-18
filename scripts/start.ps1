param([int]$Port = 8000)
$ErrorActionPreference = 'Stop'
if ($Port -ne 8000) { throw 'The local UI currently uses port 8000.' }
Set-Location -LiteralPath (Split-Path -Parent $PSScriptRoot)
Push-Location -LiteralPath frontend
try {
    npm.cmd run build
    if ($LASTEXITCODE) { throw 'The frontend build failed.' }
} finally { Pop-Location }
& ./.venv/Scripts/python.exe -m uvicorn app.main:app --host 127.0.0.1 --port $Port
