import { NextRequest, NextResponse } from 'next/server';
import { linkRichMenuToUser, unlinkRichMenuFromUser } from '@/lib/lineRichMenu';
import { getSession, isAdminRole } from '@/lib/serverSession';

const REAL_LINE_USER_ID_RE = /^U[0-9a-f]{32}$/i;

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as { lineUserId?: string; action?: 'link' | 'unlink' };
    const lineUserId = body.lineUserId?.trim();
    const action = body.action;

    if (!lineUserId || !action || (action !== 'link' && action !== 'unlink')) {
      return NextResponse.json({ error: 'Invalid request body' }, { status: 400 });
    }

    // Only the LINE user themself (verified session) or an admin may change a user's rich menu.
    const session = getSession(req);
    const allowed =
      session && (session.lineUserId === lineUserId || isAdminRole(session.role));
    if (!allowed) {
      return NextResponse.json({ ok: true, skipped: true, reason: 'unauthorized' });
    }

    if (!REAL_LINE_USER_ID_RE.test(lineUserId)) {
      return NextResponse.json({ ok: true, skipped: true, reason: 'non_line_user_id' });
    }

    if (!process.env.LINE_CHANNEL_ACCESS_TOKEN) {
      return NextResponse.json({ ok: true, skipped: true, reason: 'missing_access_token' });
    }

    if (action === 'link') {
      const loggedInRichMenuId =
        process.env.LINE_RICH_MENU_LOGGED_IN_ID || 'richmenu-aa6c097ec2ae2f41d3e7601ca8b1816c';
      await linkRichMenuToUser(lineUserId, loggedInRichMenuId);
    } else {
      await unlinkRichMenuFromUser(lineUserId);
    }

    return NextResponse.json({ ok: true, action, lineUserId });
  } catch (error) {
    console.error('LINE Rich Menu API error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to update LINE Rich Menu' },
      { status: 500 }
    );
  }
}
