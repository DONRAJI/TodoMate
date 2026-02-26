# TodoMate 📋

> 갤럭시 폰을 위한 개인 비서 PWA — 할일 · 캘린더 · 메모 · 알림

## 빠른 시작

```powershell
# 1. 패키지 설치
npm install

# 2. 환경변수 설정
copy .env.example .env

# 3. 개발 서버 실행
npm run dev
```

http://localhost:5173 에서 확인

## 기술 스택

- React 19 + Vite 6 + TypeScript 5.8
- Tailwind CSS 4
- Zustand 5 (상태관리)
- React Query 5 (데이터 패칭)
- React Router 7 (라우팅)
- IndexedDB / idb (로컬 저장)
- vite-plugin-pwa (PWA/오프라인)

## 스크립트

```powershell
.\scripts\setup.ps1    # 원클릭 셋업
.\scripts\doctor.ps1   # 환경 검진
.\scripts\build.ps1    # 프로덕션 빌드
```

## 문서

전체 프로젝트 문서 (Decision Log, PRD, UX/IA, 데이터 모델, 아키텍처, 테스트 플랜, 로드맵 등):

→ [docs/README.md](docs/README.md)

## 라이선스

Private Project
