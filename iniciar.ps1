# Script de inicializacao local com Docker para o banco
# Execute com: powershell -ExecutionPolicy Bypass -File iniciar.ps1

Write-Host ""
Write-Host "=== CASA. Financas ===" -ForegroundColor Cyan
Write-Host ""

# --- Verificar Docker ---
if (-not (Get-Command docker -ErrorAction SilentlyContinue)) {
    Write-Host "[ERRO] Docker nao encontrado. Instale em: https://www.docker.com/products/docker-desktop" -ForegroundColor Red
    exit 1
}

# --- Subir PostgreSQL no Docker ---
Write-Host "[...] Subindo PostgreSQL via Docker..." -ForegroundColor Yellow
Set-Location $PSScriptRoot
docker compose up postgres -d
if ($LASTEXITCODE -ne 0) {
    Write-Host "[ERRO] Falha ao subir o banco. Verifique se o Docker esta rodando." -ForegroundColor Red
    exit 1
}
Write-Host "[OK] Banco PostgreSQL rodando na porta 5432." -ForegroundColor Green

Start-Sleep 3

# --- Backend ---
Write-Host "[...] Instalando dependencias do backend..." -ForegroundColor Yellow
Set-Location "$PSScriptRoot\backend"
npm install --silent
Write-Host "[OK] Dependencias do backend instaladas." -ForegroundColor Green

# --- Frontend ---
Write-Host "[...] Instalando dependencias do frontend..." -ForegroundColor Yellow
Set-Location "$PSScriptRoot\frontend"
npm install --silent
Write-Host "[OK] Dependencias do frontend instaladas." -ForegroundColor Green

Set-Location $PSScriptRoot

Write-Host ""
Write-Host "=== Iniciando servicos ===" -ForegroundColor Cyan
Write-Host "Backend  -> http://localhost:3000/api" -ForegroundColor Green
Write-Host "Frontend -> http://localhost:5173" -ForegroundColor Green
Write-Host ""

# Iniciar backend em nova janela
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$PSScriptRoot\backend'; npm run start:dev" -WindowStyle Normal

Start-Sleep 5

# Iniciar frontend em nova janela
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$PSScriptRoot\frontend'; npm run dev" -WindowStyle Normal

Start-Sleep 3

# Abrir no navegador
Start-Process "http://localhost:5173"

Write-Host "Aplicacao aberta no navegador!" -ForegroundColor Cyan
