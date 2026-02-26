import { FastifyPluginAsync } from 'fastify';
import { Task, Event, Memo, Reminder } from '../models/index.js';
import { authGuard } from '../middleware/auth.js';
import type { Model } from 'mongoose';

type EntityType = 'task' | 'event' | 'memo' | 'reminder';

const getModel = (entity: EntityType): Model<any> => {
    switch (entity) {
        case 'task': return Task;
        case 'event': return Event;
        case 'memo': return Memo;
        case 'reminder': return Reminder;
    }
};

export const syncRoutes: FastifyPluginAsync = async (app) => {
    app.addHook('preHandler', authGuard);

    // POST /api/v1/sync/push — batch changes from client
    app.post('/push', async (req) => {
        const userId = (req as any).userId;
        const { changes } = req.body as {
            changes: Array<{
                entity: EntityType;
                action: 'create' | 'update' | 'delete';
                data: Record<string, any>;
                clientUpdatedAt: string;
            }>;
        };

        const results: Array<{
            clientId: string;
            serverId?: string;
            status: 'applied' | 'conflict' | 'error';
            resolved?: any;
        }> = [];

        for (const change of changes) {
            const model = getModel(change.entity);
            if (!model) {
                results.push({ clientId: change.data.id, status: 'error' });
                continue;
            }

            try {
                if (change.action === 'create') {
                    const { id, ...rest } = change.data;
                    if (rest.tags && Array.isArray(rest.tags)) {
                        rest.tags = JSON.stringify(rest.tags);
                    }
                    const created = await model.create({ ...rest, userId, clientId: id });
                    results.push({ clientId: id, serverId: created._id.toString(), status: 'applied' });

                } else if (change.action === 'update') {
                    const existing = await model.findOne({ clientId: change.data.id, userId });
                    if (!existing) {
                        results.push({ clientId: change.data.id, status: 'error' });
                        continue;
                    }

                    // Last-Write-Wins: compare timestamps
                    const clientTime = new Date(change.clientUpdatedAt).getTime();
                    const serverTime = existing.updatedAt.getTime();

                    if (clientTime >= serverTime) {
                        const { id, ...rest } = change.data;
                        if (rest.tags && Array.isArray(rest.tags)) {
                            rest.tags = JSON.stringify(rest.tags);
                        }
                        await model.findByIdAndUpdate(existing._id, rest);
                        results.push({ clientId: change.data.id, serverId: existing._id.toString(), status: 'applied' });
                    } else {
                        results.push({
                            clientId: change.data.id,
                            serverId: existing._id.toString(),
                            status: 'conflict',
                            resolved: existing,
                        });
                    }

                } else if (change.action === 'delete') {
                    await model.updateMany({ clientId: change.data.id, userId }, { deletedAt: new Date() });
                    results.push({ clientId: change.data.id, status: 'applied' });
                }
            } catch (err) {
                console.error(`Sync error for ${change.entity}:`, err);
                results.push({ clientId: change.data.id, status: 'error' });
            }
        }

        return { results };
    });

    // GET /api/v1/sync/pull?since=ISO — delta sync from server
    app.get('/pull', async (req) => {
        const userId = (req as any).userId;
        const since = (req.query as any).since;
        const filter: any = { userId };
        if (since && since !== '0') {
            filter.updatedAt = { $gte: new Date(since) };
        }

        const [tasks, events, memos, reminders] = await Promise.all([
            Task.find(filter),
            Event.find(filter),
            Memo.find(filter),
            Reminder.find(filter),
        ]);

        return {
            tasks,
            events,
            memos,
            reminders,
            serverTime: new Date().toISOString(),
        };
    });
};
