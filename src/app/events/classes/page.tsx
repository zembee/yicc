'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useActiveMissions, useEvents } from '@/hooks/useServerData';
import { useLiffAuth } from '@/contexts/LiffContext';
import { useMemberPoints } from '@/hooks/useMemberPoints';
import { CourseSession, EventItem } from '@/types';
import { getSessionDateMeta, readCourseSessionCheckins } from '@/lib/courseUtils';
import {
  MissionSubmissionRecord,
  normalizeMissionRecords,
  safeReadLocalStorage,
} from '@/components/profile/profileUtils';
import { HouseRankBanner } from '@/components/events/HouseRankBanner';
import {
  daysFromToday,
  isOpenUpcoming,
  goBackOr,
  readRegisteredEventIds,
} from '@/components/events/eventsShared';
import {
  ArrowLeft,
  CalendarDays,
  ChevronRight,
  ChevronUp,
  Clock,
  Flag,
  Lock,
  QrCode,
  Check,
  AlarmClock,
} from 'lucide-react';

const PROGRAM_NAME = 'Young FTI ELITE 11';
const SCHEDULE_WINDOW = 5;

type ClassState = 'attended' | 'absent' | 'today' | 'future';

interface ClassRow {
  no: number;
  course: EventItem;
  session: CourseSession;
  attended: boolean;
  state: ClassState;
  daysUntil: number;
  weekday: string;
  day: string;
  month: string;
}

function cleanCourseTitle(title: string) {
  return title.replace(/^คอร์สเรียน:\s*/i, '');
}

function DateBox({ row, tone }: { row: ClassRow; tone: 'gold' | 'muted' | 'line' }) {
  const tones = {
    gold: 'luxury-gold-btn !text-[#161C2C]',
    muted: 'bg-[#F1EEE8] text-slate-500',
    line: 'bg-white border border-[#E1DACB] text-[#161C2C]',
  };
  return (
    <div
      className={`w-[52px] h-[60px] rounded-[14px] ${tones[tone]} flex flex-col items-center justify-center shrink-0`}
    >
      <span className="text-[10px] leading-none opacity-80">{row.weekday}</span>
      <span className="text-lg font-extrabold leading-tight tabular-nums">{row.day}</span>
      <span className="text-[10px] leading-none opacity-80">{row.month}</span>
    </div>
  );
}

export default function ClassesPage() {
  const router = useRouter();
  const { profile } = useLiffAuth();
  const { events: allEvents, loading: eventsLoading } = useEvents();
  const { missions: activeMissions } = useActiveMissions();
  const { points: pointsBreakdown, loading: pointsLoading } = useMemberPoints(Boolean(profile));

  const [registeredEventIds, setRegisteredEventIds] = useState<string[]>([]);
  const [sessionCheckins, setSessionCheckins] = useState<Record<string, boolean>>({});
  const [missionRecords, setMissionRecords] = useState<Record<string, MissionSubmissionRecord>>({});
  const [showAll, setShowAll] = useState(false);

  useEffect(() => {
    setRegisteredEventIds(readRegisteredEventIds());
  }, []);

  useEffect(() => {
    setSessionCheckins(readCourseSessionCheckins(profile?.id));
    const scopedKey = profile?.id ? `yfti_mission_submissions_${profile.id}` : null;
    const rawScoped = scopedKey ? safeReadLocalStorage<unknown>(scopedKey, null) : null;
    const rawLegacy =
      rawScoped === null ? safeReadLocalStorage<unknown>('yfti_mission_submissions', null) : null;
    setMissionRecords(normalizeMissionRecords(rawScoped ?? rawLegacy));
  }, [profile?.id]);

  // Courses the member is enrolled in, and the classes (sessions) of all of them by date.
  const enrolledCourses = useMemo(
    () =>
      allEvents.filter(
        (ev) => ev.event_type === 'course' && registeredEventIds.includes(String(ev.id))
      ),
    [allEvents, registeredEventIds]
  );

  const classes = useMemo<ClassRow[]>(() => {
    const flat = enrolledCourses.flatMap((course) =>
      (course.sessions || []).map((session) => ({ course, session }))
    );
    flat.sort(
      (a, b) =>
        (new Date(a.session.start_time).getTime() || 0) -
        (new Date(b.session.start_time).getTime() || 0)
    );
    return flat.map(({ course, session }, idx) => {
      const meta = getSessionDateMeta(session);
      const attended =
        sessionCheckins[session.id] !== undefined
          ? Boolean(sessionCheckins[session.id])
          : Boolean(session.isCheckedIn);
      const state: ClassState = attended
        ? 'attended'
        : meta.daysUntil < 0
        ? 'absent'
        : meta.daysUntil === 0
        ? 'today'
        : 'future';
      return {
        no: idx + 1,
        course,
        session,
        attended,
        state,
        daysUntil: meta.daysUntil,
        weekday: meta.weekdayShort,
        day: meta.dayNumber,
        month: meta.monthShort,
      };
    });
  }, [enrolledCourses, sessionCheckins]);

  const nextIdx = classes.findIndex((c) => c.daysUntil >= 0 && !c.attended);
  const nextClass = nextIdx >= 0 ? classes[nextIdx] : null;

  // Header: attendance counts only classes that already happened (or were checked in).
  const pastClasses = classes.filter((c) => c.daysUntil < 0 || c.attended);
  const attendedCount = pastClasses.filter((c) => c.attended).length;
  const attendanceRate = pastClasses.length
    ? Math.round((attendedCount / pastClasses.length) * 100)
    : 0;
  const totalPoints = pointsBreakdown?.total ?? 0;
  const classPoints = pointsBreakdown?.classes ?? 0;

  // Missions card (real missions + this member's submission status).
  const missionStats = useMemo(() => {
    // Status comes only from this member's own submissions; the shared mission record's
    // `status` is seed data, not per-member progress.
    const withStatus = activeMissions.map((m) => ({
      ...m,
      st: missionRecords[m.id]?.status || 'NOT_STARTED',
    }));
    const done = withStatus.filter((m) => m.st === 'APPROVED' || m.st === 'PENDING');
    const open = withStatus.filter((m) => m.st !== 'APPROVED' && m.st !== 'PENDING');
    const remain = open.reduce((sum, m) => sum + (m.reward_points || 0), 0);
    const urgent = open
      .filter((m) => m.expires_at && daysFromToday(m.expires_at) !== null)
      .sort((a, b) => String(a.expires_at).localeCompare(String(b.expires_at)))[0];
    return {
      total: withStatus.length,
      done: done.length,
      open: open.length,
      remain,
      urgent,
      urgentDays: urgent?.expires_at ? daysFromToday(urgent.expires_at) : null,
    };
  }, [activeMissions, missionRecords]);
  const missionsEarned = pointsBreakdown?.missions ?? 0;
  // Server-approved missions count even if this device has no local submission record.
  const missionsDone = Math.min(
    missionStats.total,
    Math.max(missionStats.done, pointsBreakdown?.completedMissions ?? 0)
  );
  const missionPct = missionStats.total
    ? Math.round((missionsDone / missionStats.total) * 100)
    : 0;

  // Schedule: a window of 5 around the next class, or everything.
  const focus = nextIdx === -1 ? classes.length - 1 : nextIdx;
  const from = Math.max(0, Math.min(focus - 2, classes.length - SCHEDULE_WINDOW));
  const scheduleList = showAll ? classes : classes.slice(from, from + SCHEDULE_WINDOW);

  const openCourses = useMemo(
    () =>
      allEvents.filter(
        (ev) =>
          ev.event_type === 'course' &&
          isOpenUpcoming(ev) &&
          !registeredEventIds.includes(String(ev.id))
      ),
    [allEvents, registeredEventIds]
  );

  const otherActivities = useMemo(
    () =>
      allEvents
        .filter((ev) => ev.event_type !== 'course')
        .sort((a, b) => {
          const au = isOpenUpcoming(a) ? 0 : 1;
          const bu = isOpenUpcoming(b) ? 0 : 1;
          if (au !== bu) return au - bu;
          const at = new Date(a.start_time).getTime() || 0;
          const bt = new Date(b.start_time).getTime() || 0;
          return au === 0 ? at - bt : bt - at;
        })
        .slice(0, 3),
    [allEvents]
  );

  const statCard = 'relative overflow-hidden rounded-[20px] bg-white/[0.05] border border-white/12 p-3.5';

  return (
    <div className="w-full bg-[#F6F4EF] text-[#161C2C] pb-4">
      {/* ================= 1. HEADER: back, program, attendance stats ================= */}
      <header
        data-ui-id="classes-header"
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
              <h1 className="text-xl font-extrabold leading-tight truncate">คลาสเรียน</h1>
            </div>
            <Link
              href="/events/calendar"
              className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#C5A059]/70 bg-[#C5A059]/10 text-xs font-bold text-[#ECD28E] transition hover:bg-[#C5A059]/20"
            >
              <CalendarDays className="w-4 h-4" />
              <span>ลงปฏิทิน</span>
            </Link>
          </div>

          <div className="space-y-2.5">
            <div className="grid grid-cols-2 gap-2.5">
              <Link href="/privileges" className={`${statCard} hover:bg-white/[0.08] transition`}>
                <img
                  src="/images/icons/points.webp?v=2"
                  alt=""
                  aria-hidden="true"
                  className="absolute right-2 top-2 w-9 h-9 object-contain"
                />
                <p className="text-[11px] text-slate-300 pr-9">คะแนนรวมทั้งหมด</p>
                <p className="mt-2 text-2xl font-extrabold text-white tabular-nums leading-none">
                  {pointsLoading ? '…' : totalPoints.toLocaleString()}{' '}
                  <span className="text-xs font-bold text-[#ECD28E]">Pts</span>
                </p>
                {pointsBreakdown && pointsBreakdown.spent > 0 && (
                  <p className="mt-1.5 text-[11px] font-bold text-[#ECD28E]">
                    ใช้แลกสิทธิ์แล้ว {pointsBreakdown.spent.toLocaleString()} Pts
                  </p>
                )}
              </Link>
              <div className={statCard}>
                <img
                  src="/images/icons/events.webp?v=2"
                  alt=""
                  aria-hidden="true"
                  className="absolute right-2 top-2 w-9 h-9 object-contain"
                />
                <p className="text-[11px] text-slate-300 pr-9">คะแนนเข้าเรียน</p>
                <p className="mt-2 text-2xl font-extrabold text-white tabular-nums leading-none">
                  {pointsLoading ? '…' : classPoints.toLocaleString()}{' '}
                  <span className="text-xs font-bold text-[#ECD28E]">Pts</span>
                </p>
                <div className="mt-2 h-1.5 rounded-full bg-white/10 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#C5A059] to-[#ECD28E]"
                    style={{ width: `${attendanceRate}%` }}
                  />
                </div>
                <p className="mt-1.5 text-[11px] text-slate-300">
                  จากการเข้าเรียน{' '}
                  <span className="font-extrabold text-white tabular-nums">
                    {attendedCount}/{pastClasses.length}
                  </span>{' '}
                  ครั้ง
                </p>
              </div>
            </div>
            <HouseRankBanner houseId={profile?.house_id || profile?.house?.id} />
          </div>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 sm:px-6 pt-6 space-y-7">
        {/* ================= 2. NEXT / TODAY CLASS ================= */}
        <section data-ui-id="classes-next" className="space-y-3">
          <h2 className="text-base font-extrabold text-[#161C2C]">
            {nextClass?.state === 'today' ? 'คลาสวันนี้' : 'คลาสถัดไป'}
          </h2>
          {nextClass ? (
            <div
              className={`bg-white rounded-[24px] p-4 sm:p-5 space-y-4 ${
                nextClass.state === 'today'
                  ? 'border-2 border-[#DFC27D] shadow-[0_10px_28px_rgba(197,160,89,0.18)]'
                  : 'border border-[#EFE9DC] shadow-[0_8px_24px_rgba(13,19,33,0.05)]'
              }`}
            >
              <div className="flex items-center gap-3.5">
                <DateBox row={nextClass} tone="gold" />
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center gap-1.5">
                    <span className="px-2 py-0.5 rounded-full bg-[#161C2C] text-[#ECD28E] text-[10px] font-extrabold">
                      คลาส {nextClass.no}
                    </span>
                    {nextClass.state === 'today' ? (
                      <span className="px-2 py-0.5 rounded-full bg-[#D9442E] text-white text-[10px] font-extrabold">
                        วันนี้
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded-full bg-[#F6EFE0] border border-[#DFC27D]/60 text-[#9A742B] text-[10px] font-extrabold">
                        อีก {nextClass.daysUntil} วัน
                      </span>
                    )}
                  </div>
                  <h3 className="text-sm sm:text-base font-extrabold text-[#161C2C] truncate">
                    {nextClass.session.title}
                  </h3>
                  <p className="text-[11px] text-slate-500 inline-flex items-center gap-1 max-w-full">
                    <Clock className="w-3.5 h-3.5 text-[#B18A3B] shrink-0" />
                    <span className="truncate">
                      {[nextClass.session.time_text, nextClass.session.location_name]
                        .filter(Boolean)
                        .join(' · ')}
                    </span>
                  </p>
                </div>
              </div>
              {nextClass.state === 'today' ? (
                <Link
                  href={`/events/${nextClass.course.id}`}
                  className="w-full py-3.5 rounded-2xl bg-[#0D1321] hover:bg-[#18223A] text-white text-sm font-extrabold inline-flex items-center justify-center gap-2 transition"
                >
                  <QrCode className="w-4 h-4 text-[#ECD28E]" />
                  เปิด QR เช็กชื่อ
                </Link>
              ) : (
                <div className="w-full py-3.5 rounded-2xl border border-dashed border-[#DFC27D] bg-[#FBF8F1] text-slate-500 text-xs font-bold inline-flex items-center justify-center gap-2">
                  <Lock className="w-4 h-4" />
                  เปิด QR เช็กชื่อได้ในวันเรียน
                </div>
              )}
              <Link
                href={`/events/${nextClass.course.id}`}
                className="w-full flex items-center justify-center gap-1 text-xs font-bold text-[#9A742B] hover:text-[#161C2C] transition"
              >
                ดูรายละเอียดคลาส <ChevronRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          ) : (
            <div className="text-center text-xs text-slate-400 py-8 px-4 bg-white rounded-[24px] space-y-2">
              {eventsLoading ? (
                <p>กำลังโหลดตารางเรียน…</p>
              ) : classes.length > 0 ? (
                <p>เรียนครบทุกคลาสแล้ว 🎉</p>
              ) : enrolledCourses.length > 0 ? (
                <p>ยังไม่มีกำหนดการคลาสเรียน ทีมงานจะแจ้งตารางเร็วๆ นี้</p>
              ) : (
                <>
                  <p>ยังไม่ได้ลงทะเบียนคลาสเรียน</p>
                  <Link
                    href="/events/courses"
                    className="inline-flex items-center gap-1 font-bold text-[#9A742B] hover:text-[#161C2C]"
                  >
                    ดูคลาสเรียนที่เปิดรับสมัคร <ChevronRight className="w-3.5 h-3.5" />
                  </Link>
                </>
              )}
            </div>
          )}
        </section>

        {/* ================= 3. MISSIONS SUMMARY ================= */}
        <section data-ui-id="classes-missions" className="space-y-3">
          <h2 className="text-base font-extrabold text-[#161C2C]">ภารกิจ</h2>
          <div className="luxury-stage rounded-[26px] p-4 sm:p-5 text-white space-y-4 shadow-[0_14px_30px_rgba(9,13,24,0.22)]">
            <div className="flex items-center gap-3">
              <span className="w-12 h-12 rounded-2xl luxury-gold-btn flex items-center justify-center shrink-0">
                <Flag className="w-6 h-6 text-[#161C2C]" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-base font-extrabold">ภารกิจของฉัน</p>
                <p className="text-[11px] text-slate-300 truncate">หลักสูตร {PROGRAM_NAME}</p>
              </div>
              <span className="px-2.5 py-1 rounded-full border border-[#C5A059]/60 bg-[#C5A059]/10 text-[#ECD28E] text-[10px] font-extrabold shrink-0">
                เปิดอยู่ {missionStats.open}
              </span>
            </div>
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-300">ทำภารกิจไปแล้ว</span>
                <span className="font-extrabold tabular-nums">
                  <span className="text-lg text-[#ECD28E]">{missionsDone}</span> /{' '}
                  {missionStats.total} ภารกิจ
                </span>
              </div>
              <div className="h-2 rounded-full bg-white/10 overflow-hidden">
                <div
                  className="h-full rounded-full luxury-gold-btn"
                  style={{ width: `${missionPct}%` }}
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div className="rounded-[18px] bg-white/[0.06] border border-white/10 px-3.5 py-3">
                <p className="text-[11px] text-slate-300">เก็บจากภารกิจแล้ว</p>
                <p className="mt-1 text-lg font-extrabold text-[#ECD28E] tabular-nums">
                  {pointsLoading ? '…' : missionsEarned.toLocaleString()} Pts
                </p>
              </div>
              <div className="rounded-[18px] bg-white/[0.06] border border-white/10 px-3.5 py-3">
                <p className="text-[11px] text-slate-300">คะแนนที่ยังเก็บได้อีก</p>
                <p className="mt-1 text-lg font-extrabold tabular-nums">
                  {missionStats.remain.toLocaleString()} Pts
                </p>
              </div>
            </div>
            {missionStats.urgent && missionStats.urgentDays !== null && missionStats.urgentDays >= 0 && (
              <div className="rounded-2xl bg-[#3A1E24]/70 border border-[#D9442E]/25 px-3.5 py-2.5 text-[11px] text-[#F2A38F] flex items-center gap-2 w-full">
                <AlarmClock className="w-4 h-4 shrink-0" />
                <span className="truncate">
                  ใกล้ครบกำหนด · <b className="text-white">{missionStats.urgent.title}</b>{' '}
                  {missionStats.urgentDays === 0 ? 'หมดเขตวันนี้' : `เหลือ ${missionStats.urgentDays} วัน`}
                </span>
              </div>
            )}
            <Link
              href="/profile"
              className="w-full py-3.5 rounded-2xl luxury-gold-btn !text-[#12192B] text-sm font-extrabold inline-flex items-center justify-center gap-2"
            >
              จัดการภารกิจ <span>&rarr;</span>
            </Link>
          </div>
        </section>

        {/* ================= 4. CLASS SCHEDULE ================= */}
        <section data-ui-id="classes-schedule" className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-extrabold text-[#161C2C]">ตารางคลาสเรียน</h2>
            {classes.length > 0 && (
              <span className="text-xs text-slate-500">{classes.length} คลาส</span>
            )}
          </div>
          {classes.length > 0 ? (
            <div className="space-y-2.5">
              {scheduleList.map((c) => {
                const isNext = c === nextClass;
                const tone = isNext
                  ? 'gold'
                  : c.state === 'attended' || c.state === 'absent'
                  ? 'muted'
                  : 'line';
                return (
                  <Link
                    key={c.session.id}
                    href={`/events/${c.course.id}`}
                    className={`w-full text-left flex items-center gap-3.5 rounded-[22px] p-3 transition ${
                      isNext
                        ? 'bg-[#FBF3E1] border-2 border-[#DFC27D]'
                        : 'bg-white border border-[#EFE9DC] hover:border-[#DFC27D]'
                    }`}
                  >
                    <DateBox row={c} tone={tone} />
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex items-center gap-1.5">
                        <span className="text-[11px] text-slate-500">คลาส {c.no}</span>
                        {isNext && (
                          <span className="px-2 py-0.5 rounded-full bg-[#161C2C] text-[#ECD28E] text-[9px] font-extrabold">
                            คลาสถัดไป
                          </span>
                        )}
                      </div>
                      <h3 className="text-xs sm:text-sm font-extrabold text-[#161C2C] truncate">
                        {c.session.title}
                      </h3>
                      {c.state === 'attended' ? (
                        <p className="text-[11px] font-bold text-emerald-700 inline-flex items-center gap-1">
                          <Check className="w-3.5 h-3.5" />
                          เข้าเรียนแล้ว
                        </p>
                      ) : c.state === 'absent' ? (
                        <p className="text-[11px] font-bold text-[#C2412D]">ขาดเรียน</p>
                      ) : c.state === 'today' ? (
                        <p className="text-[11px] font-extrabold text-[#9A742B]">วันนี้</p>
                      ) : isNext ? (
                        <p className="text-[11px] font-extrabold text-[#9A742B]">
                          อีก {c.daysUntil} วัน
                        </p>
                      ) : (
                        <p className="text-[11px] text-slate-500">{c.session.time_text}</p>
                      )}
                    </div>
                    <ChevronRight
                      className={`w-4 h-4 shrink-0 ${isNext ? 'text-[#161C2C]' : 'text-slate-400'}`}
                    />
                  </Link>
                );
              })}
              {classes.length > SCHEDULE_WINDOW && (
                <button
                  type="button"
                  onClick={() => setShowAll((v) => !v)}
                  className="w-full flex items-center justify-center gap-1 pt-1 text-xs font-bold text-[#9A742B] hover:text-[#161C2C] transition"
                >
                  {showAll ? (
                    <>
                      ย่อตาราง <ChevronUp className="w-3.5 h-3.5" />
                    </>
                  ) : (
                    <>
                      ดูตารางทั้งหมด ({classes.length} คลาส) <ChevronRight className="w-3.5 h-3.5" />
                    </>
                  )}
                </button>
              )}
            </div>
          ) : (
            <p className="text-center text-xs text-slate-400 py-6 bg-white rounded-[22px]">
              {eventsLoading ? 'กำลังโหลดตารางเรียน…' : 'ยังไม่มีตารางคลาสเรียน'}
            </p>
          )}
        </section>

        {/* ================= 4b. OPEN COURSES (registration entry point) ================= */}
        {openCourses.length > 0 && (
          <section className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-extrabold text-[#161C2C]">คลาสเรียนเปิดรับสมัคร</h2>
              <Link
                href="/events/courses"
                className="text-xs font-bold text-[#9A742B] hover:text-[#161C2C] inline-flex items-center gap-1 transition"
              >
                ดูทั้งหมด <span>&rarr;</span>
              </Link>
            </div>
            <div className="space-y-2.5">
              {openCourses.slice(0, 3).map((course) => (
                <Link
                  key={course.id}
                  href={`/events/${course.id}`}
                  className="flex items-center gap-3.5 bg-white rounded-[22px] p-3 border border-[#EFE9DC] hover:border-[#DFC27D] transition"
                >
                  <div className="w-[52px] h-[60px] rounded-[14px] overflow-hidden bg-[#6C6251] shrink-0">
                    {course.image_url && (
                      <img
                        src={course.image_url}
                        alt=""
                        loading="lazy"
                        className="w-full h-full object-cover"
                      />
                    )}
                  </div>
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <span className="text-[11px] font-bold text-[#9A742B]">เปิดรับสมัคร</span>
                    <h3 className="text-xs sm:text-sm font-extrabold text-[#161C2C] truncate">
                      {cleanCourseTitle(course.title)}
                    </h3>
                    <p className="text-[11px] text-slate-500 truncate">
                      {[course.published_date_text, course.location_name].filter(Boolean).join(' · ')}
                    </p>
                  </div>
                  <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                </Link>
              ))}
            </div>
          </section>
        )}

        {/* ================= 5. OTHER PROGRAM ACTIVITIES ================= */}
        {otherActivities.length > 0 && (
          <section data-ui-id="classes-activities" className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-extrabold text-[#161C2C]">กิจกรรมอื่นๆ ในโครงการ</h2>
              <Link
                href="/events"
                className="text-xs font-bold text-[#9A742B] hover:text-[#161C2C] inline-flex items-center gap-1 transition"
              >
                <span>ดูทั้งหมด</span>
                <span>&rarr;</span>
              </Link>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {otherActivities.map((ev) => (
                <Link
                  key={ev.id}
                  href={`/events/${ev.id}`}
                  className="relative block h-[150px] rounded-[24px] overflow-hidden bg-[#0D1321] shadow-[0_10px_26px_rgba(13,19,33,0.14)] group"
                >
                  {ev.image_url && (
                    <img
                      src={ev.image_url}
                      alt={ev.title}
                      loading="lazy"
                      className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    />
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-[#090E1A] via-[#090E1A]/55 to-[#090E1A]/10" />
                  <div className="relative z-10 h-full p-4 flex flex-col justify-between text-white">
                    <span className="self-start px-2.5 py-1 rounded-full bg-[#0D1321]/80 backdrop-blur-md text-[10px] font-bold">
                      {ev.event_category_badge ||
                        (isOpenUpcoming(ev) ? 'กิจกรรม' : 'กิจกรรมที่ผ่านมา')}
                    </span>
                    <div>
                      <p className="text-[11px] font-extrabold text-[#ECD28E]">
                        {ev.published_date_text || ''}
                      </p>
                      <h3 className="text-sm sm:text-base font-extrabold leading-snug line-clamp-2">
                        {ev.title}
                      </h3>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
