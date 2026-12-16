import { NextRequest, NextResponse } from 'next/server';
import { readCloudJsonStore, writeCloudJsonStore } from '@/lib/serverJsonStore';
import { mockHouses, mockNews, mockGalleryImages, mockNotifications } from '@/lib/mockData';

export const dynamic = 'force-dynamic';

type CollectionRecord = { id: string } & Record<string, unknown>;

// Each collection is a cloud JSON store (Supabase Storage, same mechanism as events/privileges/missions).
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

function storeFile(name: string) {
  return `collection-${name}.json`;
}

async function load(name: string): Promise<CollectionRecord[]> {
  const stored = await readCloudJsonStore<CollectionRecord[] | null>(storeFile(name), null);
  if (Array.isArray(stored)) return stored;
  return COLLECTIONS[name]();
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
    const records = await load(name);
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
  try {
    const body = (await req.json()) as { upsert?: CollectionRecord[]; remove?: string[] };
    const upserts = Array.isArray(body.upsert)
      ? body.upsert.filter((r) => r && typeof r === 'object' && r.id != null)
      : [];
    const removeIds = new Set((Array.isArray(body.remove) ? body.remove : []).map(String));
    if (upserts.length === 0 && removeIds.size === 0) {
      return NextResponse.json({ error: 'Nothing to change' }, { status: 400 });
    }

    const records = await load(name);
    const byId = new Map(records.map((r) => [String(r.id), r] as const));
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
    await writeCloudJsonStore(storeFile(name), next);
    return NextResponse.json({ ok: true, count: next.length });
  } catch (error) {
    console.error(`POST /api/collections/${name} error:`, error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to update collection' },
      { status: 500 }
    );
  }
}
