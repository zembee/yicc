'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { ChevronLeft, Search, X, Calendar, MapPin } from 'lucide-react';
import { mockEvents } from '@/lib/mockData';
import { EventItem } from '@/types';

export default function AllCoursesPage() {
  const [searchQuery, setSearchQuery] = useState('');
  const [allEvents, setAllEvents] = useState<EventItem[]>(mockEvents);
  const [registeredEventIds, setRegisteredEventIds] = useState<string[]>([]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const custom: EventItem[] = JSON.parse(localStorage.getItem('yfti_custom_events') || '[]');
      if (Array.isArray(custom) && custom.length > 0) {
        setAllEvents([...custom, ...mockEvents]);
      }
      const regs = JSON.parse(localStorage.getItem('yfti_event_registrations') || '[]');
      if (Array.isArray(regs)) {
        setRegisteredEventIds(
          regs.filter((r: any) => r.status === 'APPROVED').map((r: any) => String(r.eventId))
        );
      }
    } catch {}
  }, []);

  const openCourses = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allEvents.filter((ev) => {
      if (ev.event_type !== 'course') return false;
      if (ev.status !== 'UPCOMING') return false;
      if (ev.isRegisteredForEvent || registeredEventIds.includes(String(ev.id))) return false;
      if (!q) return true;
      const hay = `${ev.title} ${ev.description || ''} ${ev.location_name || ''}`.toLowerCase();
      return hay.includes(q);
    });
  }, [allEvents, registeredEventIds, searchQuery]);

  return (
    <div className="w-full bg-[#F6F4EF] text-[#161C2C] pb-4">
      <section className="sticky top-0 md:top-24 z-30 luxury-stage text-white pt-4 pb-5 px-4 sm:px-6 rounded-b-[28px] shadow-[0_14px_34px_rgba(9,13,24,0.28)] overflow-hidden">
        <div className="max-w-4xl mx-auto space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <Link
                href="/events"
                aria-label="กลับไปหน้าคอร์สเรียนและกิจกรรม"
                className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/15 border border-white/12 flex items-center justify-center text-white shrink-0 transition"
              >
                <ChevronLeft className="w-4 h-4 text-[#ECD28E]" />
              </Link>
              <div className="min-w-0">
                <h1 className="text-lg sm:text-xl font-extrabold text-white truncate">
                  คอร์สเรียนเปิดใหม่ทั้งหมด
                </h1>
                <p className="text-[11px] text-slate-300 tabular-nums">
                  {openCourses.length} หลักสูตรที่เปิดรับสมัคร
                </p>
              </div>
            </div>
          </div>

          <div className="relative">
            <Search className="w-4 h-4 text-[#ECD28E]/80 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ค้นหาคอร์สเรียน..."
              className="w-full pl-10 pr-9 py-2.5 rounded-2xl bg-white/10 border border-white/15 text-sm text-white placeholder:text-slate-300/70 focus:outline-none focus:border-[#ECD28E]/60 transition"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="ล้างคำค้นหา"
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-300 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      </section>

      <div className="relative z-10 max-w-4xl mx-auto px-4 sm:px-6 pt-5">
        {openCourses.length === 0 ? (
          <div className="bg-white rounded-[22px] p-8 text-center shadow-[0_8px_24px_rgba(13,19,33,0.06)] space-y-2">
            <p className="text-sm font-extrabold text-[#161C2C]">ไม่พบคอร์สเรียนที่ตรงกับการค้นหา</p>
            <p className="text-xs text-slate-500">ลองเปลี่ยนคำค้นหาหรือกลับมาดูภายหลัง</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {openCourses.map((course) => {
              const cleanTitle = course.title.replace(/^คอร์สเรียน:\s*/i, '');
              const totalSessions = course.sessions?.length || 1;
              const fee = course.fee_member ?? 12900;
              const maxSeats = course.max_seats ?? 30;
              const leftSeats = Math.max(0, maxSeats - (course.registered_count ?? 18));

              return (
                <div
                  key={course.id}
                  className="bg-white rounded-[22px] overflow-hidden shadow-[0_8px_24px_rgba(13,19,33,0.06)] flex flex-col justify-between group"
                >
                  <Link
                    href={`/events/${course.id}`}
                    className="block relative h-[156px] bg-[#59685A] overflow-hidden"
                  >
                    {course.image_url && (
                      <img
                        src={course.image_url}
                        alt={cleanTitle}
                        loading="lazy"
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                      />
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-[#0D1321]/55 via-transparent to-[#0D1321]/30" />

                    <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2">
                      <span className="px-2.5 py-1 rounded-full bg-[#0D1321]/80 backdrop-blur-md text-white text-[10px] font-bold">
                        เปิดรับสมัคร
                      </span>
                      <span className="px-2.5 py-1 rounded-full bg-white/95 text-[#161C2C] text-[10px] font-extrabold tabular-nums shadow-sm">
                        +{course.reward_points} Pts
                      </span>
                    </div>
                  </Link>

                  <div className="p-4 space-y-3 flex-1 flex flex-col justify-between">
                    <Link href={`/events/${course.id}`} className="block space-y-1.5">
                      <h2 className="text-sm font-extrabold text-[#161C2C] line-clamp-2 leading-snug group-hover:text-[#9A742B] transition-colors">
                        {cleanTitle}
                      </h2>

                      <p className="text-[11px] text-slate-500 flex items-center gap-1.5 truncate">
                        <Calendar className="w-3.5 h-3.5 text-[#9A742B] shrink-0" />
                        <span className="truncate">
                          {course.published_date_text || 'เร็วๆ นี้'} · {totalSessions} ครั้ง
                        </span>
                      </p>

                      <p className="text-[11px] text-slate-500 flex items-center gap-1.5 truncate">
                        <MapPin className="w-3.5 h-3.5 text-[#9A742B] shrink-0" />
                        <span className="truncate">{course.location_name}</span>
                      </p>
                    </Link>

                    <div className="pt-1 flex items-center justify-between gap-2">
                      <div>
                        <p className="text-base font-extrabold text-[#161C2C] tabular-nums leading-tight">
                          {fee > 0 ? `฿${fee.toLocaleString()}` : 'เรียนฟรี'}
                        </p>
                        <p className="text-[10px] text-slate-500 tabular-nums">
                          เหลือ <strong className="font-bold text-[#9A4236]">{leftSeats}</strong>/
                          {maxSeats} ที่นั่ง
                        </p>
                      </div>

                      <Link
                        href={`/events/${course.id}`}
                        className="px-4 py-2 rounded-xl luxury-gold-btn !text-[#12192B] text-xs font-extrabold transition active:scale-95 shrink-0"
                      >
                        สมัครเรียน
                      </Link>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
