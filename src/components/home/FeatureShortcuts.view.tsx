import React from 'react';
import Link from 'next/link';

function News3DIcon({ className = 'w-14 h-14' }: { className?: string }) {
  return (
    <svg viewBox="0 0 72 72" fill="none" aria-hidden="true" className={className}>
      <ellipse cx="38" cy="64" rx="22" ry="4" fill="#0D1321" fillOpacity="0.10" />
      <rect
        x="22"
        y="10"
        width="40"
        height="48"
        rx="8"
        transform="rotate(5 22 10)"
        fill="#E5DEC9"
      />
      <rect
        x="12"
        y="14"
        width="44"
        height="48"
        rx="9"
        fill="url(#newsPaperGrad)"
        stroke="#E8E2D4"
        strokeWidth="1"
      />
      <rect x="19" y="22" width="14" height="14" rx="3.5" fill="url(#newsGoldGrad)" />
      <rect x="37" y="23" width="12" height="4" rx="2" fill="#12192B" />
      <rect x="37" y="30" width="9" height="3.5" rx="1.75" fill="#94A3B8" />
      <rect x="19" y="42" width="30" height="3.5" rx="1.75" fill="#CBD5E1" />
      <rect x="19" y="49" width="24" height="3.5" rx="1.75" fill="#CBD5E1" />
      <defs>
        <linearGradient id="newsPaperGrad" x1="12" y1="14" x2="56" y2="62" gradientUnits="userSpaceOnUse">
          <stop stopColor="#FFFFFF" />
          <stop offset="1" stopColor="#F2EDE1" />
        </linearGradient>
        <linearGradient id="newsGoldGrad" x1="19" y1="22" x2="33" y2="36" gradientUnits="userSpaceOnUse">
          <stop stopColor="#ECD28E" />
          <stop offset="0.55" stopColor="#C5A059" />
          <stop offset="1" stopColor="#9A742B" />
        </linearGradient>
      </defs>
    </svg>
  );
}

export function FeatureShortcutsView() {
  return (
    <section
      data-ui-id="home-feature-shortcuts"
      className="max-w-4xl mx-auto px-4 sm:px-6 pt-6"
    >
      <div className="grid grid-cols-3 gap-2.5 sm:gap-4">
        <Link
          href="/events?category=course"
          className="bg-white rounded-[22px] p-3.5 sm:p-4 shadow-[0_8px_24px_rgba(13,19,33,0.05)] hover:-translate-y-0.5 hover:shadow-[0_12px_28px_rgba(13,19,33,0.09)] transition flex flex-col justify-between min-h-[142px] sm:min-h-[164px] overflow-hidden group"
        >
          <div>
            <h3 className="text-sm sm:text-base font-extrabold text-[#161C2C] group-hover:text-[#9A742B] transition-colors">
              คอร์สเรียน
            </h3>
            <p className="text-[10px] sm:text-xs text-slate-500 leading-snug mt-0.5">
              ตารางเรียน
              <br />
              และภารกิจ
            </p>
          </div>
          <img
            src="/images/icons/courses.webp?v=2"
            alt="คอร์สเรียน"
            loading="lazy"
            className="w-14 h-14 sm:w-16 sm:h-16 object-contain self-end mt-2 group-hover:scale-105 transition-transform"
          />
        </Link>

        <Link
          href="/events?category=general"
          className="bg-white rounded-[22px] p-3.5 sm:p-4 shadow-[0_8px_24px_rgba(13,19,33,0.05)] hover:-translate-y-0.5 hover:shadow-[0_12px_28px_rgba(13,19,33,0.09)] transition flex flex-col justify-between min-h-[142px] sm:min-h-[164px] overflow-hidden group"
        >
          <div>
            <h3 className="text-sm sm:text-base font-extrabold text-[#161C2C] group-hover:text-[#9A742B] transition-colors">
              กิจกรรม
            </h3>
            <p className="text-[10px] sm:text-xs text-slate-500 leading-snug mt-0.5">
              ลงทะเบียน
              <br />
              และสะสมแต้ม
            </p>
          </div>
          <img
            src="/images/icons/events.webp?v=2"
            alt="กิจกรรม"
            loading="lazy"
            className="w-14 h-14 sm:w-16 sm:h-16 object-contain self-end mt-2 group-hover:scale-105 transition-transform"
          />
        </Link>

        <Link
          href="/news"
          className="bg-white rounded-[22px] p-3.5 sm:p-4 shadow-[0_8px_24px_rgba(13,19,33,0.05)] hover:-translate-y-0.5 hover:shadow-[0_12px_28px_rgba(13,19,33,0.09)] transition flex flex-col justify-between min-h-[142px] sm:min-h-[164px] overflow-hidden group"
        >
          <div>
            <h3 className="text-sm sm:text-base font-extrabold text-[#161C2C] group-hover:text-[#9A742B] transition-colors">
              ข่าวสาร
            </h3>
            <p className="text-[10px] sm:text-xs text-slate-500 leading-snug mt-0.5">
              อัปเดต
              <br />
              จากโครงการ
            </p>
          </div>
          <div className="self-end mt-2 group-hover:scale-105 transition-transform">
            <News3DIcon className="w-14 h-14 sm:w-16 sm:h-16" />
          </div>
        </Link>
      </div>
    </section>
  );
}
