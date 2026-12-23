'use client';

import React, { useMemo, useState, useEffect, useRef } from 'react';
import { useLiffAuth } from '@/contexts/LiffContext';
import { useMemberPoints } from '@/hooks/useMemberPoints';
import { mockHouses } from '@/lib/mockData';
import { NotificationItem, PrivilegeCategory } from '@/types';
import { useEvents, useHouses, usePrivileges } from '@/hooks/useServerData';
import { fetchCollection } from '@/lib/collectionsClient';
import { WebLoginModal } from '@/components/layout/WebLoginModal';
import { GlobalSearchModal } from '@/components/layout/GlobalSearchModal';
import { HeroStageView } from '@/components/home/HeroStage.view';
import {
  UpcomingScheduleItem,
  UpcomingScheduleView,
} from '@/components/home/UpcomingSchedule.view';
import { PrivilegesCarouselView } from '@/components/home/PrivilegesCarousel.view';
import { SponsorDealsView } from '@/components/home/SponsorDeals.view';
import { FeatureShortcutsView } from '@/components/home/FeatureShortcuts.view';
import { YConnectBandView } from '@/components/home/YConnectBand.view';
import {
  formatMemberCode,
  MissionSubmissionRecord,
  normalizeMissionRecords,
  safeReadLocalStorage,
} from '@/components/profile/profileUtils';
import { getCourseSummary, readCourseSessionCheckins } from '@/lib/courseUtils';

const PRIVILEGE_FILTERS: { label: string; value: PrivilegeCategory }[] = [
  { label: 'สำหรับคุณ', value: 'All' },
  { label: 'ร้านอร่อย', value: 'Food & Drink' },
  { label: 'ไลฟ์สไตล์', value: 'Lifestyle' },
  { label: 'ท่องเที่ยว', value: 'Travel' },
  { label: 'ช้อปปิ้ง', value: 'Shopping' },
];

const THAI_SHORT_WEEKDAYS = ['อา.', 'จ.', 'อ.', 'พ.', 'พฤ.', 'ศ.', 'ส.'];
const THAI_SHORT_MONTHS = [
  'ม.ค.',
  'ก.พ.',
  'มี.ค.',
  'เม.ย.',
  'พ.ค.',
  'มิ.ย.',
  'ก.ค.',
  'ส.ค.',
  'ก.ย.',
  'ต.ค.',
  'พ.ย.',
  'ธ.ค.',
];

interface UpcomingFeedItem extends UpcomingScheduleItem {
  sortTime: number;
}

function computeCountdownLabel(targetIso: string): { label: string; daysDiff: number } {
  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const target = new Date(targetIso);
  if (Number.isNaN(target.getTime())) {
    return { label: 'เร็วๆ นี้', daysDiff: 999 };
  }
  const targetStart = new Date(target.getFullYear(), target.getMonth(), target.getDate()).getTime();
  const diff = Math.round((targetStart - todayStart) / 86400000);
  if (diff <= 0) return { label: 'วันนี้', daysDiff: diff };
  return { label: `อีก ${diff} วัน`, daysDiff: diff };
}

function formatShortLocation(loc?: string): string {
  if (!loc) return 'FTI Tower';
  return loc.replace('สภาอุตสาหกรรมแห่งประเทศไทย ', '').replace(/^\((.+)\)$/, '$1');
}

export default function HomePage() {
  const { profile } = useLiffAuth();
  const { total: computedPoints } = useMemberPoints(Boolean(profile));
  const [mounted, setMounted] = useState(false);
  const [isCardFlipped, setIsCardFlipped] = useState(false);
  const [isLoginModalOpen, setIsLoginModalOpen] = useState(false);
  const [isSearchModalOpen, setIsSearchModalOpen] = useState(false);
  const [readNotificationIds, setReadNotificationIds] = useState<string[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const { events: serverEvents } = useEvents();
  const { privileges: serverPrivileges } = usePrivileges();
  const { houses: serverHouses } = useHouses();
  const [selectedPrivCategory, setSelectedPrivCategory] = useState<PrivilegeCategory>('All');
  const [sessionCheckins, setSessionCheckins] = useState<Record<string, boolean>>({});
  const [missionRecords, setMissionRecords] = useState<Record<string, MissionSubmissionRecord>>({});
  const [registeredEventIds, setRegisteredEventIds] = useState<string[]>([]);

  const upcomingScrollRef = useRef<HTMLDivElement | null>(null);
  const privScrollRef = useRef<HTMLDivElement | null>(null);
  const [activeUpcomingIdx, setActiveUpcomingIdx] = useState(0);
  const [activePrivIdx, setActivePrivIdx] = useState(0);

  useEffect(() => {
    setMounted(true);
    if (typeof window !== 'undefined') {
      try {
        const readIds = JSON.parse(localStorage.getItem('yfti_notifications_read') || '[]');
        if (Array.isArray(readIds)) setReadNotificationIds(readIds);

        const regs = JSON.parse(localStorage.getItem('yfti_event_registrations') || '[]');
        if (Array.isArray(regs)) {
          setRegisteredEventIds(
            regs
              .filter((r: any) => r.status === 'APPROVED' || r.status === 'PENDING')
              .map((r: any) => String(r.eventId))
          );
        }
      } catch {}
    }
    let cancelled = false;
    fetchCollection<NotificationItem>('notifications').then((items) => {
      if (!cancelled && items) setNotifications(items);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!mounted) return;
    setSessionCheckins(readCourseSessionCheckins(profile?.id));
    const scopedKey = profile?.id ? `yfti_mission_submissions_${profile.id}` : null;
    const rawScoped = scopedKey ? safeReadLocalStorage<unknown>(scopedKey, null) : null;
    const rawLegacy =
      rawScoped === null ? safeReadLocalStorage<unknown>('yfti_mission_submissions', null) : null;
    setMissionRecords(normalizeMissionRecords(rawScoped ?? rawLegacy));
  }, [mounted, profile?.id]);

  const unreadCount = useMemo(
    () => notifications.filter((n) => !readNotificationIds.includes(n.id)).length,
    [notifications, readNotificationIds]
  );

  const allEventsCombined = serverEvents;

  const upcomingFeed = useMemo<UpcomingFeedItem[]>(() => {
    const items: UpcomingFeedItem[] = [];

    for (const ev of allEventsCombined) {
      if (ev.status !== 'UPCOMING') continue;

      if (ev.event_type === 'course' && ev.sessions && ev.sessions.length > 0) {
        const isEnrolled = registeredEventIds.includes(String(ev.id));
        if (isEnrolled) {
          const summary = getCourseSummary(ev, sessionCheckins, missionRecords);
          const nextSes = summary.nextSession;
          if (nextSes) {
            const d = new Date(nextSes.start_time);
            const validDate = !Number.isNaN(d.getTime());
            const { label } = computeCountdownLabel(nextSes.start_time);
            items.push({
              id: `ses-${nextSes.id}`,
              href: `/events/${ev.id}`,
              badgeLabel: 'คลาสเรียน',
              countdownText: label,
              title: nextSes.title,
              timeAndLocation: `${nextSes.time_text} · ${formatShortLocation(nextSes.location_name)}`,
              weekdayShort: validDate ? THAI_SHORT_WEEKDAYS[d.getDay()] : 'ส.',
              dayNumber: validDate ? String(d.getDate()) : '12',
              monthShort: validDate ? THAI_SHORT_MONTHS[d.getMonth()] : 'ธ.ค.',
              sortTime: validDate ? d.getTime() : Number.MAX_SAFE_INTEGER,
            });
            continue;
          }
        }
      }

      const d = new Date(ev.start_time);
      const validDate = !Number.isNaN(d.getTime());
      const endD = new Date(ev.end_time);
      const timeRange =
        validDate && !Number.isNaN(endD.getTime())
          ? `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}–${String(
              endD.getHours()
            ).padStart(2, '0')}:${String(endD.getMinutes()).padStart(2, '0')} น.`
          : '09:00–16:00 น.';
      const { label } = computeCountdownLabel(ev.start_time);

      items.push({
        id: `ev-${ev.id}`,
        href: `/events/${ev.id}`,
        badgeLabel: ev.event_type === 'course' ? 'คลาสเรียน' : 'กิจกรรม',
        countdownText: label,
        title: ev.title,
        timeAndLocation: `${timeRange} · ${formatShortLocation(ev.location_name)}`,
        weekdayShort: validDate ? THAI_SHORT_WEEKDAYS[d.getDay()] : 'ศ.',
        dayNumber: validDate ? String(d.getDate()) : '15',
        monthShort: validDate ? THAI_SHORT_MONTHS[d.getMonth()] : 'ม.ค.',
        sortTime: validDate ? d.getTime() : Number.MAX_SAFE_INTEGER,
      });
    }

    return items.sort((a, b) => a.sortTime - b.sortTime).slice(0, 3);
  }, [allEventsCombined, registeredEventIds, sessionCheckins, missionRecords]);

  const filteredPrivileges = useMemo(() => {
    const list =
      selectedPrivCategory === 'All'
        ? serverPrivileges
        : serverPrivileges.filter((p) => p.category === selectedPrivCategory);
    return list.slice(0, 4);
  }, [selectedPrivCategory, serverPrivileges]);

  useEffect(() => {
    setActivePrivIdx(0);
    if (privScrollRef.current) {
      privScrollRef.current.scrollTo({ left: 0 });
    }
  }, [selectedPrivCategory]);

  const activeProfile = mounted ? profile : null;
  const isAdmin =
    activeProfile?.role === 'SUPER_ADMIN' || activeProfile?.role === 'HOUSE_ADMIN';

  const normalizedHouseId = (
    activeProfile?.house_id ||
    activeProfile?.house?.id ||
    ''
  ).replace(/-/g, '_');

  const displayHouseName =
    serverHouses.find((h) => h.id === normalizedHouseId)?.name ||
    mockHouses.find((h) => h.id === normalizedHouseId)?.name ||
    activeProfile?.house?.name ||
    'YFTI 11';

  const xp = activeProfile?.xp_balance ?? 0;
  const tier =
    activeProfile?.tier || (xp >= 2000 ? 'Platinum' : xp >= 1000 ? 'Gold' : 'Silver');
  const points = activeProfile ? computedPoints : 0;
  const memberCode = formatMemberCode(activeProfile?.id);

  const handleUpcomingScroll = () => {
    const el = upcomingScrollRef.current;
    if (!el || el.clientWidth === 0) return;
    const idx = Math.round(el.scrollLeft / el.clientWidth);
    setActiveUpcomingIdx(Math.max(0, Math.min(upcomingFeed.length - 1, idx)));
  };

  const handlePrivScroll = () => {
    const el = privScrollRef.current;
    if (!el) return;
    const maxScroll = el.scrollWidth - el.clientWidth;
    if (maxScroll <= 0) {
      setActivePrivIdx(0);
      return;
    }
    const ratio = el.scrollLeft / maxScroll;
    const idx = Math.round(ratio * Math.max(0, filteredPrivileges.length - 1));
    setActivePrivIdx(Math.max(0, Math.min(filteredPrivileges.length - 1, idx)));
  };

  return (
    <div className="w-full bg-[#F6F4EF] text-[#161C2C] pb-4">
      {/* ================= 1. OBSIDIAN LUXURY STAGE (GREETING + MEMBER CARD + POINTS ROW) ================= */}
      <HeroStageView
        activeProfile={activeProfile}
        isAdmin={isAdmin}
        unreadCount={unreadCount}
        displayHouseName={displayHouseName}
        memberCode={memberCode}
        tier={tier}
        points={points}
        isCardFlipped={isCardFlipped}
        onToggleFlip={() => setIsCardFlipped((prev) => !prev)}
        onOpenSearch={() => setIsSearchModalOpen(true)}
        onOpenLogin={() => setIsLoginModalOpen(true)}
      />

      {/* ================= 2. UPCOMING SCHEDULE CAROUSEL (กำลังจะมาถึง) ================= */}
      <UpcomingScheduleView
        items={upcomingFeed}
        scrollRef={upcomingScrollRef}
        activeIndex={activeUpcomingIdx}
        onScroll={handleUpcomingScroll}
        onSelectIndex={(idx) => {
          const el = upcomingScrollRef.current;
          if (el) {
            el.scrollTo({ left: idx * el.clientWidth, behavior: 'smooth' });
          }
          setActiveUpcomingIdx(idx);
        }}
      />

      {/* ================= 3. PRIVILEGES PEEK CAROUSEL (สิทธิพิเศษสำหรับคุณ) ================= */}
      <PrivilegesCarouselView
        filters={PRIVILEGE_FILTERS}
        selectedCategory={selectedPrivCategory}
        onSelectCategory={setSelectedPrivCategory}
        privileges={filteredPrivileges}
        scrollRef={privScrollRef}
        activeIndex={activePrivIdx}
        onScroll={handlePrivScroll}
      />

      {/* ================= 3.5 SPONSOR DEALS ================= */}
      <SponsorDealsView />

      {/* ================= 4. THREE FEATURE SHORTCUT CARDS (คลาสเรียน | กิจกรรม | ข่าวสาร) ================= */}
      <FeatureShortcutsView />

      {/* ================= 5. Y CONNECT DARK OBSIDIAN BAND (8 INDUSTRY TILES) ================= */}
      <YConnectBandView />

      <WebLoginModal isOpen={isLoginModalOpen} onClose={() => setIsLoginModalOpen(false)} />
      <GlobalSearchModal isOpen={isSearchModalOpen} onClose={() => setIsSearchModalOpen(false)} />
    </div>
  );
}
