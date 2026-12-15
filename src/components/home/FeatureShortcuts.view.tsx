import React from 'react';
import Link from 'next/link';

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
              คลาสเรียน
            </h3>
            <p className="text-[10px] sm:text-xs text-slate-500 leading-snug mt-0.5">
              ตารางเรียน
              <br />
              และภารกิจ
            </p>
          </div>
          <img
            src="/images/icons/courses.webp?v=2"
            alt="คลาสเรียน"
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
          <div
            className="self-end mt-2 w-14 h-14 sm:w-16 sm:h-16 relative group-hover:scale-105 transition-transform"
            aria-hidden="true"
          >
            <div className="absolute right-0 top-1 w-11 h-12 sm:w-12 sm:h-14 rounded-lg bg-[#EFE6D2] rotate-6 shadow-[0_6px_14px_rgba(13,19,33,0.12)]" />
            <div className="absolute left-0 bottom-0 w-11 h-12 sm:w-12 sm:h-14 rounded-lg bg-white border border-[#E8E2D4] shadow-[0_6px_14px_rgba(13,19,33,0.14)] p-1.5 space-y-1">
              <div className="flex gap-1">
                <span className="w-3.5 h-3 rounded-sm bg-[#C5A059]" />
                <span className="flex-1 h-1 mt-0.5 rounded bg-[#12192B]" />
              </div>
              <span className="block h-1 rounded bg-slate-300" />
              <span className="block h-1 w-3/4 rounded bg-slate-300" />
              <span className="block h-1 rounded bg-slate-200" />
            </div>
          </div>
        </Link>
      </div>
    </section>
  );
}
