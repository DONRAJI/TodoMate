import { FastifyPluginAsync } from 'fastify';
import { Preference } from '../models/index.js';
import { authGuard } from '../middleware/auth.js';

export const preferenceRoutes: FastifyPluginAsync = async (app) => {
    app.addHook('preHandler', authGuard);

    // GET /api/v1/preferences
    app.get('/', async (req) => {
        const userId = (req as any).userId;
        const pref = await Preference.findOne({ userId });
        if (!pref) {
            return {
                theme: 'dark',
                language: 'ko',
                defaultView: 'home',
                notificationsEnabled: true,
                quickInputDefaultType: 'task',
                weekStartsOn: 1,
            };
        }
        return pref;
    });

    // PUT /api/v1/preferences
    app.put('/', async (req) => {
        const userId = (req as any).userId;
        const body = req.body as any;
        const pref = await Preference.findOneAndUpdate(
            { userId },
            {
                userId,
                theme: body.theme ?? 'dark',
                language: body.language ?? 'ko',
                defaultView: body.defaultView ?? 'home',
                notificationsEnabled: body.notificationsEnabled ?? true,
                quickInputDefaultType: body.quickInputDefaultType ?? 'task',
                weekStartsOn: body.weekStartsOn ?? 1,
            },
            { upsert: true, new: true }
        );
        return pref;
    });
};
