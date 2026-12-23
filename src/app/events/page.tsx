'use client';

import React, { useState, useEffect, useMemo, useRef, Suspense } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEvents } from '@/hooks/useServerData';
import { useLiffAuth } from '@/contexts/LiffContext';
import { useMemberPoints } from '@/hooks/useMemberPoints';
import { EventItem } from '@/types';
import { EventsPageSkeleton } from '@/components/ui/PageSkeletons';
import { HouseRankBanner } from '@/components/events/HouseRankBanner';
import {
  THAI_SHORT_MONTHS,
  THAI_SHORT_WEEKDAYS,
  daysFromToday,
  isOpenUpcoming,
  goBackOr,
  readRegisteredEventIds,
} from '@/components/events/eventsShared';
import {
  ArrowLeft,
  CalendarDays,
  ChevronDown,
  ChevronRight,
  Clock,
  Search,
  X,
} from 'lucide-react';

const PAGE_SIZE = 4;

function computeDaysLabel(iso: string): string {
  const diff = daysFromToday(iso);
  if (diff === null) return 'เร็วๆ นี้';
  return diff <= 0 ? 'วันนี้' : `อีก ${diff} วัน`;
}

function formatTimeRange(startIso: string, endIso: string): string {
  const s = new Date(startIso);
  const e = new Date(endIso);
  if (Number.isNaN(s.getTime()) || Number.isNaN(e.getTime())) return '';
  const hm = (d: Date) =>
    `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  return `${hm(s)}–${hm(e)} น.`;
}

// '19–20 ธ.ค. 2026' / '9 ม.ค. 2027' (ค.ศ. ตามดีไซน์)
function formatDateLabel(ev: EventItem): string {
  const s = new Date(ev.start_time);
  if (Number.isNaN(s.getTime())) return ev.published_date_text || '';
  const e = new Date(ev.end_time);
  const sameDay =
    Number.isNaN(e.getTime()) ||
    (e.getFullYear() === s.getFullYear() &&
      e.getMonth() === s.getMonth() &&
      e.getDate() === s.getDate());
  const sm = THAI_SHORT_MONTHS[s.getMonth()];
  if (sameDay) return `${s.getDate()} ${sm} ${s.getFullYear()}`;
  const em = THAI_SHORT_MONTHS[e.getMonth()];
  if (e.getMonth() === s.getMonth() && e.getFullYear() === s.getFullYear()) {
    return `${s.getDate()}–${e.getDate()} ${sm} ${s.getFullYear()}`;
  }
  return `${s.getDate()} ${sm} – ${e.getDate()} ${em} ${e.getFullYear()}`;
}

function EventsContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { profile } = useLiffAuth();
  const { events: allEvents } = useEvents();

  const [searchQuery, setSearchQuery] = useState('');
  const [shown, setShown] = useState(PAGE_SIZE);
  const [registeredEventIds, setRegisteredEventIds] = useState<string[]>([]);
  const myEventsScrollRef = useRef<HTMLDivElement | null>(null);
  const [activeMyEventIdx, setActiveMyEventIdx] = useState(0);
  const activitiesSectionRef = useRef<HTMLElement | null>(null);

  // Points are computed on the server from real check-ins (not profile.points_balance).
  const { points: pointsBreakdown, loading: pointsLoading } = useMemberPoints(Boolean(profile));

  useEffect(() => {
    setRegisteredEventIds(readRegisteredEventIds());
  }, []);

  // Classes moved to their own page; keep old deep links working.
  const category = searchParams?.get('category');
  useEffect(() => {
    if (category === 'course') {
      router.replace('/events/classes');
      return;
    }
    if (category === 'general' && activitiesSectionRef.current) {
      setTimeout(() => {
        activitiesSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 150);
    }
  }, [category, router]);

  const activities = useMemo(
    () => allEvents.filter((ev) => ev.event_type !== 'course'),
    [allEvents]
  );

  // 1. กิจกรรมของคุณที่จะมาถึง — only activities the member registered for.
  const myUpcomingActivities = useMemo(
    () =>
      activities
        .filter((ev) => isOpenUpcoming(ev) && registeredEventIds.includes(String(ev.id)))
        .sort((a, b) => new Date(a.start_time).getTime() - new Date(b.start_time).getTime()),
    [activities, registeredEventIds]
  );

  // 2. กิจกรรมที่น่าสนใจ — upcoming first (by date), then past activities.
  const q = searchQuery.trim().toLowerCase();
  const hubList = useMemo(() => {
    const list = activities.filter((ev) => {
      if (!q) return true;
      return `${ev.title} ${ev.description || ''} ${ev.location_name || ''}`
        .toLowerCase()
        .includes(q);
    });
    return [...list].sort((a, b) => {
      const au = isOpenUpcoming(a) ? 0 : 1;
      const bu = isOpenUpcoming(b) ? 0 : 1;
      if (au !== bu) return au - bu;
      const at = new Date(a.start_time).getTime() || 0;
      const bt = new Date(b.start_time).getTime() || 0;
      return au === 0 ? at - bt : bt - at;
    });
  }, [activities, q]);
  const visibleHub = hubList.slice(0, shown);
  const restCount = hubList.length - visibleHub.length;

  const registeredCount = myUpcomingActivities.length;
  const joinedCount = pointsBreakdown?.attendedActivities ?? 0;
  const activityPoints = pointsBreakdown?.activities ?? 0;

  const handleMyEventsScroll = () => {
    const el = myEventsScrollRef.current;
    if (!el || el.clientWidth === 0) return;
    const idx = Math.round(el.scrollLeft / el.clientWidth);
    setActiveMyEventIdx(Math.max(0, Math.min(myUpcomingActivities.length - 1, idx)));
  };

  if (category === 'course') return <EventsPageSkeleton />;

  const tile = (label: string, value: React.ReactNode, gold = false) => (
    <div className="rounded-[18px] bg-white/[0.06] border border-white/10 px-3.5 py-3 min-w-0">
      <p className="text-[11px] text-slate-300 truncate">{label}</p>
      <p
        className={`mt-1.5 text-xl font-extrabold tabular-nums leading-none ${
          gold ? 'text-[#ECD28E]' : 'text-white'
        }`}
      >
        {value}
      </p>
    </div>
  );

  return (
    <div className="w-full bg-[#F6F4EF] text-[#161C2C] pb-4">
      {/* ================= 1. HEADER: back, title, my activity stats, house ================= */}
      <header
        data-ui-id="events-header"
        className="relative overflow-hidden luxury-stage text-white pt-5 pb-5 px-4 sm:px-6 rounded-b-[32px] shadow-[0_14px_34px_rgba(9,13,24,0.28)]"
      >
        <div className="relative z-10 max-w-4xl mx-auto space-y-3.5">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <button
                type="button"
                onClick={() => goBackOr(router, '/')}
                aria-label="ย้อนกลับ"
                className="w-9 h-9 rounded-full bg-white/[0.08] hover:bg-white/15 border border-white/15 flex items-center justify-center shrink-0 transition"
              >
                <ArrowLeft className="w-[18px] h-[18px] text-white" />
              </button>
              <h1 className="text-xl font-extrabold leading-tight truncate">กิจกรรม</h1>
            </div>
            <Link
              href="/events/calendar"
              className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#C5A059]/70 bg-[#C5A059]/10 text-xs font-bold text-[#ECD28E] transition hover:bg-[#C5A059]/20"
            >
              <CalendarDays className="w-4 h-4" />
              <span>ปฏิทินกิจกรรม</span>
            </Link>
          </div>

          <div className="space-y-2.5">
            <div className="grid grid-cols-3 gap-2.5">
              {tile('ลงทะเบียนแล้ว', registeredCount)}
              {tile('เข้าร่วมแล้ว', pointsLoading ? '…' : joinedCount)}
              {tile(
                'คะแนนจากกิจกรรม',
                pointsLoading ? (
                  '…'
                ) : (
                  <>
                    +{activityPoints.toLocaleString()} <span className="text-xs font-bold">Pts</span>
                  </>
                ),
                true
              )}
            </div>
            <HouseRankBanner houseId={profile?.house_id || profile?.house?.id} />
          </div>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 sm:px-6 pt-6 space-y-7">
        {/* ================= 2. MY UPCOMING ACTIVITIES ================= */}
        <section data-ui-id="events-list" className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-extrabold text-[#161C2C]">กิจกรรมของคุณที่จะมาถึง</h2>
            <span className="text-xs font-bold text-slate-500 tabular-nums">
              {myUpcomingActivities.length
                ? `${activeMyEventIdx + 1} / ${myUpcomingActivities.length}`
                : '0'}
            </span>
          </div>

          {myUpcomingActivities.length > 0 ? (
            <>
              <div
                ref={myEventsScrollRef}
                onScroll={handleMyEventsScroll}
                className="flex gap-3 overflow-x-auto snap-x snap-mandatory no-scrollbar -mx-4 px-4 sm:mx-0 sm:px-0 pb-1"
              >
                {myUpcomingActivities.map((ev) => {
                  const d = new Date(ev.start_time);
                  const valid = !Number.isNaN(d.getTime());
                  const time = formatTimeRange(ev.start_time, ev.end_time);
                  return (
                    <Link
                      key={ev.id}
                      href={`/events/${ev.id}`}
                      className="w-full shrink-0 snap-center text-left bg-white rounded-[22px] p-3.5 shadow-[0_8px_24px_rgba(13,19,33,0.06)] flex items-center gap-3.5 group"
                    >
                      <div className="w-[58px] h-[66px] rounded-[16px] bg-[#12192B] text-white flex flex-col items-center justify-center shrink-0">
                        <span className="text-[10px] text-[#ECD28E] leading-none">
                          {valid ? THAI_SHORT_WEEKDAYS[d.getDay()] : '-'}
                        </span>
                        <span className="text-xl font-extrabold leading-tight tabular-nums">
                          {valid ? d.getDate() : '-'}
                        </span>
                        <span className="text-[10px] text-slate-300 leading-none">
                          {valid ? THAI_SHORT_MONTHS[d.getMonth()] : ''}
                        </span>
                      </div>
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="px-2.5 py-0.5 rounded-full bg-[#F6EFE0] text-[#9A742B] text-[10px] font-bold">
                            {ev.event_category_badge || 'กิจกรรม'}
                          </span>
                          <span className="text-[11px] font-bold text-[#C2412D]">
                            {computeDaysLabel(ev.start_time)}
                          </span>
                        </div>
                        <h3 className="text-sm font-extrabold text-[#161C2C] truncate group-hover:text-[#9A742B] transition-colors">
                          {ev.title}
                        </h3>
                        <p className="text-[11px] text-slate-500 inline-flex items-center gap-1 max-w-full">
                          <Clock className="w-3.5 h-3.5 text-[#B18A3B] shrink-0" />
                          <span className="truncate">
                            {[time, ev.location_name].filter(Boolean).join(' · ')}
                          </span>
                        </p>
                      </div>
                      <ChevronRight className="w-4 h-4 text-[#161C2C] shrink-0" />
                    </Link>
                  );
                })}
              </div>
              {myUpcomingActivities.length > 1 && (
                <div className="flex items-center justify-center gap-1.5">
                  {myUpcomingActivities.map((ev, idx) => (
                    <button
                      key={ev.id}
                      type="button"
                      aria-label={`กิจกรรมที่ ${idx + 1}`}
                      onClick={() => {
                        const el = myEventsScrollRef.current;
                        if (el) el.scrollTo({ left: idx * el.clientWidth, behavior: 'smooth' });
                        setActiveMyEventIdx(idx);
                      }}
                      className={`h-1.5 rounded-full transition-all ${
                        idx === activeMyEventIdx ? 'w-5 bg-[#C5A059]' : 'w-1.5 bg-slate-300'
                      }`}
                    />
                  ))}
                </div>
              )}
            </>
          ) : (
            <p className="w-full text-center text-xs text-slate-400 py-6 px-4 bg-white rounded-[22px]">
              ยังไม่มีกิจกรรมที่ลงทะเบียนไว้ เลือกกิจกรรมที่น่าสนใจด้านล่างได้เลย
            </p>
          )}
        </section>

        {/* ================= 3. ACTIVITY HUB: search + all activities ================= */}
        <section
          ref={activitiesSectionRef}
          data-ui-id="events-activities"
          className="space-y-3.5 scroll-mt-4"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-extrabold text-[#161C2C]">กิจกรรมที่น่าสนใจ</h2>
            <span className="text-xs text-slate-500 tabular-nums">
              {visibleHub.length} จาก {hubList.length} กิจกรรม
            </span>
          </div>

          <label className="flex items-center gap-2.5 h-12 px-4 rounded-full bg-white border border-[#E8E2D4] shadow-[0_2px_10px_rgba(13,19,33,0.04)]">
            <Search className="w-4 h-4 text-slate-500 shrink-0" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setShown(PAGE_SIZE);
              }}
              placeholder="ค้นหากิจกรรม หรือสถานที่..."
              className="w-full bg-transparent text-sm text-[#161C2C] placeholder:text-slate-400 outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="ล้างคำค้นหา"
                className="p-1 text-slate-400 hover:text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {visibleHub.length > 0 ? (
              visibleHub.map((ev) => {
                const isRegistered =
                  Boolean(ev.isCheckedIn) || registeredEventIds.includes(String(ev.id));
                const isUpcoming = isOpenUpcoming(ev);
                return (
                  <Link
                    key={ev.id}
                    href={`/events/${ev.id}`}
                    className="relative block h-[270px] rounded-[26px] overflow-hidden bg-[#1B2236] shadow-[0_12px_28px_rgba(13,19,33,0.16)] group"
                  >
                    {ev.image_url && (
                      <img
                        src={ev.image_url}
                        alt={ev.title}
                        loading="lazy"
                        className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                      />
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-[#0B101D] via-[#0B101D]/60 to-[#0B101D]/5" />
                    <div className="relative z-10 h-full p-4 flex flex-col justify-between text-white">
                      <span className="self-start px-2.5 py-1 rounded-full bg-[#0D1321]/85 backdrop-blur-md text-[10px] font-extrabold text-[#ECD28E]">
                        {ev.event_category_badge ||
                          (ev.is_mandatory ? 'กิจกรรมบังคับ' : isUpcoming ? 'กิจกรรม' : 'กิจกรรมที่ผ่านมา')}
                      </span>
                      <div className="space-y-1">
                        <p className="text-[11px] font-extrabold text-[#ECD28E] tabular-nums">
                          {formatDateLabel(ev)} · +{(ev.reward_points || 0).toLocaleString()} Pts
                        </p>
                        <h3 className="text-base font-extrabold leading-snug line-clamp-2">
                          {ev.title}
                        </h3>
                        <div className="flex items-center justify-between gap-3 pt-1.5">
                          <p className="text-xs text-slate-200 truncate">{ev.location_name}</p>
                          {isUpcoming && isRegistered ? (
                            <span className="shrink-0 px-4 py-2.5 rounded-2xl bg-[#0D1321]/85 border border-[#DFC27D]/55 text-[#F5E6BE] text-xs font-extrabold">
                              ลงทะเบียนแล้ว ✓
                            </span>
                          ) : isUpcoming ? (
                            <span className="shrink-0 px-5 py-2.5 rounded-2xl luxury-gold-btn !text-[#12192B] text-xs font-extrabold">
                              สมัครเลย
                            </span>
                          ) : (
                            <span className="shrink-0 px-4 py-2.5 rounded-2xl bg-white/10 border border-white/20 text-white text-xs font-extrabold">
                              ดูข้อมูล
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  </Link>
                );
              })
            ) : (
              <p className="col-span-full text-center text-xs text-slate-400 py-10 bg-white rounded-[22px]">
                {q ? 'ไม่พบกิจกรรมที่ตรงกับการค้นหา' : 'ยังไม่มีกิจกรรมในขณะนี้'}
              </p>
            )}
          </div>

          {restCount > 0 && (
            <button
              type="button"
              onClick={() => setShown((n) => n + PAGE_SIZE)}
              className="w-full py-3.5 rounded-2xl bg-white border border-[#DFC27D] text-sm font-extrabold text-[#9A742B] hover:bg-[#FBF8F1] inline-flex items-center justify-center gap-1.5 transition"
            >
              โหลดเพิ่มเติม{' '}
              <span className="font-medium text-slate-500">(อีก {restCount} กิจกรรม)</span>
              <ChevronDown className="w-4 h-4" />
            </button>
          )}
        </section>
      </main>
    </div>
  );
}

export default function EventsPage() {
  return (
    <Suspense fallback={<EventsPageSkeleton />}>
      <EventsContent />
    </Suspense>
  );
}
