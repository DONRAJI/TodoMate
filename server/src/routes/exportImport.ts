import { FastifyPluginAsync } from 'fastify';
import { Task, Event, Memo, Reminder, Preference } from '../models/index.js';
import { authGuard } from '../middleware/auth.js';

export const exportRoutes: FastifyPluginAsync = async (app) => {
    app.addHook('preHandler', authGuard);

    // GET /api/v1/export — download all user data as JSON
    app.get('/export', async (req) => {
        const userId = (req as any).userId;

        const [tasks, events, memos, reminders, preference] = await Promise.all([
            Task.find({ userId, deletedAt: null }),
            Event.find({ userId, deletedAt: null }),
            Memo.find({ userId, deletedAt: null }),
            Reminder.find({ userId, deletedAt: null }),
            Preference.findOne({ userId }),
        ]);

        return {
            exportedAt: new Date().toISOString(),
            version: '2.0.0',
            data: { tasks, events, memos, reminders, preference },
        };
    });

    // POST /api/v1/import — restore from JSON backup
    app.post('/import', async (req, reply) => {
        const userId = (req as any).userId;
        const { data } = req.body as {
            data: {
                tasks?: any[];
                events?: any[];
                memos?: any[];
                reminders?: any[];
                preference?: any;
            };
        };

        if (!data) {
            return reply.status(400).send({ error: 'data field required' });
        }

        let imported = { tasks: 0, events: 0, memos: 0, reminders: 0 };

        if (data.tasks?.length) {
            for (const t of data.tasks) {
                await Task.create({
                    userId,
                    clientId: t.id ?? t.clientId ?? undefined,
                    title: t.title,
                    description: t.description ?? '',
                    status: t.status ?? 'todo',
                    priority: t.priority ?? 'medium',
                    dueDate: t.dueDate ?? undefined,
                    dueTime: t.dueTime ?? undefined,
                    tags: typeof t.tags === 'string' ? t.tags : JSON.stringify(t.tags ?? []),
                    repeat: t.repeat ?? 'none',
                    repeatSourceId: t.repeatSourceId ?? undefined,
                });
            }
            imported.tasks = data.tasks.length;
        }

        if (data.events?.length) {
            for (const e of data.events) {
                await Event.create({
                    userId,
                    clientId: e.id ?? e.clientId ?? undefined,
                    title: e.title,
                    description: e.description ?? '',
                    startDate: e.startDate,
                    startTime: e.startTime ?? undefined,
                    endDate: e.endDate ?? undefined,
                    endTime: e.endTime ?? undefined,
                    location: e.location ?? undefined,
                    repeat: e.repeat ?? 'none',
                    color: e.color ?? '#6366f1',
                });
            }
            imported.events = data.events.length;
        }

        if (data.memos?.length) {
            for (const m of data.memos) {
                await Memo.create({
                    userId,
                    clientId: m.id ?? m.clientId ?? undefined,
                    title: m.title,
                    content: m.content ?? '',
                    tags: typeof m.tags === 'string' ? m.tags : JSON.stringify(m.tags ?? []),
                    pinned: m.pinned ?? false,
                });
            }
            imported.memos = data.memos.length;
        }

        if (data.reminders?.length) {
            for (const r of data.reminders) {
                await Reminder.create({
                    userId,
                    clientId: r.id ?? r.clientId ?? undefined,
                    title: r.title,
                    datetime: r.datetime,
                    linkedEntityId: r.linkedEntityId ?? undefined,
                    linkedEntityType: r.linkedEntityType ?? undefined,
                });
            }
            imported.reminders = data.reminders.length;
        }

        if (data.preference) {
            const p = data.preference;
            await Preference.findOneAndUpdate(
                { userId },
                {
                    userId,
                    theme: p.theme ?? 'dark',
                    language: p.language ?? 'ko',
                    defaultView: p.defaultView ?? 'home',
                    notificationsEnabled: p.notificationsEnabled ?? true,
                    quickInputDefaultType: p.quickInputDefaultType ?? 'task',
                    weekStartsOn: p.weekStartsOn ?? 1,
                },
                { upsert: true, new: true }
            );
        }

        return { ok: true, imported };
    });
};
