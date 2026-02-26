import { FastifyRequest, FastifyReply } from 'fastify';
import jwt from 'jsonwebtoken';
import { config } from '../config.js';

export function generateAccessToken(userId: string): string {
    return jwt.sign({ userId }, config.jwtSecret, { expiresIn: '1h' });
}

export async function authGuard(req: FastifyRequest, reply: FastifyReply) {
    const header = req.headers.authorization;
    if (!header?.startsWith('Bearer ')) {
        return reply.status(401).send({ error: 'Missing or invalid authorization header' });
    }
    try {
        const decoded = jwt.verify(header.slice(7), config.jwtSecret) as { userId: string };
        (req as any).userId = decoded.userId;
    } catch {
        return reply.status(401).send({ error: 'Invalid or expired token' });
    }
}

/** Optional guard: attaches userId if token present, but doesn't require it */
export async function optionalAuth(req: FastifyRequest, _reply: FastifyReply) {
    const header = req.headers.authorization;
    if (header?.startsWith('Bearer ')) {
        try {
            const decoded = jwt.verify(header.slice(7), config.jwtSecret) as { userId: string };
            (req as any).userId = decoded.userId;
        } catch { /* ignore */ }
    }
}
