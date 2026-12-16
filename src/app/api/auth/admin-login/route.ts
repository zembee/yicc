import { NextRequest, NextResponse } from 'next/server';
import { createHash, timingSafeEqual } from 'crypto';
import { isSessionConfigured, setSessionCookie } from '@/lib/serverSession';

export const dynamic = 'force-dynamic';

// Credentials live only in server env vars (ADMIN_USERNAME / ADMIN_PASSWORD).
// Never hardcode them in client code: anything in a client component ships in the JS bundle.
function safeEqual(a: string, b: string): boolean {
  const ha = createHash('sha256').update(a).digest();
  const hb = createHash('sha256').update(b).digest();
  return timingSafeEqual(ha, hb);
}

export async function POST(req: NextRequest) {
  const expectedUser = process.env.ADMIN_USERNAME?.trim();
  const expectedPass = process.env.ADMIN_PASSWORD;
  if (!expectedUser || !expectedPass) {
    return NextResponse.json(
      { ok: false, error: 'ระบบเข้าสู่ระบบผู้ดูแลยังไม่ได้ตั้งค่า (ADMIN_USERNAME / ADMIN_PASSWORD)' },
      { status: 503 }
    );
  }

  let body: { username?: string; password?: string } = {};
  try {
    body = await req.json();
  } catch {}
  const username = (body.username || '').trim();
  const password = (body.password || '').trim();

  const userOk = safeEqual(username.toLowerCase(), expectedUser.toLowerCase());
  const passOk = safeEqual(password, expectedPass);
  if (!userOk || !passOk) {
    return NextResponse.json({ ok: false, error: 'ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง' }, { status: 401 });
  }

  if (!isSessionConfigured()) {
    return NextResponse.json({ ok: false, error: 'SESSION_SECRET is not configured' }, { status: 503 });
  }
  const res = NextResponse.json({
    ok: true,
    profile: {
      id: 'admin',
      display_name: process.env.ADMIN_DISPLAY_NAME?.trim() || 'YFTI Admin',
      role: 'SUPER_ADMIN',
    },
  });
  setSessionCookie(res, { sub: 'admin', memberId: 'admin', role: 'SUPER_ADMIN' });
  return res;
}
