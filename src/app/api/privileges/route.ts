import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/serverSession';
import { mockPrivileges } from '@/lib/mockData';
import { PrivilegeItem, PrivilegeProvider } from '@/types';
import { readCloudJsonStore, writeCloudJsonStore } from '@/lib/serverJsonStore';

export const dynamic = 'force-dynamic';

const STORE_FILE = 'privileges.json';

function normalizeProvider(raw: unknown): PrivilegeProvider | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const obj = raw as Partial<PrivilegeProvider>;
  const memberId = obj.member_id ? String(obj.member_id).trim() : '';
  const displayName = obj.display_name ? String(obj.display_name).trim() : '';
  if (!memberId || !displayName) return undefined;
  return {
    member_id: memberId,
    display_name: displayName,
    company_name: obj.company_name ? String(obj.company_name).trim() : undefined,
    position: obj.position ? String(obj.position).trim() : undefined,
    picture_url: obj.picture_url ? String(obj.picture_url).trim() : undefined,
  };
}

async function loadPrivileges(): Promise<PrivilegeItem[]> {
  const stored = await readCloudJsonStore<PrivilegeItem[] | null>(STORE_FILE, null);
  if (Array.isArray(stored)) return stored;
  return [...mockPrivileges];
}

export async function GET(req: NextRequest) {
  const id = req.nextUrl.searchParams.get('id')?.trim();
  const privileges = await loadPrivileges();
  if (id) {
    const item = privileges.find((p) => p.id === id) || null;
    return NextResponse.json({ privilege: item });
  }
  return NextResponse.json({ privileges });
}

export async function POST(req: NextRequest) {
  const auth = requireAdmin(req);
  if (auth.error) return auth.error;
  try {
    const body = (await req.json()) as Partial<PrivilegeItem>;
    if (!body.title?.trim() || !body.merchant?.trim()) {
      return NextResponse.json({ error: 'กรุณาระบุชื่อสิทธิพิเศษและชื่อร้านค้า' }, { status: 400 });
    }

    const privileges = await loadPrivileges();
    const newItem: PrivilegeItem = {
      id: body.id || `priv-${Date.now()}`,
      title: body.title.trim(),
      merchant: body.merchant.trim(),
      discount_label: body.discount_label?.trim() || 'สิทธิพิเศษ',
      category: body.category || 'Lifestyle',
      points_required: Number(body.points_required) || 100,
      expiry_date: body.expiry_date?.trim() || '31 ธ.ค. 2026',
      image_url: body.image_url?.trim() || 'https://xhiwjcofjxuaepvavwag.supabase.co/storage/v1/object/public/participants-assets/home/unsplash_hEC6zxdFF0M.webp',
      description: body.description?.trim() || '',
      conditions: Array.isArray(body.conditions) && body.conditions.length > 0
        ? body.conditions
        : ['แสดง QR Code สิทธิพิเศษจากแอป YFTI-CONNECT ก่อนรับบริการ'],
      how_to_use: Array.isArray(body.how_to_use) && body.how_to_use.length > 0
        ? body.how_to_use
        : ['กดปุ่ม "แลก Point" เพื่อรับรหัส QR / Barcode', 'แสดงรหัสแก่พนักงานก่อนชำระเงิน'],
      is_featured: Boolean(body.is_featured),
      ...(normalizeProvider(body.provider) ? { provider: normalizeProvider(body.provider) } : {}),
    };

    const next = [newItem, ...privileges];
    await writeCloudJsonStore(STORE_FILE, next);
    return NextResponse.json({ ok: true, privilege: newItem, privileges: next });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to create privilege' },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  const auth = requireAdmin(req);
  if (auth.error) return auth.error;
  try {
    const body = (await req.json()) as Partial<PrivilegeItem> & { id?: string };
    if (!body.id) {
      return NextResponse.json({ error: 'Missing privilege id' }, { status: 400 });
    }

    const privileges = await loadPrivileges();
    const idx = privileges.findIndex((p) => p.id === body.id);
    if (idx < 0) {
      return NextResponse.json({ error: 'Privilege not found' }, { status: 404 });
    }

    const updated: PrivilegeItem = {
      ...privileges[idx],
      ...body,
      points_required:
        body.points_required !== undefined
          ? Number(body.points_required)
          : privileges[idx].points_required,
      provider:
        body.provider !== undefined
          ? normalizeProvider(body.provider)
          : privileges[idx].provider,
    };

    privileges[idx] = updated;
    await writeCloudJsonStore(STORE_FILE, privileges);
    return NextResponse.json({ ok: true, privilege: updated, privileges });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to update privilege' },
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
      return NextResponse.json({ error: 'Missing privilege id' }, { status: 400 });
    }
    const privileges = await loadPrivileges();
    const next = privileges.filter((p) => p.id !== id);
    await writeCloudJsonStore(STORE_FILE, next);
    return NextResponse.json({ ok: true, privileges: next });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to delete privilege' },
      { status: 500 }
    );
  }
}
