import { NextRequest, NextResponse } from 'next/server';
import { isMemberSwitcherEnabled, setSessionCookie } from '@/lib/serverSession';
import { yftiParticipants } from '@/lib/mockData';

export const dynamic = 'force-dynamic';

// Development-only: sign in as a roster member without LINE. Disabled in production
// unless ENABLE_MEMBER_SWITCHER=true is set on the server (staging only). Always MEMBER role.
export async function POST(req: NextRequest) {
  if (!isMemberSwitcherEnabled()) {
    return NextResponse.json({ error: 'Not available' }, { status: 404 });
  }
  let memberId = '';
  try {
    memberId = String(((await req.json()) as { memberId?: string }).memberId || '').trim();
  } catch {}
  if (!yftiParticipants.some((p) => String(p.id) === memberId)) {
    return NextResponse.json({ error: 'Unknown member' }, { status: 400 });
  }
  const res = NextResponse.json({ ok: true });
  setSessionCookie(res, { sub: `dev:${memberId}`, memberId, role: 'MEMBER' });
  return res;
}
