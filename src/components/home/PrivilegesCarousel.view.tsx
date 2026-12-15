import React from 'react';
import Link from 'next/link';
import { ArrowRight, Coins, Sparkles } from 'lucide-react';
import { PrivilegeCategory, PrivilegeItem } from '@/types';

export interface PrivilegesCarouselViewProps {
  filters: { label: string; value: PrivilegeCategory }[];
  selectedCategory: PrivilegeCategory;
  onSelectCategory: (category: PrivilegeCategory) => void;
  privileges: PrivilegeItem[];
  scrollRef: React.RefObject<HTMLDivElement>;
  activeIndex: number;
  onScroll: () => void;
}

export function PrivilegesCarouselView({
  filters,
  selectedCategory,
  onSelectCategory,
  privileges,
  scrollRef,
  activeIndex,
  onScroll,
}: PrivilegesCarouselViewProps) {
  return (
    <section
      data-ui-id="home-privileges-carousel"
      className="max-w-4xl mx-auto px-4 sm:px-6 pt-6 space-y-3.5"
    >
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-base sm:text-lg font-extrabold text-[#161C2C] flex items-center gap-1.5">
          <span>สิทธิพิเศษสำหรับคุณ</span>
          <Sparkles className="w-4 h-4 text-[#B18A3B]" />
        </h2>
        <Link
          href="/privileges"
          className="text-xs font-bold text-[#9A742B] hover:text-[#161C2C] inline-flex items-center gap-1 transition"
        >
          <span>ดูทั้งหมด</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      {/* Category Filter Pills */}
      <div className="flex gap-2 overflow-x-auto pb-1 no-scrollbar">
        {filters.map((cat) => {
          const isActive = selectedCategory === cat.value;
          return (
            <button
              key={cat.value}
              type="button"
              onClick={() => onSelectCategory(cat.value)}
              className={`px-4 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition shrink-0 border ${
                isActive
                  ? 'bg-white text-[#9A742B] border-[#C5A059] shadow-[0_2px_10px_rgba(197,160,89,0.18)]'
                  : 'bg-white text-[#161C2C] border-transparent shadow-[0_2px_8px_rgba(13,19,33,0.04)] hover:border-[#C5A059]/60'
              }`}
            >
              {cat.label}
            </button>
          );
        })}
      </div>

      {/* Horizontal Full-Bleed Overlay Offer Cards */}
      <div
        ref={scrollRef}
        onScroll={onScroll}
        className="flex gap-3.5 overflow-x-auto pt-1 pb-4 -mb-2 snap-x no-scrollbar -mr-4 pr-4 sm:mr-0 sm:pr-0"
      >
        {privileges.map((priv) => (
          <Link
            key={priv.id}
            href={`/privileges/${priv.id}`}
            className="relative w-[268px] sm:w-[290px] h-[252px] sm:h-[268px] snap-start rounded-[24px] overflow-hidden bg-[#0D1321] shadow-[0_8px_22px_rgba(13,19,33,0.12)] transition shrink-0 group block"
          >
            <img
              src={priv.image_url}
              alt={priv.title}
              loading="lazy"
              className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#090E1A]/95 via-[#090E1A]/45 to-[#090E1A]/20" />

            <div className="relative z-10 h-full p-4 flex flex-col justify-between text-white">
              <div className="flex items-center justify-between gap-2">
                <span className="px-2.5 py-1 rounded-full bg-[#0D1321]/75 backdrop-blur-md text-[10px] font-bold text-[#ECD28E] uppercase tracking-wide">
                  {priv.category}
                </span>
                <span className="px-2.5 py-1 rounded-full bg-[#0D1321]/70 backdrop-blur-md border border-[#DFC27D]/40 text-[#F5E6BE] text-[10px] font-extrabold">
                  {priv.discount_label}
                </span>
              </div>

              <div className="space-y-3">
                <div className="space-y-0.5">
                  <p className="text-base font-extrabold text-white truncate drop-shadow-sm">
                    {priv.merchant}
                  </p>
                  <p className="text-xs text-slate-200/90 line-clamp-1 leading-snug">
                    {priv.title}
                  </p>
                </div>

                <div className="flex items-center justify-between pt-2.5 border-t border-white/15">
                  <span className="inline-flex items-center gap-1.5 text-sm font-extrabold text-white tabular-nums">
                    <Coins className="w-4 h-4 text-[#DFC27D]" />
                    {priv.points_required}
                  </span>
                  <span className="px-4 py-1.5 rounded-xl luxury-gold-btn !text-[#12192B] text-xs font-extrabold">
                    รับสิทธิ์
                  </span>
                </div>
              </div>
            </div>
          </Link>
        ))}
      </div>

      {privileges.length > 1 && (
        <div className="flex items-center justify-center gap-1.5 pt-0.5">
          {privileges.map((priv, idx) => (
            <span
              key={priv.id}
              className={`h-1 rounded-full transition-all ${
                idx === activeIndex ? 'w-5 bg-[#B18A3B]' : 'w-1.5 bg-[#D8D1C5]'
              }`}
            />
          ))}
        </div>
      )}
    </section>
  );
}
