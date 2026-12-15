'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ArrowLeft, ChevronRight } from 'lucide-react';
import {
  SPONSOR_BRANDS,
  SPONSOR_DEALS,
  SponsorDeal,
  claimSponsorDeal,
  readClaimedSponsorIds,
} from '@/components/privileges/sponsorCatalog';

export default function SponsorDetailPage() {
  const params = useParams();
  const id = String(params?.id || '');
  const brand = SPONSOR_BRANDS.find((b) => b.id === id);
  const deals = brand ? SPONSOR_DEALS.filter((d) => d.brandId === brand.id) : [];

  const [claimedIds, setClaimedIds] = useState<string[]>([]);

  useEffect(() => {
    setClaimedIds(readClaimedSponsorIds());
  }, []);

  const handleClaim = (deal: SponsorDeal) => {
    claimSponsorDeal(deal);
    setClaimedIds(readClaimedSponsorIds());
  };

  if (!brand) {
    return (
      <div className="w-full bg-[#F6F4EF] text-[#161C2C] pb-8">
        <header
          data-ui-id="sponsor-header"
          className="sticky top-0 md:top-24 z-30 luxury-stage text-white pt-5 pb-6 px-4 sm:px-6 rounded-b-[32px] shadow-[0_14px_34px_rgba(9,13,24,0.28)]"
        >
          <div className="max-w-4xl mx-auto flex items-center gap-3">
            <Link
              href="/privileges"
              aria-label="กลับหน้าสิทธิพิเศษ"
              className="w-9 h-9 rounded-full bg-white/[0.08] hover:bg-white/15 border border-white/15 flex items-center justify-center shrink-0 transition"
            >
              <ArrowLeft className="w-4 h-4 text-white" />
            </Link>
            <h1 className="text-xl font-extrabold">ไม่พบสปอนเซอร์นี้</h1>
          </div>
        </header>
      </div>
    );
  }

  return (
    <div className="w-full bg-[#F6F4EF] text-[#161C2C] pb-6">
      {/* ================= 1. SPONSOR HEADER ================= */}
      <header
        data-ui-id="sponsor-header"
        className="sticky top-0 md:top-24 z-30 luxury-stage text-white pt-5 pb-6 px-4 sm:px-6 rounded-b-[32px] shadow-[0_14px_34px_rgba(9,13,24,0.28)] overflow-hidden"
      >
        <div className="max-w-4xl mx-auto space-y-5">
          <div className="flex items-center gap-2.5">
            <Link
              href="/privileges"
              aria-label="กลับหน้าสิทธิพิเศษ"
              className="w-9 h-9 rounded-full bg-white/[0.08] hover:bg-white/15 border border-white/15 flex items-center justify-center shrink-0 transition"
            >
              <ArrowLeft className="w-4 h-4 text-white" />
            </Link>
            <p className="text-[10px] font-extrabold tracking-[0.3em] text-[#ECD28E]">
              SPONSOR
            </p>
          </div>

          <div className="flex items-center gap-4">
            <span className="w-20 h-20 rounded-[24px] bg-white flex items-center justify-center shrink-0 shadow-[0_10px_26px_rgba(0,0,0,0.3)] ring-1 ring-[#C5A059]/40">
              <img
                src={brand.mark || brand.logo}
                alt={brand.name}
                className="w-12 h-12 object-contain"
              />
            </span>
            <div className="min-w-0">
              <h1 className="text-2xl font-extrabold leading-tight">{brand.name}</h1>
              <p className="text-xs text-[#ECD28E] font-bold mt-0.5">{brand.category}</p>
              <p className="text-[11px] text-slate-300 mt-1.5 leading-relaxed">
                {brand.about}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 rounded-[18px] bg-white/[0.06] border border-white/10 px-4 py-3">
            <img
              src="/images/icons/privileges.webp?v=2"
              alt=""
              aria-hidden="true"
              className="w-8 h-8 object-contain"
            />
            <p className="text-xs text-slate-300 flex-1">
              สิทธิพิเศษสำหรับสมาชิก YFTI ELITE 11{' '}
              <b className="text-white">รับได้ฟรี ไม่ใช้คะแนน</b>
            </p>
            <span className="text-lg font-extrabold text-[#ECD28E] tabular-nums">
              {deals.length}
            </span>
          </div>
        </div>
      </header>

      {/* ================= 2. SPONSOR DEALS ================= */}
      <main data-ui-id="sponsor-deals" className="max-w-4xl mx-auto px-4 sm:px-6 pt-5 space-y-3.5">
        <h2 className="text-sm sm:text-base font-extrabold text-[#161C2C]">
          สิทธิพิเศษจาก {brand.name} ({deals.length})
        </h2>

        {deals.length === 0 ? (
          <p className="text-center text-xs text-slate-400 py-10 bg-white rounded-[22px]">
            ยังไม่มีสิทธิพิเศษจากสปอนเซอร์นี้
          </p>
        ) : (
          <div className="grid gap-3.5 sm:grid-cols-2">
            {deals.map((d) => {
              const isClaimed = claimedIds.includes(d.id);
              return (
                <article
                  key={d.id}
                  className="relative overflow-hidden rounded-[26px] border border-[#2A3042] bg-[#161C2C] shadow-[0_12px_28px_rgba(13,19,33,0.16)]"
                >
                  <img
                    src={d.image}
                    alt={d.title}
                    loading="lazy"
                    className="absolute inset-y-0 right-0 w-[62%] h-full object-cover"
                    style={{
                      WebkitMaskImage: 'linear-gradient(90deg, transparent 0%, #000 55%)',
                      maskImage: 'linear-gradient(90deg, transparent 0%, #000 55%)',
                    }}
                  />
                  <div className="absolute inset-0 bg-gradient-to-r from-[#161C2C] via-[#161C2C]/70 to-[#161C2C]/10" />

                  <div className="relative z-10 p-4 sm:p-5 space-y-3">
                    <span className="inline-block px-3 py-1 rounded-full border border-[#C5A059]/45 text-[10px] font-extrabold tracking-[0.2em] text-[#ECD28E]">
                      SPONSOR
                    </span>
                    <div className="max-w-[64%] space-y-0.5">
                      <p className="text-2xl font-extrabold text-[#E3C47E] leading-tight">
                        {d.headline}
                      </p>
                      <h3 className="text-sm font-extrabold text-white leading-snug">
                        {d.title}
                      </h3>
                      <p className="text-[11px] text-slate-300/90">{d.desc}</p>
                    </div>

                    <div className="flex items-center justify-between gap-3 pt-1">
                      <span className="inline-flex items-center gap-2 text-xs text-slate-300">
                        <span>โดย</span>
                        <span className="px-3 py-1.5 rounded-lg bg-white inline-flex items-center">
                          <img
                            src={d.logo}
                            alt={d.sponsor}
                            className="h-5 w-auto object-contain"
                          />
                        </span>
                      </span>

                      {isClaimed ? (
                        <Link
                          href="/privileges?tab=history"
                          className="px-4 py-2 rounded-2xl bg-[#0D1321]/80 border border-[#DFC27D]/50 text-[#F5E6BE] text-xs font-extrabold inline-flex items-center gap-1 shrink-0 transition hover:bg-[#0D1321]"
                        >
                          <span>ดูคูปอง</span>
                          <ChevronRight className="w-4 h-4" />
                        </Link>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleClaim(d)}
                          className="px-4 py-2 rounded-2xl luxury-gold-btn !text-[#12192B] text-xs font-extrabold inline-flex items-center gap-1 shrink-0 transition"
                        >
                          <span>รับสิทธิ์</span>
                          <ChevronRight className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}
