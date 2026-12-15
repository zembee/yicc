import React from 'react';
import Link from 'next/link';
import {
  BadgeCheck,
  Bell,
  ChevronRight,
  LogIn,
  Search,
  ShieldCheck,
  Ticket,
} from 'lucide-react';
import { MemberCard } from '@/components/profile/MemberCard';
import { UserProfile } from '@/types';

export interface HeroStageViewProps {
  activeProfile: UserProfile | null;
  isAdmin: boolean;
  unreadCount: number;
  displayHouseName: string;
  memberCode: string;
  tier: string;
  points: number;
  isCardFlipped: boolean;
  onToggleFlip: () => void;
  onOpenSearch: () => void;
  onOpenLogin: () => void;
}

export function HeroStageView({
  activeProfile,
  isAdmin,
  unreadCount,
  displayHouseName,
  memberCode,
  tier,
  points,
  isCardFlipped,
  onToggleFlip,
  onOpenSearch,
  onOpenLogin,
}: HeroStageViewProps) {
  return (
    <section
      data-ui-id="home-hero-stage"
      className="relative overflow-hidden luxury-stage text-white pt-4 pb-6 px-4 sm:px-6 rounded-b-[32px] shadow-[0_14px_34px_rgba(9,13,24,0.28)]"
    >
      <div className="relative z-10 max-w-4xl mx-auto space-y-4">
        {/* Top Utility Row */}
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#ECD28E]/90">
                YOUNG FTI ELITE 11
              </span>
              <BadgeCheck className="w-3.5 h-3.5 text-[#ECD28E] shrink-0" />
            </div>
            <h1 className="text-base sm:text-lg font-extrabold text-white truncate leading-snug">
              {activeProfile
                ? `สวัสดี, ${activeProfile.display_name.split(' ')[0]}`
                : 'Member Connect Hub'}
            </h1>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onOpenSearch}
              aria-label="ค้นหาทั้งหมด"
              className="w-10 h-10 rounded-full bg-white/[0.08] hover:bg-white/15 border border-white/15 backdrop-blur-sm flex items-center justify-center transition"
            >
              <Search className="w-[18px] h-[18px] text-white" />
            </button>

            {isAdmin && (
              <Link
                href="/admin"
                aria-label="แดชบอร์ดแอดมิน"
                className="md:hidden w-10 h-10 rounded-full bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/50 backdrop-blur-sm flex items-center justify-center text-emerald-400 transition"
              >
                <ShieldCheck className="w-[18px] h-[18px]" />
              </Link>
            )}

            <Link
              href="/notifications"
              aria-label="การแจ้งเตือน"
              className="relative w-10 h-10 rounded-full bg-white/[0.08] hover:bg-white/15 border border-white/15 backdrop-blur-sm flex items-center justify-center transition"
            >
              <Bell className="w-[18px] h-[18px] text-white" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[17px] h-[17px] px-1 rounded-full bg-[#FB7170] text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                  {unreadCount}
                </span>
              )}
            </Link>
          </div>
        </div>

        {/* Single Slim VIP Member Card */}
        <div className="pt-0.5">
          {activeProfile ? (
            <MemberCard
              profile={activeProfile}
              houseName={displayHouseName}
              memberCode={memberCode}
              tier={tier}
              isFlipped={isCardFlipped}
              onToggleFlip={onToggleFlip}
              showFlipButton={false}
            />
          ) : (
            <div className="mx-auto w-full max-w-xl rounded-[22px] p-5 sm:p-6 border border-[#C5A059]/35 bg-gradient-to-br from-[#0E1424] via-[#172038] to-[#1E2A46] shadow-[0_14px_34px_rgba(0,0,0,0.28)] space-y-4">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-white p-1.5 flex items-center justify-center shrink-0">
                    <img
                      src="/YFTI-11-Logo.jpg"
                      alt="Young FTI ELITE 11"
                      className="w-full h-full object-contain"
                    />
                  </div>
                  <div>
                    <p className="text-sm font-extrabold tracking-tight text-white">
                      YOUNG FTI <span className="font-light text-[#ECD28E]">ELITE 11</span>
                    </p>
                    <p className="text-[11px] text-slate-300">Executive Member Pass</p>
                  </div>
                </div>
                <span className="px-2.5 py-1 rounded-full bg-white/10 border border-[#DFC27D]/30 text-[10px] font-bold text-[#ECD28E]">
                  MEMBER PASS
                </span>
              </div>

              <p className="text-xs sm:text-sm text-slate-200 leading-relaxed">
                เข้าสู่ระบบสมาชิกเพื่อเปิดใช้งานบัตรดิจิทัล QR Code รับสิทธิพิเศษ และเชื่อมต่อเครือข่ายธุรกิจรุ่นที่ 11
              </p>

              <button
                type="button"
                onClick={onOpenLogin}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl luxury-gold-btn !text-[#12192B] text-xs sm:text-sm font-extrabold transition"
              >
                <LogIn className="w-4 h-4" />
                <span>เข้าสู่ระบบสมาชิก</span>
              </button>
            </div>
          )}
        </div>

        {/* Integrated Points & Coupon Bar Inside Obsidian Stage */}
        <div className="max-w-xl mx-auto pt-0.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src="/images/icons/points.webp?v=2"
              alt=""
              aria-hidden="true"
              className="w-11 h-11 object-contain shrink-0 drop-shadow-[0_4px_10px_rgba(0,0,0,0.35)]"
            />
            <div className="min-w-0">
              <p className="text-[11px] text-slate-300 font-medium leading-none">
                คะแนนสะสมของคุณ
              </p>
              <div className="flex items-baseline gap-1 mt-1">
                <span className="text-lg sm:text-xl font-extrabold text-white tabular-nums leading-none">
                  {points.toLocaleString()}
                </span>
                <span className="text-xs font-bold text-[#ECD28E]">Pts</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Link
              href="/privileges?tab=history"
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-white/[0.06] hover:bg-white/15 border border-white/20 text-xs font-bold text-white transition"
            >
              <Ticket className="w-4 h-4 text-white" />
              <span>คูปอง</span>
            </Link>
            <Link
              href="/privileges"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl luxury-gold-btn !text-[#12192B] text-xs font-extrabold transition"
            >
              <span>แลกสิทธิ์</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
