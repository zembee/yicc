'use client';

import { useCallback, useEffect, useState } from 'react';
import type { PointsBreakdown } from '@/app/api/members/points/compute';

export type { PointsBreakdown };

// Points are computed on the server from real records (/api/members/points).
// One shared copy per tab: every page renders the last known value at once and refreshes
// in the background. Call notifyPointsChanged() after a redeem/claim to refresh everywhere.

const EVENT = 'yfti:points-changed';

let cached: PointsBreakdown | null = null;
let inflight: Promise<PointsBreakdown | null> | null = null;

async function load(): Promise<PointsBreakdown | null> {
  if (!inflight) {
    inflight = fetch('/api/members/points', { cache: 'no-store', credentials: 'same-origin' })
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        const next = (json?.points as PointsBreakdown | undefined) || null;
        cached = next;
        return next;
      })
      .catch(() => cached)
      .finally(() => {
        inflight = null;
      });
  }
  return inflight;
}

export function notifyPointsChanged(): void {
  if (typeof window === 'undefined') return;
  load().then(() => window.dispatchEvent(new Event(EVENT)));
}

/**
 * The signed-in member's computed points. `enabled` = false (e.g. a guest) skips the request.
 * `total` is 0 until the server answers; check `loading` to show a placeholder.
 */
export function useMemberPoints(enabled = true): {
  points: PointsBreakdown | null;
  total: number;
  loading: boolean;
  refresh: () => Promise<void>;
} {
  const [points, setPoints] = useState<PointsBreakdown | null>(() => cached);
  const [loading, setLoading] = useState<boolean>(() => enabled && !cached);

  const refresh = useCallback(async () => {
    const next = await load();
    setPoints(next);
    setLoading(false);
  }, []);

  useEffect(() => {
    if (!enabled) {
      setLoading(false);
      return;
    }
    let cancelled = false;
    load().then((next) => {
      if (cancelled) return;
      setPoints(next);
      setLoading(false);
    });
    const onChange = () => {
      if (!cancelled) setPoints(cached);
    };
    window.addEventListener(EVENT, onChange);
    return () => {
      cancelled = true;
      window.removeEventListener(EVENT, onChange);
    };
  }, [enabled]);

  return { points: enabled ? points : null, total: enabled ? points?.total ?? 0 : 0, loading, refresh };
}
