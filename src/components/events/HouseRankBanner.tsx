'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { ChevronRight, Crown, X } from 'lucide-react';
import { mockHouses } from '@/lib/mockData';
import { useHouses } from '@/hooks/useServerData';
import { House } from '@/types';

function Trophy3DIcon() {
  return (
    <svg viewBox="0 0 40 40" fill="none" aria-hidden="true" className="w-9 h-9 shrink-0">
      <path
        d="M11 10H7.5C6.7 10 6 10.7 6 11.5V13.5C6 16.8 8.5 19.5 11.8 19.9M29 10H32.5C33.3 10 34 10.7 34 11.5V13.5C34 16.8 31.5 19.5 28.2 19.9"
        stroke="#C5A059"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <path
        d="M11 8H29V16.5C29 21.5 25 25.5 20 25.5C15 25.5 11 21.5 11 16.5V8Z"
        fill="url(#trophyCupGrad)"
      />
      <path d="M20 12.2L21.1 14.5L23.6 14.8L21.8 16.6L22.2 19.1L20 17.9L17.8 19.1L18.2 16.6L16.4 14.8L18.9 14.5L20 12.2Z" fill="#FFF8E0" />
      <rect x="18" y="25" width="4" height="5" fill="#B68D40" />
      <rect x="13" y="30" width="14" height="4" rx="1.5" fill="#334155" />
      <defs>
        <linearGradient id="trophyCupGrad" x1="11" y1="8" x2="29" y2="25.5" gradientUnits="userSpaceOnUse">
          <stop stopColor="#F5E6BE" />
          <stop offset="0.5" stopColor="#D5B36A" />
          <stop offset="1" stopColor="#9A742B" />
        </linearGradient>
      </defs>
    </svg>
  );
}

function Podium3DIcon() {
  return (
    <svg viewBox="0 0 40 40" fill="none" aria-hidden="true" className="w-8 h-8 shrink-0">
      <path d="M20 6L21.2 8.5L24 8.9L22 10.8L22.5 13.5L20 12.2L17.5 13.5L18 10.8L16 8.9L18.8 8.5L20 6Z" fill="#ECD28E" />
      <rect x="15" y="16" width="10" height="17" rx="2" fill="url(#podGold)" />
      <rect x="6" y="21" width="9" height="12" rx="2" fill="#475569" />
      <rect x="25" y="23" width="9" height="10" rx="2" fill="#785A32" />
      <text x="20" y="26.5" textAnchor="middle" fill="#12192B" fontSize="8" fontWeight="800">
        1
      </text>
      <text x="10.5" y="29" textAnchor="middle" fill="#E2E8F0" fontSize="7" fontWeight="700">
        2
      </text>
      <text x="29.5" y="30" textAnchor="middle" fill="#F5E6BE" fontSize="7" fontWeight="700">
        3
      </text>
      <defs>
        <linearGradient id="podGold" x1="15" y1="16" x2="25" y2="33" gradientUnits="userSpaceOnUse">
          <stop stopColor="#ECD28E" />
          <stop offset="1" stopColor="#B68D40" />
        </linearGradient>
      </defs>
    </svg>
  );
}

/**
 * House score + group rank banner with the slide-up leaderboard.
 * Shared by the classes (/events/classes) and activities (/events) pages.
 */
export function HouseRankBanner({ houseId }: { houseId?: string | null }) {
  const { houses } = useHouses();
  const [open, setOpen] = useState(false);

  const sortedHouses = useMemo(
    () => [...houses].sort((a, b) => b.total_points - a.total_points),
    [houses]
  );

  const normalizedHouseId = (houseId || 'the_sun').replace(/-/g, '_');
  const myHouseIndex = sortedHouses.findIndex(
    (h) => h.id.toLowerCase() === normalizedHouseId.toLowerCase()
  );
  const fallbackHouse = mockHouses.find(
    (h) => h.id.toLowerCase() === normalizedHouseId.toLowerCase()
  );
  const myHouse: House =
    (myHouseIndex >= 0 ? sortedHouses[myHouseIndex] : sortedHouses[0]) ?? {
      id: normalizedHouseId,
      name: fallbackHouse?.name || 'YFTI 11',
      color_hex: fallbackHouse?.color_hex || '#C5A059',
      total_points: 0,
    };
  const myHouseRank = myHouseIndex >= 0 ? myHouseIndex + 1 : 1;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="w-full text-left rounded-[20px] bg-gradient-to-r from-[#26211B]/90 via-[#1D1D26]/90 to-[#181E2E]/90 hover:brightness-110 border border-[#C5A059]/35 px-4 py-3 flex items-center justify-between gap-3 transition"
      >
        <div className="flex items-center gap-2.5 min-w-0 flex-1">
          <Trophy3DIcon />
          <div className="min-w-0">
            <p className="text-[11px] text-slate-300 truncate">คะแนนดาว {myHouse.name}</p>
            <p className="text-base sm:text-lg font-extrabold text-white tabular-nums leading-tight mt-0.5">
              {myHouse.total_points.toLocaleString()}{' '}
              <span className="text-xs font-bold text-[#ECD28E]">Pts</span>
            </p>
          </div>
        </div>

        <div className="h-9 w-px bg-white/12 shrink-0" />

        <div className="flex items-center gap-2.5 shrink-0">
          <Podium3DIcon />
          <div>
            <p className="text-[11px] text-slate-300">อันดับกลุ่ม</p>
            <p className="text-base sm:text-lg font-extrabold text-white tabular-nums leading-tight mt-0.5">
              {myHouseRank}
            </p>
          </div>
          <ChevronRight className="w-4 h-4 text-[#ECD28E]" />
        </div>
      </button>

      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="อันดับคะแนนกลุ่มดาว"
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#080C18]/75 backdrop-blur-sm p-0 sm:p-4 animate-in fade-in duration-200"
          onClick={() => setOpen(false)}
        >
          <div
            className="w-full max-w-md luxury-stage text-white rounded-t-[28px] sm:rounded-[28px] border border-[#C5A059]/30 p-5 pb-[max(1.5rem,calc(env(safe-area-inset-bottom,0px)+1rem))] sm:p-6 max-h-[88vh] overflow-y-auto space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Crown className="w-4 h-4 text-[#ECD28E]" />
                <h3 className="text-base font-extrabold text-white">อันดับคะแนนกลุ่มดาว</h3>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="ปิดหน้าต่าง"
                className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="divide-y divide-white/10">
              {sortedHouses.map((h, idx) => {
                const rank = idx + 1;
                const isMine = h.id.toLowerCase() === myHouse.id.toLowerCase();
                return (
                  <Link
                    key={h.id}
                    href={`/directory?house=${encodeURIComponent(h.name)}`}
                    onClick={() => setOpen(false)}
                    className={`py-2.5 px-3 rounded-xl flex items-center justify-between gap-3 transition ${
                      isMine ? 'bg-[#C5A059]/18' : 'hover:bg-white/[0.06]'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className={`w-5 text-xs font-extrabold tabular-nums text-center ${
                          rank <= 3 ? 'text-[#ECD28E]' : 'text-slate-400'
                        }`}
                      >
                        #{rank}
                      </span>
                      <img
                        src={`/images/planets/${h.id}.webp?v=2`}
                        alt={h.name}
                        className="w-8 h-8 object-contain shrink-0"
                      />
                      <span className="text-xs sm:text-sm font-bold text-white truncate">
                        {h.name}
                      </span>
                      {isMine && (
                        <span className="px-2 py-0.5 rounded-full bg-[#ECD28E]/20 text-[#ECD28E] text-[9px] font-bold">
                          ดาวของคุณ
                        </span>
                      )}
                    </div>
                    <span className="text-xs sm:text-sm font-extrabold text-[#ECD28E] tabular-nums shrink-0">
                      {h.total_points.toLocaleString()} Pts
                    </span>
                  </Link>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
