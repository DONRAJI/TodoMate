import { FastifyPluginAsync } from 'fastify';
import { Memo } from '../models/index.js';
import { authGuard } from '../middleware/auth.js';

export const memoRoutes: FastifyPluginAsync = async (app) => {
    app.addHook('preHandler', authGuard);

    app.get('/', async (req) => {
        const userId = (req as any).userId;
        const since = (req.query as any).since;
        const filter: any = { userId };
        if (since) filter.updatedAt = { $gte: new Date(since) };
        return Memo.find(filter).sort({ updatedAt: -1 });
    });

    app.get('/:id', async (req, reply) => {
        const userId = (req as any).userId;
        const { id } = req.params as any;
        const memo = await Memo.findOne({ _id: id, userId });
        if (!memo) return reply.status(404).send({ error: 'Not found' });
        return memo;
    });

    app.post('/', async (req, reply) => {
        const userId = (req as any).userId;
        const body = req.body as any;
        const memo = await Memo.create({
            userId,
            clientId: body.id ?? body.clientId ?? undefined,
            title: body.title,
            content: body.content ?? '',
            tags: JSON.stringify(body.tags ?? []),
            pinned: body.pinned ?? false,
        });
        return reply.status(201).send(memo);
    });

    app.put('/:id', async (req, reply) => {
        const userId = (req as any).userId;
        const { id } = req.params as any;
        const body = req.body as any;
        const existing = await Memo.findOne({ _id: id, userId });
        if (!existing) return reply.status(404).send({ error: 'Not found' });

        const updateData: any = {};
        if (body.title !== undefined) updateData.title = body.title;
        if (body.content !== undefined) updateData.content = body.content;
        if (body.tags !== undefined) updateData.tags = JSON.stringify(body.tags);
        if (body.pinned !== undefined) updateData.pinned = body.pinned;
        if (body.deletedAt !== undefined) updateData.deletedAt = body.deletedAt ? new Date(body.deletedAt) : null;

        const memo = await Memo.findByIdAndUpdate(id, updateData, { new: true });
        return memo;
    });

    app.delete('/:id', async (req, reply) => {
        const userId = (req as any).userId;
        const { id } = req.params as any;
        const existing = await Memo.findOne({ _id: id, userId });
        if (!existing) return reply.status(404).send({ error: 'Not found' });
        await Memo.findByIdAndUpdate(id, { deletedAt: new Date() });
        return { ok: true };
    });
};
