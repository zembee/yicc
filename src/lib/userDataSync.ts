'use client';

// Keeps the per-device localStorage caches that the UI reads (event registrations,
// mission submissions) in step with the server collections, so a member sees the same
// state on every device and admins see every member's records.

import type { MissionSubmission } from '@/types';
import { fetchCollection, removeFromCollection, upsertCollection } from './collectionsClient';

export const REGISTRATIONS_KEY = 'yfti_event_registrations';
export const SUBMISSION_QUEUE_KEY = 'yfti_custom_mission_submissions';

type Registration = { id: string; profileId?: string; eventId?: string } & Record<string, unknown>;

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {}
}

/** Persist a registration on the server (call alongside the existing localStorage write). */
export function saveRegistrationToServer(reg: Record<string, unknown>, replacedIds: string[] = []) {
  if (!reg.id) return;
  void (async () => {
    if (replacedIds.length) await removeFromCollection('event-registrations', replacedIds);
    await upsertCollection('event-registrations', [reg as Registration]);
  })();
}

export function updateRegistrationStatusOnServer(id: string, status: string) {
  void upsertCollection('event-registrations', [{ id, status }]);
}

export function removeRegistrationsFromServer(ids: string[]) {
  void removeFromCollection('event-registrations', ids);
}

export function saveMissionSubmissionToServer(sub: MissionSubmission, replacedIds: string[] = []) {
  void (async () => {
    if (replacedIds.length) await removeFromCollection('mission-submissions', replacedIds);
    await upsertCollection('mission-submissions', [sub]);
  })();
}

/** Pull this member's records from the server into the local caches. */
export async function hydrateMemberData(profileId: string): Promise<void> {
  const [serverRegs, serverSubs] = await Promise.all([
    fetchCollection<Registration>('event-registrations', { profileId }),
    fetchCollection<MissionSubmission>('mission-submissions', { profile_id: profileId }),
  ]);

  if (serverRegs) {
    const local = readJson<Registration[]>(REGISTRATIONS_KEY, []);
    const serverIds = new Set(serverRegs.map((r) => String(r.id)));
    // Local records made before server sync existed: upload them once, owned by this member.
    const unsynced = (Array.isArray(local) ? local : [])
      .filter((r) => r && r.id && !serverIds.has(String(r.id)))
      .filter((r) => !r.profileId || String(r.profileId) === profileId)
      .map((r) => ({ ...r, profileId }));
    if (unsynced.length) await upsertCollection('event-registrations', unsynced);
    // The cache holds only the signed-in member's registrations.
    writeJson(REGISTRATIONS_KEY, [...unsynced, ...serverRegs]);
  }

  if (serverSubs) {
    const scopedKey = `yfti_mission_submissions_${profileId}`;
    const records = readJson<Record<string, Record<string, unknown>>>(scopedKey, {});
    const sorted = [...serverSubs].sort((a, b) =>
      String(a.created_at || '').localeCompare(String(b.created_at || ''))
    );
    for (const sub of sorted) {
      if (!sub.mission_id) continue;
      records[sub.mission_id] = {
        ...(records[sub.mission_id] || {}),
        status: sub.status,
        note: sub.notes,
        submittedAt: sub.created_at,
        previewDataUrl: sub.photo_storage_path,
        fileName: (records[sub.mission_id]?.fileName as string) || 'mission-proof.jpg',
      };
    }
    writeJson(scopedKey, records);
  }
}
