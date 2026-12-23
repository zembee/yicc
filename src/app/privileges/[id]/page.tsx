'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useLiffAuth } from '@/contexts/LiffContext';
import { PrivilegeItem } from '@/types';
import { ActivePrivilegeModal, ActivePrivilegeData } from '@/components/privileges/ActivePrivilegeModal';
import {
  findSponsorBrand,
  findSponsorDeal,
  mirrorRedemption,
  newSponsorClaim,
  readLocalRedemption,
  LocalRedemption,
  SponsorDeal,
} from '@/components/privileges/sponsorCatalog';
import { notifyPointsChanged, useMemberPoints } from '@/hooks/useMemberPoints';
import {
  ArrowLeft,
  Coins,
  Clock,
  ShieldAlert,
  QrCode,
  ChevronRight,
} from 'lucide-react';

// Sponsor deals (?id=sp-*) reuse this page: free, no points, claimed for a QR/Barcode code.
type DetailItem = Omit<PrivilegeItem, 'category'> & {
  category: string;
  isSponsor?: boolean;
  logo?: string;
};

function fromSponsor(sp: SponsorDeal): DetailItem {
  const brand = findSponsorBrand(sp.brandId);
  return {
    id: sp.id,
    isSponsor: true,
    points_required: 0,
    category: 'SPONSOR',
    discount_label: sp.headline,
    merchant: sp.sponsor,
    logo: sp.logo,
    title: `${sp.headline} ${sp.title}`,
    image_url: sp.image,
    expiry_date: '31 มี.ค. 2027',
    description: `${sp.title} จาก ${sp.sponsor}${brand ? ` (${brand.category})` : ''} ${sp.desc}`,
    conditions: [
      sp.desc,
      'แสดง QR Code จากแอป YFTI-CONNECT ก่อนชำระเงิน',
      'จำกัด 1 สิทธิ์ต่อสมาชิก',
      'ไม่สามารถใช้ร่วมกับโปรโมชั่นอื่นของทางร้านได้',
    ],
    how_to_use: [
      'กดปุ่ม "รับสิทธิ์ฟรี" เพื่อรับรหัส QR / Barcode',
      'แสดงรหัสแก่พนักงานก่อนชำระเงิน ณ หน้าร้านหรือศูนย์บริการ',
    ],
  };
}

function toModal(r: LocalRedemption, fallbackLabel?: string): ActivePrivilegeData {
  return {
    title: r.title,
    merchant: r.merchant,
    discountLabel: r.discountLabel || fallbackLabel || '',
    code: r.code,
    redeemedAt: r.redeemedAt,
  };
}

export default function PrivilegeDetailPage() {
  const params = useParams();
  const id = String(params?.id || '');
  const { profile } = useLiffAuth();
  const [privilege, setPrivilege] = useState<DetailItem | null>(null);
  const [isFetchingPrivilege, setIsFetchingPrivilege] = useState<boolean>(true);
  const [mounted, setMounted] = useState(false);
  const [activePrivilege, setActivePrivilege] = useState<ActivePrivilegeData | null>(null);
  const [savedRedemption, setSavedRedemption] = useState<ActivePrivilegeData | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    setMounted(true);
    let cancelled = false;

    async function loadPrivilege() {
      try {
        const res = await fetch(`/api/privileges?id=${encodeURIComponent(id)}`);
        if (res.ok) {
          const data = (await res.json()) as { privilege?: PrivilegeItem | null };
          if (!cancelled && data.privilege) {
            setPrivilege(data.privilege);
          }
        }
      } catch {
        // Network failure: fall through to not-found state
      } finally {
        if (!cancelled) setIsFetchingPrivilege(false);
      }
    }

    const sponsorDeal = findSponsorDeal(id);
    if (sponsorDeal) {
      setPrivilege(fromSponsor(sponsorDeal));
      setIsFetchingPrivilege(false);
    } else if (id) {
      loadPrivilege();
    } else {
      setIsFetchingPrivilege(false);
    }

    return () => {
      cancelled = true;
    };
  }, [id]);

  useEffect(() => {
    if (!privilege || typeof window === 'undefined') return;
    const found = readLocalRedemption(privilege.id);
    if (found) setSavedRedemption(toModal(found, privilege.discount_label));
  }, [privilege]);

  const activeProfile = mounted ? profile : null;
  const isMember = mounted
    ? Boolean(
        activeProfile &&
          activeProfile.role !== 'PENDING' &&
          activeProfile.approval_status !== 'PENDING' &&
          activeProfile.approval_status !== 'REJECTED'
      )
    : false;
  // Points come from the server (real check-ins, missions, redemptions), never from the profile.
  const { total: userPoints, loading: pointsLoading } = useMemberPoints(isMember);
  const isSponsor = Boolean(privilege?.isSponsor);
  const canAfford = privilege ? isSponsor || userPoints >= privilege.points_required : false;

  const saveOnServer = async (record: LocalRedemption): Promise<LocalRedemption | null> => {
    try {
      const res = await fetch('/api/privileges/redemptions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...record, memberId: profile?.id, memberName: profile?.display_name }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.redemption) {
        setErrorMsg(json?.error || 'บันทึกการแลกสิทธิ์ไม่สำเร็จ กรุณาลองใหม่อีกครั้ง');
        return null;
      }
      const saved = json.redemption as LocalRedemption;
      return { ...record, ...saved, points: Number(saved.points) || 0 };
    } catch {
      setErrorMsg('เชื่อมต่อเซิร์ฟเวอร์ไม่สำเร็จ กรุณาลองใหม่อีกครั้ง');
      return null;
    }
  };

  const finish = (saved: LocalRedemption) => {
    mirrorRedemption(saved);
    notifyPointsChanged();
    const modalData = toModal(saved, privilege?.discount_label);
    setSavedRedemption(modalData);
    setActivePrivilege(modalData);
  };

  const handleRedeem = async () => {
    setErrorMsg(null);
    if (!privilege || submitting) return;
    if (!isMember || !profile) {
      setErrorMsg('กรุณาสมัครสมาชิกและเข้าสู่ระบบก่อนกดแลกสิทธิพิเศษ');
      return;
    }
    if (!canAfford) {
      setErrorMsg(`คะแนนสะสมไม่เพียงพอ (ต้องการ ${privilege.points_required} Pts)`);
      return;
    }

    setSubmitting(true);
    const deal = isSponsor ? findSponsorDeal(privilege.id) : undefined;
    const record: LocalRedemption = deal
      ? newSponsorClaim(deal)
      : {
          id: `red-${Date.now()}`,
          privilegeId: privilege.id,
          title: privilege.title,
          merchant: privilege.merchant,
          discountLabel: privilege.discount_label,
          points: privilege.points_required,
          code: `YEC-${Math.random().toString(36).substring(2, 9).toUpperCase()}-${Math.floor(1000 + Math.random() * 9000)}`,
          redeemedAt: new Date().toLocaleString('th-TH'),
        };
    // The server checks the real balance and records the spend; points are not deducted here.
    const saved = await saveOnServer(record);
    setSubmitting(false);
    if (saved) finish(saved);
  };

  if (!privilege && isFetchingPrivilege) {
    return (
      <div className="w-full bg-[#F6F4EF] pb-4 fade-in-soft">
        <div className="w-full h-[230px] sm:h-[290px] bg-[#0D1321] rounded-b-[28px] p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between max-w-3xl mx-auto w-full">
            <div className="h-9 w-28 rounded-full skeleton-shimmer-dark" />
            <div className="h-9 w-9 rounded-full skeleton-shimmer-dark" />
          </div>
          <div className="max-w-3xl mx-auto w-full space-y-2 pb-3">
            <div className="flex gap-2">
              <div className="h-5 w-20 rounded-full skeleton-shimmer-dark" />
              <div className="h-5 w-24 rounded-full skeleton-shimmer-dark" />
            </div>
            <div className="h-6 w-2/3 rounded-lg skeleton-shimmer-dark" />
          </div>
        </div>
        <div className="max-w-3xl mx-auto pt-5 px-4 sm:px-6 space-y-4">
          <div className="grid grid-cols-3 gap-3">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-16 rounded-2xl bg-white p-3.5 space-y-2 shadow-[0_6px_20px_rgba(13,19,33,0.05)]">
                <div className="h-2.5 w-14 rounded skeleton-shimmer" />
                <div className="h-4 w-20 rounded skeleton-shimmer" />
              </div>
            ))}
          </div>
          <div className="bg-white rounded-[24px] p-6 space-y-3 shadow-[0_6px_20px_rgba(13,19,33,0.05)]">
            <div className="h-4 w-40 rounded skeleton-shimmer" />
            <div className="h-3.5 w-full rounded skeleton-shimmer" />
            <div className="h-3.5 w-5/6 rounded skeleton-shimmer" />
            <div className="h-11 w-full rounded-full skeleton-shimmer mt-2" />
          </div>
        </div>
      </div>
    );
  }

  if (!privilege) {
    return (
      <div className="max-w-2xl mx-auto w-full px-4 sm:px-6 py-12 text-center space-y-4">
        <p className="text-sm font-bold text-[#1E2538]">ไม่พบสิทธิพิเศษที่ต้องการ</p>
        <Link
          href="/privileges"
          className="inline-flex items-center gap-2 text-xs font-bold text-white bg-[#1E2538] px-4 py-2.5 rounded-full"
        >
          <ArrowLeft className="w-4 h-4" />
          กลับหน้า Privileges
        </Link>
      </div>
    );
  }

  return (
    <div className="w-full bg-[#F6F4EF] text-[#161C2C] pb-4">
      {/* ================= 1. FULL-BLEED LUXURY PHOTO HERO (FIXED IN FRONT) ================= */}
      <div className="sticky top-0 md:top-24 z-30 w-full h-[230px] sm:h-[290px] bg-[#0D1321] rounded-b-[28px] shadow-[0_14px_34px_rgba(9,13,24,0.28)] overflow-hidden">
        <img
          src={privilege.image_url}
          alt={privilege.title}
          onError={(e) => {
            (e.currentTarget as HTMLImageElement).src =
              'https://xhiwjcofjxuaepvavwag.supabase.co/storage/v1/object/public/participants-assets/home/unsplash_hEC6zxdFF0M.webp';
          }}
          className="absolute inset-0 w-full h-full object-cover"
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(180deg, rgba(11,16,29,0.68) 0%, rgba(11,16,29,0.18) 45%, rgba(11,16,29,0.88) 100%)',
          }}
        />

        {/* Floating Top Navigation & Points Bar */}
        <div className="relative z-10 max-w-3xl mx-auto px-4 sm:px-6 pt-4 flex items-center justify-between gap-2">
          <Link
            href="/privileges"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-white bg-[#0D1321]/65 hover:bg-[#0D1321]/85 backdrop-blur-md px-3.5 py-2 rounded-full transition"
          >
            <ArrowLeft className="w-4 h-4 text-[#ECD28E]" />
            <span>สิทธิพิเศษ</span>
          </Link>

          <div className="px-3.5 py-1.5 rounded-full badge-gold-metallic text-xs font-bold flex items-center gap-1.5 tabular-nums">
            <Coins className="w-3.5 h-3.5" />
            <span>{pointsLoading ? '…' : userPoints.toLocaleString()} Pts</span>
          </div>
        </div>

        {/* Bottom-Left Hero Title & Discount Pill */}
        <div className="absolute inset-x-0 bottom-10 z-10 max-w-3xl mx-auto px-4 sm:px-6 space-y-1.5 text-white">
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-0.5 rounded-full bg-[#0D1321]/85 border border-[#ECD28E]/40 text-[#ECD28E] text-[10px] font-bold uppercase tracking-wider">
              {privilege.category}
            </span>
            <span className="px-2.5 py-0.5 rounded-full luxury-gold-btn text-[10px] font-extrabold">
              {privilege.discount_label}
            </span>
          </div>
          {privilege.isSponsor && privilege.logo ? (
            <span className="inline-flex items-center gap-2 text-[11px] text-slate-200/90">
              โดย
              <span className="px-2.5 py-1 rounded-lg bg-white inline-flex items-center">
                <img src={privilege.logo} alt={privilege.merchant} className="h-4 w-auto object-contain" />
              </span>
            </span>
          ) : (
            <p className="text-xs font-semibold text-slate-200 uppercase tracking-wide drop-shadow-sm">
              {privilege.merchant}
            </p>
          )}
          <h1 className="text-lg sm:text-2xl font-extrabold text-white leading-snug drop-shadow-sm line-clamp-2">
            {privilege.title}
          </h1>
        </div>
      </div>

      {/* ================= 2. WARM IVORY CONTENT SHEET ================= */}
      <div className="relative z-10 pt-5 px-4 sm:px-6 min-h-[60vh]">
        <div className="max-w-3xl mx-auto space-y-4">
          {/* 3 Borderless Stat Tiles */}
          <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
            <div className="p-3.5 rounded-2xl bg-white shadow-[0_6px_20px_rgba(13,19,33,0.05)]">
              <span className="text-[10px] font-semibold text-[#9A742B] block">ใช้คะแนนแลก</span>
              <span className="text-sm sm:text-base font-extrabold text-[#161C2C] tabular-nums mt-0.5 block">
                {isSponsor ? 'ฟรี' : `${privilege.points_required.toLocaleString()} Pts`}
              </span>
            </div>
            <div className="p-3.5 rounded-2xl bg-white shadow-[0_6px_20px_rgba(13,19,33,0.05)]">
              <span className="text-[10px] font-semibold text-slate-500 block">คะแนนของคุณ</span>
              <span className="text-sm sm:text-base font-extrabold text-[#161C2C] tabular-nums mt-0.5 block">
                {pointsLoading ? '…' : userPoints.toLocaleString()} Pts
              </span>
            </div>
            <div className="p-3.5 rounded-2xl bg-white shadow-[0_6px_20px_rgba(13,19,33,0.05)]">
              <span className="text-[10px] font-semibold text-slate-500 block">วันหมดอายุ</span>
              <span className="text-xs sm:text-sm font-extrabold text-[#161C2C] flex items-center gap-1 mt-0.5 truncate">
                <Clock className="w-3 h-3 text-[#B18A3B] shrink-0" />
                <span className="truncate">{privilege.expiry_date}</span>
              </span>
            </div>
          </div>

          {/* Provider Profile Card (if privilege was offered by a YFTI member) */}
          {privilege.provider && (
            <Link
              href={`/directory/${privilege.provider.member_id}`}
              className="flex items-center justify-between gap-3 p-4 rounded-[22px] bg-white shadow-[0_6px_20px_rgba(13,19,33,0.05)] border border-[#EFE2C2] hover:border-[#C59B38] transition group"
            >
              <div className="flex items-center gap-3 min-w-0">
                <img
                  src={
                    privilege.provider.picture_url ||
                    `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(
                      privilege.provider.display_name
                    )}`
                  }
                  alt={privilege.provider.display_name}
                  className="w-12 h-12 rounded-full object-cover ring-2 ring-[#DFC27D]/70 shrink-0 bg-slate-100"
                />
                <div className="min-w-0 space-y-0.5">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#9A742B] block">
                    มอบสิทธิพิเศษโดยสมาชิก
                  </span>
                  <p className="text-sm font-extrabold text-[#161C2C] truncate group-hover:text-[#9A742B] transition-colors">
                    {privilege.provider.display_name}
                  </p>
                  {(privilege.provider.position || privilege.provider.company_name) && (
                    <p className="text-[11px] text-slate-500 truncate">
                      {[privilege.provider.position, privilege.provider.company_name]
                        .filter(Boolean)
                        .join(' • ')}
                    </p>
                  )}
                </div>
              </div>
              <span className="inline-flex items-center gap-0.5 text-[11px] font-bold text-[#9A742B] shrink-0">
                <span>ดูโปรไฟล์</span>
                <ChevronRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
              </span>
            </Link>
          )}

          {/* Borderless Main Content Card */}
          <div className="bg-white rounded-[24px] p-5 sm:p-7 shadow-[0_6px_24px_rgba(13,19,33,0.055)] space-y-5">
            {/* Description */}
            <div className="space-y-1.5">
              <h2 className="text-sm font-extrabold text-[#161C2C]">รายละเอียดสิทธิพิเศษ</h2>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                {privilege.description}
              </p>
            </div>

            {/* Conditions */}
            <div className="space-y-2 pt-4 border-t border-[#F1ECE2]">
              <h2 className="text-sm font-extrabold text-[#161C2C]">เงื่อนไขการใช้สิทธิ์</h2>
              <ul className="space-y-1.5 text-xs sm:text-sm text-slate-600">
                {privilege.conditions.map((cond, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <span className="text-[#B18A3B] font-bold">•</span>
                    <span>{cond}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* How to use */}
            <div className="space-y-2 pt-4 border-t border-[#F1ECE2]">
              <h2 className="text-sm font-extrabold text-[#161C2C]">วิธีการใช้สิทธิ์</h2>
              <ol className="space-y-1.5 text-xs sm:text-sm text-slate-600 list-decimal list-inside">
                {privilege.how_to_use.map((step, idx) => (
                  <li key={idx}>{step}</li>
                ))}
              </ol>
            </div>

            {errorMsg && (
              <div className="p-3.5 rounded-2xl bg-rose-50 text-rose-700 text-xs font-bold flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            {/* Redeem CTA */}
            <div className="pt-2">
              {!isMember ? (
                <Link
                  href="/register"
                  className="block w-full py-3.5 rounded-full bg-[#0D1321] hover:bg-[#18223A] text-white text-center text-sm font-bold transition shadow-md"
                >
                  สมัครสมาชิกเพื่อแลกสิทธิพิเศษ
                </Link>
              ) : (
                <div className="space-y-2.5">
                  {savedRedemption && (
                    <button
                      type="button"
                      onClick={() => setActivePrivilege(savedRedemption)}
                      className="w-full py-3 rounded-full bg-[#0D1321] hover:bg-[#18223A] text-white text-xs sm:text-sm font-bold transition flex items-center justify-center gap-2"
                    >
                      <QrCode className="w-4 h-4 text-[#ECD28E]" />
                      <span>ดูรหัสที่แลกไว้แล้ว (QR / Barcode)</span>
                    </button>
                  )}
                  {isSponsor ? (
                    !savedRedemption && (
                      <button
                        type="button"
                        onClick={handleRedeem}
                        disabled={submitting}
                        className="w-full py-3.5 rounded-full text-sm font-bold transition luxury-gold-btn disabled:opacity-60"
                      >
                        {submitting ? 'กำลังรับสิทธิ์…' : 'รับสิทธิ์ฟรี'}{' '}
                        <span className="text-[11px] font-bold opacity-75">(ไม่ใช้คะแนน)</span>
                      </button>
                    )
                  ) : (
                    <button
                      type="button"
                      onClick={handleRedeem}
                      disabled={!canAfford || submitting || pointsLoading}
                      className={`w-full py-3.5 rounded-full text-sm font-bold transition ${
                        canAfford
                          ? 'luxury-gold-btn disabled:opacity-60'
                          : 'bg-[#E6E0D4] text-slate-500 cursor-not-allowed'
                      }`}
                    >
                      {pointsLoading
                        ? 'กำลังโหลดคะแนน…'
                        : submitting
                          ? 'กำลังแลกสิทธิ์…'
                          : canAfford
                            ? `แลก ${privilege.points_required.toLocaleString()} Points ทันที`
                            : `คะแนนสะสมไม่พอ (ขาดอีก ${(privilege.points_required - userPoints).toLocaleString()} Pts)`}
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Active Privilege Modal (QR + 1D Barcode + Code) */}
      <ActivePrivilegeModal
        data={activePrivilege}
        onClose={() => setActivePrivilege(null)}
      />
    </div>
  );
}
