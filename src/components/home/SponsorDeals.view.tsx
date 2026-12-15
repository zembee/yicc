'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, ChevronRight } from 'lucide-react';
import {
  SPONSOR_DEALS,
  SponsorDeal,
  claimSponsorDeal,
  readClaimedSponsorIds,
} from '@/components/privileges/sponsorCatalog';

export interface SponsorDealsViewProps {
  deals?: SponsorDeal[];
  showSeeAll?: boolean;
}

export function SponsorDealsView({
  deals = SPONSOR_DEALS.slice(0, 2),
  showSeeAll = true,
}: SponsorDealsViewProps) {
  const [claimedIds, setClaimedIds] = useState<string[]>([]);

  useEffect(() => {
    setClaimedIds(readClaimedSponsorIds());
  }, []);

  const handleClaim = (deal: SponsorDeal) => {
    claimSponsorDeal(deal);
    setClaimedIds(readClaimedSponsorIds());
  };

  return (
    <section
      data-ui-id="home-sponsor-deals"
      className="max-w-4xl mx-auto px-4 sm:px-6 pt-6 space-y-3.5"
    >
      <h2 className="text-base sm:text-lg font-extrabold text-[#161C2C] tracking-wide">
        SPONSOR
      </h2>

      <div className="grid gap-3.5 sm:grid-cols-2">
        {deals.map((sp) => {
          const isClaimed = claimedIds.includes(sp.id);
          return (
            <article
              key={sp.id}
              className="relative overflow-hidden rounded-[26px] border border-[#2A3042] bg-[#161C2C] shadow-[0_12px_28px_rgba(13,19,33,0.16)]"
            >
              <img
                src={sp.image}
                alt={sp.title}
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
                    {sp.headline}
                  </p>
                  <h3 className="text-sm font-extrabold text-white leading-snug">
                    {sp.title}
                  </h3>
                  <p className="text-[11px] text-slate-300/90">{sp.desc}</p>
                </div>

                <div className="flex items-center justify-between gap-3 pt-1">
                  <Link
                    href={`/sponsors/${sp.brandId}`}
                    className="inline-flex items-center gap-2 text-xs text-slate-300 hover:text-white transition"
                  >
                    <span>โดย</span>
                    <span className="px-3 py-1.5 rounded-lg bg-white inline-flex items-center">
                      <img
                        src={sp.logo}
                        alt={sp.sponsor}
                        className="h-5 w-auto object-contain"
                      />
                    </span>
                  </Link>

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
                      onClick={() => handleClaim(sp)}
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

      {showSeeAll && (
        <Link
          href="/privileges"
          className="flex items-center justify-center gap-1 pt-1 text-xs font-bold text-[#9A742B] hover:text-[#161C2C] transition"
        >
          <span>ดูทั้งหมด</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      )}
    </section>
  );
}
