# TodoMate v2 — Design Document Part 3

---

# [8] 코드 생성 (복붙 가능)

## 8.1 백엔드 스캐폴딩 (Windows cmd)

```batch
:: 서버 폴더 생성 + 초기화
mkdir F:\TodoMate\server
cd /d F:\TodoMate\server
npm init -y
npm install fastify @fastify/cors @fastify/rate-limit @prisma/client firebase-admin jsonwebtoken
npm install -D typescript tsx @types/node @types/jsonwebtoken prisma

:: tsconfig
npx tsc --init --target ES2022 --module NodeNext --moduleResolution NodeNext --outDir dist --rootDir src --strict

:: Prisma 초기화 (SQLite for dev)
npx prisma init --datasource-provider sqlite

:: package.json scripts 추가 (수동 편집)
:: "dev": "tsx watch src/index.ts"
:: "build": "tsc"
:: "start": "node dist/index.js"
:: "db:migrate": "prisma migrate dev"
:: "db:generate": "prisma generate"
```

## 8.2 핵심 파일 구조

```
server/
├── prisma/
│   └── schema.prisma          ← [4]의 스키마
├── src/
│   ├── index.ts               ← Fastify 엔트리
│   ├── config.ts              ← 환경변수 로드
│   ├── plugins/
│   │   ├── auth.ts            ← Firebase Admin + JWT 미들웨어
│   │   ├── cors.ts
│   │   └── rateLimit.ts
│   ├── routes/
│   │   ├── auth.ts            ← /auth/*
│   │   ├── tasks.ts           ← /api/v1/tasks
│   │   ├── events.ts
│   │   ├── memos.ts
│   │   ├── reminders.ts
│   │   ├── preferences.ts
│   │   ├── sync.ts            ← /sync/push, /sync/pull
│   │   ├── devices.ts         ← FCM 토큰
│   │   └── export.ts          ← 내보내기/가져오기
│   ├── services/
│   │   ├── syncService.ts     ← 충돌 해결 로직
│   │   └── pushService.ts     ← FCM 전송
│   └── types.ts
├── .env
├── .env.example
├── package.json
└── tsconfig.json
```

## 8.3 서버 엔트리 (src/index.ts)

```typescript
import Fastify from 'fastify';
import cors from '@fastify/cors';
import rateLimit from '@fastify/rate-limit';
import { authRoutes } from './routes/auth';
import { taskRoutes } from './routes/tasks';
import { syncRoutes } from './routes/sync';
import { deviceRoutes } from './routes/devices';

const app = Fastify({ logger: true });

app.register(cors, {
  origin: [process.env.CLIENT_ORIGIN ?? 'http://localhost:5173'],
  credentials: true,
});
app.register(rateLimit, { max: 100, timeWindow: '1 minute' });

// Routes
app.register(authRoutes, { prefix: '/auth' });
app.register(taskRoutes, { prefix: '/api/v1/tasks' });
app.register(syncRoutes, { prefix: '/api/v1/sync' });
app.register(deviceRoutes, { prefix: '/api/v1/devices' });

app.get('/health', async () => ({ status: 'ok' }));

app.listen({ port: Number(process.env.PORT ?? 3001), host: '0.0.0.0' });
```

## 8.4 인증 미들웨어 (src/plugins/auth.ts)

```typescript
import { FastifyRequest, FastifyReply } from 'fastify';
import * as admin from 'firebase-admin';
import jwt from 'jsonwebtoken';

// Firebase Admin 초기화
if (!admin.apps.length) {
  admin.initializeApp({
    credential: admin.credential.cert(
      JSON.parse(process.env.FIREBASE_ADMIN_KEY!)
    ),
  });
}

const JWT_SECRET = process.env.JWT_SECRET!;

export function generateAccessToken(userId: string): string {
  return jwt.sign({ userId }, JWT_SECRET, { expiresIn: '1h' });
}

export async function verifyFirebaseToken(idToken: string) {
  return admin.auth().verifyIdToken(idToken);
}

export async function authGuard(req: FastifyRequest, reply: FastifyReply) {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) {
    return reply.status(401).send({ error: 'Missing token' });
  }
  try {
    const decoded = jwt.verify(header.slice(7), JWT_SECRET) as { userId: string };
    (req as any).userId = decoded.userId;
  } catch {
    return reply.status(401).send({ error: 'Invalid token' });
  }
}
```

## 8.5 CRUD API 예시 (src/routes/tasks.ts)

```typescript
import { FastifyPluginAsync } from 'fastify';
import { PrismaClient } from '@prisma/client';
import { authGuard } from '../plugins/auth';

const prisma = new PrismaClient();

export const taskRoutes: FastifyPluginAsync = async (app) => {
  app.addHook('preHandler', authGuard);

  // GET /api/v1/tasks?since=ISO
  app.get('/', async (req) => {
    const userId = (req as any).userId;
    const since = (req.query as any).since;
    const where: any = { userId };
    if (since) where.updatedAt = { gte: new Date(since) };
    return prisma.task.findMany({ where, orderBy: { updatedAt: 'desc' } });
  });

  // POST /api/v1/tasks
  app.post('/', async (req, reply) => {
    const userId = (req as any).userId;
    const body = req.body as any;
    const task = await prisma.task.create({
      data: { ...body, userId, clientId: body.id },
    });
    return reply.status(201).send(task);
  });

  // PUT /api/v1/tasks/:id
  app.put('/:id', async (req) => {
    const userId = (req as any).userId;
    const { id } = req.params as any;
    const body = req.body as any;
    return prisma.task.update({
      where: { id, userId },
      data: { ...body, updatedAt: new Date() },
    });
  });

  // DELETE /api/v1/tasks/:id (soft delete)
  app.delete('/:id', async (req) => {
    const userId = (req as any).userId;
    const { id } = req.params as any;
    return prisma.task.update({
      where: { id, userId },
      data: { deletedAt: new Date() },
    });
  });
};
```

## 8.6 Sync 엔드포인트 (src/routes/sync.ts)

```typescript
import { FastifyPluginAsync } from 'fastify';
import { PrismaClient } from '@prisma/client';
import { authGuard } from '../plugins/auth';

const prisma = new PrismaClient();
const ENTITY_MODEL: Record<string, any> = {
  task: prisma.task, event: prisma.event,
  memo: prisma.memo, reminder: prisma.reminder,
};

export const syncRoutes: FastifyPluginAsync = async (app) => {
  app.addHook('preHandler', authGuard);

  // POST /sync/push — batch push from client
  app.post('/push', async (req) => {
    const userId = (req as any).userId;
    const { changes } = req.body as any;
    const results = [];

    for (const change of changes) {
      const model = ENTITY_MODEL[change.entity];
      if (!model) { results.push({ clientId: change.data.id, status: 'error' }); continue; }

      try {
        if (change.action === 'create') {
          const created = await model.create({
            data: { ...change.data, userId, clientId: change.data.id, id: undefined },
          });
          results.push({ clientId: change.data.id, serverId: created.id, status: 'applied' });
        } else if (change.action === 'update') {
          const existing = await model.findFirst({ where: { clientId: change.data.id, userId } });
          if (!existing) { results.push({ clientId: change.data.id, status: 'error' }); continue; }

          // Last-Write-Wins
          if (new Date(change.clientUpdatedAt) >= existing.updatedAt) {
            const updated = await model.update({
              where: { id: existing.id },
              data: { ...change.data, id: existing.id, updatedAt: new Date() },
            });
            results.push({ clientId: change.data.id, serverId: existing.id, status: 'applied' });
          } else {
            results.push({ clientId: change.data.id, serverId: existing.id, status: 'conflict', resolved: existing });
          }
        } else if (change.action === 'delete') {
          await model.updateMany({ where: { clientId: change.data.id, userId }, data: { deletedAt: new Date() } });
          results.push({ clientId: change.data.id, status: 'applied' });
        }
      } catch (e) {
        results.push({ clientId: change.data.id, status: 'error' });
      }
    }
    return { results };
  });

  // GET /sync/pull?since=ISO
  app.get('/pull', async (req) => {
    const userId = (req as any).userId;
    const since = (req.query as any).since;
    const where: any = { userId };
    if (since && since !== '0') where.updatedAt = { gte: new Date(since) };

    const [tasks, events, memos, reminders] = await Promise.all([
      prisma.task.findMany({ where }),
      prisma.event.findMany({ where }),
      prisma.memo.findMany({ where }),
      prisma.reminder.findMany({ where }),
    ]);
    return { tasks, events, memos, reminders, serverTime: new Date().toISOString() };
  });
};
```

## 8.7 FCM 토큰 + 푸시 전송 (src/routes/devices.ts, src/services/pushService.ts)

```typescript
// src/routes/devices.ts
import { FastifyPluginAsync } from 'fastify';
import { PrismaClient } from '@prisma/client';
import { authGuard } from '../plugins/auth';

const prisma = new PrismaClient();

export const deviceRoutes: FastifyPluginAsync = async (app) => {
  app.addHook('preHandler', authGuard);

  app.post('/', async (req, reply) => {
    const userId = (req as any).userId;
    const { token, platform } = req.body as any;
    await prisma.device.upsert({
      where: { token },
      create: { userId, token, platform },
      update: { userId, updatedAt: new Date() },
    });
    return reply.status(201).send({ ok: true });
  });

  app.delete('/:token', async (req) => {
    const { token } = req.params as any;
    await prisma.device.deleteMany({ where: { token } });
    return { ok: true };
  });
};

// src/services/pushService.ts
import * as admin from 'firebase-admin';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export async function sendDueNotifications() {
  const now = new Date();
  const oneHourLater = new Date(now.getTime() + 60 * 60 * 1000);
  const todayStr = now.toISOString().split('T')[0];
  const timeStr = `${String(oneHourLater.getHours()).padStart(2,'0')}:${String(oneHourLater.getMinutes()).padStart(2,'0')}`;

  // Find tasks due within 1 hour
  const dueTasks = await prisma.task.findMany({
    where: { dueDate: todayStr, dueTime: { lte: timeStr }, status: { not: 'done' }, deletedAt: null },
    include: { user: { include: { devices: true } } },
  });

  for (const task of dueTasks) {
    const tokens = task.user.devices.map(d => d.token);
    if (tokens.length === 0) continue;
    await admin.messaging().sendEachForMulticast({
      tokens,
      notification: { title: 'TodoMate', body: `⏰ "${task.title}" 마감 임박!` },
      data: { type: 'task', id: task.id },
    });
  }
}
```

## 8.8 프론트: API Client + Auth Store

```typescript
// src/lib/apiClient.ts
const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:3001';

let accessToken: string | null = null;
export function setAccessToken(token: string | null) { accessToken = token; }

export async function api<T>(path: string, options: RequestInit = {}): Promise<T> {
  const res = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
      ...options.headers,
    },
  });
  if (res.status === 401) {
    // Trigger token refresh
    const { refreshAuth } = await import('@/stores/authStore');
    await refreshAuth();
    return api(path, options); // retry once
  }
  if (!res.ok) throw new Error(`API ${res.status}: ${await res.text()}`);
  return res.json();
}
```

```typescript
// src/stores/authStore.ts
import { create } from 'zustand';
import { initializeApp } from 'firebase/app';
import { getAuth, signInWithPopup, GoogleAuthProvider, signOut } from 'firebase/auth';
import { api, setAccessToken } from '@/lib/apiClient';

const firebaseApp = initializeApp({
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
});
const auth = getAuth(firebaseApp);

interface AuthState {
  user: { id: string; email: string; displayName: string } | null;
  isLoading: boolean;
  login: () => Promise<void>;
  logout: () => Promise<void>;
  refreshAuth: () => Promise<void>;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null, isLoading: true,

  async login() {
    const result = await signInWithPopup(auth, new GoogleAuthProvider());
    const idToken = await result.user.getIdToken();
    const data = await api<any>('/auth/login', {
      method: 'POST', body: JSON.stringify({ idToken }),
    });
    setAccessToken(data.accessToken);
    set({ user: data.user, isLoading: false });
  },

  async logout() {
    await signOut(auth);
    setAccessToken(null);
    set({ user: null });
    // Clear local data
    const { indexedDB } = window;
    indexedDB.deleteDatabase('todomate-db');
  },

  async refreshAuth() {
    const currentUser = auth.currentUser;
    if (!currentUser) return;
    const idToken = await currentUser.getIdToken(true);
    const data = await api<any>('/auth/refresh', {
      method: 'POST', body: JSON.stringify({ idToken }),
    });
    setAccessToken(data.accessToken);
  },
}));

export const refreshAuth = useAuthStore.getState().refreshAuth;
```

## 8.9 환경변수

```ini
# ── 프론트: .env.example ──
VITE_API_URL=http://localhost:3001
VITE_FIREBASE_API_KEY=AIza...         # 공개값 (도메인 제한)
VITE_FIREBASE_AUTH_DOMAIN=todomate-xxx.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=todomate-xxx
VITE_FIREBASE_MESSAGING_SENDER_ID=123456
VITE_FIREBASE_VAPID_KEY=BPq...        # 공개값 (FCM 웹 push)
```

```ini
# ── 서버: server/.env.example ──
PORT=3001
DATABASE_URL=file:./dev.db            # dev: SQLite, prod: postgresql://...
JWT_SECRET=your-jwt-secret-min-32-chars
CLIENT_ORIGIN=http://localhost:5173
FIREBASE_ADMIN_KEY={"type":"service_account","project_id":"..."}  # JSON 문자열
```

> **대안**: 모든 백엔드를 Firebase Functions로 — 서버 관리 불필요, 콜드스타트 3~5초, Prisma 사용 불가

---

# [9] 배포 가이드

## 9.1 Vercel (프론트)

```batch
:: Windows에서
cd /d F:\TodoMate
npm install -g vercel
vercel login
vercel --prod

:: 환경변수 설정 (Vercel 대시보드 또는 CLI)
vercel env add VITE_API_URL production
vercel env add VITE_FIREBASE_API_KEY production
vercel env add VITE_FIREBASE_AUTH_DOMAIN production
vercel env add VITE_FIREBASE_PROJECT_ID production
```

## 9.2 Railway (백엔드)

```batch
:: Railway CLI
npm install -g @railway/cli
cd /d F:\TodoMate\server
railway login
railway init
railway add --plugin postgresql  :: PostgreSQL 자동 프로비저닝
railway up

:: 환경변수 (Railway 대시보드)
:: DATABASE_URL — 자동 설정됨
:: JWT_SECRET, FIREBASE_ADMIN_KEY, CLIENT_ORIGIN — 수동 설정
```

**대안 백엔드 배포: Render.com**
```
1. render.com → New Web Service → GitHub repo 연결
2. Build command: cd server && npm install && npx prisma generate && npm run build
3. Start command: cd server && npm start
4. 환경변수 설정 (Render 대시보드)
```

## 9.3 Firebase 설정 (FCM)

```
1. Firebase Console → 프로젝트 생성
2. Authentication → Google 로그인 활성화
3. Cloud Messaging → 웹 앱 등록 → VAPID 키 복사
4. 프로젝트 설정 → 서비스 계정 → 새 비밀키 생성 → JSON 다운로드
5. JSON을 서버 환경변수 FIREBASE_ADMIN_KEY에 설정
```

## 9.4 서비스 워커 (firebase-messaging-sw.js)

```javascript
// public/firebase-messaging-sw.js
importScripts('https://www.gstatic.com/firebasejs/10.8.0/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/10.8.0/firebase-messaging-compat.js');

firebase.initializeApp({
  apiKey: '...', // 공개값
  projectId: '...',
  messagingSenderId: '...',
  appId: '...',
});

const messaging = firebase.messaging();
messaging.onBackgroundMessage((payload) => {
  self.registration.showNotification(payload.notification.title, {
    body: payload.notification.body,
    icon: '/icons/icon-192.png',
  });
});
```

## 9.5 도메인/HTTPS 체크리스트

- [x] Vercel: 자동 HTTPS (Let's Encrypt)
- [ ] 커스텀 도메인: `todomate.app` → Vercel DNS 설정
- [ ] Railway: `api.todomate.app` CNAME 설정
- [ ] Firebase: 승인된 도메인에 `todomate.app` 추가
- [ ] CSP 헤더: `connect-src 'self' https://api.todomate.app`

> **대안**: Cloudflare Pages + Workers — 프론트+API 통합 배포, 설정 복잡도 ↑

---

# [10] 테스트 플랜

## E2E 시나리오 (10개)

| # | 시나리오 | 기대 결과 |
|---|---------|----------|
| T1 | 게스트 → 할일 3개 추가 → Google 로그인 → 기기 B에서 로그인 | 3개 할일이 기기 B에 표시 |
| T2 | 오프라인에서 할일 추가/수정 → 온라인 복귀 | 변경사항 서버 반영, 충돌 없음 |
| T3 | 기기 A에서 수정 + 기기 B에서 동일 항목 수정 (오프라인) | LWW: 나중 수정이 적용 |
| T4 | 로그인 → FCM 토큰 등록 → 마감 1시간 전 | 푸시 알림 수신 |
| T5 | 로그아웃 → 로컬 IDB 확인 | 데이터 삭제됨 |
| T6 | 계정 삭제 → 서버 DB 확인 | 30일 후 hard delete 예약 |
| T7 | 데이터 내보내기 → 계정 삭제 → 새 계정 → 가져오기 | 데이터 복원 |
| T8 | 100개 할일 + 50개 일정 → 동기화 | < 3초 완료 |
| T9 | HTTPS 접속 → Lighthouse PWA 감사 | 점수 ≥ 90 |
| T10 | 서버 다운 상태에서 앱 사용 → 서버 복구 | 오프라인 사용 정상, 복구 후 동기화 |

## 보안 테스트

- [ ] 타인의 userId로 API 호출 시 403 반환
- [ ] 만료된 토큰으로 API 호출 시 401 + refresh 작동
- [ ] SQL injection 시도 → Prisma parameterized query 자동 방어
- [ ] XSS payload 입력 → 저장/렌더링 시 이스케이프
- [ ] Rate limit 초과 → 429 반환
- [ ] CORS: 허용되지 않은 origin → 차단

## 부하/성능 기준

| 항목 | 기준 |
|------|------|
| API 평균 응답 | < 200ms |
| 동기화 (100 items) | < 3s |
| 동시 사용자 | 100명 (Railway free tier) |
| IndexedDB 로딩 (1000 items) | < 500ms |

> **대안**: Playwright E2E 자동화 — CI에서 자동 테스트, 초기 설정 30분

---

# [11] 롤백/마이그레이션 전략

## v1 → v2 데이터 처리

```
1. v2 앱 로드 시 IDB 스키마 버전 확인 (DB_VERSION: 1 → 2)
2. upgrade 콜백에서:
   - syncQueue 오브젝트 스토어 추가
   - Task에 repeat 필드가 없는 레코드 → default 'none' 추가
3. 기존 데이터는 100% 유지 (하위 호환)
4. 로그인 시: 로컬 데이터 → POST /sync/push로 서버 전송
5. 전송 실패 → 로컬에 유지, 재시도
```

## 점진적 롤아웃

| 단계 | 범위 | 조건 |
|------|------|------|
| α | 개발자 본인 | 모든 기능 테스트 |
| β | 지인 5명 | 1주일 안정성 확인 |
| GA | 전체 공개 | 주요 버그 0건 |

## 실패 안전장치

| 상황 | 대응 |
|------|------|
| 서버 장애 | 오프라인 모드 자동 전환, syncQueue에 적재 |
| DB 마이그레이션 실패 | Prisma migrate 롤백: `prisma migrate resolve --rolled-back` |
| 푸시 토큰 만료 | 클라이언트 재등록 자동 시도 (앱 실행 시) |
| 동기화 데이터 손상 | GET /export로 백업 → DB 초기화 → POST /import |
| v2 치명적 버그 | Vercel: 이전 배포로 즉시 롤백 (1 클릭) |

## IDB 스키마 마이그레이션 코드

```typescript
// repository.ts upgrade 함수 수정
const DB_VERSION = 2; // 1 → 2

upgrade(db, oldVersion) {
  if (oldVersion < 1) {
    // v1 스키마 생성 (기존 코드)
    const taskStore = db.createObjectStore('tasks', { keyPath: 'id' });
    taskStore.createIndex('by-status', 'status');
    taskStore.createIndex('by-dueDate', 'dueDate');
    // ... 나머지 v1 스토어
  }
  if (oldVersion < 2) {
    // v2 추가: syncQueue 스토어
    const syncStore = db.createObjectStore('syncQueue', { keyPath: 'id' });
    syncStore.createIndex('by-createdAt', 'createdAt');
  }
}
```

> **대안**: Feature flag 기반 롤아웃 (LaunchDarkly/Unleash) — 서버 사이드 플래그로 기능 on/off, 비용 발생

---

# 부록: OpenAPI YAML 초안

```yaml
openapi: 3.1.0
info:
  title: TodoMate API
  version: 2.0.0
  description: TodoMate v2 REST API

servers:
  - url: http://localhost:3001/api/v1
    description: Development
  - url: https://api.todomate.app/api/v1
    description: Production

components:
  securitySchemes:
    bearerAuth:
      type: http
      scheme: bearer
  schemas:
    Task:
      type: object
      properties:
        id: { type: string }
        title: { type: string }
        status: { type: string, enum: [todo, in_progress, done] }
        priority: { type: string, enum: [low, medium, high] }
        dueDate: { type: string, nullable: true }
        repeat: { type: string, enum: [none, daily, weekly] }
        updatedAt: { type: string, format: date-time }
    SyncPushRequest:
      type: object
      properties:
        changes:
          type: array
          items:
            type: object
            properties:
              entity: { type: string }
              action: { type: string, enum: [create, update, delete] }
              data: { type: object }
              clientUpdatedAt: { type: string }

security:
  - bearerAuth: []

paths:
  /auth/login:
    post:
      tags: [Auth]
      security: []
      requestBody:
        content:
          application/json:
            schema:
              properties:
                idToken: { type: string }
      responses:
        200:
          description: Login success
  /tasks:
    get:
      tags: [Tasks]
      parameters:
        - name: since
          in: query
          schema: { type: string }
      responses:
        200:
          description: Task list
    post:
      tags: [Tasks]
      requestBody:
        content:
          application/json:
            schema: { $ref: '#/components/schemas/Task' }
      responses:
        201:
          description: Created
  /sync/push:
    post:
      tags: [Sync]
      requestBody:
        content:
          application/json:
            schema: { $ref: '#/components/schemas/SyncPushRequest' }
      responses:
        200:
          description: Sync results
  /sync/pull:
    get:
      tags: [Sync]
      parameters:
        - name: since
          in: query
          schema: { type: string }
      responses:
        200:
          description: Server changes
```
