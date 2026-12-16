'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ModalPortal } from '@/components/ui/ModalPortal';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useLiffAuth } from '@/contexts/LiffContext';
import { yftiParticipants } from '@/lib/mockData';
import { fetchCollection, upsertCollection } from '@/lib/collectionsClient';
import { QrScannerModal } from '@/components/admin/QrScannerModal';
import { MissionReviewList } from '@/components/admin/MissionReviewList';
import { MissionManager } from '@/components/admin/MissionManager';
import { MemberApprovalList } from '@/components/admin/MemberApprovalList';
import { PrivilegeManager } from '@/components/admin/PrivilegeManager';
import { EventManager } from '@/components/admin/EventManager';
import type { MissionSubmission } from '@/types';
import {
  QrCode,
  Users,
  Award,
  AlertCircle,
  ShieldCheck,
  CheckCircle2,
  XCircle,
  FileCheck,
  Image as ImageIcon,
  X,
  LayoutDashboard,
  UserCheck,
  Calendar,
  Gift,
  Target,
  ChevronRight,
  Search,
  Inbox,
  RefreshCw,
} from 'lucide-react';

interface EventRegistrationRecord {
  id: string;
  eventId: string;
  eventTitle: string;
  applicantName: string;
  applicantPhone?: string;
  ticketType?: string;
  amount?: number;
  slipName?: string;
  slipDataUrl?: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  createdAt?: string;
}

type AdminTab = 'overview' | 'members' | 'events' | 'privileges' | 'missions';
type RegFilter = 'PENDING' | 'APPROVED' | 'REJECTED' | 'ALL';

const TAB_KEYS: AdminTab[] = ['overview', 'members', 'events', 'privileges', 'missions'];

const ROLE_LABEL: Record<string, string> = {
  SUPER_ADMIN: 'Super Admin',
  HOUSE_ADMIN: 'House Admin',
};

const CARD = 'bg-white rounded-2xl shadow-[0_8px_26px_rgba(13,19,33,0.05)]';

function isPendingApplication(a: Record<string, unknown>): boolean {
  return (
    (a.role === 'PENDING' ||
      a.approval_status === 'PENDING' ||
      (typeof a.cohort_batch === 'string' && a.cohort_batch.includes('PENDING'))) &&
    a.approval_status !== 'REJECTED'
  );
}

export default function AdminPage() {
  const { profile } = useLiffAuth();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  // Tab lives in the URL (?tab=…) so refresh and back/forward keep the admin's place.
  const tabParam = searchParams.get('tab') as AdminTab | null;
  const activeTab: AdminTab = tabParam && TAB_KEYS.includes(tabParam) ? tabParam : 'overview';
  const [eventsSubTab, setEventsSubTab] = useState<'manage' | 'approvals'>('manage');
  const [missionsSubTab, setMissionsSubTab] = useState<'manage' | 'reviews'>('manage');

  const goTo = useCallback(
    (tab: AdminTab, sub?: 'approvals' | 'reviews' | 'manage') => {
      if (tab === 'events' && sub) setEventsSubTab(sub === 'approvals' ? 'approvals' : 'manage');
      if (tab === 'missions' && sub) setMissionsSubTab(sub === 'reviews' ? 'reviews' : 'manage');
      const params = new URLSearchParams(searchParams.toString());
      if (tab === 'overview') params.delete('tab');
      else params.set('tab', tab);
      const qs = params.toString();
      router.replace(`${pathname}${qs ? `?${qs}` : ''}`, { scroll: false });
    },
    [pathname, router, searchParams]
  );

  const [isScannerOpen, setIsScannerOpen] = useState(false);
  const [lastCheckinResult, setLastCheckinResult] = useState<any | null>(null);
  const [registrations, setRegistrations] = useState<EventRegistrationRecord[]>([]);
  const [regsLoading, setRegsLoading] = useState(true);
  const [regFilter, setRegFilter] = useState<RegFilter>('PENDING');
  const [regSearch, setRegSearch] = useState('');
  const [busyRegId, setBusyRegId] = useState<string | null>(null);
  const [previewSlipUrl, setPreviewSlipUrl] = useState<string | null>(null);
  const [toast, setToast] = useState<{ tone: 'ok' | 'error'; text: string } | null>(null);

  const [pendingMembersCount, setPendingMembersCount] = useState(0);
  const [pendingMissionCount, setPendingMissionCount] = useState(0);
  const [eventsCount, setEventsCount] = useState(0);
  const [privilegesCount, setPrivilegesCount] = useState(0);
  const [activeMissionsCount, setActiveMissionsCount] = useState(0);
  // null = still checking; false = the API will reject admin actions (session missing/expired)
  const [serverAdminSession, setServerAdminSession] = useState<boolean | null>(null);

  const isAdmin = profile?.role === 'SUPER_ADMIN' || profile?.role === 'HOUSE_ADMIN';

  const showToast = useCallback((tone: 'ok' | 'error', text: string) => {
    setToast({ tone, text });
    setTimeout(() => setToast(null), 3200);
  }, []);

  const loadDashboard = useCallback(() => {
    let cancelled = false;
    const json = (url: string) =>
      fetch(url, { cache: 'no-store' }).then((res) => (res.ok ? res.json() : null)).catch(() => null);

    json('/api/auth/session').then((data) => {
      if (cancelled) return;
      const role = data?.session?.role;
      setServerAdminSession(role === 'SUPER_ADMIN' || role === 'HOUSE_ADMIN');
    });

    setRegsLoading(true);
    fetchCollection<EventRegistrationRecord>('event-registrations').then((items) => {
      if (cancelled) return;
      if (items) setRegistrations(items);
      setRegsLoading(false);
    });

    fetchCollection<MissionSubmission>('mission-submissions').then((items) => {
      if (!cancelled && items) setPendingMissionCount(items.filter((s) => s.status === 'PENDING').length);
    });

    json('/api/members/applications').then((data) => {
      if (!cancelled && Array.isArray(data?.applications)) {
        setPendingMembersCount(data.applications.filter(isPendingApplication).length);
      }
    });
    json('/api/events').then((data) => {
      if (!cancelled && Array.isArray(data?.events)) setEventsCount(data.events.length);
    });
    json('/api/privileges').then((data) => {
      if (!cancelled && Array.isArray(data?.privileges)) setPrivilegesCount(data.privileges.length);
    });
    json('/api/missions?activeOnly=true').then((data) => {
      if (!cancelled && Array.isArray(data?.missions)) setActiveMissionsCount(data.missions.length);
    });

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!isAdmin) return;
    return loadDashboard();
  }, [isAdmin, loadDashboard]);

  const handleUpdateRegStatus = async (regId: string, status: 'APPROVED' | 'REJECTED') => {
    const previous = registrations.find((r) => r.id === regId)?.status;
    setBusyRegId(regId);
    setRegistrations((prev) => prev.map((r) => (r.id === regId ? { ...r, status } : r)));
    const ok = await upsertCollection('event-registrations', [{ id: regId, status }]);
    setBusyRegId(null);
    if (!ok) {
      setRegistrations((prev) =>
        prev.map((r) => (r.id === regId && previous ? { ...r, status: previous } : r))
      );
      showToast('error', 'บันทึกไม่สำเร็จ กรุณาเข้าสู่ระบบผู้ดูแลอีกครั้งแล้วลองใหม่');
      return;
    }
    showToast('ok', status === 'APPROVED' ? 'อนุมัติและออกบัตรเรียบร้อย' : 'ปฏิเสธการสมัครแล้ว');
  };

  const pendingEventRegs = registrations.filter((r) => r.status === 'PENDING').length;

  const visibleRegs = useMemo(() => {
    const q = regSearch.trim().toLowerCase();
    return registrations.filter((r) => {
      if (regFilter !== 'ALL' && r.status !== regFilter) return false;
      if (!q) return true;
      return (
        (r.applicantName || '').toLowerCase().includes(q) ||
        (r.eventTitle || '').toLowerCase().includes(q) ||
        (r.applicantPhone || '').includes(q)
      );
    });
  }, [registrations, regFilter, regSearch]);

  if (!isAdmin) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] text-center p-6">
        <div className="w-12 h-12 rounded-2xl bg-[#FBF6EC] flex items-center justify-center text-[#B38728] mb-3 shadow-[0_8px_26px_rgba(13,19,33,0.05)]">
          <AlertCircle className="w-6 h-6" />
        </div>
        <h2 className="text-sm font-bold text-[#1E2538] mb-1">Access Restricted</h2>
        <p className="text-xs text-slate-500 max-w-xs leading-relaxed">
          หน้านี้สงวนสิทธิ์เฉพาะผู้ดูแลระบบ (House Admin / Super Admin) เท่านั้น
        </p>
      </div>
    );
  }

  const totalTodo = pendingMembersCount + pendingEventRegs + pendingMissionCount;

  const tabs: {
    key: AdminTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
  }[] = [
    { key: 'overview', label: 'ภาพรวม', icon: LayoutDashboard, badge: totalTodo },
    { key: 'members', label: 'สมาชิก', icon: UserCheck, badge: pendingMembersCount },
    { key: 'events', label: 'Events', icon: Calendar, badge: pendingEventRegs },
    { key: 'privileges', label: 'Privileges', icon: Gift },
    { key: 'missions', label: 'ภารกิจ & QR', icon: Target, badge: pendingMissionCount },
  ];

  const todoItems = [
    {
      key: 'members',
      label: 'สมาชิกรออนุมัติ',
      hint: 'ตรวจสอบใบสมัครและผูกบัญชี LINE',
      count: pendingMembersCount,
      icon: UserCheck,
      onClick: () => goTo('members'),
    },
    {
      key: 'regs',
      label: 'สมัครกิจกรรม & สลิปรอตรวจ',
      hint: 'ตรวจสลิปโอนเงินและออกบัตรเข้างาน',
      count: pendingEventRegs,
      icon: FileCheck,
      onClick: () => {
        setRegFilter('PENDING');
        goTo('events', 'approvals');
      },
    },
    {
      key: 'missions',
      label: 'ภารกิจรอตรวจหลักฐาน',
      hint: 'อนุมัติหลักฐานเพื่อมอบแต้มให้สมาชิก',
      count: pendingMissionCount,
      icon: Target,
      onClick: () => goTo('missions', 'reviews'),
    },
  ];

  const kpis = [
    { label: 'รายชื่อในรุ่น', value: `${yftiParticipants.length} คน`, icon: Users, onClick: () => goTo('members') },
    { label: 'Events & คอร์ส', value: `${eventsCount} รายการ`, icon: Calendar, onClick: () => goTo('events', 'manage') },
    { label: 'Privileges', value: `${privilegesCount} สิทธิ์`, icon: Gift, onClick: () => goTo('privileges') },
    { label: 'ภารกิจที่เปิดอยู่', value: `${activeMissionsCount} ภารกิจ`, icon: Target, onClick: () => goTo('missions', 'manage') },
  ];

  const regFilters: { key: RegFilter; label: string }[] = [
    { key: 'PENDING', label: 'รอตรวจ' },
    { key: 'APPROVED', label: 'อนุมัติแล้ว' },
    { key: 'REJECTED', label: 'ปฏิเสธ' },
    { key: 'ALL', label: 'ทั้งหมด' },
  ];

  return (
    <div className="w-full pb-4">
      {/* Sticky obsidian header with embedded tabs */}
      <section className="sticky top-0 md:top-24 z-30 luxury-stage text-white pt-4 pb-4 px-4 sm:px-6 rounded-b-[28px] shadow-[0_14px_34px_rgba(9,13,24,0.28)] overflow-hidden">
        <div
          aria-hidden="true"
          className="absolute inset-0 pointer-events-none"
          style={{ background: 'radial-gradient(90% 80% at 85% 0%, rgba(197,155,56,0.16) 0%, transparent 65%)' }}
        />
        <div className="relative z-10 max-w-5xl mx-auto space-y-3.5">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="inline-flex items-center gap-1 text-[10px] uppercase font-bold tracking-[0.2em] text-[#ECD28E]">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Admin Console</span>
              </div>
              <h1 className="text-xl sm:text-2xl tracking-tight leading-tight truncate">
                <span className="font-extrabold">ศูนย์จัดการระบบ</span>{' '}
                <span className="font-light text-[#ECD28E]">ELITE 11</span>
              </h1>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={loadDashboard}
                aria-label="รีเฟรชข้อมูล"
                className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/15 backdrop-blur-md flex items-center justify-center transition"
              >
                <RefreshCw className="w-4 h-4" />
              </button>
              <span className="badge-gold-metallic text-[11px] font-bold px-3 py-1.5 rounded-full">
                {ROLE_LABEL[profile.role] || profile.role}
              </span>
            </div>
          </div>

          <nav className="flex gap-1.5 overflow-x-auto no-scrollbar -mr-4 pr-4 sm:mr-0 sm:pr-0" aria-label="เมนูผู้ดูแลระบบ">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => goTo(tab.key)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`px-3.5 py-2 rounded-full text-xs font-bold flex items-center gap-1.5 shrink-0 transition ${
                    isActive ? 'luxury-gold-btn' : 'bg-white/10 text-white/85 hover:bg-white/15'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{tab.label}</span>
                  {typeof tab.badge === 'number' && tab.badge > 0 && (
                    <span
                      className={`min-w-[18px] px-1.5 rounded-full text-[10px] font-black tabular-nums ${
                        isActive ? 'bg-[#1E2538] text-[#ECD28E]' : 'bg-rose-500 text-white'
                      }`}
                    >
                      {tab.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>
      </section>

      {/* No z-index here: it would create a stacking context and trap the managers' fixed
          modals (z-50) underneath the sticky header (z-30). */}
      <div className="relative max-w-5xl mx-auto px-4 sm:px-6 pt-5 space-y-4">
        {/* The API trusts only the server session: warn before actions silently fail. */}
        {serverAdminSession === false && (
          <div className={`${CARD} p-3.5 flex items-start gap-2.5 bg-amber-50`}>
            <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <div className="text-xs text-amber-900 leading-relaxed">
              <p className="font-bold">เซสชันผู้ดูแลบนเซิร์ฟเวอร์หมดอายุหรือยังไม่ได้เข้าสู่ระบบ</p>
              <p>
                คุณยังเห็นหน้านี้ได้ แต่การบันทึก อนุมัติ หรือแก้ไขจะไม่สำเร็จ กรุณาออกจากระบบแล้วเข้าสู่ระบบใหม่
              </p>
            </div>
          </div>
        )}

        {/* ================= TAB: OVERVIEW ================= */}
        {activeTab === 'overview' && (
          <div className="space-y-4">
            {/* To-do inbox */}
            <div className={`${CARD} p-4 space-y-3`}>
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-extrabold text-[#1E2538] flex items-center gap-2">
                  <Inbox className="w-4 h-4 text-[#B38728]" />
                  งานที่รอดำเนินการ
                </h2>
                <span className="text-[11px] font-bold text-slate-500 tabular-nums">
                  {totalTodo === 0 ? 'ไม่มีงานค้าง' : `${totalTodo} รายการ`}
                </span>
              </div>
              <div className="divide-y divide-slate-100">
                {todoItems.map((item) => {
                  const Icon = item.icon;
                  const hasWork = item.count > 0;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={item.onClick}
                      className="w-full flex items-center gap-3 py-3 text-left group"
                    >
                      <div
                        className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                          hasWork ? 'bg-[#FBF6EC] text-[#9A7320]' : 'bg-slate-50 text-slate-300'
                        }`}
                      >
                        <Icon className="w-5 h-5" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className={`text-xs font-extrabold ${hasWork ? 'text-[#1E2538]' : 'text-slate-400'}`}>
                          {item.label}
                        </p>
                        <p className="text-[11px] text-slate-500 truncate">{item.hint}</p>
                      </div>
                      <span
                        className={`min-w-[28px] text-center px-2 py-0.5 rounded-full text-xs font-black tabular-nums ${
                          hasWork ? 'bg-rose-50 text-rose-600' : 'bg-slate-50 text-slate-400'
                        }`}
                      >
                        {item.count}
                      </span>
                      <ChevronRight className="w-4 h-4 text-slate-300 group-hover:text-[#B38728] transition" />
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Fast check-in */}
            <div className="luxury-stage rounded-2xl p-4 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-[0_14px_34px_rgba(9,13,24,0.18)]">
              <div>
                <span className="text-[10px] uppercase font-bold tracking-wider text-[#ECD28E]">Fast Check-in</span>
                <h2 className="text-sm font-bold mt-1">เปิดกล้องสแกน QR หน้างาน</h2>
                <p className="text-xs text-white/70 mt-0.5">สแกนบัตรสมาชิก เช็คชื่อ และแจกแต้ม/XP อัตโนมัติ</p>
              </div>
              <button
                type="button"
                onClick={() => setIsScannerOpen(true)}
                className="luxury-gold-btn sm:w-auto w-full px-5 py-2.5 rounded-full font-bold text-xs flex items-center justify-center gap-2 transition active:scale-[0.98] shrink-0"
              >
                <QrCode className="w-4 h-4" />
                เริ่มสแกน QR Code
              </button>
            </div>

            {lastCheckinResult && (
              <div className={`${CARD} p-3 flex items-center gap-1.5 text-xs font-bold text-emerald-700`}>
                <Award className="w-4 h-4 text-emerald-600" />
                เช็คอินล่าสุด: {lastCheckinResult.memberName || lastCheckinResult.lineUserId}
              </div>
            )}

            {/* KPIs */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {kpis.map((kpi) => {
                const Icon = kpi.icon;
                return (
                  <button
                    key={kpi.label}
                    type="button"
                    onClick={kpi.onClick}
                    className={`${CARD} p-3.5 text-left transition hover:shadow-[0_10px_30px_rgba(13,19,33,0.09)]`}
                  >
                    <div className="flex items-center gap-1.5 text-slate-500 text-[11px] mb-1">
                      <Icon className="w-3.5 h-3.5 text-[#B38728]" />
                      <span>{kpi.label}</span>
                    </div>
                    <p className="text-lg font-black text-[#1E2538] tabular-nums">{kpi.value}</p>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* ================= TAB: MEMBERS ================= */}
        {activeTab === 'members' && <MemberApprovalList />}

        {/* ================= TAB: EVENTS ================= */}
        {activeTab === 'events' && (
          <div className="space-y-4">
            <SubTabs
              value={eventsSubTab}
              onChange={(v) => setEventsSubTab(v as 'manage' | 'approvals')}
              items={[
                { key: 'manage', label: 'จัดการกิจกรรม', icon: Calendar, count: eventsCount },
                { key: 'approvals', label: 'อนุมัติสมัคร & สลิป', icon: FileCheck, alert: pendingEventRegs },
              ]}
            />

            {eventsSubTab === 'manage' ? (
              <EventManager onCountChange={setEventsCount} />
            ) : (
              <div className={`${CARD} p-4 space-y-3`}>
                <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 justify-between">
                  <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
                    {regFilters.map((f) => {
                      const count =
                        f.key === 'ALL' ? registrations.length : registrations.filter((r) => r.status === f.key).length;
                      const active = regFilter === f.key;
                      return (
                        <button
                          key={f.key}
                          type="button"
                          onClick={() => setRegFilter(f.key)}
                          className={`px-3 py-1.5 rounded-full text-[11px] font-bold shrink-0 transition ${
                            active ? 'bg-[#1E2538] text-white' : 'bg-[#F6F4EF] text-slate-600 hover:bg-[#EFE9DD]'
                          }`}
                        >
                          {f.label} <span className="tabular-nums opacity-70">{count}</span>
                        </button>
                      );
                    })}
                  </div>
                  <div className="relative sm:w-64">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="search"
                      value={regSearch}
                      onChange={(e) => setRegSearch(e.target.value)}
                      placeholder="ค้นหาชื่อ กิจกรรม หรือเบอร์โทร"
                      className="w-full pl-8 pr-3 py-2 bg-[#F6F4EF] rounded-full text-xs outline-none focus:ring-2 focus:ring-[#C5A059]/50"
                    />
                  </div>
                </div>

                {regsLoading ? (
                  <div className="space-y-2">
                    {[0, 1, 2].map((i) => (
                      <div key={i} className="h-20 rounded-xl skeleton-shimmer" />
                    ))}
                  </div>
                ) : visibleRegs.length === 0 ? (
                  <div className="text-center py-10 text-xs text-slate-400 bg-[#FAF8F4] rounded-xl">
                    {registrations.length === 0
                      ? 'ยังไม่มีรายการสมัครกิจกรรม'
                      : regFilter === 'PENDING' && !regSearch
                        ? 'ไม่มีรายการรอตรวจ 🎉'
                        : 'ไม่พบรายการที่ตรงกับตัวกรอง'}
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {visibleRegs.map((reg) => (
                      <div key={reg.id} className="p-3 rounded-xl bg-[#FAF8F4] space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-[#1E2538] truncate">{reg.eventTitle}</p>
                            <p className="text-[11px] text-slate-500">
                              <span className="font-semibold text-slate-700">{reg.applicantName}</span>
                              {reg.applicantPhone ? ` • ${reg.applicantPhone}` : ''} •{' '}
                              {reg.ticketType === 'MEMBER' || reg.ticketType === 'สมาชิก YFTI' ? 'สมาชิก' : 'บุคคลทั่วไป'} •{' '}
                              <span className="tabular-nums">฿{Number(reg.amount || 0).toLocaleString()}</span>
                            </p>
                            <p className="text-[10px] text-slate-400 mt-0.5">
                              {reg.slipName ? `สลิป: ${reg.slipName} • ` : ''}
                              {reg.createdAt || ''}
                            </p>
                          </div>
                          {reg.slipDataUrl && (
                            <button
                              type="button"
                              onClick={() => setPreviewSlipUrl(reg.slipDataUrl!)}
                              className="shrink-0 px-3 py-1.5 rounded-full bg-white text-[11px] font-bold text-[#1E2538] shadow-sm hover:shadow flex items-center gap-1"
                            >
                              <ImageIcon className="w-3.5 h-3.5 text-[#B38728]" />
                              ดูสลิป
                            </button>
                          )}
                        </div>

                        {reg.status === 'PENDING' ? (
                          <div className="flex gap-2 pt-1">
                            <button
                              type="button"
                              disabled={busyRegId === reg.id}
                              onClick={() => handleUpdateRegStatus(reg.id, 'APPROVED')}
                              className="flex-1 py-2 rounded-full bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-bold flex items-center justify-center gap-1 transition"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" /> อนุมัติ
                            </button>
                            <button
                              type="button"
                              disabled={busyRegId === reg.id}
                              onClick={() => handleUpdateRegStatus(reg.id, 'REJECTED')}
                              className="px-4 py-2 rounded-full bg-rose-50 hover:bg-rose-100 disabled:opacity-60 text-rose-700 text-xs font-bold flex items-center justify-center gap-1 transition"
                            >
                              <XCircle className="w-3.5 h-3.5" /> ปฏิเสธ
                            </button>
                          </div>
                        ) : (
                          <span
                            className={`inline-block px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                              reg.status === 'APPROVED' ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'
                            }`}
                          >
                            {reg.status === 'APPROVED' ? 'อนุมัติแล้ว (ออกบัตรแล้ว)' : 'ปฏิเสธแล้ว'}
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* ================= TAB: PRIVILEGES ================= */}
        {activeTab === 'privileges' && <PrivilegeManager onCountChange={setPrivilegesCount} />}

        {/* ================= TAB: MISSIONS & QR ================= */}
        {activeTab === 'missions' && (
          <div className="space-y-4">
            <div className="luxury-stage rounded-2xl p-4 text-white flex items-center justify-between gap-3 shadow-[0_14px_34px_rgba(9,13,24,0.18)]">
              <div>
                <h2 className="text-sm font-bold">สแกน QR เช็คชื่อหน้างาน</h2>
                <p className="text-xs text-white/70 mt-0.5">บันทึกการเข้าร่วมกิจกรรมและแจกแต้มอัตโนมัติ</p>
              </div>
              <button
                type="button"
                onClick={() => setIsScannerOpen(true)}
                className="luxury-gold-btn px-4 py-2.5 rounded-full font-bold text-xs flex items-center gap-1.5 shrink-0"
              >
                <QrCode className="w-4 h-4" />
                สแกน QR
              </button>
            </div>

            {lastCheckinResult && (
              <div className={`${CARD} p-3 flex items-center gap-1.5 text-xs font-bold text-emerald-700`}>
                <Award className="w-4 h-4 text-emerald-600" />
                เช็คอินสำเร็จ: {lastCheckinResult.memberName || lastCheckinResult.lineUserId}
              </div>
            )}

            <SubTabs
              value={missionsSubTab}
              onChange={(v) => setMissionsSubTab(v as 'manage' | 'reviews')}
              items={[
                { key: 'manage', label: 'จัดการภารกิจ', icon: Target, count: activeMissionsCount },
                { key: 'reviews', label: 'ตรวจภารกิจรออนุมัติ', icon: FileCheck, alert: pendingMissionCount },
              ]}
            />

            {missionsSubTab === 'manage' ? (
              <MissionManager />
            ) : (
              <MissionReviewList onPendingCountChange={setPendingMissionCount} />
            )}
          </div>
        )}
      </div>

      {/* Toast */}
      {toast && (
        <div className="fixed bottom-24 md:bottom-8 left-1/2 -translate-x-1/2 z-[60] px-4 w-full max-w-sm" role="status">
          <div
            className={`rounded-full px-4 py-2.5 text-xs font-bold text-center shadow-lg ${
              toast.tone === 'ok' ? 'bg-[#1E2538] text-white' : 'bg-rose-600 text-white'
            }`}
          >
            {toast.text}
          </div>
        </div>
      )}

      {/* Slip Image Preview Modal */}
      {previewSlipUrl && (
        <ModalPortal>
<div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm"
          onClick={() => setPreviewSlipUrl(null)}
        >
          <div
            className="relative max-w-md w-full bg-white rounded-2xl overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setPreviewSlipUrl(null)}
              aria-label="ปิด"
              className="absolute top-3 right-3 w-8 h-8 rounded-full bg-black/60 text-white flex items-center justify-center"
            >
              <X className="w-4 h-4" />
            </button>
            <img src={previewSlipUrl} alt="สลิปโอนเงิน" className="w-full max-h-[75vh] object-contain bg-slate-900" />
          </div>
        </div>
</ModalPortal>
      )}

      <QrScannerModal
        isOpen={isScannerOpen}
        adminName={profile?.display_name || 'Admin'}
        onClose={() => setIsScannerOpen(false)}
        onSuccess={(res) => setLastCheckinResult(res)}
      />
    </div>
  );
}

function SubTabs({
  value,
  onChange,
  items,
}: {
  value: string;
  onChange: (key: string) => void;
  items: {
    key: string;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    count?: number;
    alert?: number;
  }[];
}) {
  return (
    <div className="inline-flex items-center gap-1 bg-white p-1 rounded-full shadow-[0_8px_26px_rgba(13,19,33,0.05)] max-w-full overflow-x-auto no-scrollbar">
      {items.map((item) => {
        const Icon = item.icon;
        const active = value === item.key;
        return (
          <button
            key={item.key}
            type="button"
            onClick={() => onChange(item.key)}
            className={`px-3.5 py-2 rounded-full text-xs font-bold flex items-center gap-1.5 shrink-0 transition ${
              active ? 'bg-[#1E2538] text-white' : 'text-slate-600 hover:bg-[#F6F4EF]'
            }`}
          >
            <Icon className={`w-3.5 h-3.5 ${active ? 'text-[#ECD28E]' : 'text-slate-400'}`} />
            <span>{item.label}</span>
            {typeof item.count === 'number' && (
              <span
                className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold tabular-nums ${
                  active ? 'bg-white/15 text-white' : 'bg-slate-100 text-slate-600'
                }`}
              >
                {item.count}
              </span>
            )}
            {typeof item.alert === 'number' && item.alert > 0 && (
              <span className="px-1.5 py-0.5 rounded-full text-[10px] font-bold tabular-nums bg-rose-500 text-white">
                {item.alert}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
