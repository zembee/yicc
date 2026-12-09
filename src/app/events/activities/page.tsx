'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { ChevronLeft, Search, X } from 'lucide-react';
import { mockEvents } from '@/lib/mockData';
import { EventItem } from '@/types';

export default function AllActivitiesPage() {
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

  const activities = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = allEvents.filter((ev) => {
      if (ev.event_type === 'course') return false;
      if (!q) return true;
      const hay = `${ev.title} ${ev.description || ''} ${ev.location_name || ''}`.toLowerCase();
      return hay.includes(q);
    });
    return [...list].sort((a, b) => {
      if (a.status === 'UPCOMING' && b.status !== 'UPCOMING') return -1;
      if (a.status !== 'UPCOMING' && b.status === 'UPCOMING') return 1;
      const aUnreg = !a.isRegisteredForEvent && !registeredEventIds.includes(String(a.id));
      const bUnreg = !b.isRegisteredForEvent && !registeredEventIds.includes(String(b.id));
      if (aUnreg && !bUnreg) return -1;
      if (!aUnreg && bUnreg) return 1;
      return 0;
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
                  กิจกรรมอื่นๆ ที่น่าสนใจทั้งหมด
                </h1>
                <p className="text-[11px] text-slate-300 tabular-nums">
                  {activities.length} กิจกรรมในรุ่น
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
              placeholder="ค้นหากิจกรรม..."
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
        {activities.length === 0 ? (
          <div className="bg-white rounded-[22px] p-8 text-center shadow-[0_8px_24px_rgba(13,19,33,0.06)] space-y-2">
            <p className="text-sm font-extrabold text-[#161C2C]">ไม่พบกิจกรรมที่ตรงกับการค้นหา</p>
            <p className="text-xs text-slate-500">ลองเปลี่ยนคำค้นหาหรือกลับมาดูภายหลัง</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 sm:gap-4">
            {activities.map((ev) => {
              const isRegistered =
                Boolean(ev.isRegisteredForEvent) ||
                Boolean(ev.isCheckedIn) ||
                registeredEventIds.includes(String(ev.id));

              return (
                <Link
                  key={ev.id}
                  href={`/events/${ev.id}`}
                  className="relative h-[214px] sm:h-[232px] rounded-[24px] overflow-hidden bg-[#1A243B] shadow-[0_8px_24px_rgba(13,19,33,0.12)] hover:shadow-[0_14px_32px_rgba(13,19,33,0.18)] hover:-translate-y-0.5 transition-all duration-300 block group"
                >
                  {ev.image_url && (
                    <img
                      src={ev.image_url}
                      alt={ev.title}
                      loading="lazy"
                      className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    />
                  )}
                  <div
                    className="absolute inset-0"
                    style={{
                      background:
                        'linear-gradient(180deg, rgba(11,16,29,0.28) 0%, rgba(11,16,29,0.35) 42%, rgba(9,14,26,0.95) 100%)',
                    }}
                  />

                  <div className="relative z-10 h-full p-4 sm:p-5 flex flex-col justify-between text-white">
                    <div>
                      <span className="px-3 py-1 rounded-full bg-[#0D1321]/80 backdrop-blur-md text-white text-[10px] font-bold">
                        {ev.is_mandatory ? 'วิชาบังคับ' : 'กิจกรรมทั่วไป'}
                      </span>
                    </div>

                    <div className="space-y-1.5">
                      <p className="text-xs font-extrabold text-[#ECD28E] tabular-nums">
                        {ev.published_date_text || '2026'} · +{ev.reward_points} Pts
                      </p>
                      <h2 className="text-base sm:text-lg font-extrabold text-white leading-snug line-clamp-2 group-hover:text-[#ECD28E] transition-colors">
                        {ev.title}
                      </h2>
                      <div className="flex items-center justify-between gap-2 pt-0.5">
                        <p className="text-[11px] text-slate-300 truncate">{ev.location_name}</p>
                        <span className="px-3.5 py-1.5 rounded-xl luxury-gold-btn !text-[#12192B] text-xs font-extrabold shrink-0 shadow-sm transition group-hover:brightness-105">
                          {ev.status === 'UPCOMING' && !isRegistered ? 'สมัครเลย' : 'ดูข้อมูล'}
                        </span>
                      </div>
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
