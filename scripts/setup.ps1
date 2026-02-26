# TodoMate 설정 스크립트 (PowerShell)
# 사용법: .\scripts\setup.ps1

Write-Host "========================================" -ForegroundColor Cyan
Write-Host "  TodoMate Setup Script" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""

# 1) Node.js 버전 체크
Write-Host "[1/4] Node.js 버전 확인..." -ForegroundColor Yellow
$nodeVersion = & node --version 2>$null
if ($LASTEXITCODE -ne 0) {
    Write-Host "  ERROR: Node.js가 설치되어 있지 않습니다." -ForegroundColor Red
    Write-Host "  https://nodejs.org 에서 LTS 버전을 설치해주세요." -ForegroundColor Red
    exit 1
}
$major = [int]($nodeVersion -replace 'v(\d+)\..*', '$1')
if ($major -lt 18) {
    Write-Host "  WARNING: Node.js $nodeVersion 은 너무 낮습니다. v18 이상을 권장합니다." -ForegroundColor Yellow
} else {
    Write-Host "  OK: Node.js $nodeVersion" -ForegroundColor Green
}

# 2) npm 버전 체크
Write-Host "[2/4] npm 버전 확인..." -ForegroundColor Yellow
$npmVersion = & npm --version 2>$null
Write-Host "  OK: npm v$npmVersion" -ForegroundColor Green

# 3) npm install
Write-Host "[3/4] 패키지 설치 중..." -ForegroundColor Yellow
& npm install
if ($LASTEXITCODE -ne 0) {
    Write-Host "  ERROR: npm install 실패" -ForegroundColor Red
    exit 1
}
Write-Host "  OK: 패키지 설치 완료" -ForegroundColor Green

# 4) .env 파일 체크
Write-Host "[4/4] .env 파일 확인..." -ForegroundColor Yellow
if (-not (Test-Path ".env")) {
    Copy-Item ".env.example" ".env"
    Write-Host "  OK: .env.example -> .env 복사 완료" -ForegroundColor Green
} else {
    Write-Host "  OK: .env 파일이 이미 존재합니다" -ForegroundColor Green
}

Write-Host ""
Write-Host "========================================" -ForegroundColor Cyan
Write-Host "  셋업 완료!" -ForegroundColor Green
Write-Host "  npm run dev 로 개발 서버를 시작하세요." -ForegroundColor Cyan
Write-Host "  http://localhost:5173" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
