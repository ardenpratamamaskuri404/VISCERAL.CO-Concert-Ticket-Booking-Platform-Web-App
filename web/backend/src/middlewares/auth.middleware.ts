import { Context, Next } from 'hono';
import jwt from 'jsonwebtoken';
import { prisma } from '../config/db';
import { getJwtSecret } from '../config/session';

export const authMiddleware = async (c: Context, next: Next) => {
  const authHeader = c.req.header('Authorization');

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return c.json(
      { error: 'Akses ditolak, token autentikasi tidak ditemukan', code: 'TOKEN_MISSING' },
      401
    );
  }

  const token = authHeader.split(' ')[1];

  try {
    const decoded = jwt.verify(token, getJwtSecret()) as {
      id: string;
      role: string;
      sid?: string;
      platform?: 'WEB' | 'MOBILE';
      iat?: number;
      exp?: number;
    };

    if (!decoded?.id || !decoded?.exp || !decoded?.sid || !decoded?.platform) {
      return c.json(
        { error: 'Token sesi tidak valid atau format lama. Silakan login kembali.', code: 'SESSION_INVALID' },
        401
      );
    }

    const reqPlatform = (c.req.header('x-client-platform') || '').trim().toUpperCase();
    if ((reqPlatform === 'WEB' || reqPlatform === 'MOBILE') && reqPlatform !== decoded.platform) {
      return c.json(
        { error: 'Token sesi tidak sesuai dengan platform ini. Silakan login kembali.', code: 'PLATFORM_MISMATCH' },
        401
      );
    }

    // Pastikan user masih aktif dan sessionId cocok dengan sesi aktif tunggal di DB
    const dbUser = await prisma.user.findUnique({
      where: { id: decoded.id },
      select: {
        id: true,
        email: true,
        fullName: true,
        phoneNumber: true,
        role: true,
        avatarUrl: true,
        activeSessionId: true,
        activePlatform: true,
        activeSessionExpiresAt: true,
      },
    });

    if (!dbUser) {
      return c.json(
        { error: 'Akun sudah tidak aktif. Silakan login ulang.', code: 'SESSION_INVALID' },
        401
      );
    }

    if (!dbUser.activeSessionId || dbUser.activeSessionId !== decoded.sid) {
      return c.json(
        {
          error: 'Sesi login Anda telah berakhir karena akun logout atau aktif di sesi lain. Silakan login kembali.',
          code: 'SESSION_REVOKED',
        },
        401
      );
    }

    if (dbUser.activePlatform && dbUser.activePlatform !== decoded.platform) {
      return c.json(
        { error: 'Sesi login tidak sesuai dengan platform aktif akun. Silakan login kembali.', code: 'SESSION_REVOKED' },
        401
      );
    }

    c.set('user', {
      id: dbUser.id,
      email: dbUser.email,
      fullName: dbUser.fullName,
      phoneNumber: dbUser.phoneNumber,
      role: dbUser.role,
      avatarUrl: dbUser.avatarUrl,
      sid: decoded.sid,
      platform: decoded.platform,
      iat: decoded.iat,
      exp: decoded.exp,
    });

    await next();
  } catch (error: any) {
    if (error?.name === 'TokenExpiredError') {
      return c.json(
        { error: 'Sesi login Anda telah habis. Silakan login ulang.', code: 'SESSION_EXPIRED' },
        401
      );
    }
    return c.json(
      { error: 'Token tidak valid atau kedaluwarsa. Silakan login ulang.', code: 'SESSION_INVALID' },
      401
    );
  }
};

export const requireRole = (...allowedRoles: string[]) => {
  return async (c: Context, next: Next) => {
    const user = c.get('user');
    if (!user || !allowedRoles.includes(user.role)) {
      return c.json({ error: 'Akses ditolak. Role Anda tidak memiliki izin.', code: 'FORBIDDEN' }, 403);
    }
    await next();
  };
};
