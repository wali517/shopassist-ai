import { NextRequest } from 'next/server';
import jwt from 'jsonwebtoken';
import { auth } from '@/lib/auth';

function getAdminJwtSecret(): string {
  const secret =
    process.env.ADMIN_SECRET?.trim() ||
    process.env.AUTH_SECRET?.trim() ||
    process.env.NEXTAUTH_SECRET?.trim();
  if (secret) return secret;
  if (process.env.NODE_ENV !== 'production') {
    return 'shopassist-local-admin-dev-secret';
  }
  throw new Error('Missing ADMIN_SECRET, AUTH_SECRET, or NEXTAUTH_SECRET environment variable in production.');
}

export interface AdminTokenPayload {
  id: string;
  email: string;
  name: string;
  role: string;
}

export function signAdminToken(payload: AdminTokenPayload): string {
  return jwt.sign(payload, getAdminJwtSecret(), { expiresIn: '7d' });
}

export function verifyAdminToken(token: string): AdminTokenPayload | null {
  try {
    return jwt.verify(token, getAdminJwtSecret()) as AdminTokenPayload;
  } catch {
    return null;
  }
}

export async function getAdminFromRequest(request?: NextRequest): Promise<AdminTokenPayload | null> {
  // 1. Check NextAuth session
  const session = await auth();
  if (session?.user && (session.user as { role?: string }).role === 'admin') {
    return {
      id: session.user.id,
      email: session.user.email || '',
      name: session.user.name || 'Admin',
      role: 'admin',
    };
  }

  // 2. Check cookie or Authorization header
  if (request) {
    const cookieToken = request.cookies.get('admin_token')?.value;
    const authHeader = request.headers.get('authorization');
    const bearer = authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : null;
    const token = cookieToken || bearer;
    if (token) {
      const payload = verifyAdminToken(token);
      if (payload && payload.role === 'admin') return payload;
    }
  }

  return null;
}
