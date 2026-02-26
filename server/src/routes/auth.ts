import { FastifyPluginAsync } from 'fastify';
import { User } from '../models/index.js';
import { generateAccessToken } from '../middleware/auth.js';

export const authRoutes: FastifyPluginAsync = async (app) => {
    // POST /auth/login  — Firebase idToken → accessToken
    app.post('/login', async (req, reply) => {
        const { idToken, firebaseUid, email, displayName, photoURL } = req.body as any;

        let uid = firebaseUid;
        if (idToken && !uid) {
            try {
                const admin = await import('firebase-admin');
                const decoded = await admin.default.auth().verifyIdToken(idToken);
                uid = decoded.uid;
            } catch (err) {
                return reply.status(401).send({ error: 'Invalid Firebase token' });
            }
        }

        if (!uid) {
            return reply.status(400).send({ error: 'firebaseUid or idToken required' });
        }

        // Upsert user
        const user = await User.findOneAndUpdate(
            { firebaseUid: uid },
            {
                firebaseUid: uid,
                email: email ?? undefined,
                displayName: displayName ?? undefined,
                photoURL: photoURL ?? undefined,
            },
            { upsert: true, new: true }
        );

        const accessToken = generateAccessToken(user._id.toString());

        return {
            accessToken,
            user: {
                id: user._id,
                email: user.email,
                displayName: user.displayName,
                photoURL: user.photoURL,
            },
        };
    });

    // POST /auth/refresh
    app.post('/refresh', async (req, reply) => {
        const { idToken, firebaseUid } = req.body as any;
        let uid = firebaseUid;

        if (idToken && !uid) {
            try {
                const admin = await import('firebase-admin');
                const decoded = await admin.default.auth().verifyIdToken(idToken);
                uid = decoded.uid;
            } catch {
                return reply.status(401).send({ error: 'Invalid Firebase token' });
            }
        }

        if (!uid) return reply.status(400).send({ error: 'firebaseUid or idToken required' });

        const user = await User.findOne({ firebaseUid: uid });
        if (!user) return reply.status(404).send({ error: 'User not found' });

        const accessToken = generateAccessToken(user._id.toString());
        return { accessToken };
    });

    // POST /auth/logout (placeholder — stateless JWT)
    app.post('/logout', async () => {
        return { ok: true };
    });

    // DELETE /auth/account — soft delete
    app.delete('/account', async (req, reply) => {
        const { firebaseUid } = req.body as any;
        if (!firebaseUid) return reply.status(400).send({ error: 'firebaseUid required' });

        const user = await User.findOne({ firebaseUid });
        if (!user) return reply.status(404).send({ error: 'User not found' });

        const { Task, Event, Memo, Reminder, Device } = await import('../models/index.js');
        const now = new Date();
        await Promise.all([
            Task.updateMany({ userId: user._id.toString() }, { deletedAt: now }),
            Event.updateMany({ userId: user._id.toString() }, { deletedAt: now }),
            Memo.updateMany({ userId: user._id.toString() }, { deletedAt: now }),
            Reminder.updateMany({ userId: user._id.toString() }, { deletedAt: now }),
            Device.deleteMany({ userId: user._id.toString() }),
        ]);

        return { ok: true, message: 'Account data marked for deletion' };
    });
};
