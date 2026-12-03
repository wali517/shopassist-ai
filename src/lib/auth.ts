import NextAuth, { type DefaultSession } from 'next-auth';
import CredentialsProvider from 'next-auth/providers/credentials';
import bcrypt from 'bcryptjs';
import connectDB from '@/lib/mongodb';
import User from '@/lib/models/User';

declare module 'next-auth' {
  interface Session {
    user: {
      id: string;
      role: 'customer' | 'admin';
    } & DefaultSession['user'];
  }
  interface User {
    role?: 'customer' | 'admin';
  }
}

export function shouldUseSecureCookies(): boolean {
  if (process.env.VERCEL === '1' || process.env.VERCEL_ENV === 'production') {
    return true;
  }
  const url = (
    process.env.AUTH_URL ||
    process.env.NEXTAUTH_URL ||
    process.env.NEXT_PUBLIC_APP_URL ||
    ''
  )
    .trim()
    .toLowerCase();
  if (url.startsWith('https://')) return true;
  if (url.startsWith('http://')) return false;
  return process.env.NODE_ENV === 'production';
}

const resolvedAuthSecret =
  process.env.AUTH_SECRET?.trim() ||
  process.env.NEXTAUTH_SECRET?.trim() ||
  (process.env.NODE_ENV !== 'production' ? 'dev-only-nextauth-secret' : undefined);

if (!resolvedAuthSecret && process.env.NODE_ENV === 'production') {
  console.error(
    '[Auth.js] Missing AUTH_SECRET or NEXTAUTH_SECRET environment variable in production. Configure one of these in your hosting platform.'
  );
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  trustHost: true,
  providers: [
    CredentialsProvider({
      name: 'credentials',
      credentials: {
        email: { label: 'Email', type: 'email' },
        password: { label: 'Password', type: 'password' },
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password) return null;

        await connectDB();
        const user = await User.findOne({ email: String(credentials.email).toLowerCase().trim() }).select('+password');
        if (!user || user.isActive === false) return null;

        const isValid = await bcrypt.compare(String(credentials.password), user.password);
        if (!isValid) return null;

        return {
          id: user._id.toString(),
          email: user.email,
          name: user.name,
          role: user.role as 'customer' | 'admin',
        };
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.role = (user as { role?: 'customer' | 'admin' }).role || 'customer';
      }
      return token;
    },
    async session({ session, token }) {
      if (token && session.user) {
        session.user.id = String(token.id || '');
        session.user.role = (token.role as 'customer' | 'admin') || 'customer';
      }
      return session;
    },
  },
  pages: {
    signIn: '/auth/login',
  },
  session: {
    strategy: 'jwt',
    maxAge: 60 * 60 * 8,
  },
  cookies: {
    sessionToken: {
      options: {
        httpOnly: true,
        sameSite: 'lax',
        path: '/',
        secure: shouldUseSecureCookies(),
      },
    },
  },
  secret: resolvedAuthSecret,
});
