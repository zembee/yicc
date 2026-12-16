'use client';

import { useEffect, useMemo, useState } from 'react';
import type { EventItem, House, Mission, NewsItem, PrivilegeItem } from '@/types';
import { fetchCollection, CollectionName } from '@/lib/collectionsClient';

// Shared loaders for server-backed data. Each hook starts empty with `loading: true`
// and fills from the API; callers render a loading/empty state instead of mock data.

// In-memory cache shared by every page in this tab: a page visited before renders its last
// data immediately (no empty flash on navigation) and refreshes in the background.
const cache = new Map<string, unknown[]>();

function useApiList<T>(url: string, key: string): { data: T[]; loading: boolean } {
  const [data, setData] = useState<T[]>(() => (cache.get(url) as T[]) || []);
  const [loading, setLoading] = useState(() => !cache.has(url));
  useEffect(() => {
    let cancelled = false;
    fetch(url, { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (cancelled) return;
        const list = json?.[key];
        if (Array.isArray(list)) {
          cache.set(url, list);
          setData(list as T[]);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [url, key]);
  return { data, loading };
}

function useCollection<T>(name: CollectionName): { data: T[]; loading: boolean } {
  const cacheKey = `collection:${name}`;
  const [data, setData] = useState<T[]>(() => (cache.get(cacheKey) as T[]) || []);
  const [loading, setLoading] = useState(() => !cache.has(cacheKey));
  useEffect(() => {
    let cancelled = false;
    fetchCollection<T>(name).then((items) => {
      if (cancelled) return;
      if (items) {
        cache.set(cacheKey, items);
        setData(items);
      }
      setLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, [name, cacheKey]);
  return { data, loading };
}

// isRegisteredForEvent is per-user state; it is never trusted from the shared event record.
function stripUserFlags(events: EventItem[]): EventItem[] {
  return events.map(({ isRegisteredForEvent: _r, ...e }) => e as EventItem);
}

export function useEvents() {
  const { data, loading } = useApiList<EventItem>('/api/events', 'events');
  const events = useMemo(() => stripUserFlags(data), [data]);
  return { events, loading };
}

export function usePrivileges() {
  const { data, loading } = useApiList<PrivilegeItem>('/api/privileges', 'privileges');
  return { privileges: data, loading };
}

export function useActiveMissions() {
  const { data, loading } = useApiList<Mission>('/api/missions?activeOnly=true', 'missions');
  return { missions: data, loading };
}

export function useHouses() {
  const { data, loading } = useCollection<House>('houses');
  return { houses: data, loading };
}

export function useNews() {
  const { data, loading } = useCollection<NewsItem>('news');
  return { news: data, loading };
}

export function useGallery() {
  const { data, loading } = useCollection<{ id: string; url: string }>('gallery');
  const gallery = useMemo(() => data.map((g) => g.url), [data]);
  return { gallery, loading };
}
