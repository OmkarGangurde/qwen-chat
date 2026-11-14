import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { isNeonConfigured, testNeonConnection } from '@/lib/neon';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const session = await auth();
  const dbHealth = await testNeonConnection();

  const googleConfigured = Boolean(
    (process.env.GOOGLE_CLIENT_ID || process.env.AUTH_GOOGLE_ID) &&
      (process.env.GOOGLE_CLIENT_SECRET || process.env.AUTH_GOOGLE_SECRET)
  );

  return NextResponse.json({
    neon: {
      configured: isNeonConfigured(),
      connected: dbHealth.connected,
      latency: dbHealth.latency,
      userCount: dbHealth.userCount,
      error: dbHealth.error,
    },
    auth: {
      googleConfigured,
      authenticated: Boolean(session?.user),
      user: session?.user || null,
    },
    serverTime: new Date().toISOString(),
  });
}

