import { NextRequest, NextResponse } from 'next/server';
import {
  clearSessionCookie,
  getSession,
  isSessionConfigured,
  resolveLineIdentity,
  setSessionCookie,
  verifyLineIdToken,
} from '@/lib/serverSession';

export const dynamic = 'force-dynamic';

// GET: who the server thinks you are.
export async function GET(req: NextRequest) {
  const session = getSession(req);
  if (!session) return NextResponse.json({ session: null });
  const { exp: _exp, ...rest } = session;
  return NextResponse.json({ session: rest });
}

// POST { idToken }: exchange a LIFF ID token for a server session.
// Called on every app load and again after the member link changes, so role/member id stay current.
export async function POST(req: NextRequest) {
  if (!isSessionConfigured()) {
    return NextResponse.json({ error: 'SESSION_SECRET is not configured' }, { status: 503 });
  }
  let idToken = '';
  try {
    idToken = String(((await req.json()) as { idToken?: string }).idToken || '').trim();
  } catch {}
  if (!idToken) return NextResponse.json({ error: 'Missing idToken' }, { status: 400 });

  const lineUserId = await verifyLineIdToken(idToken);
  if (!lineUserId) return NextResponse.json({ error: 'Invalid LINE ID token' }, { status: 401 });

  const identity = await resolveLineIdentity(lineUserId);
  const res = NextResponse.json({ ok: true, session: { sub: lineUserId, lineUserId, ...identity } });
  setSessionCookie(res, { sub: lineUserId, lineUserId, ...identity });
  return res;
}

// DELETE: logout.
export async function DELETE() {
  const res = NextResponse.json({ ok: true });
  clearSessionCookie(res);
  return res;
}
