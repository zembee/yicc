import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/serverSession';
import { mockMissions } from '@/lib/mockData';
import { Mission } from '@/types';
import { readCloudJsonStore, writeCloudJsonStore } from '@/lib/serverJsonStore';

export const dynamic = 'force-dynamic';

const STORE_FILE = 'missions.json';

async function loadMissions(): Promise<Mission[]> {
  const stored = await readCloudJsonStore<Mission[] | null>(STORE_FILE, null);
  if (Array.isArray(stored)) return stored;
  return [...mockMissions];
}

function isMissionExpired(expiresAt?: string): boolean {
  if (!expiresAt) return false;
  const trimmed = expiresAt.trim();
  if (!trimmed) return false;
  // Compare YYYY-MM-DD in Asia/Bangkok timezone
  const todayBkk = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Bangkok',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
  return trimmed.slice(0, 10) < todayBkk;
}

export async function GET(req: NextRequest) {
  try {
    const id = req.nextUrl.searchParams.get('id')?.trim();
    const activeOnly = req.nextUrl.searchParams.get('activeOnly') === 'true';
    const missions = await loadMissions();

    if (id) {
      const mission = missions.find((m) => m.id === id) || null;
      return NextResponse.json({ mission });
    }

    const result = activeOnly
      ? missions.filter((m) => m.is_active !== false && !isMissionExpired(m.expires_at))
      : missions;
    return NextResponse.json({ missions: result });
  } catch (error) {
    console.error('GET /api/missions error:', error);
    return NextResponse.json({ missions: [...mockMissions] }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const auth = requireAdmin(req);
  if (auth.error) return auth.error;
  try {
    const body = (await req.json()) as Partial<Mission>;
    if (!body.title?.trim() || !body.description?.trim()) {
      return NextResponse.json(
        { error: 'กรุณาระบุชื่อภารกิจและรายละเอียดภารกิจ' },
        { status: 400 }
      );
    }

    const missions = await loadMissions();
    const expiresAt = body.expires_at?.trim() || undefined;
    const newItem: Mission = {
      id: body.id?.trim() || `mission-${Date.now()}`,
      title: body.title.trim(),
      description: body.description.trim(),
      reward_points: Math.max(0, Number(body.reward_points) || 0),
      reward_xp: Math.max(0, Number(body.reward_xp) || 0),
      is_active: body.is_active !== undefined ? Boolean(body.is_active) : true,
      ...(expiresAt ? { expires_at: expiresAt } : {}),
      status: 'NOT_STARTED',
    };

    const next = [newItem, ...missions];
    await writeCloudJsonStore(STORE_FILE, next);
    return NextResponse.json({ ok: true, mission: newItem, missions: next });
  } catch (error) {
    console.error('POST /api/missions error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to create mission' },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  const auth = requireAdmin(req);
  if (auth.error) return auth.error;
  try {
    const body = (await req.json()) as Partial<Mission> & { id?: string };
    if (!body.id) {
      return NextResponse.json({ error: 'Missing mission id' }, { status: 400 });
    }

    const missions = await loadMissions();
    const idx = missions.findIndex((m) => m.id === body.id);
    if (idx < 0) {
      return NextResponse.json({ error: 'Mission not found' }, { status: 404 });
    }

    const current = missions[idx];
    const updated: Mission = {
      ...current,
      title: body.title !== undefined ? body.title.trim() : current.title,
      description: body.description !== undefined ? body.description.trim() : current.description,
      reward_points:
        body.reward_points !== undefined
          ? Math.max(0, Number(body.reward_points) || 0)
          : current.reward_points,
      reward_xp:
        body.reward_xp !== undefined
          ? Math.max(0, Number(body.reward_xp) || 0)
          : current.reward_xp,
      is_active: body.is_active !== undefined ? Boolean(body.is_active) : current.is_active,
      expires_at:
        body.expires_at !== undefined
          ? body.expires_at.trim() || undefined
          : current.expires_at,
    };

    missions[idx] = updated;
    await writeCloudJsonStore(STORE_FILE, missions);
    return NextResponse.json({ ok: true, mission: updated, missions });
  } catch (error) {
    console.error('PATCH /api/missions error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to update mission' },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  const auth = requireAdmin(req);
  if (auth.error) return auth.error;
  try {
    const id = req.nextUrl.searchParams.get('id')?.trim();
    if (!id) {
      return NextResponse.json({ error: 'Missing mission id' }, { status: 400 });
    }

    const missions = await loadMissions();
    const next = missions.filter((m) => m.id !== id);
    await writeCloudJsonStore(STORE_FILE, next);
    return NextResponse.json({ ok: true, missions: next });
  } catch (error) {
    console.error('DELETE /api/missions error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to delete mission' },
      { status: 500 }
    );
  }
}
