param([int]$Port = 8000)
# Serve the whole platform (API + compiled React UI) from Django.
$root = Split-Path -Parent $PSScriptRoot
Push-Location "$root\backend"
.\.venv\Scripts\python manage.py runserver "127.0.0.1:$Port"
Pop-Location
