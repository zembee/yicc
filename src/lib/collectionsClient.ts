// Client helpers for /api/collections/<name> (server-backed cloud JSON stores).

export type CollectionName =
  | 'houses'
  | 'news'
  | 'gallery'
  | 'notifications'
  | 'event-registrations'
  | 'mission-submissions'
  | 'chat-messages';

export async function fetchCollection<T>(
  name: CollectionName,
  filter?: Record<string, string | undefined>
): Promise<T[] | null> {
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(filter || {})) {
    if (v !== undefined && v !== '') params.set(k, v);
  }
  try {
    const qs = params.toString();
    const res = await fetch(`/api/collections/${name}${qs ? `?${qs}` : ''}`, { cache: 'no-store' });
    if (!res.ok) return null;
    const data = (await res.json()) as { items?: T[] };
    return Array.isArray(data.items) ? data.items : null;
  } catch {
    return null;
  }
}

export async function upsertCollection<T extends { id: string }>(
  name: CollectionName,
  records: T[]
): Promise<boolean> {
  if (records.length === 0) return true;
  try {
    const res = await fetch(`/api/collections/${name}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ upsert: records }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function removeFromCollection(name: CollectionName, ids: string[]): Promise<boolean> {
  if (ids.length === 0) return true;
  try {
    const res = await fetch(`/api/collections/${name}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ remove: ids }),
    });
    return res.ok;
  } catch {
    return false;
  }
}
