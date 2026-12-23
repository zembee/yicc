import { NextRequest, NextResponse } from 'next/server';
import { loadStore, saveStore } from '@/lib/recordStore';
import { isAdminRole, requireAdmin, requireMember } from '@/lib/serverSession';
import { computePoints, privilegeCost } from '../../members/points/compute';

export interface PrivilegeRedemptionRecord {
  id: string;
  code: string;
  privilegeId: string;
  title: string;
  merchant: string;
  discountLabel?: string;
  points: number;
  memberId?: string;
  memberName?: string;
  redeemedAt: string;
  status: 'ACTIVE' | 'USED';
  usedAt?: string;
  verifiedBy?: string;
}

async function loadRedemptions(): Promise<PrivilegeRedemptionRecord[]> {
  return loadStore<PrivilegeRedemptionRecord>('privilege_redemptions');
}

function normalizeCode(raw: string): string {
  return raw.trim().toUpperCase();
}

export async function GET(req: NextRequest) {
  const auth = requireAdmin(req);
  if (auth.error) return auth.error;
  const codeParam = req.nextUrl.searchParams.get('code');
  const redemptions = await loadRedemptions();

  if (codeParam) {
    const target = normalizeCode(codeParam);
    const found = redemptions.find((r) => normalizeCode(r.code) === target) || null;
    return NextResponse.json({ redemption: found });
  }

  return NextResponse.json({ redemptions });
}

export async function POST(req: NextRequest) {
  const auth = requireMember(req);
  if (auth.error) return auth.error;
  try {
    const body = (await req.json()) as Partial<PrivilegeRedemptionRecord>;
    const code = body.code ? normalizeCode(body.code) : '';
    if (!code || !body.title?.trim()) {
      return NextResponse.json({ error: 'Missing required code or privilege title' }, { status: 400 });
    }

    const isAdmin = isAdminRole(auth.session.role);
    const memberId = isAdmin ? body.memberId : auth.session.memberId;

    const redemptions = await loadRedemptions();
    const existing = redemptions.find((r) => normalizeCode(r.code) === code);
    if (existing) {
      // Same code re-sent by its owner (retry) is fine; never hand out another member's record.
      if (!isAdmin && existing.memberId && String(existing.memberId) !== String(memberId)) {
        return NextResponse.json({ error: 'รหัสซ้ำกับรายการอื่น กรุณากดอีกครั้ง' }, { status: 409 });
      }
      return NextResponse.json({ ok: true, redemption: existing });
    }
    const privilegeId = String(body.privilegeId || '');

    // The cost comes from the server catalogue, never from the client.
    const catalogCost = await privilegeCost(privilegeId);
    if (catalogCost === null && !isAdmin) {
      return NextResponse.json({ error: 'ไม่พบสิทธิพิเศษนี้ในระบบ' }, { status: 404 });
    }
    const cost = catalogCost ?? Math.max(0, Number(body.points) || 0);

    if (memberId) {
      // One claim per sponsor deal per member.
      if (privilegeId.startsWith('sp-')) {
        const claimed = redemptions.find(
          (r) => r.privilegeId === privilegeId && r.memberId && String(r.memberId) === String(memberId)
        );
        if (claimed) return NextResponse.json({ ok: true, redemption: claimed, alreadyClaimed: true });
      }
      if (cost > 0) {
        const balance = await computePoints({
          memberId: String(memberId),
          lineUserId: isAdmin ? undefined : auth.session.lineUserId,
        });
        if (balance.total < cost) {
          return NextResponse.json(
            { error: `คะแนนสะสมไม่เพียงพอ (มี ${balance.total} ต้องการ ${cost} Pts)`, points: balance },
            { status: 409 }
          );
        }
      }
    } else if (cost > 0) {
      return NextResponse.json({ error: 'ไม่พบข้อมูลสมาชิกสำหรับหักคะแนน' }, { status: 403 });
    }

    const record: PrivilegeRedemptionRecord = {
      id: body.id || `red-${Date.now()}`,
      code,
      privilegeId: body.privilegeId || '',
      title: body.title.trim(),
      merchant: body.merchant?.trim() || 'YFTI Partner',
      discountLabel: body.discountLabel?.trim() || undefined,
      points: cost,
      // Members redeem for themselves; only admins may record on someone else's behalf.
      memberId,
      memberName: body.memberName?.trim() || 'สมาชิก Young FTI 11',
      redeemedAt: body.redeemedAt || new Date().toLocaleString('th-TH'),
      status: 'ACTIVE',
    };

    const next = [record, ...redemptions];
    await saveStore('privilege_redemptions', redemptions, next);
    return NextResponse.json({ ok: true, redemption: record });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to save redemption' },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  const auth = requireAdmin(req);
  if (auth.error) return auth.error;
  try {
    const body = (await req.json()) as { code?: string; verifiedBy?: string };
    const code = body.code ? normalizeCode(body.code) : '';
    if (!code) {
      return NextResponse.json({ error: 'กรุณาระบุรหัสสิทธิพิเศษ' }, { status: 400 });
    }

    const redemptions = await loadRedemptions();
    const idx = redemptions.findIndex((r) => normalizeCode(r.code) === code);
    if (idx < 0) {
      return NextResponse.json({ error: 'ไม่พบรหัสสิทธิพิเศษนี้ในระบบ' }, { status: 404 });
    }

    const target = redemptions[idx];
    if (target.status === 'USED') {
      return NextResponse.json(
        {
          error: `รหัสนี้ถูกใช้สิทธิ์ไปแล้ว${target.usedAt ? ` เมื่อ ${target.usedAt}` : ''}`,
          redemption: target,
        },
        { status: 409 }
      );
    }

    const updated: PrivilegeRedemptionRecord = {
      ...target,
      status: 'USED',
      usedAt: new Date().toLocaleString('th-TH'),
      verifiedBy: body.verifiedBy?.trim() || 'Admin',
    };

    redemptions[idx] = updated;
    await saveStore('privilege_redemptions', redemptions, redemptions);
    return NextResponse.json({ ok: true, redemption: updated, redemptions });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to verify redemption' },
      { status: 500 }
    );
  }
}
