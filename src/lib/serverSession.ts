import { createHmac, timingSafeEqual } from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { readCloudJsonStore } from './serverJsonStore';
import {
  BUILTIN_SUPER_ADMIN_IDS,
  BUILTIN_SUPER_ADMIN_LINE_IDS,
  MEMBER_LINKS_STORE_FILE,
  MEMBER_ROLES_STORE_FILE,
  MemberRoleRecord,
} from './memberIdentity';

// Server-verified session, carried in an HttpOnly HMAC-signed cookie. The client-side
// `yfti_auth_session` in localStorage is display state only and is never trusted by the API.

export type SessionRole = 'SUPER_ADMIN' | 'HOUSE_ADMIN' | 'MEMBER' | 'PENDING';

export interface ServerSession {
  sub: string; // LINE userId, `admin`, or `dev:<memberId>`
  lineUserId?: string;
  memberId?: string;
  role: SessionRole;
  exp: number; // unix seconds
}

export const SESSION_COOKIE = 'yfti_session';
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7;

function getSecret(): string | null {
  const secret = process.env.SESSION_SECRET?.trim();
  if (secret && secret.length >= 32) return secret;
  if (process.env.NODE_ENV !== 'production') return 'dev-only-insecure-session-secret-change-me!!';
  return null;
}

export function isSessionConfigured(): boolean {
  return getSecret() !== null;
}

function sign(data: string, secret: string): string {
  return createHmac('sha256', secret).update(data).digest('base64url');
}

export function encodeSession(session: Omit<ServerSession, 'exp'>): string | null {
  const secret = getSecret();
  if (!secret) return null;
  const payload: ServerSession = { ...session, exp: Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS };
  const body = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  return `${body}.${sign(body, secret)}`;
}

export function decodeSession(token: string | undefined): ServerSession | null {
  const secret = getSecret();
  if (!secret || !token) return null;
  const [body, sig] = token.split('.');
  if (!body || !sig) return null;
  const expected = Buffer.from(sign(body, secret));
  const given = Buffer.from(sig);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
  try {
    const payload = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as ServerSession;
    if (!payload.exp || payload.exp < Math.floor(Date.now() / 1000)) return null;
    return payload;
  } catch {
    return null;
  }
}

export function getSession(req: NextRequest): ServerSession | null {
  return decodeSession(req.cookies.get(SESSION_COOKIE)?.value);
}

export function setSessionCookie(res: NextResponse, session: Omit<ServerSession, 'exp'>): boolean {
  const token = encodeSession(session);
  if (!token) return false;
  res.cookies.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    // LIFF pages run first-party; Lax keeps the cookie on same-site fetches.
    sameSite: 'lax',
    path: '/',
    maxAge: SESSION_TTL_SECONDS,
  });
  return true;
}

export function clearSessionCookie(res: NextResponse) {
  res.cookies.set(SESSION_COOKIE, '', { httpOnly: true, path: '/', maxAge: 0 });
}

export function isAdminRole(role?: SessionRole): boolean {
  return role === 'SUPER_ADMIN' || role === 'HOUSE_ADMIN';
}

type Guard = { session: ServerSession; error?: undefined } | { session?: undefined; error: NextResponse };

function deny(status: 401 | 403 | 503, message: string): Guard {
  return { error: NextResponse.json({ error: message }, { status }) };
}

/** Require any signed-in, non-pending session. */
export function requireMember(req: NextRequest): Guard {
  if (!isSessionConfigured()) return deny(503, 'ระบบยืนยันตัวตนยังไม่ได้ตั้งค่า (SESSION_SECRET)');
  const session = getSession(req);
  if (!session) return deny(401, 'กรุณาเข้าสู่ระบบก่อนทำรายการ');
  if (session.role === 'PENDING') return deny(403, 'บัญชีของคุณยังรอการอนุมัติ');
  return { session };
}

/** Require any signed-in session, including members still pending approval. */
export function requireSignedIn(req: NextRequest): Guard {
  if (!isSessionConfigured()) return deny(503, 'ระบบยืนยันตัวตนยังไม่ได้ตั้งค่า (SESSION_SECRET)');
  const session = getSession(req);
  if (!session) return deny(401, 'กรุณาเข้าสู่ระบบก่อนทำรายการ');
  return { session };
}

export function requireAdmin(req: NextRequest, opts: { superOnly?: boolean } = {}): Guard {
  const g = requireMember(req);
  if (g.error) return g;
  const ok = opts.superOnly ? g.session.role === 'SUPER_ADMIN' : isAdminRole(g.session.role);
  if (!ok) return deny(403, 'เฉพาะผู้ดูแลระบบเท่านั้น');
  return g;
}

interface StoredLink {
  id?: string;
  line_user_id?: string;
}

/**
 * Resolve who a verified LINE user is, from server stores only (never from client claims):
 * the member link store gives the member id, and the role store / built-in LINE ids give the role.
 */
export async function resolveLineIdentity(
  lineUserId: string
): Promise<{ memberId?: string; role: SessionRole }> {
  const [links, roles] = await Promise.all([
    readCloudJsonStore<StoredLink[]>(MEMBER_LINKS_STORE_FILE, []),
    readCloudJsonStore<MemberRoleRecord[]>(MEMBER_ROLES_STORE_FILE, []),
  ]);
  const link = links.find((l) => l.line_user_id === lineUserId);
  const memberId = link?.id ? String(link.id) : undefined;

  if (BUILTIN_SUPER_ADMIN_LINE_IDS.includes(lineUserId)) return { memberId, role: 'SUPER_ADMIN' };

  const record =
    roles.find((r) => r.line_user_id && r.line_user_id === lineUserId) ||
    (memberId
      ? roles.find((r) => String(r.member_id || '') === memberId || String(r.participant_id || '') === memberId)
      : undefined);
  if (record) return { memberId, role: record.role };
  if (memberId && BUILTIN_SUPER_ADMIN_IDS.includes(memberId)) return { memberId, role: 'SUPER_ADMIN' };
  return { memberId, role: memberId ? 'MEMBER' : 'PENDING' };
}

/** True when the member id carries a privileged role, so it must not be claimed by an arbitrary LINE account. */
export async function isPrivilegedMemberId(memberId: string): Promise<boolean> {
  if (BUILTIN_SUPER_ADMIN_IDS.includes(memberId)) return true;
  const roles = await readCloudJsonStore<MemberRoleRecord[]>(MEMBER_ROLES_STORE_FILE, []);
  return roles.some(
    (r) =>
      (String(r.member_id || '') === memberId || String(r.participant_id || '') === memberId) &&
      (r.role === 'SUPER_ADMIN' || r.role === 'HOUSE_ADMIN')
  );
}

/** Verify a LIFF ID token with LINE and return the LINE userId (sub). */
export async function verifyLineIdToken(idToken: string): Promise<string | null> {
  const channelId =
    process.env.LINE_LOGIN_CHANNEL_ID?.trim() || process.env.NEXT_PUBLIC_LIFF_ID?.split('-')[0]?.trim();
  if (!channelId) return null;
  try {
    const res = await fetch('https://api.line.me/oauth2/v2.1/verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ id_token: idToken, client_id: channelId }).toString(),
      cache: 'no-store',
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { sub?: string };
    return data.sub && /^U[0-9a-f]{32}$/i.test(data.sub) ? data.sub : null;
  } catch {
    return null;
  }
}

export function isMemberSwitcherEnabled(): boolean {
  return (
    process.env.NODE_ENV !== 'production' || process.env.ENABLE_MEMBER_SWITCHER === 'true'
  );
}
