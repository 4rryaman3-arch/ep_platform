# Compile the React app into backend/static/frontend (served by Django).
$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
Push-Location "$root\frontend"
if (-not (Test-Path node_modules)) { npm install --no-audit --no-fund }
npm run build
Pop-Location
