import React from 'react';
import Link from 'next/link';
import { ArrowRight, CalendarDays, ChevronRight, Clock } from 'lucide-react';

export interface UpcomingScheduleItem {
  id: string;
  href: string;
  badgeLabel: 'คอร์สเรียน' | 'กิจกรรม';
  countdownText: string;
  title: string;
  timeAndLocation: string;
  weekdayShort: string;
  dayNumber: string;
  monthShort: string;
}

export interface UpcomingScheduleViewProps {
  items: UpcomingScheduleItem[];
  scrollRef: React.RefObject<HTMLDivElement>;
  activeIndex: number;
  onScroll: () => void;
  onSelectIndex: (idx: number) => void;
}

export function UpcomingScheduleView({
  items,
  scrollRef,
  activeIndex,
  onScroll,
  onSelectIndex,
}: UpcomingScheduleViewProps) {
  if (items.length === 0) return null;

  return (
    <section
      data-ui-id="home-upcoming-schedule"
      className="max-w-4xl mx-auto px-4 sm:px-6 pt-5 space-y-2.5"
    >
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm sm:text-base font-extrabold text-[#161C2C] flex items-center gap-1.5">
          <CalendarDays className="w-4 h-4 text-[#B18A3B]" />
          <span>กำลังจะมาถึง</span>
        </h2>
        <div className="flex items-center gap-3">
          <span className="text-xs font-semibold text-slate-400 tabular-nums">
            {activeIndex + 1} / {items.length}
          </span>
          <Link
            href="/events"
            className="text-xs font-bold text-[#9A742B] hover:text-[#161C2C] inline-flex items-center gap-1 transition"
          >
            <span>ดูทั้งหมด</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>

      <div
        ref={scrollRef}
        onScroll={onScroll}
        className="flex gap-3 overflow-x-auto snap-x snap-mandatory no-scrollbar pb-1"
      >
        {items.map((item) => (
          <Link
            key={item.id}
            href={item.href}
            className="w-full shrink-0 snap-center bg-white rounded-[22px] p-3.5 sm:p-4 shadow-[0_8px_24px_rgba(13,19,33,0.05)] hover:shadow-[0_12px_28px_rgba(13,19,33,0.09)] transition flex items-center gap-3.5 group"
          >
            {/* Dark Obsidian Date Badge */}
            <div className="w-[56px] h-[66px] rounded-[15px] bg-[#12192B] text-white flex flex-col items-center justify-center shrink-0">
              <span className="text-[10px] font-medium text-slate-300 leading-none">
                {item.weekdayShort}
              </span>
              <span className="text-xl font-extrabold text-white leading-tight tabular-nums my-0.5">
                {item.dayNumber}
              </span>
              <span className="text-[10px] font-medium text-slate-300 leading-none">
                {item.monthShort}
              </span>
            </div>

            {/* Schedule Details */}
            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex items-center gap-2">
                <span className="px-2.5 py-0.5 rounded-full bg-[#F6EFE0] text-[#9A742B] text-[10px] font-bold">
                  {item.badgeLabel}
                </span>
                <span className="text-[11px] font-bold text-[#B84A39]">
                  {item.countdownText}
                </span>
              </div>
              <h3 className="text-xs sm:text-sm font-extrabold text-[#161C2C] line-clamp-2 leading-snug group-hover:text-[#9A742B] transition-colors">
                {item.title}
              </h3>
              <p className="text-[11px] text-slate-500 flex items-center gap-1 truncate">
                <Clock className="w-3 h-3 text-[#B18A3B] shrink-0" />
                <span className="truncate">{item.timeAndLocation}</span>
              </p>
            </div>

            <ChevronRight className="w-4 h-4 text-slate-400 group-hover:translate-x-0.5 transition-transform shrink-0" />
          </Link>
        ))}
      </div>

      {items.length > 1 && (
        <div className="flex items-center justify-center gap-1.5 pt-0.5">
          {items.map((item, idx) => (
            <button
              key={item.id}
              type="button"
              aria-label={`รายการที่ ${idx + 1}`}
              onClick={() => onSelectIndex(idx)}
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
