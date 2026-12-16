import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { readCloudJsonStore, writeCloudJsonStore } from './serverJsonStore';

/**
 * Server-side data store.
 *
 * Two backends behind one API:
 * - `postgres` (DATA_BACKEND=postgres): one Supabase table per store (`app_<name>`), written
 *   record by record, so concurrent requests never overwrite each other's records.
 * - `json` (default): the legacy whole-array JSON files in Supabase Storage.
 *
 * Usage in a route:
 *   const records = await loadStore<EventItem>('events', { seed: () => mockEvents });
 *   ...build `next` from `records` (mutating `records` in place is fine)...
 *   await saveStore('events', records, next);
 *
 * saveStore diffs `next` against the snapshot taken at load time and writes only the records
 * that were added, changed or removed.
 */

type AnyRecord = Record<string, unknown>;

interface StoreDef {
  /** Legacy JSON store filename (Storage `data/…`), also used by the migration script. */
  file: string;
  key: (r: AnyRecord) => string | undefined;
  owner?: (r: AnyRecord) => unknown;
  event?: (r: AnyRecord) => unknown;
  thread?: (r: AnyRecord) => unknown;
}

const str = (v: unknown) => (v === undefined || v === null || v === '' ? undefined : String(v));

export const STORES = {
  events: { file: 'events.json', key: (r) => str(r.id) },
  privileges: { file: 'privileges.json', key: (r) => str(r.id) },
  missions: { file: 'missions.json', key: (r) => str(r.id) },
  privilege_redemptions: {
    file: 'privilege-redemptions.json',
    key: (r) => str(r.id),
    owner: (r) => r.memberId,
  },
  event_checkins: {
    file: 'event-checkins.json',
    key: (r) => str(r.id),
    owner: (r) => r.memberId,
    event: (r) => r.eventId,
  },
  member_roles: {
    file: 'member-roles.json',
    key: (r) => str(r.member_id) || str(r.participant_id) || str(r.line_user_id),
    owner: (r) => r.member_id || r.participant_id,
  },
  member_links: {
    file: 'member-links.json',
    key: (r) => str(r.line_user_id),
    owner: (r) => r.id,
  },
  member_applications: { file: 'member-applications.json', key: (r) => str(r.line_user_id) },
  member_avatars: {
    file: 'member-avatars.json',
    key: (r) => (str(r.member_id) ? `m:${r.member_id}` : str(r.line_user_id) ? `l:${r.line_user_id}` : undefined),
    owner: (r) => r.member_id,
  },
  houses: { file: 'collection-houses.json', key: (r) => str(r.id) },
  news: { file: 'collection-news.json', key: (r) => str(r.id) },
  gallery: { file: 'collection-gallery.json', key: (r) => str(r.id) },
  notifications: { file: 'collection-notifications.json', key: (r) => str(r.id) },
  event_registrations: {
    file: 'collection-event-registrations.json',
    key: (r) => str(r.id),
    owner: (r) => r.profileId,
    event: (r) => r.eventId,
  },
  mission_submissions: {
    file: 'collection-mission-submissions.json',
    key: (r) => str(r.id),
    owner: (r) => r.profile_id,
    event: (r) => r.event_id,
  },
  chat_messages: {
    file: 'collection-chat-messages.json',
    key: (r) => str(r.id),
    thread: (r) => r.threadId,
  },
} satisfies Record<string, StoreDef>;

export type StoreName = keyof typeof STORES;

export function tableName(store: StoreName): string {
  return `app_${store}`;
}

export function isPostgresBackend(): boolean {
  return process.env.DATA_BACKEND === 'postgres';
}

let cachedClient: SupabaseClient | null = null;
function db(): SupabaseClient {
  if (cachedClient) return cachedClient;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    throw new Error('DATA_BACKEND=postgres needs NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY');
  }
  cachedClient = createClient(url, key, { auth: { persistSession: false } });
  return cachedClient;
}

const SNAPSHOT = Symbol('recordStoreSnapshot');
type Snapshot = Map<string, { json: string; position: number }>;
type Tracked<T> = T[] & { [SNAPSHOT]?: Snapshot };

interface LoadOptions<T> {
  /** Initial content when the store has never been written. */
  seed?: () => T[];
  /** Postgres-side filter on the indexed columns. */
  where?: { owner_id?: string; event_id?: string; thread_id?: string };
}

interface Row {
  id: string;
  data: AnyRecord;
  position: number;
}

function track<T>(records: T[], positions: number[] | null, def: StoreDef): T[] {
  const snap: Snapshot = new Map();
  records.forEach((r, i) => {
    const k = def.key(r as AnyRecord);
    if (k) snap.set(k, { json: JSON.stringify(r), position: positions ? positions[i] : records.length - i });
  });
  Object.defineProperty(records, SNAPSHOT, { value: snap, enumerable: false });
  return records;
}

function matchesWhere(def: StoreDef, r: AnyRecord, where?: LoadOptions<unknown>['where']): boolean {
  if (!where) return true;
  if (where.owner_id !== undefined && str(def.owner?.(r)) !== where.owner_id) return false;
  if (where.event_id !== undefined && str(def.event?.(r)) !== where.event_id) return false;
  if (where.thread_id !== undefined && str(def.thread?.(r)) !== where.thread_id) return false;
  return true;
}

async function isSeeded(store: StoreName): Promise<boolean> {
  const { data } = await db().from('app_meta').select('key').eq('key', `seeded:${store}`).maybeSingle();
  return Boolean(data);
}

async function markSeeded(store: StoreName) {
  await db()
    .from('app_meta')
    .upsert({ key: `seeded:${store}`, value: { at: new Date().toISOString() } });
}

const PAGE = 1000;

async function selectAll(store: StoreName, where?: LoadOptions<unknown>['where']): Promise<Row[]> {
  const rows: Row[] = [];
  for (let from = 0; ; from += PAGE) {
    let q = db()
      .from(tableName(store))
      .select('id,data,position')
      .order('position', { ascending: false })
      .range(from, from + PAGE - 1);
    if (where?.owner_id !== undefined) q = q.eq('owner_id', where.owner_id);
    if (where?.event_id !== undefined) q = q.eq('event_id', where.event_id);
    if (where?.thread_id !== undefined) q = q.eq('thread_id', where.thread_id);
    const { data, error } = await q;
    if (error) throw new Error(`${tableName(store)} select failed: ${error.message}`);
    rows.push(...((data || []) as Row[]));
    if (!data || data.length < PAGE) return rows;
  }
}

export async function loadStore<T>(store: StoreName, opts: LoadOptions<T> = {}): Promise<T[]> {
  const def: StoreDef = STORES[store];

  if (!isPostgresBackend()) {
    const stored = await readCloudJsonStore<T[] | null>(def.file, null);
    const all = Array.isArray(stored) ? stored : opts.seed ? opts.seed() : [];
    const list = all.filter((r) => matchesWhere(def, r as AnyRecord, opts.where));
    return track(list, null, def);
  }

  let rows = await selectAll(store, opts.where);
  if (rows.length === 0 && !opts.where && opts.seed && !(await isSeeded(store))) {
    const seed = opts.seed();
    await writeRows(store, def, seed.map((r, i) => ({ rec: r as AnyRecord, position: seed.length - i })));
    await markSeeded(store);
    rows = await selectAll(store);
  }
  return track(
    rows.map((r) => r.data as T),
    rows.map((r) => Number(r.position)),
    def
  );
}

async function writeRows(store: StoreName, def: StoreDef, items: { rec: AnyRecord; position: number }[]) {
  if (items.length === 0) return;
  const now = new Date().toISOString();
  const payload = items.map(({ rec, position }) => ({
    id: def.key(rec),
    data: rec,
    owner_id: str(def.owner?.(rec)) ?? null,
    event_id: str(def.event?.(rec)) ?? null,
    thread_id: str(def.thread?.(rec)) ?? null,
    position,
    updated_at: now,
  }));
  for (let i = 0; i < payload.length; i += 500) {
    const { error } = await db().from(tableName(store)).upsert(payload.slice(i, i + 500), { onConflict: 'id' });
    if (error) throw new Error(`${tableName(store)} upsert failed: ${error.message}`);
  }
}

/**
 * Persist `next`, given `loaded` (the exact array returned by loadStore). Only changed records
 * are written; records other requests created meanwhile are left alone.
 */
export async function saveStore<T>(store: StoreName, loaded: T[], next: T[]): Promise<void> {
  const def: StoreDef = STORES[store];

  const snap = (loaded as Tracked<T>)[SNAPSHOT];
  if (!snap) throw new Error(`saveStore(${store}): pass the array returned by loadStore`);

  if (!isPostgresBackend()) {
    // Legacy backend: apply this request's changes onto the current file, so records outside
    // a filtered load (or written by others since) are kept.
    const stored = await readCloudJsonStore<AnyRecord[] | null>(def.file, null);
    let full: AnyRecord[] = Array.isArray(stored)
      ? stored
      : Array.from(snap.values()).map((v) => JSON.parse(v.json) as AnyRecord);
    const nextKeys = new Set(next.map((r) => def.key(r as AnyRecord)).filter(Boolean) as string[]);
    full = full.filter((r) => {
      const k = def.key(r);
      return !(k && snap.has(k) && !nextKeys.has(k));
    });
    next.forEach((r, i) => {
      const rec = r as AnyRecord;
      const k = def.key(rec);
      if (!k) return;
      const idx = full.findIndex((x) => def.key(x) === k);
      if (idx >= 0) {
        full[idx] = rec;
        return;
      }
      const prevKey = i > 0 ? def.key(next[i - 1] as AnyRecord) : undefined;
      const prevIdx = prevKey ? full.findIndex((x) => def.key(x) === prevKey) : -1;
      full.splice(prevIdx + 1, 0, rec);
    });
    await writeCloudJsonStore(def.file, full);
    return;
  }

  const nextKeys = new Set<string>();
  const changed: { rec: AnyRecord; position: number }[] = [];
  const top = Math.max(Date.now(), ...Array.from(snap.values()).map((v) => v.position + 1));

  // Positions keep `next` in order: new records take a position between their neighbours.
  const positions: number[] = next.map((r) => snap.get(def.key(r as AnyRecord) || '')?.position ?? NaN);
  for (let i = 0; i < next.length; i++) {
    if (!Number.isNaN(positions[i])) continue;
    let prev = NaN;
    for (let j = i - 1; j >= 0; j--) if (!Number.isNaN(positions[j])) { prev = positions[j]; break; }
    let after = NaN;
    for (let j = i + 1; j < next.length; j++) if (!Number.isNaN(positions[j])) { after = positions[j]; break; }
    positions[i] = Number.isNaN(prev)
      ? top + (next.length - i)
      : Number.isNaN(after)
        ? prev - 1
        : (prev + after) / 2;
  }

  next.forEach((r, i) => {
    const rec = r as AnyRecord;
    const k = def.key(rec);
    if (!k) return;
    nextKeys.add(k);
    const before = snap.get(k);
    if (!before || before.json !== JSON.stringify(rec)) changed.push({ rec, position: positions[i] });
  });

  const removed = Array.from(snap.keys()).filter((k) => !nextKeys.has(k));

  await writeRows(store, def, changed);
  if (removed.length) {
    const { error } = await db().from(tableName(store)).delete().in('id', removed);
    if (error) throw new Error(`${tableName(store)} delete failed: ${error.message}`);
  }
}

export async function getMeta<T>(key: string, fallback: T, legacyFile?: string): Promise<T> {
  if (!isPostgresBackend()) {
    return legacyFile ? readCloudJsonStore<T>(legacyFile, fallback) : fallback;
  }
  const { data } = await db().from('app_meta').select('value').eq('key', key).maybeSingle();
  return (data?.value as T) ?? fallback;
}

export async function setMeta<T>(key: string, value: T, legacyFile?: string): Promise<void> {
  if (!isPostgresBackend()) {
    if (legacyFile) await writeCloudJsonStore(legacyFile, value);
    return;
  }
  const { error } = await db().from('app_meta').upsert({ key, value });
  if (error) throw new Error(`app_meta upsert failed: ${error.message}`);
}
