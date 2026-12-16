import { UserRole } from '@/types';

export type AssignableRole = 'MEMBER' | 'HOUSE_ADMIN' | 'SUPER_ADMIN';

export interface MemberRoleRecord {
  member_id?: string;
  participant_id?: string;
  line_user_id?: string;
  phone_number?: string;
  display_name?: string;
  role: AssignableRole;
  updated_at: string;
  updated_by?: string;
}

export interface RoleLookupIdentity {
  memberId?: string | null;
  participantId?: string | null;
  lineUserId?: string | null;
  phoneNumber?: string | null;
  displayName?: string | null;
  email?: string | null;
}

export const ASSIGNABLE_ROLES: AssignableRole[] = ['MEMBER', 'HOUSE_ADMIN', 'SUPER_ADMIN'];
export const BUILTIN_SUPER_ADMIN_IDS = [
  '3296',
  'eb68cee2-8cd8-4987-8535-aa06bfea1e17',
];
export const BUILTIN_SUPER_ADMIN_LINE_IDS = [
  'U3d83cef3b80a8f2c364399aa54b1eedd',
];
export const BUILTIN_SUPER_ADMIN_NAMES = ['llwullwu123'];
export const MEMBER_ROLES_STORE_FILE = 'member-roles.json';
export const MEMBER_LINKS_STORE_FILE = 'member-links.json';
export const REAL_LINE_USER_ID_RE = /^U[0-9a-f]{32}$/i;
export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function normalizePhone(phone?: string | null): string {
  if (!phone) return '';
  return phone.replace(/\D/g, '').replace(/^66/, '0');
}

export function normalizeName(name?: string | null): string {
  if (!name) return '';
  return name.trim().replace(/\s+/g, ' ').toLowerCase();
}

export function extractParticipantId(identity: {
  memberId?: string | null;
  participantId?: string | null;
  lineUserId?: string | null;
  email?: string | null;
}): string | undefined {
  if (identity.participantId && /^\d+$/.test(String(identity.participantId).trim())) {
    return String(identity.participantId).trim();
  }
  if (identity.memberId && /^\d+$/.test(String(identity.memberId).trim())) {
    return String(identity.memberId).trim();
  }
  if (identity.lineUserId) {
    const m = String(identity.lineUserId).trim().match(/^U_YFTI_(\d+)$/i);
    if (m) return m[1];
  }
  if (identity.email) {
    const m = String(identity.email).trim().match(/^member(\d+)@yfticonnect\.com$/i);
    if (m) return m[1];
  }
  return undefined;
}

export function isBuiltinSuperAdmin(identity: RoleLookupIdentity): boolean {
  const memberId = identity.memberId ? String(identity.memberId).trim() : undefined;
  const participantId = extractParticipantId(identity);
  const lineUserId = identity.lineUserId ? String(identity.lineUserId).trim() : undefined;
  const displayName = normalizeName(identity.displayName);
  return Boolean(
    (memberId && BUILTIN_SUPER_ADMIN_IDS.includes(memberId)) ||
      (participantId && BUILTIN_SUPER_ADMIN_IDS.includes(participantId)) ||
      (lineUserId && BUILTIN_SUPER_ADMIN_LINE_IDS.includes(lineUserId)) ||
      (displayName && BUILTIN_SUPER_ADMIN_NAMES.includes(displayName))
  );
}

export function findMemberRoleRecord(
  records: MemberRoleRecord[],
  identity: RoleLookupIdentity
): MemberRoleRecord | undefined {
  const memberId = identity.memberId ? String(identity.memberId).trim() : '';
  const participantId = extractParticipantId(identity) || '';
  const lineUserId = identity.lineUserId ? String(identity.lineUserId).trim() : '';
  const phone = normalizePhone(identity.phoneNumber);
  const name = normalizeName(identity.displayName);

  // Pass 1: Strong ID match (member_id, participant_id, or line_user_id)
  const byId = records.find((r) => {
    const rMemberId = r.member_id ? String(r.member_id).trim() : '';
    const rParticipantId = r.participant_id ? String(r.participant_id).trim() : '';
    const rLineId = r.line_user_id ? String(r.line_user_id).trim() : '';

    if (memberId && (rMemberId === memberId || rParticipantId === memberId)) return true;
    if (participantId && (rParticipantId === participantId || rMemberId === participantId)) return true;
    if (lineUserId && rLineId && rLineId === lineUserId) return true;
    return false;
  });
  if (byId) return byId;

  // Pass 2: Phone number match (handles UUID vs participant ID mismatch)
  if (phone && phone.length >= 9) {
    const byPhone = records.find((r) => {
      const rPhone = normalizePhone(r.phone_number);
      return rPhone.length >= 9 && rPhone === phone;
    });
    if (byPhone) return byPhone;
  }

  // Pass 3: Exact normalized display_name match (handles legacy role records saved with only Supabase UUID + display_name)
  if (name) {
    const byName = records.find((r) => {
      const rName = normalizeName(r.display_name);
      return Boolean(rName) && rName === name;
    });
    if (byName) return byName;
  }

  return undefined;
}

export function resolveAuthoritativeRole(
  records: MemberRoleRecord[],
  identity: RoleLookupIdentity,
  fallbackRole?: UserRole | null
): AssignableRole | null {
  if (isBuiltinSuperAdmin(identity)) return 'SUPER_ADMIN';
  const match = findMemberRoleRecord(records, identity);
  if (match) return match.role;
  if (fallbackRole === 'SUPER_ADMIN' || fallbackRole === 'HOUSE_ADMIN' || fallbackRole === 'MEMBER') {
    return fallbackRole;
  }
  return null;
}
