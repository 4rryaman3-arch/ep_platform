# One-shot setup: backend venv + deps, DB migrate + seed (admin/admin), frontend build into Django static.
$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot

Push-Location "$root\backend"
if (-not (Test-Path .venv)) { py -3 -m venv .venv }
.\.venv\Scripts\python -m pip install --upgrade pip -q
.\.venv\Scripts\pip install -r requirements.txt -q
.\.venv\Scripts\python manage.py migrate
.\.venv\Scripts\python manage.py seed
Pop-Location

& "$PSScriptRoot\build.ps1"

Write-Host "`nDone. Start with: scripts\run.ps1  ->  http://127.0.0.1:8000  (admin / admin)" -ForegroundColor Green
