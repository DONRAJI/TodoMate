# TodoMate Build 스크립트 (PowerShell)
# 프로덕션 빌드 생성
# 사용법: .\scripts\build.ps1

Write-Host "========================================" -ForegroundColor Cyan
Write-Host "  TodoMate Production Build" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""

# 1) 타입 체크
Write-Host "[1/3] TypeScript 타입 검사..." -ForegroundColor Yellow
& npx tsc --noEmit
if ($LASTEXITCODE -ne 0) {
    Write-Host "  ERROR: 타입 에러가 있습니다. 수정 후 다시 시도하세요." -ForegroundColor Red
    exit 1
}
Write-Host "  OK: 타입 검사 통과" -ForegroundColor Green

# 2) 빌드
Write-Host "[2/3] Vite 프로덕션 빌드..." -ForegroundColor Yellow
& npm run build
if ($LASTEXITCODE -ne 0) {
    Write-Host "  ERROR: 빌드 실패" -ForegroundColor Red
    exit 1
}
Write-Host "  OK: 빌드 완료 (dist/)" -ForegroundColor Green

# 3) 결과
Write-Host "[3/3] 빌드 결과..." -ForegroundColor Yellow
$distSize = (Get-ChildItem -Path "dist" -Recurse | Measure-Object -Property Length -Sum).Sum / 1KB
Write-Host "  총 크기: $([math]::Round($distSize, 1)) KB" -ForegroundColor Green

Write-Host ""
Write-Host "========================================" -ForegroundColor Cyan
Write-Host "  빌드 완료!" -ForegroundColor Green
Write-Host "  npm run preview 로 프리뷰 서버를 시작하세요." -ForegroundColor Cyan
Write-Host "  또는 dist/ 폴더를 배포하세요." -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
