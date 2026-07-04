Write-Host "`n=== ServerPulse Startup ===`n" -ForegroundColor Cyan

Set-Location $PSScriptRoot\..

Write-Host "[1/3] Starting Docker services..." -ForegroundColor Yellow
docker compose up -d --build

Write-Host "`n[2/3] Waiting for services (30s)..." -ForegroundColor Yellow
Start-Sleep -Seconds 30

Write-Host "`nDocker status:" -ForegroundColor Yellow
docker compose ps

Write-Host "`n[3/3] Starting monitoring agent..." -ForegroundColor Yellow
$agentPath = Join-Path $PSScriptRoot "..\agent"
Set-Location $agentPath

if (-not (Test-Path ".env")) {
    Write-Host "agent/.env missing — running seed..." -ForegroundColor Red
    Set-Location $PSScriptRoot\..
    docker compose run --rm seed
    Set-Location $agentPath
}

pip install -r requirements.txt -q 2>$null

Write-Host @"

=== Ready ===

  Dashboard:  http://localhost:5173
  Login:      rrezz-admin@serverpulse.dev / Rrezz123
  API docs:   http://localhost:8000/api/docs

The agent will now send metrics from your PC.
Keep this window open. Press Ctrl+C to stop the agent.

"@ -ForegroundColor Green

.\start-agent.ps1
