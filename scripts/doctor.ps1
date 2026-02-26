# TodoMate Doctor 스크립트 (PowerShell)
# 환경 검사 및 키 누락 진단
# 사용법: .\scripts\doctor.ps1

Write-Host "========================================" -ForegroundColor Cyan
Write-Host "  TodoMate Doctor" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""

$errors = 0
$warnings = 0

# 1) Node.js
Write-Host "[Check] Node.js..." -NoNewline
$nodeVersion = & node --version 2>$null
if ($LASTEXITCODE -ne 0) {
    Write-Host " FAIL (Node.js 미설치)" -ForegroundColor Red
    $errors++
} else {
    $major = [int]($nodeVersion -replace 'v(\d+)\..*', '$1')
    if ($major -lt 18) {
        Write-Host " WARN ($nodeVersion, v18+ 권장)" -ForegroundColor Yellow
        $warnings++
    } else {
        Write-Host " OK ($nodeVersion)" -ForegroundColor Green
    }
}

# 2) npm
Write-Host "[Check] npm..." -NoNewline
$npmVersion = & npm --version 2>$null
if ($LASTEXITCODE -ne 0) {
    Write-Host " FAIL" -ForegroundColor Red
    $errors++
} else {
    Write-Host " OK (v$npmVersion)" -ForegroundColor Green
}

# 3) node_modules
Write-Host "[Check] node_modules..." -NoNewline
if (Test-Path "node_modules") {
    Write-Host " OK" -ForegroundColor Green
} else {
    Write-Host " MISSING (npm install 필요)" -ForegroundColor Red
    $errors++
}

# 4) .env
Write-Host "[Check] .env 파일..." -NoNewline
if (Test-Path ".env") {
    Write-Host " OK" -ForegroundColor Green
} else {
    Write-Host " MISSING (.env.example에서 복사하세요)" -ForegroundColor Yellow
    $warnings++
}

# 5) PWA 아이콘
Write-Host "[Check] PWA 아이콘..." -NoNewline
if ((Test-Path "public/icons/icon-192.png") -and (Test-Path "public/icons/icon-512.png")) {
    Write-Host " OK" -ForegroundColor Green
} else {
    Write-Host " WARN (아이콘 PNG 파일을 public/icons/에 추가하세요)" -ForegroundColor Yellow
    $warnings++
}

# 6) TypeScript 빌드 체크
Write-Host "[Check] TypeScript 컴파일..." -NoNewline
$tscResult = & npx tsc --noEmit 2>&1
if ($LASTEXITCODE -ne 0) {
    Write-Host " FAIL (타입 에러 존재)" -ForegroundColor Red
    $errors++
} else {
    Write-Host " OK" -ForegroundColor Green
}

Write-Host ""
Write-Host "========================================" -ForegroundColor Cyan
if ($errors -gt 0) {
    Write-Host "  결과: $errors 에러, $warnings 경고" -ForegroundColor Red
} elseif ($warnings -gt 0) {
    Write-Host "  결과: 통과 ($warnings 경고)" -ForegroundColor Yellow
} else {
    Write-Host "  결과: 모두 통과!" -ForegroundColor Green
}
Write-Host "========================================" -ForegroundColor Cyan
