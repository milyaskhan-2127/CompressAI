$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath (Split-Path -Parent $PSScriptRoot)
$testScratch = Join-Path (Get-Location).Path "workspace/pytest-$([guid]::NewGuid())"
New-Item -Path 'workspace' -ItemType Directory -Force | Out-Null
& ./.venv/Scripts/python.exe -m pytest backend/tests --basetemp $testScratch
if ($LASTEXITCODE) { throw 'Backend tests failed.' }
Push-Location -LiteralPath frontend
try {
    npm.cmd test
    if ($LASTEXITCODE) { throw 'Frontend tests failed.' }
    npm.cmd run build
    if ($LASTEXITCODE) { throw 'Type check or production build failed.' }
} finally { Pop-Location }
