# TodoMate v2 — Full Design Document

---

# [0] Decision Log

| # | 결정 | 가정/이유 | 대안 |
|---|------|----------|------|
| D1 | **백엔드: Node.js + Fastify + Prisma + PostgreSQL** | Windows 개발 호환, TS 공유, Fastify가 Express보다 2~3x 빠름 | Firebase Functions + Firestore (서버리스, 콜드스타트 이슈) |
| D2 | **인증: Firebase Auth (Google OAuth)** | 클라이언트 SDK로 토큰 발급 → 서버에서 `verifyIdToken`만 수행. 직접 OAuth 구현 대비 보안/유지보수 ↓ | Passport.js + Google OAuth2 직접 구현 |
| D3 | **충돌 해결: Last-Write-Wins (서버 updatedAt 기준)** | 1인 사용자 앱이므로 복잡한 CRDT 불필요. 서버 타임스탬프 기준 | 필드별 3-way merge (복잡도 ↑) |
| D4 | **푸시: FCM v1 HTTP API** | Firebase Auth와 동일 프로젝트, 서비스워커 이미 존재 | Web Push (VAPID) 직접 구현 |
| D5 | **프론트 배포: Vercel** | zero-config, 자동 HTTPS, Preview Deploy | Cloudflare Pages (더 저렴, 설정 약간 복잡) |
| D6 | **백엔드 배포: Railway** | PostgreSQL 내장, Docker 불필요, Free tier | Render.com (콜드스타트 느림) |
| D7 | **캘린더 연동: Google Calendar API** | 웹 PWA에서 디바이스 캘린더 접근 불가, Google 생태계 통합 | CalDAV 프로토콜 (범용, 구현 복잡) |
| D8 | **네이티브 위젯: Capacitor + Kotlin AppWidget** | PWA를 네이티브로 래핑 + 위젯 별도 모듈, TWA는 위젯 불가 | Flutter 리빌드 (전면 재작성) |
| D9 | **로컬 DB 유지**: IndexedDB는 오프라인 캐시로 계속 사용 | 오프라인 퍼스트 유지, 서버는 source-of-truth | 서버 전용 (오프라인 불가) |
| D10 | **API 문서: OpenAPI 3.1 + Swagger UI** | 자동 생성 가능, 프론트 타입 공유 | tRPC (타입 안전하지만 Swagger 없음) |

---

# [1] v2 PRD 업데이트

## 사용자 스토리 (17개)

| # | 스토리 | 우선순위 |
|---|--------|---------|
| US1 | 사용자로서 Google 계정으로 로그인하여 데이터를 안전하게 보관한다 | P0 |
| US2 | 게스트로서 로그인 없이 앱을 사용하고, 나중에 계정 연결 시 데이터를 이전한다 | P0 |
| US3 | 사용자로서 여러 기기에서 할일/일정/메모가 자동 동기화된다 | P0 |
| US4 | 사용자로서 오프라인에서 변경한 내용이 온라인 복귀 시 자동 반영된다 | P0 |
| US5 | 사용자로서 일정/마감 전에 푸시 알림을 받는다 | P0 |
| US6 | 사용자로서 HTTPS 주소로 앱에 접속한다 | P0 |
| US7 | 사용자로서 로그아웃하면 로컬 데이터가 정리된다 | P1 |
| US8 | 사용자로서 계정을 삭제하면 서버 데이터도 삭제된다 | P1 |
| US9 | 사용자로서 데이터를 JSON으로 내보내기/가져오기한다 | P1 |
| US10 | 사용자로서 동기화 충돌 시 최신 변경이 우선 적용된다 | P1 |
| US11 | 사용자로서 Google 캘린더와 일정을 양방향 동기화한다 | P2 |
| US12 | 사용자로서 안드로이드 홈 화면 위젯으로 오늘 할일을 본다 | P2 |
| US13 | 사용자로서 Bixby Routines로 "할일 추가" 자동화를 설정한다 | P2 |
| US14 | 사용자로서 알림 권한을 세밀하게 관리한다 (종류별 on/off) | P1 |
| US15 | 사용자로서 앱 포그라운드에서도 푸시를 인앱 토스트로 본다 | P1 |
| US16 | 사용자로서 동기화 상태(마지막 동기화 시각)를 설정에서 확인한다 | P1 |
| US17 | 사용자로서 v1→v2 업데이트 시 기존 로컬 데이터가 유지된다 | P0 |

## In/Out Scope

| In Scope | Out Scope |
|----------|-----------|
| Google OAuth 로그인 | Apple/카카오 로그인 (v3) |
| REST API + 오프라인 동기화 | 실시간 WebSocket 동기화 |
| FCM 푸시 (웹/앱) | SMS/이메일 알림 |
| Vercel + Railway 배포 | 자체 인프라/K8s |
| Google Calendar 읽기/쓰기 | Apple Calendar 연동 |
| Capacitor 안드로이드 위젯 | iOS 위젯 |
| 딥링크 스킴 | Bixby Capsule 개발 |

## 성공 지표

| 지표 | 목표 |
|------|------|
| 로그인 전환율 (게스트→계정) | ≥ 40% |
| 동기화 성공률 | ≥ 99.5% |
| 푸시 전달률 | ≥ 95% |
| 오프라인→온라인 데이터 손실 | 0건 |
| 평균 API 응답시간 | < 200ms |
| Lighthouse PWA 점수 | ≥ 90 |

---

# [2] 전체 시스템 아키텍처

## 다이어그램

```
┌─────────────────────────────────────────────────────────────┐
│                        Client (PWA)                         │
│  React 19 + Vite + TS + Tailwind + Zustand + React Query    │
│  ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌───────────────┐  │
│  │ IndexedDB│ │SyncQueue │ │ Firebase │ │ Service Worker│  │
│  │ (idb)    │ │ (local)  │ │ Auth SDK │ │ (FCM + Cache) │  │
│  └────┬─────┘ └────┬─────┘ └────┬─────┘ └───────┬───────┘  │
│       │            │            │                │          │
└───────┼────────────┼────────────┼────────────────┼──────────┘
        │            │            │                │
        │  ┌─────────▼────────────▼─────┐          │
        │  │      HTTPS (Vercel)        │          │
        │  │   API Proxy → Backend      │          │
        │  └─────────┬─────────────────-┘          │
        │            │                             │
   ┌────▼────────────▼─────────────────────────────▼──┐
   │              Backend (Fastify + Prisma)           │
   │  ┌─────────┐ ┌──────────┐ ┌────────┐ ┌────────┐ │
   │  │Auth     │ │CRUD API  │ │Sync    │ │FCM     │ │
   │  │Middleware│ │(REST)    │ │Engine  │ │Sender  │ │
   │  └────┬────┘ └────┬─────┘ └───┬────┘ └───┬────┘ │
   │       │           │           │           │      │
   │  ┌────▼───────────▼───────────▼───────────▼──┐   │
   │  │         PostgreSQL (Prisma ORM)           │   │
   │  │  users│tasks│events│memos│reminders│tokens │   │
   │  └───────────────────────────────────────────┘   │
   └──────────────────────────────────────────────────┘
        │                              │
   ┌────▼──────┐              ┌────────▼────────┐
   │ Firebase  │              │ Google Calendar │
   │ Auth +FCM │              │ API (선택)      │
   └───────────┘              └─────────────────┘
```

## 데이터 흐름

### 로그인 플로우
```
User → Firebase Auth (Google popup) → idToken
     → POST /auth/login { idToken }
     → Server: verifyIdToken → upsert user → return { accessToken, user }
     → Client: store accessToken in memory, user in Zustand
     → Trigger initial sync
```

### 동기화 플로우
```
Online: mutate → optimistic update(Zustand+IDB) → API call → confirm/rollback
Offline: mutate → save to IDB + enqueue syncQueue → online event → flush queue
Conflict: server compares updatedAt → last-write-wins → return merged result
```

### 푸시 플로우
```
Client: FCM.getToken() → POST /devices { token, platform }
Server: cron job → query due tasks/events → FCM send batch
SW: onBackgroundMessage → show notification
Foreground: onMessage → in-app toast
```

> **대안**: WebSocket 실시간 동기화 — 양방향 즉시 반영이지만 서버 리소스 ↑, 오프라인 처리 여전히 필요

---

# [3] API 설계

## Base URL
- Dev: `http://localhost:3001/api/v1`
- Prod: `https://api.todomate.app/api/v1`

## 인증 헤더
```
Authorization: Bearer <accessToken>
```

## 엔드포인트 목록

### Auth
| Method | Path | 설명 |
|--------|------|------|
| POST | `/auth/login` | Firebase idToken → accessToken 발급 |
| POST | `/auth/refresh` | accessToken 갱신 |
| POST | `/auth/logout` | 토큰 무효화 |
| DELETE | `/auth/account` | 계정 + 데이터 삭제 |

### Tasks
| Method | Path | 설명 |
|--------|------|------|
| GET | `/tasks` | 전체 조회 (?since=ISO for delta sync) |
| GET | `/tasks/:id` | 단건 조회 |
| POST | `/tasks` | 생성 |
| PUT | `/tasks/:id` | 수정 |
| DELETE | `/tasks/:id` | soft delete |

### Events, Memos, Reminders — 동일 패턴

### Sync
| Method | Path | 설명 |
|--------|------|------|
| POST | `/sync/push` | 클라이언트 변경 일괄 전송 |
| GET | `/sync/pull?since=` | 서버 변경분 조회 |

### Devices (FCM)
| Method | Path | 설명 |
|--------|------|------|
| POST | `/devices` | FCM 토큰 등록 |
| DELETE | `/devices/:token` | 토큰 해지 |

### Preferences
| Method | Path | 설명 |
|--------|------|------|
| GET | `/preferences` | 설정 조회 |
| PUT | `/preferences` | 설정 저장 |

### Export/Import
| Method | Path | 설명 |
|--------|------|------|
| GET | `/export` | JSON 백업 다운로드 |
| POST | `/import` | JSON 백업 복원 |

## 요청/응답 타입 (예시: Task)

```typescript
// POST /tasks
Request: { title: string; dueDate?: string; priority?: Priority; repeat?: RepeatRule; ... }
Response: { id: string; ...Task; serverUpdatedAt: string }

// POST /sync/push
Request: {
  changes: Array<{
    entity: 'task' | 'event' | 'memo' | 'reminder' | 'preference';
    action: 'create' | 'update' | 'delete';
    data: Record<string, unknown>;
    clientUpdatedAt: string;
  }>
}
Response: {
  results: Array<{
    clientId: string;
    serverId: string;
    status: 'applied' | 'conflict' | 'error';
    resolved?: Record<string, unknown>; // conflict 해결 결과
  }>
}
```

## 에러 코드
| Code | 의미 | 재시도 |
|------|------|--------|
| 400 | 잘못된 요청 | ✗ |
| 401 | 인증 필요/만료 | refresh 후 재시도 |
| 403 | 권한 없음 | ✗ |
| 404 | 리소스 없음 | ✗ |
| 409 | 동기화 충돌 | conflict resolution 적용 |
| 429 | Rate limit | Retry-After 헤더 후 재시도 |
| 500 | 서버 에러 | 지수 백오프 (1s/2s/4s, max 3회) |

> **대안**: tRPC로 API 구축 — 타입 안전, 코드 공유 용이하지만 Swagger 자동생성 불가, REST 클라이언트 호환 ✗

---

# [4] DB 스키마 (PostgreSQL + Prisma)

```prisma
// prisma/schema.prisma
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

model User {
  id            String   @id @default(cuid())
  firebaseUid   String   @unique
  email         String?
  displayName   String?
  photoURL      String?
  createdAt     DateTime @default(now())
  updatedAt     DateTime @updatedAt

  tasks         Task[]
  events        Event[]
  memos         Memo[]
  reminders     Reminder[]
  devices       Device[]
  preference    Preference?
}

model Task {
  id              String    @id @default(cuid())
  userId          String
  user            User      @relation(fields: [userId], references: [id], onDelete: Cascade)
  clientId        String?   // 클라이언트 생성 ID (동기화 매핑)
  title           String
  description     String    @default("")
  status          String    @default("todo") // todo | in_progress | done
  priority        String    @default("medium") // low | medium | high
  dueDate         String?
  dueTime         String?
  tags            String[]  @default([])
  completedAt     DateTime?
  repeat          String    @default("none") // none | daily | weekly
  repeatSourceId  String?
  deletedAt       DateTime?
  createdAt       DateTime  @default(now())
  updatedAt       DateTime  @updatedAt

  @@index([userId, updatedAt])
  @@index([userId, dueDate])
  @@index([userId, deletedAt])
}

model Event {
  id          String    @id @default(cuid())
  userId      String
  user        User      @relation(fields: [userId], references: [id], onDelete: Cascade)
  clientId    String?
  title       String
  description String    @default("")
  startDate   String
  startTime   String?
  endDate     String?
  endTime     String?
  location    String?
  repeat      String    @default("none")
  color       String    @default("#6366f1")
  deletedAt   DateTime?
  createdAt   DateTime  @default(now())
  updatedAt   DateTime  @updatedAt

  @@index([userId, startDate])
  @@index([userId, updatedAt])
}

model Memo {
  id        String    @id @default(cuid())
  userId    String
  user      User      @relation(fields: [userId], references: [id], onDelete: Cascade)
  clientId  String?
  title     String
  content   String    @default("")
  tags      String[]  @default([])
  pinned    Boolean   @default(false)
  deletedAt DateTime?
  createdAt DateTime  @default(now())
  updatedAt DateTime  @updatedAt

  @@index([userId, updatedAt])
}

model Reminder {
  id               String    @id @default(cuid())
  userId           String
  user             User      @relation(fields: [userId], references: [id], onDelete: Cascade)
  clientId         String?
  title            String
  datetime         String
  linkedEntityId   String?
  linkedEntityType String?
  dismissed        Boolean   @default(false)
  deletedAt        DateTime?
  createdAt        DateTime  @default(now())
  updatedAt        DateTime  @updatedAt

  @@index([userId, datetime])
}

model Device {
  id        String   @id @default(cuid())
  userId    String
  user      User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  token     String   @unique
  platform  String   // web | android
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt

  @@index([userId])
}

model Preference {
  id                   String @id @default(cuid())
  userId               String @unique
  user                 User   @relation(fields: [userId], references: [id], onDelete: Cascade)
  theme                String @default("dark")
  language             String @default("ko")
  defaultView          String @default("home")
  notificationsEnabled Boolean @default(true)
  quickInputDefaultType String @default("task")
  weekStartsOn         Int    @default(1)
  updatedAt            DateTime @updatedAt
}
```

### syncQueue (클라이언트 IndexedDB)
```typescript
interface SyncQueueItem {
  id: string;           // queue item ID
  entity: 'task' | 'event' | 'memo' | 'reminder' | 'preference';
  action: 'create' | 'update' | 'delete';
  entityId: string;     // 엔티티 ID
  data: Record<string, unknown>;
  clientUpdatedAt: string;
  retryCount: number;
  createdAt: string;
}
```

> **대안**: MongoDB (스키마리스, 중첩 문서) — 유연하지만 관계 쿼리 약하고 Prisma 지원 제한적
