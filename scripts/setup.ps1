param([string]$PythonPath = '')
$ErrorActionPreference = 'Stop'
$projectRoot = Split-Path -Parent $PSScriptRoot
Set-Location -LiteralPath $projectRoot

if (-not (Test-Path -LiteralPath '.venv/Scripts/python.exe')) {
    if (-not $PythonPath) {
        $availablePython = Get-Command python.exe -ErrorAction SilentlyContinue
        if ($availablePython) { $PythonPath = $availablePython.Source }
    }
    if (-not $PythonPath) {
        $bundledPython = Join-Path $HOME '.cache/codex-runtimes/codex-primary-runtime/dependencies/python/python.exe'
        if (Test-Path -LiteralPath $bundledPython) { $PythonPath = $bundledPython }
    }
    if (-not $PythonPath) { throw 'Install Python 3.12 or pass its executable path with -PythonPath.' }
    & $PythonPath -m venv .venv
    if ($LASTEXITCODE) { throw 'Could not create the Python virtual environment.' }
}
if (Test-Path -LiteralPath 'backend/requirements.lock.txt') {
    & ./.venv/Scripts/python.exe -m pip install -r backend/requirements.lock.txt
    if ($LASTEXITCODE) { throw 'Could not install locked Python dependencies.' }
}
& ./.venv/Scripts/python.exe -m pip install -e 'backend[test]'
if ($LASTEXITCODE) { throw 'Could not install CompressAI.' }
if (-not (Test-Path -LiteralPath '.env')) { Copy-Item -LiteralPath '.env.example' -Destination '.env' }
Push-Location -LiteralPath frontend
try {
    npm.cmd ci
    if ($LASTEXITCODE) { throw 'Could not install the locked frontend dependencies.' }
} finally { Pop-Location }
