$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot

$python = Join-Path $PSScriptRoot ".venv\Scripts\python.exe"
if (-not (Test-Path $python)) {
    $python = Join-Path $PSScriptRoot "venv\Scripts\python.exe"
}
if (-not (Test-Path $python)) {
    $python = (Get-Command python -ErrorAction Stop).Source
}

& $python manage.py expire_reservations
if ($LASTEXITCODE -ne 0) {
    exit $LASTEXITCODE
}

& $python manage.py expire_subscriptions
exit $LASTEXITCODE
