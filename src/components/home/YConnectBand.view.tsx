import React from 'react';
import Link from 'next/link';
import { ChevronRight } from 'lucide-react';

const Y_CONNECT_CATEGORIES: {
  name: string;
  href: string;
  iconSrc: string;
}[] = [
  { name: 'เทคโนโลยี', href: '/directory?industry=technology', iconSrc: '/images/icons/tech.webp?v=2' },
  { name: 'บริการ', href: '/directory?industry=services', iconSrc: '/images/icons/services.webp?v=2' },
  { name: 'อุตสาหกรรม', href: '/directory?industry=industrial_goods', iconSrc: '/images/icons/industrial.webp?v=2' },
  { name: 'ก่อสร้าง', href: '/directory?industry=real_estate_and_construction', iconSrc: '/images/icons/construction.webp?v=2' },
  { name: 'การเงิน', href: '/directory?industry=financial_and_investment', iconSrc: '/images/icons/finance.webp?v=2' },
  { name: 'อสังหาฯ', href: '/directory?category=real_estate_development', iconSrc: '/images/icons/real_estate.svg' },
  { name: 'อาหาร', href: '/directory?industry=agriculture_and_food_industrial', iconSrc: '/images/icons/agriculture.webp?v=2' },
  { name: 'สุขภาพ', href: '/directory?category=medicine', iconSrc: '/images/icons/health.svg' },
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
              className="rounded-[20px] bg-white/[0.04] hover:bg-white/[0.09] border border-white/[0.1] py-4 px-2 flex flex-col items-center justify-center gap-2.5 transition group"
            >
              <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-white shadow-[0_6px_16px_rgba(0,0,0,0.28)] flex items-center justify-center p-2.5 group-hover:scale-105 transition-transform overflow-hidden">
                <img
                  src={cat.iconSrc}
                  alt={cat.name}
                  loading="lazy"
                  className="w-full h-full object-contain"
                />
              </div>
              <span className="text-xs font-bold text-white text-center leading-tight">
                {cat.name}
              </span>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
