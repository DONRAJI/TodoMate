import Fastify from 'fastify';
import cors from '@fastify/cors';
import rateLimit from '@fastify/rate-limit';
import { config } from './config.js';
import { connectDB } from './db.js';
import { taskRoutes } from './routes/tasks.js';
import { eventRoutes } from './routes/events.js';
import { memoRoutes } from './routes/memos.js';
import { reminderRoutes } from './routes/reminders.js';
import { preferenceRoutes } from './routes/preferences.js';
import { syncRoutes } from './routes/sync.js';
import { deviceRoutes } from './routes/devices.js';
import { authRoutes } from './routes/auth.js';
import { exportRoutes } from './routes/exportImport.js';

const app = Fastify({ logger: true });

// ── Plugins ───────────────────────────────
await app.register(cors, {
    origin: [config.clientOrigin],
    credentials: true,
});
await app.register(rateLimit, {
    max: 100,
    timeWindow: '1 minute',
});

// ── Routes ────────────────────────────────
app.register(authRoutes, { prefix: '/auth' });
app.register(taskRoutes, { prefix: '/api/v1/tasks' });
app.register(eventRoutes, { prefix: '/api/v1/events' });
app.register(memoRoutes, { prefix: '/api/v1/memos' });
app.register(reminderRoutes, { prefix: '/api/v1/reminders' });
app.register(preferenceRoutes, { prefix: '/api/v1/preferences' });
app.register(syncRoutes, { prefix: '/api/v1/sync' });
app.register(deviceRoutes, { prefix: '/api/v1/devices' });
app.register(exportRoutes, { prefix: '/api/v1' });

// ── Health ────────────────────────────────
app.get('/health', async () => ({ status: 'ok', time: new Date().toISOString() }));

// ── Start ─────────────────────────────────
try {
    await connectDB();
    await app.listen({ port: config.port, host: '0.0.0.0' });
    console.log(`🚀 TodoMate server running on port ${config.port}`);
} catch (err) {
    app.log.error(err);
    process.exit(1);
}
