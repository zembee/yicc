'use client';

import type { useRouter } from 'next/navigation';

export const THAI_SHORT_WEEKDAYS = ['อา.', 'จ.', 'อ.', 'พ.', 'พฤ.', 'ศ.', 'ส.'];
export const THAI_SHORT_MONTHS = [
  'ม.ค.',
  'ก.พ.',
  'มี.ค.',
  'เม.ย.',
  'พ.ค.',
  'มิ.ย.',
  'ก.ค.',
  'ส.ค.',
  'ก.ย.',
  'ต.ค.',
  'พ.ย.',
  'ธ.ค.',
];

/** Whole days from today (local) to the given date; negative = past. */
export function daysFromToday(iso: string): number | null {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const targetStart = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  return Math.round((targetStart - todayStart) / 86400000);
}

/** UPCOMING status AND not already ended (status in data can lag behind the date). */
export function isOpenUpcoming(ev: { status?: string; start_time?: string; end_time?: string }): boolean {
  if (ev.status !== 'UPCOMING') return false;
  const ref = ev.end_time || ev.start_time;
  if (!ref) return true;
  const diff = daysFromToday(ref);
  return diff === null || diff >= 0;
}

/** Event ids the member registered for (APPROVED or PENDING), from this device. */
export function readRegisteredEventIds(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const regs = JSON.parse(localStorage.getItem('yfti_event_registrations') || '[]');
    if (!Array.isArray(regs)) return [];
    return regs
      .filter((r: any) => r.status === 'APPROVED' || r.status === 'PENDING')
      .map((r: any) => String(r.eventId));
  } catch {
    return [];
  }
}

/** Back to the previous in-app page, or to `fallback` when opened directly (e.g. from LINE). */
export function goBackOr(router: ReturnType<typeof useRouter>, fallback: string) {
  let sameSite = false;
  try {
    sameSite = !!document.referrer && new URL(document.referrer).origin === location.origin;
  } catch {}
  if (sameSite || window.history.length > 1) router.back();
  else router.push(fallback);
}
