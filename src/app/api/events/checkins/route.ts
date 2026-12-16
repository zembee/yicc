import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/serverSession';
import { readCloudJsonStore, writeCloudJsonStore } from '@/lib/serverJsonStore';

export const dynamic = 'force-dynamic';

export interface EventCheckinRecord {
  id: string;
  eventId: string;
  eventTitle: string;
  sessionId?: string;
  sessionTitle?: string;
  memberId?: string;
  lineUserId?: string;
  displayName: string;
  house?: string;
  rewardPoints: number;
  rewardXp: number;
  checkedInBy?: string;
  checkedInAt: string;
}

const STORE_FILE = 'event-checkins.json';

export async function GET(req: NextRequest) {
  const auth = requireAdmin(req);
  if (auth.error) return auth.error;
  try {
    const eventId = req.nextUrl.searchParams.get('eventId')?.trim();
    const sessionId = req.nextUrl.searchParams.get('sessionId')?.trim();
    const records = await readCloudJsonStore<EventCheckinRecord[]>(STORE_FILE, []);

    const filtered = records.filter((r) => {
      if (eventId && String(r.eventId) !== eventId) return false;
      if (sessionId && (r.sessionId || '') !== sessionId) return false;
      return true;
    });

    return NextResponse.json({ checkins: filtered });
  } catch (error) {
    console.error('GET /api/events/checkins error:', error);
    return NextResponse.json({ checkins: [] }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const auth = requireAdmin(req);
  if (auth.error) return auth.error;
  try {
    const body = (await req.json()) as Partial<EventCheckinRecord>;
    const eventId = body.eventId ? String(body.eventId).trim() : '';
    const displayName = body.displayName?.trim() || 'สมาชิก Cohort';
    const memberId = body.memberId ? String(body.memberId).trim() : undefined;
    const lineUserId = body.lineUserId ? String(body.lineUserId).trim() : undefined;
    const sessionId = body.sessionId ? String(body.sessionId).trim() : undefined;

    if (!eventId || (!memberId && !lineUserId)) {
      return NextResponse.json({ error: 'ข้อมูลกิจกรรมหรือสมาชิกไม่ครบถ้วน' }, { status: 400 });
    }

    const records = await readCloudJsonStore<EventCheckinRecord[]>(STORE_FILE, []);

    const duplicate = records.find((r) => {
      if (String(r.eventId) !== eventId) return false;
      if ((r.sessionId || '') !== (sessionId || '')) return false;
      const sameMember = memberId && r.memberId && String(r.memberId) === memberId;
      const sameLine = lineUserId && r.lineUserId && r.lineUserId === lineUserId;
      return Boolean(sameMember || sameLine);
    });

    if (duplicate) {
      return NextResponse.json({
        ok: true,
        alreadyCheckedIn: true,
        checkin: duplicate,
        checkins: records.filter((r) => String(r.eventId) === eventId),
      });
    }

    const newRecord: EventCheckinRecord = {
      id: `chk-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      eventId,
      eventTitle: body.eventTitle?.trim() || 'กิจกรรมพิเศษ',
      ...(sessionId ? { sessionId } : {}),
      ...(body.sessionTitle?.trim() ? { sessionTitle: body.sessionTitle.trim() } : {}),
      ...(memberId ? { memberId } : {}),
      ...(lineUserId ? { lineUserId } : {}),
      displayName,
      ...(body.house?.trim() ? { house: body.house.trim() } : {}),
      rewardPoints: Math.max(0, Number(body.rewardPoints) || 50),
      rewardXp: Math.max(0, Number(body.rewardXp) || 100),
      checkedInBy: body.checkedInBy?.trim() || 'Admin',
      checkedInAt: new Date().toISOString(),
    };

    const next = [newRecord, ...records];
    await writeCloudJsonStore(STORE_FILE, next);

    return NextResponse.json({
      ok: true,
      alreadyCheckedIn: false,
      checkin: newRecord,
      checkins: next.filter((r) => String(r.eventId) === eventId),
    });
  } catch (error) {
    console.error('POST /api/events/checkins error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to record check-in' },
      { status: 500 }
    );
  }
}
