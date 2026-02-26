# TodoMate — 프로젝트 문서

> 갤럭시 폰 개인 비서 PWA: 할일 · 캘린더 · 메모 · 알림

---

## [0] Decision Log

| # | 가정 | 이유 | 대안 |
|---|------|------|------|
| D1 | **로컬 저장소: IndexedDB** (idb 라이브러리) | 구조화된 데이터(인덱스/쿼리) 지원, 용량 제한 없음, 오프라인 우선 | localStorage (단순하지만 5MB 제한, 검색 불가) |
| D2 | **PWA 위젯 전략: 홈 화면 추가 (MVP)** | 네이티브 위젯은 APK 필요. PWA "홈 화면에 추가"로 빠른 접근 제공 | Trusted Web Activity + Android 네이티브 위젯 (v2) |
| D3 | **NLP 파서: regex 기반 한국어 키워드 매칭** | 외부 API 의존 없음, 오프라인 동작, MVP에 충분 | OpenAI API 활용 (v2, 비용/키 필요), chrono-node (영어 중심) |
| D4 | **상태관리: Zustand (클라이언트) + React Query (서버 상태 준비)** | Zustand은 경량·보일러플레이트 최소, RQ는 v2 서버 동기화 시 즉시 전환 가능 | Redux Toolkit (과한 보일러플레이트), Jotai (원자 단위 불필요) |
| D5 | **PWA Service Worker: vite-plugin-pwa (Workbox 자동 생성)** | 설정 최소화, autoUpdate 지원, Workbox 기반 캐싱 전략 | 수동 SW 작성 (유지보수 부담) |
| D6 | **Tailwind CSS 4: @tailwindcss/vite 플러그인 + @theme** | v4 새 문법 활용, PostCSS 불필요, 빌드 성능 향상 | Tailwind CSS 3 (안정적이지만 구버전) |
| D7 | **안드로이드 연동: Web Notification API (MVP)** | 표준 API로 Chrome/Samsung Internet 지원. FCM은 서버 필요 | FCM + Firebase (v2), Bixby Routines (v3) |
| D8 | **다크 모드 기본값** | 갤럭시 사용자 다수가 다크 모드 선호, AMOLED 배터리 절약 | 라이트 모드 기본 |
| D9 | **한국어 기본 로캘** | 주 타겟이 한국 Galaxy 사용자 | 영어 기본 (i18n은 v2) |
| D10 | **date-fns 라이브러리** | 트리셰이킹 지원, 한국어 로캘 내장, 경량 | dayjs (비슷), moment.js (무거움) |

---

## [1] 1-Page PRD

### 페르소나
**김민수 (28세, 직장인)**: 갤럭시 S24 사용. 할일/일정/메모가 분산되어 놓치는 일이 많음. 빠르게 기록하고 한눈에 확인하고 싶음.

### JTBD (Jobs To Be Done)
> "출근길에 떠오른 할일을 3초 만에 기록하고, 홈 화면에서 오늘 할일과 일정을 한눈에 확인하고 싶다."

### MVP 스코프

| In (MVP) | Out (v2+) |
|----------|-----------|
| 할일 CRUD + 완료 토글 | 서버 동기화/로그인 |
| 캘린더 뷰 + 일정 CRUD | Google Calendar 연동 |
| 메모 CRUD + 검색 + 핀 | 이미지/파일 첨부 |
| 자연어 빠른 입력 (한국어) | AI 고급 파싱 (GPT) |
| Web Notification 알림 | FCM 푸시/Bixby 연동 |
| PWA 홈화면 추가 | 네이티브 Android 위젯 |
| 다크/라이트 테마 | 커스텀 테마/색상 |
| IndexedDB 로컬 저장 | 클라우드 백업/복원 |
| 오프라인 동작 | 실시간 동기화 |

### 성공 지표
- **할일 기록 시간** < 5초 (빠른 입력)
- **일일 활성 사용** > 3회 (홈 화면에서)
- **Lighthouse PWA 점수** > 90
- **오프라인 전환 시** 100% 기능 유지

---

## [2] UX/IA

### 화면 목록

| # | 화면 | 경로 | 설명 |
|---|------|------|------|
| 1 | Home | `/` | 대시보드: 인사말, 빠른 입력, 통계, 오늘 할일/일정, 최근 메모 |
| 2 | Tasks | `/tasks` | 할일 리스트: 상태 필터(전체/할일/진행중/완료), 추가 폼, 토글, 삭제 |
| 3 | Calendar | `/calendar` | 월간 캘린더: 날짜 선택, 일정 목록, 일정 추가 |
| 4 | Notes | `/notes` | 메모 그리드: 검색, 추가/수정, 핀 고정, 삭제 |
| 5 | Settings | `/settings` | 테마, 언어, 알림, 주 시작일, 빠른 입력 기본값, PWA 안내, 데이터 초기화 |

### 유저 플로우
```
[홈화면 아이콘 탭]
    → [Home 대시보드]
        → [빠른 입력] → 자연어 입력 → 자동 분류(Task/Event/Memo) → 저장
        → [할일 섹션] → "모두 보기" → Tasks 페이지
        → [일정 섹션] → "캘린더" → Calendar 페이지
        → [메모 섹션] → "모두 보기" → Notes 페이지
    → [Bottom Nav] → Tasks / Calendar / Notes / Settings
```

### 위젯/홈화면 전략
- **MVP**: PWA "홈 화면에 추가" → 앱 아이콘 독립 실행 (standalone)
- **v2**: TWA(Trusted Web Activity)로 Play Store 배포 + Android AppWidget으로 홈 위젯
- **설정 페이지**에 "홈 화면에 추가" 가이드 포함 (Galaxy/Samsung Internet/Chrome별)

---

## [3] 데이터 모델 & API 설계

### 엔티티

```typescript
// Task (할일)
{ id, type:'task', title, description?, status, priority, dueDate?, dueTime?, tags[], completedAt?, createdAt, updatedAt, deletedAt? }

// CalendarEvent (일정)
{ id, type:'event', title, description?, startDate, startTime?, endDate?, endTime?, location?, repeat, color?, createdAt, updatedAt, deletedAt? }

// Memo (메모)
{ id, type:'memo', title, content, tags[], pinned, createdAt, updatedAt, deletedAt? }

// Reminder (알림)
{ id, type:'reminder', title, datetime, linkedEntityId?, linkedEntityType?, dismissed, createdAt, updatedAt, deletedAt? }

// UserPreference (설정)
{ id:'user_preference', theme, language, defaultView, notificationsEnabled, quickInputDefaultType, weekStartsOn }
```

### 로컬 리포지토리 인터페이스
```typescript
interface IRepository<T> {
  getAll(): Promise<T[]>;
  getById(id: string): Promise<T | undefined>;
  create(item: T): Promise<T>;
  update(item: T): Promise<T>;
  delete(id: string): Promise<void>;  // soft delete
}
```

### 동기화 확장 포인트 (v2)
- `IRepository` 인터페이스를 서버 구현으로 교체 가능
- `syncQueue` 테이블을 IndexedDB에 추가하여 오프라인 변경사항 큐잉
- React Query의 `onMutate/onSettled` 훅으로 optimistic update 지원

---

## [4] 아키텍처

### 폴더 구조
```
F:\TodoMate/
├── public/
│   ├── favicon.svg
│   └── icons/          # PWA 아이콘 (192, 512)
├── scripts/
│   ├── setup.ps1       # 원클릭 셋업
│   ├── doctor.ps1      # 환경 검진
│   └── build.ps1       # 프로덕션 빌드
├── src/
│   ├── components/     # 공통 컴포넌트
│   │   ├── AppLayout.tsx
│   │   ├── QuickInput.tsx
│   │   └── index.ts
│   ├── data/           # IndexedDB 리포지토리
│   │   ├── repository.ts
│   │   └── index.ts
│   ├── pages/          # 라우트별 페이지
│   │   ├── HomePage.tsx
│   │   ├── TasksPage.tsx
│   │   ├── CalendarPage.tsx
│   │   ├── NotesPage.tsx
│   │   ├── SettingsPage.tsx
│   │   └── index.ts
│   ├── providers/      # React Context/Provider
│   │   ├── QueryProvider.tsx
│   │   └── index.ts
│   ├── stores/         # Zustand 스토어
│   │   ├── taskStore.ts
│   │   ├── eventStore.ts
│   │   ├── memoStore.ts
│   │   ├── preferenceStore.ts
│   │   └── index.ts
│   ├── types/          # TypeScript 타입
│   │   └── index.ts
│   ├── utils/          # 유틸리티
│   │   ├── parser.ts   # 자연어 파서
│   │   ├── notifications.ts
│   │   └── index.ts
│   ├── App.tsx
│   ├── main.tsx
│   ├── router.tsx
│   ├── index.css
│   └── vite-env.d.ts
├── docs/               # 프로젝트 문서
│   └── README.md
├── .env.example
├── .gitignore
├── index.html
├── package.json
├── tsconfig.json
├── tsconfig.app.json
├── tsconfig.node.json
└── vite.config.ts
```

### 상태관리 설계 (Zustand)
- **useTaskStore**: tasks[], addTask, updateTask, toggleTask, deleteTask, setFilter
- **useEventStore**: events[], addEvent, updateEvent, deleteEvent, setSelectedDate
- **useMemoStore**: memos[], addMemo, updateMemo, togglePin, deleteMemo
- **usePreferenceStore**: preferences, updatePreferences

### 데이터 패칭 (React Query)
- MVP에서는 직접 사용하지 않음 (로컬 데이터)
- `QueryProvider` 설정 완료, v2에서 서버 API 연동 시 즉시 사용
- `staleTime: 5분`, `refetchOnWindowFocus: false` (오프라인 최적화)

### 라우팅 (React Router 7)
- `createBrowserRouter` 사용
- AppLayout이 공통 레이아웃 (Outlet + Bottom Navigation)
- 5개 라우트: `/`, `/tasks`, `/calendar`, `/notes`, `/settings`

### 알림 구현 전략
- **MVP**: Web Notification API + 브라우저 내 setTimeout 스케줄링
- **v2**: Firebase Cloud Messaging (FCM) for 백그라운드 푸시
- **v3**: Bixby Routines 연동 검토

---

## [5] 실제 코드 — 설치 및 실행

### A) 프로젝트 생성 (이미 완료)
모든 파일이 `F:\TodoMate`에 생성되어 있습니다.

### B) 패키지 설치
```powershell
cd F:\TodoMate
npm install
```

### C) 개발 서버 실행
```powershell
npm run dev
# → http://localhost:5173
```

### D) 프로덕션 빌드
```powershell
npm run build
npm run preview
```

**생성된 주요 파일 목록**: package.json, vite.config.ts, tsconfig.json, index.html, index.css (Tailwind 4 @theme), router.tsx, App.tsx, main.tsx, 4개 Zustand 스토어, 5개 페이지 컴포넌트, QuickInput, AppLayout, IndexedDB 리포지토리, 자연어 파서, 알림 유틸

---

## [6] PWA 세팅

### manifest (vite-plugin-pwa에서 자동 생성)
```json
{
  "name": "TodoMate - 개인 비서",
  "short_name": "TodoMate",
  "theme_color": "#6366f1",
  "background_color": "#0f172a",
  "display": "standalone",
  "orientation": "portrait"
}
```

### 아이콘 준비
`public/icons/` 디렉토리에 아래 파일을 추가하세요:
- `icon-192.png` (192×192px)
- `icon-512.png` (512×512px)

> 💡 **팁**: `public/icons/icon-placeholder.svg`를 참고하여 PNG를 생성하거나, [RealFaviconGenerator](https://realfavicongenerator.net/)를 사용하세요.

### Service Worker
- `vite-plugin-pwa`가 빌드 시 자동으로 `sw.js` 생성
- `registerType: 'autoUpdate'` → 새 버전 자동 적용
- Workbox 기반 캐싱: HTML/CSS/JS/이미지/폰트 캐시

### 오프라인 캐시
- **Precache**: 빌드 산출물 전체 (HTML, CSS, JS, 이미지)
- **Runtime cache**: Google Fonts (CacheFirst, 365일)
- IndexedDB 데이터는 브라우저에 영속 저장 → 오프라인에서도 100% 접근 가능

---

## [7] .env 설계

### .env.example 내용
```env
# ── MVP (현재 필요) ──
VITE_APP_NAME=TodoMate
VITE_APP_VERSION=1.0.0

# ── v2 (서버 동기화 시) ──
# VITE_API_BASE_URL=
# VITE_FIREBASE_API_KEY=          # Firebase Console > 웹 앱
# VITE_FIREBASE_AUTH_DOMAIN=
# VITE_FIREBASE_PROJECT_ID=
# VITE_FIREBASE_MESSAGING_SENDER_ID=
# VITE_FIREBASE_APP_ID=

# ── 서버 전용 (VITE_ 접두사 금지!) ──
# FIREBASE_ADMIN_KEY=
# GOOGLE_OAUTH_CLIENT_SECRET=
```

| 변수 | 단계 | 발급처 | 프론트 노출 |
|------|------|--------|-------------|
| VITE_APP_NAME | MVP | 직접 설정 | ✅ 안전 |
| VITE_APP_VERSION | MVP | 직접 설정 | ✅ 안전 |
| VITE_API_BASE_URL | v2 | 자체 서버 배포 후 | ✅ 안전 |
| VITE_FIREBASE_* | v2 | Firebase Console | ✅ 공개값 |
| FIREBASE_ADMIN_KEY | v2 | Firebase Console | ❌ **서버만** |
| GOOGLE_OAUTH_CLIENT_SECRET | v2 | Google Cloud Console | ❌ **서버만** |

---

## [8] 원클릭 셋업 스크립트

### setup.ps1
```powershell
.\scripts\setup.ps1
# → Node.js 버전 체크 → npm install → .env 생성 → 완료 안내
```

### doctor.ps1
```powershell
.\scripts\doctor.ps1
# → Node.js, npm, node_modules, .env, PWA 아이콘, TypeScript 컴파일 검사
```

### build.ps1
```powershell
.\scripts\build.ps1
# → 타입 체크 → Vite 프로덕션 빌드 → 크기 보고
```

---

## [9] Checkpoints (사용자 수동 작업)

### ✅ Checkpoint 1: 기본 실행 (5분)
1. `npm install` 실행
2. `npm run dev` 실행
3. http://localhost:5173 에서 앱 확인
- **실패 시**: `node --version`으로 v18+ 확인. `npm cache clean --force` 후 재시도.

### 📱 Checkpoint 2: PWA 아이콘 추가 (5분)
1. 192×192, 512×512 PNG 아이콘 생성 (icon-placeholder.svg 참고)
2. `public/icons/icon-192.png`, `public/icons/icon-512.png`에 저장
3. `npm run build && npm run preview`로 확인
- **실패 시**: 파일명/경로 확인, 브라우저 캐시 삭제 후 재로드

### 📱 Checkpoint 3: 갤럭시 홈화면 추가 (3분)
1. Galaxy에서 Chrome으로 앱 URL 접속
2. Chrome 메뉴(⋮) → "홈 화면에 추가"
3. 홈 화면에서 앱 아이콘 확인
- **실패 시**: Samsung Internet 사용 시 메뉴 → 현재 페이지 추가 → 홈 화면

### 🔔 Checkpoint 4: 알림 설정 (시간) (2분)
1. 앱 내 설정 → 알림 토글 켜기
2. 브라우저 알림 허용 팝업에서 "허용"
- **실패 시**: Chrome 설정 → 사이트 설정 → 알림 → 해당 사이트 "허용"

### 🔥 Checkpoint 5: Firebase 설정 (v2, 10분)
1. https://console.firebase.google.com 에서 프로젝트 생성
2. 웹 앱 등록 → 설정값을 `.env`에 입력
3. Cloud Messaging 설정
- **실패 시**: Firebase 문서 참고. 무료 Spark 플랜 확인.

### 🔐 Checkpoint 6: Google OAuth (v2, 10분)
1. Google Cloud Console → OAuth 동의 화면 설정
2. 사용자 인증 정보 → OAuth 클라이언트 ID 생성
3. `.env`에 CLIENT_ID 입력 (SECRET은 서버에만)
- **실패 시**: 리디렉트 URI 설정 확인

### 📦 Checkpoint 7: 배포 (v2, 10분)
1. `npm run build` → `dist/` 생성
2. Vercel/Netlify/Firebase Hosting에 배포
3. 커스텀 도메인 설정 (선택)
- **실패 시**: 빌드 에러 확인, 환경변수 설정 확인

---

## [10] 테스트 플랜

### 수용 기준 (Acceptance Criteria)

| # | 기능 | 기준 |
|---|------|------|
| AC1 | 빠른 입력 | "내일 오후 3시 회의" 입력 시 → Event, 날짜=내일, 시간=15:00 |
| AC2 | 할일 추가 | 제목 입력 후 추가 → 목록에 표시, IndexedDB에 저장 |
| AC3 | 할일 완료 | 체크박스 클릭 → status='done', 취소선 표시 |
| AC4 | 할일 삭제 | 스와이프 → 삭제 버튼 → 목록에서 제거 (soft delete) |
| AC5 | 일정 추가 | 캘린더에서 날짜 선택 → 일정 추가 → 해당 날짜에 표시 |
| AC6 | 메모 추가 | 제목+내용 → 그리드에 표시, 검색 가능 |
| AC7 | 메모 핀 | 핀 토글 → 목록 최상단으로 이동 |
| AC8 | 설정 변경 | 테마/언어 변경 → IndexedDB에 저장, 새로고침 후 유지 |
| AC9 | PWA 설치 | 홈화면 추가 → standalone 모드로 실행 |
| AC10 | 오프라인 | 네트워크 끊김 → 모든 로컬 기능 정상 동작 |

### 엣지케이스 입력 20개

| # | 입력 | 기대 결과 |
|---|------|-----------|
| 1 | `내일 오후 3시 회의` | Event, 내일, 15:00 |
| 2 | `모레 오전 10시 병원 방문` | Event, 모레, 10:00 |
| 3 | `다음주 보고서 제출` | Task, 7일 후 |
| 4 | `긴급! 서류 처리` | Task, priority=high |
| 5 | `3월 15일 생일파티` | Event, 03-15 |
| 6 | `3/15 점심 약속` | Event, 03-15 |
| 7 | `우유 사기` | Task (키워드: 사기) |
| 8 | `아이디어: 앱 리디자인` | Memo (분류 불가) |
| 9 | `오늘 6시 저녁 약속` | Event, 오늘, 18:00 |
| 10 | `나중에 확인` | Task, priority=low |
| 11 | `` (빈 입력) | 무시 |
| 12 | `!` | Memo (의미 없음) |
| 13 | `13:30 팀 미팅` | Event, 13:30 |
| 14 | `오늘 운동하기` | Task, 오늘 |
| 15 | `할일 메모 테스트` | Memo (혼합 키워드) |
| 16 | `알림 설정 잊지 말기` | Reminder (키워드: 잊지) |
| 17 | `2시 30분 상담` | Event, 14:30 |
| 18 | `세탁소 가기 높음` | Task, priority=high |
| 19 | `오후 11시 반 코딩` | Event or Task, 23:00 (시간 파싱 정확성) |
| 20 | `이번 주말 여행 계획 세우기` | Memo (날짜 파싱 불확실) |

### 수동 테스트 체크리스트

- [ ] 홈 화면 로드 시 인사말이 시간대에 맞게 표시
- [ ] 빠른 입력에 한글 입력 → 실시간 파싱 프리뷰 갱신
- [ ] 빠른 입력 엔터 → 적절한 카테고리에 저장
- [ ] 할일 추가 후 홈/할일 페이지 양쪽에 반영
- [ ] 할일 완료 토글 후 상태 변경 확인
- [ ] 캘린더 월 이동 (이전/다음) 동작
- [ ] 캘린더 특정 날짜 탭 → 일정 목록 표시
- [ ] 일정에 이벤트 도트 표시
- [ ] 메모 추가/수정/삭제 동작
- [ ] 메모 검색 (제목+내용)
- [ ] 메모 핀 토글 후 순서 변경
- [ ] 설정 변경 후 새로고침 → 설정 유지
- [ ] 데이터 초기화 → 모든 데이터 삭제 확인
- [ ] 네트워크 끊고 앱 사용 → 정상 동작
- [ ] PWA 홈화면 추가 → standalone 모드
- [ ] 알림 허용 → Web Notification 수신
- [ ] 브라우저 뒤로가기 → Bottom Nav와 일치
- [ ] 모바일 터치 반응 빠름 (탭 지연 없음)
- [ ] 반응형: 320px ~ 428px 화면에서 레이아웃 정상
- [ ] 다크 모드에서 모든 텍스트 가독성 확인

---

## [11] 다음 단계 로드맵

### v2 (서버 동기화)
| 기능 | 설명 | 우선순위 |
|------|------|----------|
| 사용자 인증 | Google OAuth 로그인/회원가입 | 높음 |
| 서버 동기화 | REST API + offline queue + conflict resolution | 높음 |
| Google Calendar 연동 | CalDAV 또는 Google Calendar API | 중간 |
| FCM 푸시 | Firebase Cloud Messaging으로 백그라운드 알림 | 중간 |
| 네이티브 위젯 | Android AppWidget (TWA 또는 별도 APK) | 중간 |
| AI 파서 강화 | OpenAI API 연동으로 복잡한 자연어 처리 | 낮음 |

### v3 (플랫폼 확장)
| 기능 | 설명 |
|------|------|
| Bixby Routines 연동 | "TodoMate에 할일 추가" 보이스 커맨드 |
| Samsung Automation Studio | Bixby Capsule 개발 |
| Android 네이티브 앱 | React Native 또는 Kotlin 전환 |
| 웨어러블 (Galaxy Watch) | Wear OS Tile/Complication |
| 데스크톱 앱 | Electron 또는 PWA 데스크톱 설치 |
| 팀/공유 기능 | 팀원과 할일/일정 공유 |
| 반복 알림 | 반복 규칙에 따른 자동 알림 |
| 태그/카테고리 관리 | 태그 기반 필터링/정리 |
| 데이터 내보내기 | CSV/JSON 내보내기/가져오기 |
| 다국어 지원 | i18n 프레임워크 적용 (en/ko/ja/zh) |

### Bixby / Automation 연동 경로 (v3)
```
[갤럭시 사용자]
  → "Hey Bixby, TodoMate에 내일 회의 추가"
  → Bixby Capsule (NLU → Intent → Action)
  → TodoMate API 호출
  → 서버 → IndexedDB 동기화

또는
  → Samsung Automation Studio
  → Bixby Routine: "출근 시 → TodoMate 오늘 할일 보기"
  → PWA 딥링크 호출
```
