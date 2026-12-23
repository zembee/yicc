import { loadStore } from '@/lib/recordStore';
import { mockEvents, mockMissions, mockPrivileges } from '@/lib/mockData';
import type { EventItem, Mission, MissionSubmission, PrivilegeItem } from '@/types';
import type { EventCheckinRecord } from '../../events/checkins/route';
import type { PrivilegeRedemptionRecord } from '../../privileges/redemptions/route';

/**
 * Member points, computed from the real sources every time (never a stored number):
 *   class check-ins + approved missions + activity check-ins − points spent on privileges.
 * `profiles.points_balance` is no longer read for the total.
 */
export interface PointsBreakdown {
  classes: number;
  attendedClasses: number;
  totalClassSessions: number;
  missions: number;
  completedMissions: number;
  activities: number;
  attendedActivities: number;
  spent: number;
  earned: number;
  /** earned − spent, never below 0. */
  total: number;
}

export interface MemberIdentity {
  memberId?: string;
  lineUserId?: string;
}

export async function computePoints(who: MemberIdentity): Promise<PointsBreakdown> {
  const memberId = who.memberId ? String(who.memberId) : '';
  const lineUserId = who.lineUserId || '';

  const [checkins, events, missions, submissions, redemptions] = await Promise.all([
    loadStore<EventCheckinRecord>('event_checkins'),
    loadStore<EventItem>('events', { seed: () => mockEvents.map((e) => ({ ...e })) }),
    loadStore<Mission>('missions', { seed: () => mockMissions.map((m) => ({ ...m })) }),
    memberId
      ? loadStore<MissionSubmission>('mission_submissions', { where: { owner_id: memberId } })
      : Promise.resolve([] as MissionSubmission[]),
    loadStore<PrivilegeRedemptionRecord>('privilege_redemptions'),
  ]);

  const isMine = (c: EventCheckinRecord) =>
    Boolean((memberId && c.memberId && String(c.memberId) === memberId) || (lineUserId && c.lineUserId === lineUserId));
  const eventById = new Map(events.map((e) => [String(e.id), e] as const));

  let classes = 0;
  let attendedClasses = 0;
  let activities = 0;
  let attendedActivities = 0;
  for (const c of checkins) {
    if (!isMine(c)) continue;
    const ev = eventById.get(String(c.eventId));
    const isClass = Boolean(c.sessionId) || ev?.event_type === 'course';
    const pts = Math.max(0, Number(c.rewardPoints) || 0);
    if (isClass) {
      classes += pts;
      attendedClasses += 1;
    } else {
      activities += pts;
      attendedActivities += 1;
    }
  }

  const totalClassSessions = events
    .filter((e) => e.event_type === 'course')
    .reduce((n, e) => n + (e.sessions?.length || 0), 0);

  // Mission rewards: global missions plus missions attached to course sessions.
  const missionReward = new Map<string, number>();
  for (const m of missions) missionReward.set(String(m.id), Number(m.reward_points) || 0);
  for (const e of events) {
    for (const s of e.sessions || []) {
      for (const m of s.missions || []) missionReward.set(String(m.id), Number(m.reward_points) || 0);
    }
  }
  let missionPts = 0;
  let completedMissions = 0;
  const counted = new Set<string>();
  for (const s of submissions) {
    if (String(s.profile_id) !== memberId || s.status !== 'APPROVED') continue;
    const key = String(s.mission_id);
    if (counted.has(key)) continue; // one reward per mission
    counted.add(key);
    completedMissions += 1;
    missionPts += Math.max(0, missionReward.get(key) || 0);
  }

  const spent = memberId
    ? redemptions
        .filter((r) => r.memberId && String(r.memberId) === memberId)
        .reduce((sum, r) => sum + Math.max(0, Number(r.points) || 0), 0)
    : 0;

  const earned = classes + missionPts + activities;
  return {
    classes,
    attendedClasses,
    totalClassSessions,
    missions: missionPts,
    completedMissions,
    activities,
    attendedActivities,
    spent,
    earned,
    total: Math.max(0, earned - spent),
  };
}

/** Points a privilege costs, from the server catalogue (sponsor deals `sp-*` are free). */
export async function privilegeCost(privilegeId: string): Promise<number | null> {
  if (!privilegeId) return null;
  if (privilegeId.startsWith('sp-')) return 0;
  const privileges = await loadStore<PrivilegeItem>('privileges', {
    seed: () => mockPrivileges.map((x) => ({ ...x })),
  });
  const item = privileges.find((p) => String(p.id) === privilegeId);
  return item ? Math.max(0, Number(item.points_required) || 0) : null;
}
