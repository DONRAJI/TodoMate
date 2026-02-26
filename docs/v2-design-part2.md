# TodoMate v2 — Design Document Part 2

---

# [5] 동기화 알고리즘 명세

## 상태 모델

```
엔티티 상태 = { data, updatedAt, syncStatus }
syncStatus: 'synced' | 'pending' | 'conflict'
```

### 변경 흐름

```
── 온라인 ──
1. User mutates → Zustand optimistic update + IDB write
2. React Query mutation → POST /api/v1/{entity}
3. Success → IDB.syncStatus = 'synced', serverUpdatedAt 저장
4. Fail (네트워크) → enqueue to syncQueue, IDB.syncStatus = 'pending'
5. Fail (409 conflict) → server resolved data → overwrite local

── 오프라인 ──
1. User mutates → Zustand + IDB + syncQueue에 추가
2. navigator.onLine → true 이벤트 발생
3. flushSyncQueue() → POST /sync/push (batch)
4. 각 item 결과 처리: applied → dequeue, conflict → overwrite, error → retry
```

## 충돌 해결 정책: Last-Write-Wins

```
Server receives: { clientData, clientUpdatedAt }
Server checks:  serverRecord.updatedAt vs clientUpdatedAt

if (clientUpdatedAt >= serverRecord.updatedAt):
    → APPLY client data, update serverUpdatedAt = now()
    → return { status: 'applied' }

if (clientUpdatedAt < serverRecord.updatedAt):
    → KEEP server data (server wins - more recent)
    → return { status: 'conflict', resolved: serverRecord }
```

## 오프라인 큐 (syncQueue)

```typescript
// src/data/syncQueue.ts
class SyncQueue {
  async enqueue(item: Omit<SyncQueueItem, 'id' | 'retryCount' | 'createdAt'>): void
  async dequeue(id: string): void
  async getAll(): SyncQueueItem[]
  async flush(): void  // 전체 큐를 POST /sync/push로 전송
}
```

### 재시도/백오프
- 최대 3회 재시도
- 간격: 1초 → 2초 → 4초 (지수 백오프)
- 3회 실패 → 큐에 유지, 다음 online 이벤트 시 재시도
- 429 → `Retry-After` 헤더값 사용

## 초기 병합 (게스트 → 로그인)

```
1. 로그인 완료 → userId 획득
2. GET /sync/pull?since=0 → 서버 데이터 전체
3. 로컬 IDB에서 전체 데이터 로드
4. 로컬에만 있는 항목 → POST /sync/push (create)  
5. 서버에만 있는 항목 → IDB에 insert
6. 양쪽 모두 존재 → updatedAt 비교 → 최신 것 적용
7. syncQueue 초기화
```

> **대안**: CRDT 기반 동기화 (Yjs) — 무충돌이지만 데이터 크기 ↑, 구현 복잡도 매우 높음

---

# [6] 보안/권한 설계

## OAuth 흐름

```
1. Client: firebase.auth().signInWithPopup(googleProvider)
2. Client: const idToken = await user.getIdToken()
3. Client → POST /auth/login { idToken }
4. Server: admin.auth().verifyIdToken(idToken)
5. Server → { accessToken: JWT(userId, exp:1h) }
6. Client: accessToken을 메모리(Zustand)에만 저장 (localStorage 금지)
7. API 호출마다 Authorization: Bearer <accessToken>
8. 만료 시: Firebase SDK가 idToken 자동갱신 → POST /auth/refresh
```

## 토큰 저장 위치

| 토큰 | 저장 위치 | 이유 |
|------|----------|------|
| Firebase idToken | Firebase SDK (메모리) | SDK가 자동 관리 |
| accessToken | Zustand 메모리 | XSS로부터 보호, 새탭 시 재발급 |
| refreshToken | 사용 안 함 | Firebase idToken이 refresh 역할 |

## CORS

```typescript
// server
fastify.register(cors, {
  origin: ['https://todomate.app', 'http://localhost:5173'],
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE'],
});
```

## Rate Limiting

```typescript
fastify.register(rateLimit, {
  max: 100,        // 분당 100회
  timeWindow: '1 minute',
  keyGenerator: (req) => req.userId ?? req.ip,
});
```

## 프론트 노출 금지 키 정리

| 변수 | 위치 | 공개여부 |
|------|------|---------|
| `VITE_FIREBASE_API_KEY` | `.env` (프론트) | ✅ 공개 (도메인 제한으로 보호) |
| `VITE_FIREBASE_PROJECT_ID` | `.env` (프론트) | ✅ 공개 |
| `VITE_API_URL` | `.env` (프론트) | ✅ 공개 |
| `FIREBASE_ADMIN_KEY` | 서버 환경변수 | ❌ 비밀 |
| `DATABASE_URL` | 서버 환경변수 | ❌ 비밀 |
| `FCM_SERVER_KEY` | 서버 환경변수 | ❌ 비밀 |
| `JWT_SECRET` | 서버 환경변수 | ❌ 비밀 |

## 로그/PII 처리

- 로그에 이메일/이름 출력 금지 → userId만 사용
- 에러 응답에 DB 쿼리/스택트레이스 노출 금지
- 계정 삭제 시: 30일 soft delete → 스케줄러로 hard delete
- GDPR: 데이터 내보내기 API(GET /export) 제공

> **대안**: httpOnly 쿠키에 accessToken 저장 — CSRF 토큰 필요하지만 XSS 완전 차단

---

# [7] 구현 단계 계획 (체크포인트)

## Phase 1: 백엔드 기초 (Day 1)

| CP | 작업 | 완료 기준 | 흔한 에러 |
|----|------|----------|----------|
| 1.1 | `server/` 폴더 생성, `npm init`, Fastify+TS 설치 | `npm run dev` → 3001 포트 응답 | `ts-node` 설정 누락 → `tsx` 사용 |
| 1.2 | Prisma 설치 + schema.prisma 작성 | `npx prisma generate` 성공 | PostgreSQL 미설치 → SQLite로 dev |
| 1.3 | DB 마이그레이션 | `npx prisma migrate dev` 성공 | DB URL 오류 → `.env` 확인 |
| 1.4 | CRUD 라우트 (tasks) | `curl POST /api/v1/tasks` → 201 | JSON 파싱 → `content-type` 확인 |
| 1.5 | 나머지 CRUD (events/memos/reminders/preferences) | 5개 엔티티 모두 CRUD 동작 | 복붙 시 model명 실수 |

## Phase 2: 인증 (Day 2)

| CP | 작업 | 완료 기준 | 흔한 에러 |
|----|------|----------|----------|
| 2.1 | Firebase 프로젝트 생성 + Admin SDK 설정 | `admin.auth()` 호출 성공 | serviceAccount JSON 경로 오류 |
| 2.2 | `/auth/login` 엔드포인트 | idToken → accessToken 반환 | Firebase 키 불일치 → 프로젝트 ID 확인 |
| 2.3 | 인증 미들웨어 | 보호된 라우트에 401 반환 | JWT verify 실패 → 시크릿 확인 |
| 2.4 | 프론트: Firebase Auth SDK + 로그인 UI | Google 팝업 → idToken 획득 | 리디렉트 URI 미등록 → Firebase 콘솔 |
| 2.5 | 프론트: auth store + API client | 로그인 → API 호출 성공 | CORS → origin 설정 확인 |

## Phase 3: 동기화 (Day 3-4)

| CP | 작업 | 완료 기준 | 흔한 에러 |
|----|------|----------|----------|
| 3.1 | syncQueue IDB 설정 | enqueue/dequeue 테스트 성공 | IDB 스키마 버전 충돌 → 버전 번호 증가 |
| 3.2 | `/sync/push` + `/sync/pull` 엔드포인트 | batch push → 결과 배열 반환 | updatedAt 비교 로직 오류 → UTC 통일 |
| 3.3 | React Query mutation + optimistic update | UI 즉시 반영 → 서버 확인 | rollback 누락 → onError 핸들러 |
| 3.4 | 오프라인 감지 + 큐 flush | 오프라인→온라인 시 자동 동기화 | online 이벤트 미발생 → polling fallback |
| 3.5 | 게스트→로그인 병합 | 로컬 데이터 서버 전송 성공 | 중복 ID → clientId 매핑 |

## Phase 4: 푸시 알림 (Day 5)

| CP | 작업 | 완료 기준 | 흔한 에러 |
|----|------|----------|----------|
| 4.1 | Firebase FCM 설정 + SW 업데이트 | FCM 토큰 발급 | VAPID key 누락 → Firebase 콘솔 |
| 4.2 | `/devices` 엔드포인트 | 토큰 등록/삭제 | 중복 토큰 → upsert |
| 4.3 | 서버 푸시 전송 로직 | 마감 1시간 전 알림 전송 | FCM 인증 실패 → 서비스 계정 확인 |
| 4.4 | 포그라운드 인앱 토스트 | 앱 열린 상태에서 토스트 표시 | SW와 메인 스레드 충돌 |

## Phase 5: 배포 (Day 6)

| CP | 작업 | 완료 기준 | 흔한 에러 |
|----|------|----------|----------|
| 5.1 | Vercel 프론트 배포 | HTTPS 접속 성공 | 빌드 실패 → Node 버전 확인 |
| 5.2 | Railway 백엔드 배포 | API 헬스체크 200 | DATABASE_URL 미설정 |
| 5.3 | 환경변수 설정 (Vercel/Railway) | 프론트↔백 통신 성공 | CORS origin 불일치 |
| 5.4 | 커스텀 도메인 + SSL | 도메인으로 접속 | DNS 전파 대기 (최대 48h) |

## Phase 6: 선택 기능 (Day 7+)

| CP | 작업 | 완료 기준 |
|----|------|----------|
| 6.1 | Google Calendar API 연동 | 캘린더 읽기/쓰기 |
| 6.2 | Capacitor 프로젝트 설정 | APK 빌드 성공 |
| 6.3 | Android AppWidget 구현 | 위젯에 할일 표시 |
| 6.4 | 딥링크 스킴 설정 | `todomate://add?title=...` 동작 |

> **대안**: Phase 1-2를 Firebase Functions+Firestore로 대체 — 서버 구축 시간 ↓, 벤더 종속 ↑
