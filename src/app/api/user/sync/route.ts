import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import {
  isNeonConfigured,
  getUserSettings,
  saveUserSettings,
  getUserConversations,
  syncConversationToNeon,
  deleteConversationFromNeon,
  clearAllUserConversations,
  testNeonConnection,
  upsertUser,
} from '@/lib/neon';

export const dynamic = 'force-dynamic';
export const maxDuration = 30;

/**
 * GET /api/user/sync
 * Retrieves all cloud data for the authenticated user from Neon DB.
 */
export async function GET(req: NextRequest) {
  const session = await auth();
  const searchParams = req.nextUrl.searchParams;
  const guestId = searchParams.get('userId');

  const userId = session?.user?.id || guestId;

  if (!userId) {
    return NextResponse.json({
      configured: isNeonConfigured(),
      authenticated: false,
      message: 'No active session or user identifier provided',
    });
  }

  if (!isNeonConfigured()) {
    return NextResponse.json({
      configured: false,
      authenticated: Boolean(session?.user),
      message: 'Neon PostgreSQL is not configured on this deployment',
    });
  }

  try {
    const [settings, conversations] = await Promise.all([
      getUserSettings(userId),
      getUserConversations(userId),
    ]);

    return NextResponse.json({
      configured: true,
      authenticated: Boolean(session?.user),
      userId,
      user: session?.user || null,
      settings,
      conversations,
      syncedAt: Date.now(),
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Failed to fetch user cloud data';
    return NextResponse.json({ configured: true, error: msg }, { status: 500 });
  }
}

/**
 * POST /api/user/sync
 * Pushes updates (conversations or settings) to Neon DB.
 */
export async function POST(req: NextRequest) {
  const session = await auth();
  const body = await req.json();

  const userId = session?.user?.id || body.userId;

  if (!userId) {
    return NextResponse.json({ error: 'User ID is required' }, { status: 401 });
  }

  if (!isNeonConfigured()) {
    return NextResponse.json({
      configured: false,
      message: 'Neon DB not configured. Saved locally only.',
    });
  }

  try {
    // If user info is passed, ensure user record exists
    if (session?.user?.email || body.userEmail) {
      await upsertUser({
        id: userId,
        email: session?.user?.email || body.userEmail,
        name: session?.user?.name || body.userName,
        image: session?.user?.image || body.userImage,
      });
    }

    // 1. Sync settings if present
    if (body.settings) {
      await saveUserSettings(userId, body.settings);
    }

    // 2. Sync single conversation if present
    if (body.conversation) {
      await syncConversationToNeon(userId, body.conversation);
    }

    // 3. Batch sync conversations if array provided
    if (Array.isArray(body.conversations)) {
      for (const conv of body.conversations) {
        await syncConversationToNeon(userId, conv);
      }
    }

    return NextResponse.json({
      success: true,
      syncedAt: Date.now(),
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Sync operation failed';
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

/**
 * DELETE /api/user/sync
 * Deletes a conversation or clears all conversations for user.
 */
export async function DELETE(req: NextRequest) {
  const session = await auth();
  const searchParams = req.nextUrl.searchParams;
  const conversationId = searchParams.get('conversationId');
  const clearAll = searchParams.get('clearAll') === 'true';
  const guestId = searchParams.get('userId');

  const userId = session?.user?.id || guestId;

  if (!userId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  if (!isNeonConfigured()) {
    return NextResponse.json({ configured: false });
  }

  try {
    if (clearAll) {
      await clearAllUserConversations(userId);
      return NextResponse.json({ success: true, message: 'All conversations cleared' });
    }

    if (conversationId) {
      await deleteConversationFromNeon(conversationId, userId);
      return NextResponse.json({ success: true, message: 'Conversation deleted' });
    }

    return NextResponse.json({ error: 'Missing conversationId or clearAll flag' }, { status: 400 });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Delete failed';
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

