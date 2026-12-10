import React from 'react';
import Link from 'next/link';
import { ChevronRight } from 'lucide-react';

function RealEstateGlyph() {
  return (
    <svg viewBox="0 0 40 40" fill="none" aria-hidden="true" className="w-7 h-7">
      <path d="M20 7L6 18.5H10.5V32H29.5V18.5H34L20 7Z" fill="#12192B" />
      <path d="M20 7L6 18.5H11L20 11L29 18.5H34L20 7Z" fill="#C5A059" />
      <rect x="17" y="22" width="6" height="10" rx="1.5" fill="#DFC27D" />
      <rect x="12.5" y="18" width="3.5" height="3.5" rx="0.8" fill="#ECD28E" />
      <rect x="24" y="18" width="3.5" height="3.5" rx="0.8" fill="#ECD28E" />
    </svg>
  );
}

function FoodGlyph() {
  return (
    <svg viewBox="0 0 40 40" fill="none" aria-hidden="true" className="w-7 h-7">
      <path
        d="M15 9C15 11 13.5 12 13.5 14M20 8C20 10 18.5 11 18.5 13M25 9C25 11 23.5 12 23.5 14"
        stroke="#C5A059"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path d="M8 18.5H32C32 25.4 26.6 30.5 20 30.5C13.4 30.5 8 25.4 8 18.5Z" fill="#12192B" />
      <rect x="7" y="17" width="26" height="2.5" rx="1.25" fill="#DFC27D" />
      <rect x="14" y="30" width="12" height="2.5" rx="1.25" fill="#C5A059" />
    </svg>
  );
}

function HealthGlyph() {
  return (
    <svg viewBox="0 0 40 40" fill="none" aria-hidden="true" className="w-7 h-7">
      <rect x="8" y="8" width="24" height="24" rx="6" fill="#12192B" />
      <path
        d="M18 13.5H22V18H26.5V22H22V26.5H18V22H13.5V18H18V13.5Z"
        fill="url(#healthCrossGrad)"
      />
      <defs>
        <linearGradient id="healthCrossGrad" x1="13.5" y1="13.5" x2="26.5" y2="26.5" gradientUnits="userSpaceOnUse">
          <stop stopColor="#ECD28E" />
          <stop offset="1" stopColor="#BA9243" />
        </linearGradient>
      </defs>
    </svg>
  );
}

const Y_CONNECT_CATEGORIES: {
  name: string;
  href: string;
  iconSrc?: string;
  customIcon?: React.ReactNode;
}[] = [
  { name: 'เทคโนโลยี', href: '/directory?industry=technology', iconSrc: '/images/icons/tech.webp?v=2' },
  { name: 'บริการ', href: '/directory?industry=services', iconSrc: '/images/icons/services.webp?v=2' },
  { name: 'อุตสาหกรรม', href: '/directory?industry=industrial_goods', iconSrc: '/images/icons/industrial.webp?v=2' },
  { name: 'ก่อสร้าง', href: '/directory?industry=real_estate_and_construction', iconSrc: '/images/icons/construction.webp?v=2' },
  { name: 'การเงิน', href: '/directory?industry=financial_and_investment', iconSrc: '/images/icons/finance.webp?v=2' },
  { name: 'อสังหาฯ', href: '/directory?category=real_estate_development', customIcon: <RealEstateGlyph /> },
  { name: 'อาหาร', href: '/directory?industry=agriculture_and_food_industrial', customIcon: <FoodGlyph /> },
  { name: 'สุขภาพ', href: '/directory?category=medicine', customIcon: <HealthGlyph /> },
];

export function YConnectBandView() {
  return (
    <section
      data-ui-id="home-yconnect-band"
      className="mt-7 luxury-stage text-white py-7 border-y border-[#C5A059]/20"
    >
      <div className="max-w-4xl mx-auto px-4 sm:px-6 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-base sm:text-lg font-extrabold tracking-wide text-white">
              Y CONNECT
            </h2>
            <p className="text-xs text-slate-300 mt-0.5">
              ค้นหาเครือข่ายตามหมวดหมู่ธุรกิจ
            </p>
          </div>
          <Link
            href="/directory"
            className="px-3.5 py-1.5 rounded-full bg-white/[0.06] hover:bg-white/15 border border-[#C5A059]/35 text-[#ECD28E] text-xs font-bold inline-flex items-center gap-1 shrink-0 transition"
          >
            <span>ดูทั้งหมด</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="grid grid-cols-4 gap-2.5 sm:gap-3.5">
          {Y_CONNECT_CATEGORIES.map((cat) => (
            <Link
              key={cat.name}
              href={cat.href}
              className="rounded-[18px] bg-white/[0.04] hover:bg-white/[0.09] border border-white/[0.08] py-3.5 px-2 flex flex-col items-center justify-center gap-2.5 transition group"
            >
              <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-white shadow-[0_6px_16px_rgba(0,0,0,0.28)] flex items-center justify-center p-2.5 group-hover:scale-105 transition-transform overflow-hidden">
                {cat.iconSrc ? (
                  <img
                    src={cat.iconSrc}
                    alt={cat.name}
                    loading="lazy"
                    className="w-full h-full object-contain"
                  />
                ) : (
                  cat.customIcon
                )}
              </div>
              <span className="text-[11px] sm:text-xs font-bold text-white text-center leading-tight">
                {cat.name}
              </span>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
