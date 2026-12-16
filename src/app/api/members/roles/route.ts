import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { readCloudJsonStore, writeCloudJsonStore } from '@/lib/serverJsonStore';
import {
  ASSIGNABLE_ROLES,
  AssignableRole,
  MEMBER_LINKS_STORE_FILE,
  MEMBER_ROLES_STORE_FILE,
  MemberRoleRecord,
  REAL_LINE_USER_ID_RE,
  UUID_RE,
  extractParticipantId,
  findMemberRoleRecord,
  isBuiltinSuperAdmin,
  normalizeName,
  normalizePhone,
  resolveAuthoritativeRole,
} from '@/lib/memberIdentity';
import { StoredMemberLink } from '@/app/api/members/link/route';

export const dynamic = 'force-dynamic';

export type { AssignableRole, MemberRoleRecord };

function getSupabaseServerClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key || url.includes('mock-yicc')) return null;
  return createClient(url, key);
}

function isActorSuperAdmin(
  records: MemberRoleRecord[],
  actor: {
    memberId?: string;
    participantId?: string;
    lineUserId?: string;
    phoneNumber?: string;
    displayName?: string;
    email?: string;
    role?: string;
  }
): boolean {
  if (isBuiltinSuperAdmin(actor)) return true;
  const record = findMemberRoleRecord(records, actor);
  if (record) return record.role === 'SUPER_ADMIN';
  // Fallback: session marked SUPER_ADMIN (e.g. credential login) when no record exists yet
  return actor.role === 'SUPER_ADMIN';
}

export async function GET(req: NextRequest) {
  try {
    const records = await readCloudJsonStore<MemberRoleRecord[]>(MEMBER_ROLES_STORE_FILE, []);
    const memberId = req.nextUrl.searchParams.get('memberId')?.trim() || undefined;
    const participantId = req.nextUrl.searchParams.get('participantId')?.trim() || undefined;
    const lineUserId = req.nextUrl.searchParams.get('lineUserId')?.trim() || undefined;
    const phoneNumber = req.nextUrl.searchParams.get('phoneNumber')?.trim() || undefined;
    const displayName = req.nextUrl.searchParams.get('displayName')?.trim() || undefined;
    const email = req.nextUrl.searchParams.get('email')?.trim() || undefined;

    if (memberId || participantId || lineUserId || phoneNumber || displayName || email) {
      const identity = {
        memberId,
        participantId,
        lineUserId,
        phoneNumber,
        displayName,
        email,
      };
      const match = findMemberRoleRecord(records, identity) || null;
      let role: AssignableRole | null = resolveAuthoritativeRole(records, identity, null);

      // Fallback: if no cloud role override exists, check Supabase profiles.role for this LINE user
      if (!role && lineUserId && REAL_LINE_USER_ID_RE.test(lineUserId)) {
        const sb = getSupabaseServerClient();
        if (sb) {
          try {
            const { data } = await sb
              .from('profiles')
              .select('role')
              .eq('line_user_id', lineUserId)
              .maybeSingle();
            if (
              data?.role === 'SUPER_ADMIN' ||
              data?.role === 'HOUSE_ADMIN' ||
              data?.role === 'MEMBER'
            ) {
              role = data.role;
            }
          } catch {}
        }
      }

      return NextResponse.json({ role, record: match });
    }

    return NextResponse.json({ roles: records });
  } catch (error) {
    console.error('GET /api/members/roles error:', error);
    return NextResponse.json({ roles: [] }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      memberId?: string;
      participantId?: string;
      lineUserId?: string;
      phoneNumber?: string;
      email?: string;
      displayName?: string;
      role?: AssignableRole;
      actor?: {
        memberId?: string;
        participantId?: string;
        lineUserId?: string;
        phoneNumber?: string;
        displayName?: string;
        email?: string;
        role?: string;
      };
    };

    const memberId = body.memberId ? String(body.memberId).trim() : undefined;
    const rawLineUserId = body.lineUserId?.trim();
    const realLineUserId =
      rawLineUserId && REAL_LINE_USER_ID_RE.test(rawLineUserId) ? rawLineUserId : undefined;
    const participantId = extractParticipantId({
      memberId,
      participantId: body.participantId,
      lineUserId: rawLineUserId,
      email: body.email,
    });
    const phoneNumber = body.phoneNumber?.trim() || undefined;
    const displayName = body.displayName?.trim() || undefined;
    const role = body.role;

    if ((!memberId && !participantId && !rawLineUserId) || !role || !ASSIGNABLE_ROLES.includes(role)) {
      return NextResponse.json({ error: 'Invalid request body' }, { status: 400 });
    }

    const [records, links] = await Promise.all([
      readCloudJsonStore<MemberRoleRecord[]>(MEMBER_ROLES_STORE_FILE, []),
      readCloudJsonStore<StoredMemberLink[]>(MEMBER_LINKS_STORE_FILE, []),
    ]);

    // Only Super Admins may assign roles
    const actor = body.actor || {};
    if (!isActorSuperAdmin(records, actor)) {
      return NextResponse.json({ error: 'เฉพาะ Super Admin เท่านั้นที่แต่งตั้งสิทธิ์ได้' }, { status: 403 });
    }

    if (
      isBuiltinSuperAdmin({ memberId, participantId, lineUserId: rawLineUserId, email: body.email }) &&
      role !== 'SUPER_ADMIN'
    ) {
      return NextResponse.json({ error: 'ไม่สามารถลดสิทธิ์ Super Admin หลักของระบบได้' }, { status: 400 });
    }

    // Check if this member already has a linked real LINE userId in member-links.json
    const normPhone = normalizePhone(phoneNumber);
    const normName = normalizeName(displayName);
    const matchedLink = links.find((l) => {
      if (realLineUserId && l.line_user_id === realLineUserId) return true;
      if (participantId && (l.participant_id === participantId || String(l.id) === participantId)) return true;
      if (memberId && String(l.id) === memberId) return true;
      if (normPhone.length >= 9 && normalizePhone(l.phone_number) === normPhone) return true;
      if (normName && normalizeName(l.display_name) === normName) return true;
      return false;
    });

    const effectiveLineUserId =
      realLineUserId ||
      (matchedLink?.line_user_id && REAL_LINE_USER_ID_RE.test(matchedLink.line_user_id)
        ? matchedLink.line_user_id
        : undefined);

    const now = new Date().toISOString();
    const existing = findMemberRoleRecord(records, {
      memberId,
      participantId,
      lineUserId: effectiveLineUserId || rawLineUserId,
      phoneNumber,
      displayName,
      email: body.email,
    });

    const record: MemberRoleRecord = {
      ...(existing || {}),
      member_id: memberId || existing?.member_id,
      participant_id: participantId || existing?.participant_id,
      line_user_id: effectiveLineUserId || existing?.line_user_id,
      phone_number: phoneNumber || existing?.phone_number,
      display_name: displayName || existing?.display_name,
      role,
      updated_at: now,
      updated_by: actor.displayName || actor.memberId || actor.lineUserId,
    };

    const next = existing ? records.map((r) => (r === existing ? record : r)) : [record, ...records];
    await writeCloudJsonStore(MEMBER_ROLES_STORE_FILE, next);

    // Keep member-links.json in sync if this member is already linked
    if (matchedLink && matchedLink.role !== role) {
      const nextLinks = links.map((l) =>
        l === matchedLink ? { ...l, role, updated_at: now } : l
      );
      await writeCloudJsonStore(MEMBER_LINKS_STORE_FILE, nextLinks);
    }

    // Sync role to Supabase profiles if reachable (match by real line_user_id, U_YFTI_<id>, or UUID id)
    let supabaseSaved = false;
    const sb = getSupabaseServerClient();
    if (sb) {
      try {
        if (effectiveLineUserId) {
          const { error } = await sb
            .from('profiles')
            .update({ role, updated_at: now })
            .eq('line_user_id', effectiveLineUserId);
          if (!error) supabaseSaved = true;
        }
        if (rawLineUserId && rawLineUserId !== effectiveLineUserId) {
          const { error } = await sb
            .from('profiles')
            .update({ role, updated_at: now })
            .eq('line_user_id', rawLineUserId);
          if (!error) supabaseSaved = true;
        }
        if (memberId && UUID_RE.test(memberId)) {
          const { error } = await sb
            .from('profiles')
            .update({ role, updated_at: now })
            .eq('id', memberId);
          if (!error) supabaseSaved = true;
        }
      } catch {}
    }

    return NextResponse.json({ ok: true, record, supabaseSaved });
  } catch (error) {
    console.error('PATCH /api/members/roles error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to update role' },
      { status: 500 }
    );
  }
}
