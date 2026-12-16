import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { UserProfile } from '@/types';
import { readCloudJsonStore, writeCloudJsonStore } from '@/lib/serverJsonStore';
import {
  MEMBER_LINKS_STORE_FILE,
  MEMBER_ROLES_STORE_FILE,
  MemberRoleRecord,
  REAL_LINE_USER_ID_RE,
  UUID_RE,
  extractParticipantId,
  normalizePhone,
  resolveAuthoritativeRole,
} from '@/lib/memberIdentity';
import {
  BUILTIN_SUPER_ADMIN_LINE_IDS,
} from '@/lib/memberIdentity';
import {
  isAdminRole,
  isMemberSwitcherEnabled,
  isPrivilegedMemberId,
  requireSignedIn,
  resolveLineIdentity,
  setSessionCookie,
} from '@/lib/serverSession';

export const dynamic = 'force-dynamic';

export interface StoredMemberLink extends UserProfile {
  participant_id?: string;
  linked_at?: string;
  updated_at?: string;
}

function getSupabaseServerClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key || url.includes('mock-yicc')) return null;
  return createClient(url, key);
}

function applyResolvedRole(
  profile: StoredMemberLink,
  roleRecords: MemberRoleRecord[]
): StoredMemberLink {
  if (profile.role === 'PENDING' || profile.approval_status === 'PENDING') {
    return profile;
  }
  const resolvedRole = resolveAuthoritativeRole(
    roleRecords,
    {
      memberId: profile.id,
      participantId: profile.participant_id,
      lineUserId: profile.line_user_id,
      phoneNumber: profile.phone_number,
      displayName: profile.display_name,
      email: profile.email,
    },
    profile.role
  );
  return resolvedRole ? { ...profile, role: resolvedRole } : profile;
}

export async function GET(req: NextRequest) {
  try {
    const lineUserId = req.nextUrl.searchParams.get('lineUserId')?.trim();
    if (!lineUserId) {
      return NextResponse.json({ error: 'Missing lineUserId' }, { status: 400 });
    }

    const [links, roleRecords] = await Promise.all([
      readCloudJsonStore<StoredMemberLink[]>(MEMBER_LINKS_STORE_FILE, []),
      readCloudJsonStore<MemberRoleRecord[]>(MEMBER_ROLES_STORE_FILE, []),
    ]);

    const storedLink = links.find((l) => l.line_user_id === lineUserId) || null;
    if (storedLink) {
      return NextResponse.json({
        profile: applyResolvedRole(storedLink, roleRecords),
        source: 'cloud-link',
      });
    }

    // Fallback: check Supabase profiles by line_user_id
    const sb = getSupabaseServerClient();
    if (sb) {
      try {
        const { data, error } = await sb
          .from('profiles')
          .select('*, house:houses(*)')
          .eq('line_user_id', lineUserId)
          .maybeSingle();

        if (!error && data && data.display_name) {
          const isPendingBatch =
            typeof data.cohort_batch === 'string' && data.cohort_batch.includes('PENDING');
          const isRejectedBatch =
            typeof data.cohort_batch === 'string' && data.cohort_batch.includes('REJECTED');

          const dbProfile: StoredMemberLink = {
            ...(data as UserProfile),
            participant_id: extractParticipantId({
              memberId: data.id,
              lineUserId: data.line_user_id,
              email: data.email,
            }),
            role: data.role === 'PENDING' || isPendingBatch ? 'PENDING' : data.role,
            approval_status: isRejectedBatch
              ? 'REJECTED'
              : data.role === 'PENDING' || isPendingBatch
              ? 'PENDING'
              : 'APPROVED',
          };

          return NextResponse.json({
            profile: applyResolvedRole(dbProfile, roleRecords),
            source: 'supabase',
          });
        }
      } catch {}
    }

    return NextResponse.json({ profile: null });
  } catch (error) {
    console.error('GET /api/members/link error:', error);
    return NextResponse.json({ profile: null }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const auth = requireSignedIn(req);
    if (auth.error) return auth.error;
    const session = auth.session;
    const actorIsAdmin = isAdminRole(session.role);

    const body = (await req.json()) as StoredMemberLink;
    const lineUserId = body?.line_user_id?.trim();

    if (!lineUserId || !body?.display_name) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
    }

    // A member can only link their own verified LINE account (dev sessions have no LINE id).
    const ownsLineId = session.lineUserId
      ? session.lineUserId === lineUserId
      : isMemberSwitcherEnabled();
    if (!ownsLineId && !actorIsAdmin) {
      return NextResponse.json({ error: 'ไม่สามารถผูกบัญชี LINE อื่นได้' }, { status: 403 });
    }

    const now = new Date().toISOString();
    const [links, roleRecords] = await Promise.all([
      readCloudJsonStore<StoredMemberLink[]>(MEMBER_LINKS_STORE_FILE, []),
      readCloudJsonStore<MemberRoleRecord[]>(MEMBER_ROLES_STORE_FILE, []),
    ]);

    const participantId = extractParticipantId({
      memberId: body.id,
      participantId: body.participant_id,
      lineUserId: body.line_user_id,
      email: body.email,
    });

    const normalizedInputPhone = normalizePhone(body.phone_number);

    const targetMemberId = participantId || String(body.id || '');
    if (!actorIsAdmin && targetMemberId) {
      // Never let one LINE account take over a member already bound to another real LINE account.
      const takenByOther = links.some(
        (l) =>
          (String(l.id) === targetMemberId || String(l.participant_id || '') === targetMemberId) &&
          l.line_user_id !== lineUserId &&
          REAL_LINE_USER_ID_RE.test(l.line_user_id)
      );
      if (takenByOther) {
        return NextResponse.json(
          { error: 'สมาชิกนี้ถูกผูกกับบัญชี LINE อื่นแล้ว กรุณาติดต่อผู้ดูแลระบบ' },
          { status: 409 }
        );
      }
      // Privileged members (admins) can only be claimed by their known LINE account.
      if (await isPrivilegedMemberId(targetMemberId)) {
        const knownLine =
          BUILTIN_SUPER_ADMIN_LINE_IDS.includes(lineUserId) ||
          roleRecords.some(
            (r) =>
              r.line_user_id === lineUserId &&
              (String(r.member_id || '') === targetMemberId || String(r.participant_id || '') === targetMemberId)
          );
        if (!knownLine) {
          return NextResponse.json(
            { error: 'บัญชีนี้มีสิทธิ์ผู้ดูแลระบบ กรุณาติดต่อ Super Admin เพื่อผูกบัญชี' },
            { status: 403 }
          );
        }
      }
    }

    // Resolve authoritative role (e.g. if Super Admin already promoted this member)
    const resolvedRole =
      resolveAuthoritativeRole(
        roleRecords,
        {
          memberId: body.id,
          participantId,
          lineUserId,
        },
        null
      ) || 'MEMBER';

    const existingIdx = links.findIndex((l) => l.line_user_id === lineUserId);
    const record: StoredMemberLink = {
      ...body,
      id: participantId || String(body.id),
      participant_id: participantId || body.participant_id,
      line_user_id: lineUserId,
      role: body.role === 'PENDING' ? 'PENDING' : resolvedRole,
      approval_status: body.approval_status === 'PENDING' ? 'PENDING' : 'APPROVED',
      linked_at: existingIdx >= 0 ? links[existingIdx].linked_at || now : now,
      updated_at: now,
    };

    // Only persist real LINE user IDs or explicit links into member-links.json
    const nextLinks =
      existingIdx >= 0
        ? links.map((l, i) => (i === existingIdx ? record : l))
        : [record, ...links];

    // Also remove stale duplicate link if the same participant was previously linked to another placeholder ID
    const dedupedLinks = nextLinks.filter((l, idx) => {
      if (l.line_user_id === lineUserId) return idx === nextLinks.findIndex((x) => x.line_user_id === lineUserId);
      if (
        REAL_LINE_USER_ID_RE.test(lineUserId) &&
        !REAL_LINE_USER_ID_RE.test(l.line_user_id) &&
        participantId &&
        (l.participant_id === participantId || String(l.id) === participantId)
      ) {
        return false;
      }
      return true;
    });

    await writeCloudJsonStore(MEMBER_LINKS_STORE_FILE, dedupedLinks);

    // Sync to Supabase profiles safely (respecting UUID id/house_id and actual schema columns)
    let supabaseSaved = false;
    const sb = getSupabaseServerClient();
    if (sb && REAL_LINE_USER_ID_RE.test(lineUserId)) {
      try {
        const safeHouseId = record.house_id && UUID_RE.test(record.house_id) ? record.house_id : undefined;
        const safeRole = record.role === 'PENDING' ? 'MEMBER' : record.role;

        // 1. Check if a row already exists for this real line_user_id
        const { data: existingByLine } = await sb
          .from('profiles')
          .select('id, role')
          .eq('line_user_id', lineUserId)
          .maybeSingle();

        if (existingByLine) {
          const { error } = await sb
            .from('profiles')
            .update({
              display_name: record.display_name,
              picture_url: record.picture_url || null,
              phone_number: record.phone_number || null,
              email: record.email || null,
              company_name: record.company_name || null,
              position: record.position || null,
              industry: record.industry || null,
              role: safeRole,
              updated_at: now,
            })
            .eq('id', existingByLine.id);
          supabaseSaved = !error;
        } else {
          // 2. Try to bind an existing seeded profile row (U_YFTI_<participantId> or matching phone)
          let seededRow: { id: string } | null = null;
          if (participantId) {
            const { data } = await sb
              .from('profiles')
              .select('id')
              .eq('line_user_id', `U_YFTI_${participantId}`)
              .maybeSingle();
            if (data) seededRow = data;
          }
          if (!seededRow && normalizedInputPhone.length >= 9) {
            const { data } = await sb
              .from('profiles')
              .select('id, line_user_id')
              .ilike('phone_number', `%${normalizedInputPhone.slice(-8)}%`)
              .maybeSingle();
            if (data && !REAL_LINE_USER_ID_RE.test(data.line_user_id || '')) {
              seededRow = data;
            }
          }

          if (seededRow) {
            const { error } = await sb
              .from('profiles')
              .update({
                line_user_id: lineUserId,
                display_name: record.display_name,
                picture_url: record.picture_url || null,
                phone_number: record.phone_number || null,
                role: safeRole,
                updated_at: now,
              })
              .eq('id', seededRow.id);
            supabaseSaved = !error;
          } else {
            // 3. Insert new row (let Postgres generate UUID id)
            const insertPayload: Record<string, unknown> = {
              line_user_id: lineUserId,
              display_name: record.display_name,
              picture_url: record.picture_url || null,
              phone_number: record.phone_number || null,
              email: record.email || (participantId ? `member${participantId}@yfticonnect.com` : null),
              company_name: record.company_name || null,
              position: record.position || null,
              industry: record.industry || null,
              cohort_batch: record.cohort_batch || 'YFTI 11',
              role: safeRole,
              points_balance: record.points_balance ?? 100,
              xp_balance: record.xp_balance ?? 300,
              updated_at: now,
            };
            if (safeHouseId) insertPayload.house_id = safeHouseId;

            const { error } = await sb.from('profiles').insert(insertPayload);
            supabaseSaved = !error;
          }
        }
      } catch (dbErr) {
        console.warn('POST /api/members/link Supabase sync warning:', dbErr);
      }
    }

    const res = NextResponse.json({ ok: true, profile: record, supabaseSaved });
    // Refresh the caller's own session so it carries the newly linked member id and role.
    if (session.lineUserId === lineUserId) {
      const identity = await resolveLineIdentity(lineUserId);
      setSessionCookie(res, { sub: lineUserId, lineUserId, ...identity });
    }
    return res;
  } catch (error) {
    console.error('POST /api/members/link error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to link member' },
      { status: 500 }
    );
  }
}
