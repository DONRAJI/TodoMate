import { FastifyPluginAsync } from 'fastify';
import { Event } from '../models/index.js';
import { authGuard } from '../middleware/auth.js';

export const eventRoutes: FastifyPluginAsync = async (app) => {
    app.addHook('preHandler', authGuard);

    app.get('/', async (req) => {
        const userId = (req as any).userId;
        const since = (req.query as any).since;
        const filter: any = { userId };
        if (since) filter.updatedAt = { $gte: new Date(since) };
        return Event.find(filter).sort({ startDate: 1 });
    });

    app.get('/:id', async (req, reply) => {
        const userId = (req as any).userId;
        const { id } = req.params as any;
        const event = await Event.findOne({ _id: id, userId });
        if (!event) return reply.status(404).send({ error: 'Not found' });
        return event;
    });

    app.post('/', async (req, reply) => {
        const userId = (req as any).userId;
        const body = req.body as any;
        const event = await Event.create({
            userId,
            clientId: body.id ?? body.clientId ?? undefined,
            title: body.title,
            description: body.description ?? '',
            startDate: body.startDate,
            startTime: body.startTime ?? undefined,
            endDate: body.endDate ?? undefined,
            endTime: body.endTime ?? undefined,
            location: body.location ?? undefined,
            repeat: body.repeat ?? 'none',
            color: body.color ?? '#6366f1',
        });
        return reply.status(201).send(event);
    });

    app.put('/:id', async (req, reply) => {
        const userId = (req as any).userId;
        const { id } = req.params as any;
        const body = req.body as any;
        const existing = await Event.findOne({ _id: id, userId });
        if (!existing) return reply.status(404).send({ error: 'Not found' });

        const updateData: any = {};
        if (body.title !== undefined) updateData.title = body.title;
        if (body.description !== undefined) updateData.description = body.description;
        if (body.startDate !== undefined) updateData.startDate = body.startDate;
        if (body.startTime !== undefined) updateData.startTime = body.startTime;
        if (body.endDate !== undefined) updateData.endDate = body.endDate;
        if (body.endTime !== undefined) updateData.endTime = body.endTime;
        if (body.location !== undefined) updateData.location = body.location;
        if (body.repeat !== undefined) updateData.repeat = body.repeat;
        if (body.color !== undefined) updateData.color = body.color;
        if (body.deletedAt !== undefined) updateData.deletedAt = body.deletedAt ? new Date(body.deletedAt) : null;

        const event = await Event.findByIdAndUpdate(id, updateData, { new: true });
        return event;
    });

    app.delete('/:id', async (req, reply) => {
        const userId = (req as any).userId;
        const { id } = req.params as any;
        const existing = await Event.findOne({ _id: id, userId });
        if (!existing) return reply.status(404).send({ error: 'Not found' });
        await Event.findByIdAndUpdate(id, { deletedAt: new Date() });
        return { ok: true };
    });
};
