'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { ModalPortal } from '@/components/ui/ModalPortal';
import { Mission } from '@/types';
import {
  Target,
  Plus,
  Pencil,
  Trash2,
  Coins,
  Zap,
  RefreshCw,
  X,
  CheckCircle2,
  EyeOff,
  CalendarClock,
} from 'lucide-react';

const EMPTY_FORM = {
  id: '',
  title: '',
  description: '',
  reward_points: '50',
  reward_xp: '150',
  expires_at: '',
  is_active: true,
};

function formatThaiDate(isoDate?: string): string {
  if (!isoDate) return '';
  const d = new Date(`${isoDate.slice(0, 10)}T00:00:00`);
  if (Number.isNaN(d.getTime())) return isoDate;
  return d.toLocaleDateString('th-TH', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function isExpiredDate(isoDate?: string): boolean {
  if (!isoDate) return false;
  const today = new Date().toISOString().slice(0, 10);
  return isoDate.slice(0, 10) < today;
}

export const MissionManager: React.FC<{ onCountChange?: (count: number) => void }> = ({
  onCountChange,
}) => {
  const [missions, setMissions] = useState<Mission[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);

  const loadMissions = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await fetch('/api/missions', { cache: 'no-store' });
      if (res.ok) {
        const data = (await res.json()) as { missions?: Mission[] };
        if (Array.isArray(data.missions)) {
          setMissions(data.missions);
          onCountChange?.(data.missions.length);
        }
      }
    } finally {
      setIsLoading(false);
    }
  }, [onCountChange]);

  useEffect(() => {
    loadMissions();
  }, [loadMissions]);

  const openCreate = () => {
    setErrorMsg(null);
    setForm(EMPTY_FORM);
    setIsModalOpen(true);
  };

  const openEdit = (item: Mission) => {
    setErrorMsg(null);
    setForm({
      id: item.id,
      title: item.title,
      description: item.description,
      reward_points: String(item.reward_points ?? 50),
      reward_xp: String(item.reward_xp ?? 150),
      expires_at: item.expires_at ? item.expires_at.slice(0, 10) : '',
      is_active: item.is_active !== false,
    });
    setIsModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim() || !form.description.trim()) {
      setErrorMsg('กรุณาระบุชื่อภารกิจและรายละเอียด');
      return;
    }

    setIsSaving(true);
    setErrorMsg(null);
    try {
      const payload = {
        id: form.id || undefined,
        title: form.title.trim(),
        description: form.description.trim(),
        reward_points: Number(form.reward_points) || 0,
        reward_xp: Number(form.reward_xp) || 0,
        expires_at: form.expires_at.trim(),
        is_active: form.is_active,
      };

      const res = await fetch('/api/missions', {
        method: form.id ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const json = (await res.json().catch(() => null)) as { error?: string } | null;
        setErrorMsg(json?.error || 'บันทึกภารกิจไม่สำเร็จ');
        return;
      }

      const data = (await res.json()) as { missions?: Mission[] };
      if (Array.isArray(data.missions)) {
        setMissions(data.missions);
        onCountChange?.(data.missions.length);
      } else {
        await loadMissions();
      }
      setIsModalOpen(false);
    } catch {
      setErrorMsg('เกิดข้อผิดพลาดในการบันทึกภารกิจ');
    } finally {
      setIsSaving(false);
    }
  };

  const handleToggleActive = async (item: Mission) => {
    const nextActive = item.is_active === false;
    const res = await fetch('/api/missions', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: item.id, is_active: nextActive }),
    });
    if (res.ok) {
      const data = (await res.json()) as { missions?: Mission[] };
      if (Array.isArray(data.missions)) {
        setMissions(data.missions);
      }
    }
  };

  const handleDelete = async (item: Mission) => {
    if (typeof window !== 'undefined' && !window.confirm(`ต้องการลบภารกิจ "${item.title}" หรือไม่?`)) {
      return;
    }
    const res = await fetch(`/api/missions?id=${encodeURIComponent(item.id)}`, {
      method: 'DELETE',
    });
    if (res.ok) {
      const data = (await res.json()) as { missions?: Mission[] };
      if (Array.isArray(data.missions)) {
        setMissions(data.missions);
        onCountChange?.(data.missions.length);
      }
    }
  };

  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm space-y-3.5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-extrabold text-[#1E2538] flex items-center gap-2">
            <Target className="w-4 h-4 text-[#B38728]" />
            <span>จัดการภารกิจ (Missions)</span>
          </h3>
          <p className="text-[11px] text-slate-500 mt-0.5">
            เพิ่ม แก้ไข หรือเปิด/ปิดภารกิจสำหรับสมาชิกทั้งหมด ({missions.length} รายการ)
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={loadMissions}
            disabled={isLoading}
            className="p-2 rounded-xl border border-slate-200 text-slate-500 hover:text-[#1E2538] hover:bg-slate-50 transition"
            title="รีเฟรช"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
          </button>
          <button
            type="button"
            onClick={openCreate}
            className="px-3.5 py-2 rounded-xl bg-[#1E2538] hover:bg-[#2B3550] text-white text-xs font-bold flex items-center gap-1.5 shadow-sm transition"
          >
            <Plus className="w-3.5 h-3.5 text-[#E5C158]" />
            <span>เพิ่มภารกิจใหม่</span>
          </button>
        </div>
      </div>

      {/* Mission List */}
      {missions.length === 0 ? (
        <div className="text-center py-8 bg-slate-50 rounded-xl border border-dashed border-slate-200 space-y-2">
          <p className="text-xs text-slate-400">ยังไม่มีรายการภารกิจ</p>
          <button
            type="button"
            onClick={openCreate}
            className="px-3.5 py-2 rounded-xl bg-[#1E2538] text-white text-xs font-bold inline-flex items-center gap-1.5"
          >
            <Plus className="w-3.5 h-3.5 text-[#E5C158]" />
            <span>สร้างภารกิจแรก</span>
          </button>
        </div>
      ) : (
        <div className="space-y-2.5">
          {missions.map((item) => {
            const isActive = item.is_active !== false;
            const expired = isExpiredDate(item.expires_at);
            return (
              <div
                key={item.id}
                className={`p-3.5 rounded-xl border transition space-y-2 ${
                  isActive && !expired
                    ? 'border-slate-200 bg-slate-50/70'
                    : 'border-slate-200/70 bg-slate-100/60 opacity-75'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <h4 className="text-xs sm:text-sm font-extrabold text-[#1E2538]">
                        {item.title}
                      </h4>
                      <span
                        className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full ${
                          expired
                            ? 'bg-rose-100 text-rose-700'
                            : isActive
                            ? 'bg-emerald-100 text-emerald-700'
                            : 'bg-slate-200 text-slate-600'
                        }`}
                      >
                        {expired ? (
                          <>
                            <CalendarClock className="w-3 h-3" /> หมดอายุแล้ว
                          </>
                        ) : isActive ? (
                          <>
                            <CheckCircle2 className="w-3 h-3" /> เปิดใช้งาน
                          </>
                        ) : (
                          <>
                            <EyeOff className="w-3 h-3" /> ปิดชั่วคราว
                          </>
                        )}
                      </span>
                      {item.expires_at && (
                        <span
                          className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                            expired
                              ? 'bg-rose-50 text-rose-700 border-rose-200'
                              : 'bg-amber-50 text-amber-800 border-amber-200'
                          }`}
                        >
                          <CalendarClock className="w-3 h-3" />
                          หมดเขต {formatThaiDate(item.expires_at)}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-600 leading-relaxed">{item.description}</p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-200/70">
                  <div className="flex items-center gap-2 text-[11px] font-bold">
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#FBF6EC] text-[#9A7320] border border-[#EFE2C2]">
                      <Coins className="w-3.5 h-3.5" />
                      +{item.reward_points} Coins
                    </span>
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-700 border border-indigo-200">
                      <Zap className="w-3.5 h-3.5" />
                      +{item.reward_xp} XP
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleToggleActive(item)}
                      className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-[11px] font-bold text-slate-600 transition"
                    >
                      {isActive ? 'ปิดชั่วคราว' : 'เปิดใช้งาน'}
                    </button>
                    <button
                      type="button"
                      onClick={() => openEdit(item)}
                      className="p-1.5 rounded-lg border border-slate-200 bg-white hover:border-[#C59B38] text-slate-600 hover:text-[#1E2538] transition"
                      title="แก้ไขภารกิจ"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(item)}
                      className="p-1.5 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-600 transition"
                      title="ลบภารกิจ"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create / Edit Modal */}
      {isModalOpen && (
        <ModalPortal>
<div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-150"
          onClick={() => setIsModalOpen(false)}
        >
          <div
            className="w-full max-w-md bg-white rounded-3xl shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-[#1E2538] text-white px-5 py-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Target className="w-4 h-4 text-[#E5C158]" />
                <h3 className="text-sm font-extrabold">
                  {form.id ? 'แก้ไขภารกิจ' : 'เพิ่มภารกิจใหม่'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="p-1.5 rounded-full bg-white/10 hover:bg-white/20 text-white transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSave} className="p-5 space-y-4">
              {errorMsg && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-bold text-rose-700">
                  {errorMsg}
                </div>
              )}

              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-700">
                  ชื่อภารกิจ <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={form.title}
                  onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                  placeholder="เช่น เช็คอินร่วมกิจกรรม Company Visit"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-xs sm:text-sm font-medium text-[#1E2538] focus:bg-white focus:outline-none focus:border-[#C59B38]"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-700">
                  รายละเอียด / เงื่อนไขการทำภารกิจ <span className="text-rose-500">*</span>
                </label>
                <textarea
                  required
                  rows={3}
                  value={form.description}
                  onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                  placeholder="เช่น ถ่ายภาพร่วมกับสมาชิกกลุ่มดาวและส่งหลักฐานในหน้าโปรไฟล์"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-xs sm:text-sm font-medium text-[#1E2538] focus:bg-white focus:outline-none focus:border-[#C59B38]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="block text-xs font-bold text-slate-700">รางวัล Coins</label>
                  <input
                    type="number"
                    min={0}
                    value={form.reward_points}
                    onChange={(e) => setForm((f) => ({ ...f, reward_points: e.target.value }))}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-xs sm:text-sm font-bold text-[#1E2538] focus:bg-white focus:outline-none focus:border-[#C59B38] font-mono"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs font-bold text-slate-700">รางวัล XP</label>
                  <input
                    type="number"
                    min={0}
                    value={form.reward_xp}
                    onChange={(e) => setForm((f) => ({ ...f, reward_xp: e.target.value }))}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-xs sm:text-sm font-bold text-[#1E2538] focus:bg-white focus:outline-none focus:border-[#C59B38] font-mono"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-700">
                  วันหมดอายุภารกิจ{' '}
                  <span className="font-normal text-slate-400">(ไม่ระบุ = ไม่มีวันหมดอายุ)</span>
                </label>
                <input
                  type="date"
                  value={form.expires_at}
                  onChange={(e) => setForm((f) => ({ ...f, expires_at: e.target.value }))}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-xs sm:text-sm font-medium text-[#1E2538] focus:bg-white focus:outline-none focus:border-[#C59B38]"
                />
              </div>

              <label className="flex items-center gap-2.5 text-xs font-bold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.is_active}
                  onChange={(e) => setForm((f) => ({ ...f, is_active: e.target.checked }))}
                  className="w-4 h-4 rounded border-slate-300 accent-[#1E2538]"
                />
                <span>เปิดใช้งานภารกิจทันที (แสดงให้สมาชิกเห็น)</span>
              </label>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="flex-1 py-2.5 rounded-xl bg-[#1E2538] hover:bg-[#2B3550] disabled:opacity-60 text-white text-xs font-bold transition"
                >
                  {isSaving ? 'กำลังบันทึก...' : form.id ? 'บันทึกการแก้ไข' : 'สร้างภารกิจ'}
                </button>
              </div>
            </form>
          </div>
        </div>
</ModalPortal>
      )}
    </div>
  );
};
