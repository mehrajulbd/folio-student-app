$ErrorActionPreference = 'Stop'
Set-Location (Join-Path $PSScriptRoot '..')
node scripts/configure.mjs
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
docker compose up --build
exit $LASTEXITCODE
