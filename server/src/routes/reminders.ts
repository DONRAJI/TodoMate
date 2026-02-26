import { FastifyPluginAsync } from 'fastify';
import { Reminder } from '../models/index.js';
import { authGuard } from '../middleware/auth.js';

export const reminderRoutes: FastifyPluginAsync = async (app) => {
    app.addHook('preHandler', authGuard);

    app.get('/', async (req) => {
        const userId = (req as any).userId;
        const since = (req.query as any).since;
        const filter: any = { userId };
        if (since) filter.updatedAt = { $gte: new Date(since) };
        return Reminder.find(filter).sort({ datetime: 1 });
    });

    app.post('/', async (req, reply) => {
        const userId = (req as any).userId;
        const body = req.body as any;
        const reminder = await Reminder.create({
            userId,
            clientId: body.id ?? body.clientId ?? undefined,
            title: body.title,
            datetime: body.datetime,
            linkedEntityId: body.linkedEntityId ?? undefined,
            linkedEntityType: body.linkedEntityType ?? undefined,
        });
        return reply.status(201).send(reminder);
    });

    app.put('/:id', async (req, reply) => {
        const userId = (req as any).userId;
        const { id } = req.params as any;
        const body = req.body as any;
        const existing = await Reminder.findOne({ _id: id, userId });
        if (!existing) return reply.status(404).send({ error: 'Not found' });

        const updateData: any = {};
        if (body.title !== undefined) updateData.title = body.title;
        if (body.datetime !== undefined) updateData.datetime = body.datetime;
        if (body.dismissed !== undefined) updateData.dismissed = body.dismissed;
        if (body.deletedAt !== undefined) updateData.deletedAt = body.deletedAt ? new Date(body.deletedAt) : null;

        const reminder = await Reminder.findByIdAndUpdate(id, updateData, { new: true });
        return reminder;
    });

    app.delete('/:id', async (req, reply) => {
        const userId = (req as any).userId;
        const { id } = req.params as any;
        const existing = await Reminder.findOne({ _id: id, userId });
        if (!existing) return reply.status(404).send({ error: 'Not found' });
        await Reminder.findByIdAndUpdate(id, { deletedAt: new Date() });
        return { ok: true };
    });
};
