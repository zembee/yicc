import { NextRequest, NextResponse } from 'next/server';
import { loadStore, saveStore, StoreName } from '@/lib/recordStore';
import { mockEvents, mockHouses, mockNews, mockGalleryImages, mockNotifications } from '@/lib/mockData';
import type { EventItem } from '@/types';
import { ServerSession, getSession, isAdminRole, requireMember } from '@/lib/serverSession';

export const dynamic = 'force-dynamic';

type CollectionRecord = { id: string } & Record<string, unknown>;

// Each collection maps to a record store (Postgres table `app_<store>` when DATA_BACKEND=postgres).
// Content collections are seeded from the former mock data the first time they are read; per-user
// collections start empty.
const COLLECTIONS: Record<string, () => CollectionRecord[]> = {
  houses: () => mockHouses.map((h) => ({ ...h })) as unknown as CollectionRecord[],
  news: () => mockNews.map((n) => ({ ...n })) as unknown as CollectionRecord[],
  gallery: () => mockGalleryImages.map((url, i) => ({ id: `gallery-${i + 1}`, url })),
  notifications: () =>
    mockNotifications.map(({ is_read: _ignored, ...n }) => ({ ...n })) as unknown as CollectionRecord[],
  'event-registrations': () => [],
  'mission-submissions': () => [],
  'chat-messages': () => [],
};

// Collections anyone may read; writes are admin-only.
const PUBLIC_CONTENT = new Set(['houses', 'news', 'gallery', 'notifications']);

// Field that names the owning member in per-user collections.
const OWNER_FIELD: Record<string, string> = {
  'event-registrations': 'profileId',
  'mission-submissions': 'profile_id',
};

function threadMembers(threadId: unknown): string[] {
  return String(threadId || '').split('__').filter(Boolean);
}

/** May this session read/write this record? */
function ownsRecord(name: string, rec: Record<string, unknown>, session: ServerSession): boolean {
  const me = session.memberId ? String(session.memberId) : '';
  if (!me) return false;
  if (name === 'chat-messages') return threadMembers(rec.threadId).includes(me);
  const field = OWNER_FIELD[name];
  return Boolean(field) && String(rec[field] ?? '') === me;
}

function storeOf(name: string): StoreName {
  return name.replace(/-/g, '_') as StoreName;
}

async function load(
  name: string,
  where?: { owner_id?: string; thread_id?: string }
): Promise<CollectionRecord[]> {
  return loadStore<CollectionRecord>(storeOf(name), { seed: COLLECTIONS[name], where });
}

function resolve(params: { name: string }) {
  const name = params.name;
  return Object.prototype.hasOwnProperty.call(COLLECTIONS, name) ? name : null;
}

// GET /api/collections/<name>?field=value&field2=value2 → equality filter on string values
export async function GET(req: NextRequest, { params }: { params: { name: string } }) {
  const name = resolve(params);
  if (!name) return NextResponse.json({ error: 'Unknown collection' }, { status: 404 });
  try {
    let records: CollectionRecord[];
    if (PUBLIC_CONTENT.has(name)) {
      records = await load(name);
    } else {
      const session = getSession(req);
      if (!session) return NextResponse.json({ error: 'กรุณาเข้าสู่ระบบ' }, { status: 401 });
      // Admins see every registration/submission; nobody reads other people's chats.
      const seeAll = isAdminRole(session.role) && name !== 'chat-messages';
      const threadId = req.nextUrl.searchParams.get('threadId') || undefined;
      records = await load(
        name,
        name === 'chat-messages' && threadId
          ? { thread_id: threadId }
          : !seeAll && session.memberId
            ? { owner_id: String(session.memberId) }
            : undefined
      );
      if (!seeAll) records = records.filter((r) => ownsRecord(name, r, session));
    }
    const filters = Array.from(req.nextUrl.searchParams.entries());
    const result = filters.length
      ? records.filter((r) => filters.every(([k, v]) => String(r[k] ?? '') === v))
      : records;
    return NextResponse.json({ items: result });
  } catch (error) {
    console.error(`GET /api/collections/${name} error:`, error);
    return NextResponse.json({ items: [] }, { status: 500 });
  }
}

// POST /api/collections/<name>  { upsert?: Record[], remove?: string[] }
// Record-level merge by id, so clients never overwrite each other's records.
export async function POST(req: NextRequest, { params }: { params: { name: string } }) {
  const name = resolve(params);
  if (!name) return NextResponse.json({ error: 'Unknown collection' }, { status: 404 });
  const auth = requireMember(req);
  if (auth.error) return auth.error;
  const session = auth.session;
  const isAdmin = isAdminRole(session.role);
  if (PUBLIC_CONTENT.has(name) && !isAdmin) {
    return NextResponse.json({ error: 'เฉพาะผู้ดูแลระบบเท่านั้น' }, { status: 403 });
  }
  try {
    const body = (await req.json()) as { upsert?: CollectionRecord[]; remove?: string[] };
    const upserts = Array.isArray(body.upsert)
      ? body.upsert.filter((r) => r && typeof r === 'object' && r.id != null)
      : [];
    const removeIds = new Set((Array.isArray(body.remove) ? body.remove : []).map(String));
    if (upserts.length === 0 && removeIds.size === 0) {
      return NextResponse.json({ error: 'Nothing to change' }, { status: 400 });
    }

    // Chat writes touch one thread: load just that thread.
    const threads = new Set(upserts.map((r) => String(r.threadId ?? '')));
    const records = await load(
      name,
      name === 'chat-messages' && removeIds.size === 0 && threads.size === 1 && !threads.has('')
        ? { thread_id: Array.from(threads)[0] }
        : undefined
    );
    const byId = new Map(records.map((r) => [String(r.id), r] as const));

    if (!isAdmin && !PUBLIC_CONTENT.has(name)) {
      const events =
        name === 'event-registrations'
          ? await loadStore<EventItem>('events', { seed: () => mockEvents.map((e) => ({ ...e })) })
          : [];
      const me = String(session.memberId || '');
      for (const id of Array.from(removeIds)) {
        const existing = byId.get(id);
        if (existing && !ownsRecord(name, existing, session)) {
          return NextResponse.json({ error: 'ไม่มีสิทธิ์ลบรายการนี้' }, { status: 403 });
        }
      }
      for (const rec of upserts) {
        const existing = byId.get(String(rec.id));
        if (existing && !ownsRecord(name, existing, session)) {
          return NextResponse.json({ error: 'ไม่มีสิทธิ์แก้ไขรายการนี้' }, { status: 403 });
        }
        const merged = { ...(existing || {}), ...rec };
        if (!ownsRecord(name, merged, session)) {
          return NextResponse.json({ error: 'ไม่มีสิทธิ์บันทึกรายการแทนสมาชิกอื่น' }, { status: 403 });
        }
        if (name === 'chat-messages') {
          // Members can only send messages as themselves, and can't edit sent messages.
          if (existing || String(rec.senderId ?? '') !== me) {
            return NextResponse.json({ error: 'ไม่มีสิทธิ์ส่งข้อความในนามผู้อื่น' }, { status: 403 });
          }
        }
        if (name === 'mission-submissions') {
          // Review status is the admin's decision.
          rec.status = 'PENDING';
          delete rec.reviewed_at;
        }
        if (name === 'event-registrations') {
          // Members may create a registration (status is set by the registration flow) but
          // only admins may change the status of an existing one.
          if (existing && rec.status !== undefined && rec.status !== existing.status) {
            return NextResponse.json({ error: 'เฉพาะผู้ดูแลระบบเท่านั้นที่เปลี่ยนสถานะได้' }, { status: 403 });
          }
          if (!existing) {
            // Paid courses need admin approval of the payment slip; members can't self-approve them.
            const ev = events.find((e) => String(e.id) === String(rec.eventId ?? ''));
            const needsApproval = !ev || (ev.event_type === 'course' && Number(ev.fee_member) > 0);
            if (rec.status !== 'APPROVED' || needsApproval) rec.status = 'PENDING';
          }
        }
      }
    }
    for (const id of Array.from(removeIds)) byId.delete(id);
    const added: CollectionRecord[] = [];
    for (const rec of upserts) {
      const id = String(rec.id);
      const prev = byId.get(id);
      if (prev) byId.set(id, { ...prev, ...rec, id });
      else added.push({ ...rec, id });
    }
    // New records go first (newest-first, matching how the UI lists them)
    const next = [...added, ...Array.from(byId.values())];
    await saveStore(storeOf(name), records, next);
    return NextResponse.json({ ok: true, count: next.length });
  } catch (error) {
    console.error(`POST /api/collections/${name} error:`, error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to update collection' },
      { status: 500 }
    );
  }
}
