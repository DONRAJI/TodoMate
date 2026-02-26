import 'dotenv/config';

export const config = {
    port: Number(process.env.PORT ?? 3001),
    mongodbUri: process.env.MONGODB_URI!,
    jwtSecret: process.env.JWT_SECRET!,
    clientOrigin: process.env.CLIENT_ORIGIN ?? 'http://localhost:5173',
    firebaseAdminKey: process.env.FIREBASE_ADMIN_KEY || '',
} as const;
