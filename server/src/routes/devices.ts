import { FastifyPluginAsync } from 'fastify';
import { Device } from '../models/index.js';
import { authGuard } from '../middleware/auth.js';

export const deviceRoutes: FastifyPluginAsync = async (app) => {
    app.addHook('preHandler', authGuard);

    // POST /api/v1/devices — register FCM token
    app.post('/', async (req, reply) => {
        const userId = (req as any).userId;
        const { token, platform } = req.body as { token: string; platform: string };

        if (!token || !platform) {
            return reply.status(400).send({ error: 'token and platform required' });
        }

        await Device.findOneAndUpdate(
            { token },
            { userId, token, platform },
            { upsert: true, new: true }
        );

        return reply.status(201).send({ ok: true });
    });

    // GET /api/v1/devices — list user devices
    app.get('/', async (req) => {
        const userId = (req as any).userId;
        return Device.find({ userId });
    });

    // DELETE /api/v1/devices/:token — unregister
    app.delete('/:token', async (req) => {
        const { token } = req.params as { token: string };
        await Device.deleteMany({ token });
        return { ok: true };
    });
};
