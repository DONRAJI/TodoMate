import { FastifyPluginAsync } from 'fastify';
import { Task } from '../models/index.js';
import { authGuard } from '../middleware/auth.js';

export const taskRoutes: FastifyPluginAsync = async (app) => {
    app.addHook('preHandler', authGuard);

    // GET /api/v1/tasks?since=ISO
    app.get('/', async (req) => {
        const userId = (req as any).userId;
        const since = (req.query as any).since;
        const filter: any = { userId };
        if (since) filter.updatedAt = { $gte: new Date(since) };
        return Task.find(filter).sort({ updatedAt: -1 });
    });

    // GET /api/v1/tasks/:id
    app.get('/:id', async (req, reply) => {
        const userId = (req as any).userId;
        const { id } = req.params as any;
        const task = await Task.findOne({ _id: id, userId });
        if (!task) return reply.status(404).send({ error: 'Not found' });
        return task;
    });

    // POST /api/v1/tasks
    app.post('/', async (req, reply) => {
        const userId = (req as any).userId;
        const body = req.body as any;
        const task = await Task.create({
            userId,
            clientId: body.id ?? body.clientId ?? undefined,
            title: body.title,
            description: body.description ?? '',
            status: body.status ?? 'todo',
            priority: body.priority ?? 'medium',
            dueDate: body.dueDate ?? undefined,
            dueTime: body.dueTime ?? undefined,
            tags: JSON.stringify(body.tags ?? []),
            repeat: body.repeat ?? 'none',
            repeatSourceId: body.repeatSourceId ?? undefined,
        });
        return reply.status(201).send(task);
    });

    // PUT /api/v1/tasks/:id
    app.put('/:id', async (req, reply) => {
        const userId = (req as any).userId;
        const { id } = req.params as any;
        const body = req.body as any;

        const existing = await Task.findOne({ _id: id, userId });
        if (!existing) return reply.status(404).send({ error: 'Not found' });

        const updateData: any = {};
        if (body.title !== undefined) updateData.title = body.title;
        if (body.description !== undefined) updateData.description = body.description;
        if (body.status !== undefined) updateData.status = body.status;
        if (body.priority !== undefined) updateData.priority = body.priority;
        if (body.dueDate !== undefined) updateData.dueDate = body.dueDate;
        if (body.dueTime !== undefined) updateData.dueTime = body.dueTime;
        if (body.tags !== undefined) updateData.tags = JSON.stringify(body.tags);
        if (body.completedAt !== undefined) updateData.completedAt = body.completedAt ? new Date(body.completedAt) : null;
        if (body.repeat !== undefined) updateData.repeat = body.repeat;
        if (body.repeatSourceId !== undefined) updateData.repeatSourceId = body.repeatSourceId;
        if (body.deletedAt !== undefined) updateData.deletedAt = body.deletedAt ? new Date(body.deletedAt) : null;

        const task = await Task.findByIdAndUpdate(id, updateData, { new: true });
        return task;
    });

    // DELETE /api/v1/tasks/:id (soft delete)
    app.delete('/:id', async (req, reply) => {
        const userId = (req as any).userId;
        const { id } = req.params as any;
        const existing = await Task.findOne({ _id: id, userId });
        if (!existing) return reply.status(404).send({ error: 'Not found' });

        await Task.findByIdAndUpdate(id, { deletedAt: new Date() });
        return { ok: true };
    });
};
