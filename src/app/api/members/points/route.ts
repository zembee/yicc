import { NextRequest, NextResponse } from 'next/server';
import { requireSignedIn } from '@/lib/serverSession';
import { computePoints } from './compute';

export const dynamic = 'force-dynamic';

/** GET /api/members/points: the signed-in member's points, computed from real records. */
export async function GET(req: NextRequest) {
  const auth = requireSignedIn(req);
  if (auth.error) return auth.error;
  try {
    const points = await computePoints({
      memberId: auth.session.memberId,
      lineUserId: auth.session.lineUserId,
    });
    return NextResponse.json({ points });
  } catch (error) {
    console.error('GET /api/members/points error:', error);
    return NextResponse.json({ error: 'คำนวณคะแนนไม่สำเร็จ' }, { status: 500 });
  }
}
