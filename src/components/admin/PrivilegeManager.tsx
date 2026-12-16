'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ModalPortal } from '@/components/ui/ModalPortal';
import Link from 'next/link';
import { PrivilegeItem, PrivilegeProvider } from '@/types';
import { useLiffAuth } from '@/contexts/LiffContext';
import { yftiParticipants } from '@/lib/mockData';
import { PrivilegeScannerModal } from './PrivilegeScannerModal';
import type { PrivilegeRedemptionRecord } from '@/app/api/privileges/redemptions/route';
import {
  Gift,
  Plus,
  Pencil,
  Trash2,
  Star,
  ExternalLink,
  X,
  Coins,
  RefreshCw,
  QrCode,
  CheckCircle2,
  Ticket,
  Search,
  UserCheck,
} from 'lucide-react';

const CATEGORIES: PrivilegeItem['category'][] = [
  'Food & Drink',
  'Travel',
  'Lifestyle',
  'Shopping',
  'Entertainment',
  'Events',
];

const EMPTY_FORM = {
  id: '',
  title: '',
  merchant: '',
  discount_label: '',
  category: 'Food & Drink' as PrivilegeItem['category'],
  points_required: '100',
  expiry_date: '31 ธ.ค. 2026',
  image_url: 'https://xhiwjcofjxuaepvavwag.supabase.co/storage/v1/object/public/participants-assets/home/unsplash_hEC6zxdFF0M.webp',
  description: '',
  conditionsText: 'แสดง QR Code สิทธิพิเศษจากแอป YFTI-CONNECT ก่อนรับบริการ',
  is_featured: false,
  provider: null as PrivilegeProvider | null,
};

export const PrivilegeManager: React.FC<{ onCountChange?: (count: number) => void }> = ({
  onCountChange,
}) => {
  const { profile } = useLiffAuth();
  const [privileges, setPrivileges] = useState<PrivilegeItem[]>([]);
  const [redemptions, setRedemptions] = useState<PrivilegeRedemptionRecord[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isScannerOpen, setIsScannerOpen] = useState(false);
  const [scannerInitialCode, setScannerInitialCode] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [providerQuery, setProviderQuery] = useState('');

  const filteredMemberOptions = useMemo(() => {
    const q = providerQuery.trim().toLowerCase();
    const list = q
      ? yftiParticipants.filter((p) => {
          const hay = [
            p.name_thai,
            p.nickname_eng,
            p.fullname_eng,
            p.company_name_thai,
            p.company_name_eng,
            String(p.id),
          ]
            .filter(Boolean)
            .join(' ')
            .toLowerCase();
          return hay.includes(q);
        })
      : yftiParticipants;
    return list.slice(0, 8);
  }, [providerQuery]);

  const loadRedemptions = useCallback(async () => {
    try {
      const res = await fetch('/api/privileges/redemptions');
      if (res.ok) {
        const data = (await res.json()) as { redemptions?: PrivilegeRedemptionRecord[] };
        if (Array.isArray(data.redemptions)) {
          setRedemptions(data.redemptions);
        }
      }
    } catch {}
  }, []);

  const loadPrivileges = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await fetch('/api/privileges');
      if (res.ok) {
        const data = (await res.json()) as { privileges?: PrivilegeItem[] };
        if (Array.isArray(data.privileges)) {
          setPrivileges(data.privileges);
          onCountChange?.(data.privileges.length);
        }
      }
    } finally {
      setIsLoading(false);
    }
  }, [onCountChange]);

  useEffect(() => {
    loadPrivileges();
    loadRedemptions();
  }, [loadPrivileges, loadRedemptions]);

  const openCreate = () => {
    setForm(EMPTY_FORM);
    setProviderQuery('');
    setIsModalOpen(true);
  };

  const openEdit = (item: PrivilegeItem) => {
    setForm({
      id: item.id,
      title: item.title,
      merchant: item.merchant,
      discount_label: item.discount_label,
      category: item.category,
      points_required: String(item.points_required),
      expiry_date: item.expiry_date,
      image_url: item.image_url,
      description: item.description,
      conditionsText: (item.conditions || []).join('\n'),
      is_featured: Boolean(item.is_featured),
      provider: item.provider || null,
    });
    setProviderQuery('');
    setIsModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim() || !form.merchant.trim()) return;
    setIsSaving(true);
    try {
      const payload = {
        id: form.id || undefined,
        title: form.title.trim(),
        merchant: form.merchant.trim(),
        discount_label: form.discount_label.trim() || 'สิทธิพิเศษ',
        category: form.category,
        points_required: Number(form.points_required) || 100,
        expiry_date: form.expiry_date.trim() || '31 ธ.ค. 2026',
        image_url: form.image_url.trim() || 'https://xhiwjcofjxuaepvavwag.supabase.co/storage/v1/object/public/participants-assets/home/unsplash_hEC6zxdFF0M.webp',
        description: form.description.trim(),
        conditions: form.conditionsText
          .split('\n')
          .map((s) => s.trim())
          .filter(Boolean),
        is_featured: form.is_featured,
        provider: form.provider,
      };

      const res = await fetch('/api/privileges', {
        method: form.id ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (res.ok) {
        const data = (await res.json()) as { privileges?: PrivilegeItem[] };
        if (Array.isArray(data.privileges)) {
          setPrivileges(data.privileges);
          onCountChange?.(data.privileges.length);
        }
        setIsModalOpen(false);
      }
    } finally {
      setIsSaving(false);
    }
  };

  const handleToggleFeatured = async (item: PrivilegeItem) => {
    const res = await fetch('/api/privileges', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: item.id, is_featured: !item.is_featured }),
    });
    if (res.ok) {
      const data = (await res.json()) as { privileges?: PrivilegeItem[] };
      if (Array.isArray(data.privileges)) {
        setPrivileges(data.privileges);
      }
    }
  };

  const handleDelete = async (id: string) => {
    const res = await fetch(`/api/privileges?id=${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
    if (res.ok) {
      const data = (await res.json()) as { privileges?: PrivilegeItem[] };
      if (Array.isArray(data.privileges)) {
        setPrivileges(data.privileges);
        onCountChange?.(data.privileges.length);
      }
    }
  };

  return (
    <div className="space-y-4">
      {/* Privilege QR Scanner Banner */}
      <div className="bg-[#1E2538] rounded-2xl p-4 shadow-sm border border-[#2A334E] text-white flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-bold text-white flex items-center gap-1.5">
            <QrCode className="w-4 h-4 text-[#E5C158]" />
            <span>สแกนตรวจ &amp; ตัดสิทธิ์ Privilege</span>
          </h2>
          <p className="text-xs text-slate-300 mt-0.5">
            สแกน QR Code จากหน้า Active Privilege ของสมาชิก หรือกรอกรหัส YEC-... เพื่อยืนยันการใช้สิทธิ์
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setScannerInitialCode('');
            setIsScannerOpen(true);
          }}
          className="px-4 py-2.5 rounded-xl bg-[#C59B38] hover:bg-[#b58b2e] text-white font-bold text-xs flex items-center justify-center gap-1.5 shrink-0 transition shadow-sm"
        >
          <QrCode className="w-4 h-4" />
          <span>สแกน QR / ตรวจรหัส</span>
        </button>
      </div>

      {/* Recent Privilege Redemptions Log */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-extrabold text-[#1E2538] flex items-center gap-2">
            <Ticket className="w-4 h-4 text-[#B38728]" />
            <span>รายการแลกสิทธิ์ของสมาชิก</span>
            <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
              {redemptions.length} รายการ
            </span>
          </h3>
          <button
            type="button"
            onClick={loadRedemptions}
            className="p-1.5 rounded-lg border border-slate-200 text-slate-500 hover:text-[#1E2538] hover:bg-slate-50 transition"
            title="รีเฟรชรายการแลกสิทธิ์"
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </button>
        </div>

        {redemptions.length === 0 ? (
          <p className="text-xs text-slate-400 text-center py-4">
            ยังไม่มีรายการแลกสิทธิพิเศษในระบบ — เมื่อสมาชิกกดแลกสิทธิ์ รหัสจะแสดงที่นี่เพื่อให้ตรวจสอบและตัดสิทธิ์ได้ทันที
          </p>
        ) : (
          <div className="space-y-2 max-h-72 overflow-y-auto pr-0.5">
            {redemptions.slice(0, 20).map((rec) => (
              <div
                key={rec.id}
                className="p-3 rounded-xl border border-slate-200 bg-slate-50/70 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="font-mono text-xs font-black text-[#1E2538]">{rec.code}</span>
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                        rec.status === 'USED'
                          ? 'bg-emerald-100 text-emerald-700'
                          : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {rec.status === 'USED' ? 'ใช้สิทธิ์แล้ว' : 'พร้อมใช้ (ACTIVE)'}
                    </span>
                  </div>
                  <p className="text-xs font-bold text-[#1E2538] truncate">
                    {rec.discountLabel ? `${rec.discountLabel} • ${rec.title}` : rec.title}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    {rec.memberName || 'สมาชิก'} • {rec.merchant} • แลกเมื่อ {rec.redeemedAt}
                    {rec.usedAt ? ` • ตัดสิทธิ์เมื่อ ${rec.usedAt}` : ''}
                  </p>
                </div>

                {rec.status === 'ACTIVE' ? (
                  <button
                    type="button"
                    onClick={() => {
                      setScannerInitialCode(rec.code);
                      setIsScannerOpen(true);
                    }}
                    className="px-3 py-1.5 rounded-lg bg-[#1E2538] hover:bg-[#2A334E] text-white text-xs font-bold flex items-center justify-center gap-1.5 shrink-0 transition"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#E5C158]" />
                    <span>ตรวจ / ตัดสิทธิ์</span>
                  </button>
                ) : (
                  <span className="text-[11px] font-bold text-emerald-600 flex items-center gap-1 shrink-0">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>ตัดสิทธิ์แล้ว</span>
                  </span>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Manage Privileges List */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-extrabold text-[#1E2538] flex items-center gap-2">
          <Gift className="w-4 h-4 text-[#B38728]" />
          <span>จัดการสิทธิพิเศษ (Privileges)</span>
          <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
            {privileges.length} รายการ
          </span>
        </h3>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={loadPrivileges}
            disabled={isLoading}
            className="p-1.5 rounded-lg border border-slate-200 text-slate-500 hover:text-[#1E2538] hover:bg-slate-50 transition"
            title="รีเฟรช"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
          </button>
          <button
            type="button"
            onClick={openCreate}
            className="px-3 py-1.5 rounded-lg bg-[#1E2538] hover:bg-[#2A334E] text-white text-xs font-bold flex items-center gap-1.5 transition"
          >
            <Plus className="w-3.5 h-3.5 text-[#E5C158]" />
            เพิ่มสิทธิพิเศษ
          </button>
        </div>
      </div>

      <div className="space-y-2.5">
        {privileges.map((item) => (
          <div
            key={item.id}
            className="p-3 rounded-xl border border-slate-200 bg-slate-50/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          >
            <div className="flex items-center gap-3 min-w-0">
              <img
                src={item.image_url}
                alt={item.title}
                onError={(e) => {
                  (e.currentTarget as HTMLImageElement).src = 'https://xhiwjcofjxuaepvavwag.supabase.co/storage/v1/object/public/participants-assets/home/unsplash_hEC6zxdFF0M.webp';
                }}
                className="w-14 h-14 rounded-xl object-cover border border-slate-200 shrink-0 bg-white"
              />
              <div className="min-w-0 space-y-0.5">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#FBF6EC] text-[#9A7320] border border-[#EFE2C2]">
                    {item.category}
                  </span>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#1E2538] text-white">
                    {item.discount_label}
                  </span>
                  {item.is_featured && (
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800">
                      ★ Featured
                    </span>
                  )}
                </div>
                <p className="text-xs font-extrabold text-[#1E2538] truncate">{item.title}</p>
                <p className="text-[11px] text-slate-500 flex items-center gap-2 flex-wrap">
                  <span>{item.merchant}</span>
                  <span>•</span>
                  <span className="inline-flex items-center gap-0.5 font-bold text-[#9A7320]">
                    <Coins className="w-3 h-3" /> {item.points_required} Pts
                  </span>
                  {item.provider && (
                    <>
                      <span>•</span>
                      <span className="inline-flex items-center gap-1 text-[#1E2538] font-semibold">
                        {item.provider.picture_url && (
                          <img
                            src={item.provider.picture_url}
                            alt={item.provider.display_name}
                            className="w-4 h-4 rounded-full object-cover border border-slate-200"
                          />
                        )}
                        <span>โดย {item.provider.display_name}</span>
                      </span>
                    </>
                  )}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => handleToggleFeatured(item)}
                className={`p-2 rounded-lg border text-xs font-bold transition ${
                  item.is_featured
                    ? 'bg-amber-50 border-amber-200 text-amber-600'
                    : 'bg-white border-slate-200 text-slate-400 hover:text-amber-600'
                }`}
                title="สลับสถานะแนะนำ (Featured)"
              >
                <Star className="w-3.5 h-3.5" />
              </button>
              <Link
                href={`/privileges/${item.id}`}
                className="p-2 rounded-lg bg-white border border-slate-200 text-slate-500 hover:text-[#1E2538] transition"
                title="ดูหน้าจริง"
              >
                <ExternalLink className="w-3.5 h-3.5" />
              </Link>
              <button
                type="button"
                onClick={() => openEdit(item)}
                className="p-2 rounded-lg bg-white border border-slate-200 text-slate-600 hover:text-[#1E2538] transition"
                title="แก้ไข"
              >
                <Pencil className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => handleDelete(item.id)}
                className="p-2 rounded-lg bg-rose-50 border border-rose-200 text-rose-600 hover:bg-rose-100 transition"
                title="ลบ"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        ))}
      </div>

      {isModalOpen && (
        <ModalPortal>
<div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm"
          onClick={() => setIsModalOpen(false)}
        >
          <div
            className="w-full max-w-lg bg-white rounded-3xl shadow-2xl overflow-hidden max-h-[90vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-[#1E2538] text-white px-5 py-4 flex items-center justify-between">
              <h3 className="text-sm font-black">
                {form.id ? 'แก้ไขสิทธิพิเศษ' : 'เพิ่มสิทธิพิเศษใหม่'}
              </h3>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSave} className="p-5 space-y-3 overflow-y-auto text-xs">
              {/* Member Provider Picker */}
              <div className="space-y-1.5 p-3 rounded-2xl bg-[#FAF8F4] border border-[#EFE2C2]">
                <label className="font-bold text-[#1E2538] flex items-center gap-1.5">
                  <UserCheck className="w-3.5 h-3.5 text-[#B38728]" />
                  <span>ผู้มอบสิทธิพิเศษ (เลือกจากสมาชิกในระบบ)</span>
                </label>

                {form.provider ? (
                  <div className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-white border border-[#EFE2C2]">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <img
                        src={
                          form.provider.picture_url ||
                          `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(
                            form.provider.display_name
                          )}`
                        }
                        alt={form.provider.display_name}
                        className="w-9 h-9 rounded-full object-cover border border-[#DFC27D] shrink-0"
                      />
                      <div className="min-w-0">
                        <p className="text-xs font-extrabold text-[#1E2538] truncate">
                          {form.provider.display_name}
                        </p>
                        <p className="text-[11px] text-slate-500 truncate">
                          {[form.provider.position, form.provider.company_name]
                            .filter(Boolean)
                            .join(' • ') || 'สมาชิก Young FTI ELITE 11'}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setForm((f) => ({ ...f, provider: null }))}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition shrink-0"
                      title="เปลี่ยนสมาชิก"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={providerQuery}
                        onChange={(e) => setProviderQuery(e.target.value)}
                        placeholder="ค้นหาชื่อ ชื่อเล่น หรือชื่อบริษัทสมาชิก..."
                        className="w-full pl-8 pr-3 py-2 rounded-xl border border-slate-200 bg-white text-xs text-[#1E2538] focus:outline-none focus:border-[#C59B38]"
                      />
                    </div>
                    <div className="max-h-36 overflow-y-auto rounded-xl border border-slate-200 bg-white divide-y divide-slate-100">
                      {filteredMemberOptions.length === 0 ? (
                        <p className="p-2.5 text-[11px] text-slate-400 text-center">
                          ไม่พบสมาชิกที่ค้นหา
                        </p>
                      ) : (
                        filteredMemberOptions.map((member) => {
                          const displayName = `${member.name_thai}${
                            member.nickname_eng ? ` (${member.nickname_eng})` : ''
                          }`;
                          const company = member.company_name_thai || member.company_name_eng || '';
                          return (
                            <button
                              key={member.id}
                              type="button"
                              onClick={() => {
                                setForm((f) => ({
                                  ...f,
                                  merchant: f.merchant.trim() ? f.merchant : company,
                                  provider: {
                                    member_id: String(member.id),
                                    display_name: displayName,
                                    company_name: company || undefined,
                                    position: member.business_position || undefined,
                                    picture_url: member.profile_picture_url || undefined,
                                  },
                                }));
                                setProviderQuery('');
                              }}
                              className="w-full flex items-center gap-2.5 px-2.5 py-2 hover:bg-[#FAF8F4] text-left transition"
                            >
                              <img
                                src={
                                  member.profile_picture_url ||
                                  `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(
                                    member.name_thai
                                  )}`
                                }
                                alt={displayName}
                                className="w-7 h-7 rounded-full object-cover border border-slate-200 shrink-0"
                              />
                              <div className="min-w-0 flex-1">
                                <p className="text-xs font-bold text-[#1E2538] truncate">
                                  {displayName}
                                </p>
                                <p className="text-[10px] text-slate-500 truncate">
                                  {[member.business_position, company].filter(Boolean).join(' • ')}
                                </p>
                              </div>
                            </button>
                          );
                        })
                      )}
                    </div>
                  </div>
                )}
              </div>

              <div>
                <label className="font-bold text-slate-600 block mb-1">ชื่อสิทธิพิเศษ *</label>
                <input
                  type="text"
                  required
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200"
                  placeholder="เช่น ส่วนลด 15% ห้องอาหาร..."
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="font-bold text-slate-600 block mb-1">ร้านค้า / พาร์ทเนอร์ *</label>
                  <input
                    type="text"
                    required
                    value={form.merchant}
                    onChange={(e) => setForm({ ...form, merchant: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-600 block mb-1">ป้ายส่วนลด</label>
                  <input
                    type="text"
                    value={form.discount_label}
                    onChange={(e) => setForm({ ...form, discount_label: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200"
                    placeholder="เช่น ลด 15%"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <label className="font-bold text-slate-600 block mb-1">หมวดหมู่</label>
                  <select
                    value={form.category}
                    onChange={(e) =>
                      setForm({ ...form, category: e.target.value as PrivilegeItem['category'] })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-200"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="font-bold text-slate-600 block mb-1">ใช้คะแนน (Pts)</label>
                  <input
                    type="number"
                    min={0}
                    value={form.points_required}
                    onChange={(e) => setForm({ ...form, points_required: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-600 block mb-1">วันหมดอายุ</label>
                  <input
                    type="text"
                    value={form.expiry_date}
                    onChange={(e) => setForm({ ...form, expiry_date: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200"
                  />
                </div>
              </div>

              <div>
                <label className="font-bold text-slate-600 block mb-1">URL รูปภาพ</label>
                <input
                  type="text"
                  value={form.image_url}
                  onChange={(e) => setForm({ ...form, image_url: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200"
                />
              </div>

              <div>
                <label className="font-bold text-slate-600 block mb-1">รายละเอียด</label>
                <textarea
                  rows={2}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200"
                />
              </div>

              <div>
                <label className="font-bold text-slate-600 block mb-1">
                  เงื่อนไขการใช้สิทธิ์ (ขึ้นบรรทัดใหม่ต่อ 1 ข้อ)
                </label>
                <textarea
                  rows={2}
                  value={form.conditionsText}
                  onChange={(e) => setForm({ ...form, conditionsText: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200"
                />
              </div>

              <label className="flex items-center gap-2 font-bold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.is_featured}
                  onChange={(e) => setForm({ ...form, is_featured: e.target.checked })}
                  className="rounded border-slate-300"
                />
                <span>แสดงใน Carousel แนะนำ (Featured)</span>
              </label>

              <button
                type="submit"
                disabled={isSaving}
                className="w-full py-3 rounded-xl bg-[#1E2538] hover:bg-[#2A334E] disabled:opacity-60 text-white font-bold text-xs transition"
              >
                {isSaving ? 'กำลังบันทึก...' : form.id ? 'บันทึกการแก้ไข' : 'สร้างสิทธิพิเศษ'}
              </button>
            </form>
          </div>
        </div>
</ModalPortal>
      )}
      </div>

      <PrivilegeScannerModal
        isOpen={isScannerOpen}
        initialCode={scannerInitialCode}
        adminName={profile?.display_name || 'Admin'}
        onClose={() => setIsScannerOpen(false)}
        onVerified={(updated) => {
          setRedemptions((prev) => {
            const exists = prev.some((r) => r.code.toUpperCase() === updated.code.toUpperCase());
            if (exists) {
              return prev.map((r) =>
                r.code.toUpperCase() === updated.code.toUpperCase() ? updated : r
              );
            }
            return [updated, ...prev];
          });
        }}
      />
    </div>
  );
};
