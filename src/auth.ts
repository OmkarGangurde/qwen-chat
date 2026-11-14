import NextAuth from 'next-auth';
import Google from 'next-auth/providers/google';
import Credentials from 'next-auth/providers/credentials';
import { isNeonConfigured, queryNeon, initNeonSchema } from '@/lib/neon';

const googleClientId = process.env.GOOGLE_CLIENT_ID || process.env.AUTH_GOOGLE_ID;
const googleClientSecret = process.env.GOOGLE_CLIENT_SECRET || process.env.AUTH_GOOGLE_SECRET;

export const { handlers, signIn, signOut, auth } = NextAuth({
  providers: [
    ...(googleClientId && googleClientSecret
      ? [
          Google({
            clientId: googleClientId,
            clientSecret: googleClientSecret,
          }),
        ]
      : []),
    Credentials({
      id: 'credentials',
      name: 'Local / Developer Account',
      credentials: {
        name: { label: 'Name', type: 'text' },
        email: { label: 'Email', type: 'email' },
      },
      async authorize(credentials) {
        const rawEmail = (credentials?.email as string)?.trim().toLowerCase();
        const email = rawEmail || 'developer@antigravity.ai';
        const rawName = (credentials?.name as string)?.trim();
        const name = rawName || email.split('@')[0] || 'User';
        const id = 'usr_' + Buffer.from(email).toString('base64').replace(/[^a-zA-Z0-9]/g, '').slice(0, 20);

        return {
          id,
          name,
          email,
          image: null,
        };
      },
    }),
  ],
  callbacks: {
    async signIn({ user, account }) {
      // If Neon Postgres is configured, ensure user is upserted to database
      if (isNeonConfigured() && user.email) {
        try {
          await initNeonSchema();
          const userId = user.id || 'usr_' + Buffer.from(user.email).toString('base64').slice(0, 20);
          await queryNeon(
            `INSERT INTO users (id, email, name, image, updated_at)
             VALUES ($1, $2, $3, $4, NOW())
             ON CONFLICT (email) DO UPDATE
             SET name = EXCLUDED.name, image = EXCLUDED.image, updated_at = NOW()`,
            [userId, user.email, user.name || 'User', user.image || null]
          );
        } catch (e) {
          console.warn('Neon DB user sync warning on signIn:', e);
        }
      }
      return true;
    },
    jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.name = user.name;
        token.email = user.email;
        token.picture = user.image;
      }
      return token;
    },
    session({ session, token }) {
      if (session.user) {
        session.user.id = (token.id as string) || (token.sub as string);
        if (token.name) session.user.name = token.name as string;
        if (token.email) session.user.email = token.email as string;
        if (token.picture) session.user.image = token.picture as string;
      }
      return session;
    },
  },
  secret:
    process.env.AUTH_SECRET ||
    process.env.NEXTAUTH_SECRET ||
    'qwen-chat-studio-super-secure-session-secret-key-32chars',
  trustHost: true,
});

