'use client';

import React, { useState, useMemo, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useLiffAuth } from '@/contexts/LiffContext';
import { yftiParticipants, mockHouses } from '@/lib/mockData';
import { UserProfile } from '@/types';
import { User, KeyRound, CheckCircle2, AlertCircle, X, Users, Search, Sparkles } from 'lucide-react';
import Image from 'next/image';

const StarDiamond: React.FC<{ className?: string; style?: React.CSSProperties }> = ({
  className = 'w-3 h-3',
  style,
}) => (
  <svg
    viewBox="0 0 24 24"
    fill="currentColor"
    className={className}
    style={style}
    aria-hidden="true"
  >
    <path d="M12 0L14.4 9.6L24 12L14.4 14.4L12 24L9.6 14.4L0 12L9.6 9.6Z" />
  </svg>
);

// Member impersonation is a development aid only: it must never be reachable in production.
const MEMBER_SWITCHER_ENABLED =
  process.env.NODE_ENV !== 'production' ||
  process.env.NEXT_PUBLIC_ENABLE_MEMBER_SWITCHER === 'true';

interface WebLoginModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const WebLoginModal: React.FC<WebLoginModalProps> = ({ isOpen, onClose }) => {
  const { profile, loginWithCredentials, switchProfile, logout } = useLiffAuth();
  const [mounted, setMounted] = useState(false);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [showSwitchList, setShowSwitchList] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [memberSearch, setMemberSearch] = useState('');

  useEffect(() => {
    setMounted(true);
  }, []);

  const filteredMembers = useMemo(() => {
    const q = memberSearch.trim().toLowerCase();
    if (!q) return yftiParticipants;
    return yftiParticipants.filter(
      (p) =>
        (p.name_thai || '').toLowerCase().includes(q) ||
        (p.nickname_eng || '').toLowerCase().includes(q) ||
        (p.company_name_thai || '').toLowerCase().includes(q) ||
        String(p.id).includes(q)
    );
  }, [memberSearch]);

  if (!isOpen || !mounted) return null;

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');
    setIsSubmitting(true);
    const result = await loginWithCredentials(username, password);
    setIsSubmitting(false);
    if (result.ok) {
      setSuccessMsg('เข้าสู่ระบบสำเร็จ!');
      setPassword('');
      setTimeout(() => {
        onClose();
        setSuccessMsg('');
      }, 700);
    } else {
      setErrorMsg(result.error || 'ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง');
    }
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-white rounded-[32px] shadow-[0_24px_60px_rgba(9,13,24,0.32)] overflow-hidden flex flex-col relative"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Obsidian & Satin Gold Header */}
        <div className="relative luxury-stage text-white px-6 py-6 text-center overflow-hidden">
          <img
            src="/images/planets/saturn.webp?v=2"
            alt=""
            aria-hidden="true"
            className="absolute -left-6 -bottom-6 w-32 h-32 object-contain opacity-[0.20] pointer-events-none select-none animate-float-gentle"
          />

          {/* Twinkling Star Accents */}
          <div aria-hidden="true" className="absolute inset-0 pointer-events-none">
            <StarDiamond className="absolute top-4 left-6 w-3 h-3 text-[#ECD28E] opacity-75 animate-star-twinkle" />
            <StarDiamond className="absolute bottom-5 right-6 w-2.5 h-2.5 text-[#DFC27D] opacity-65 animate-star-twinkle-delayed" />
          </div>

          <button
            type="button"
            onClick={onClose}
            className="absolute top-4 right-4 p-2 rounded-full bg-white/10 hover:bg-white/20 active:scale-95 text-white transition cursor-pointer z-10"
            aria-label="ปิดหน้าต่าง"
          >
            <X className="w-4 h-4" />
          </button>

          {/* Logo with Orbit Halo */}
          <div className="relative w-16 h-16 mx-auto mb-3 flex items-center justify-center">
            <div
              aria-hidden="true"
              className="absolute inset-0 rounded-2xl border border-dashed border-[#ECD28E]/40 animate-celestial-orbit pointer-events-none"
            >
              <span className="absolute -top-1 left-1/2 -translate-x-1/2 w-1.5 h-1.5 rounded-full bg-[#ECD28E] shadow-[0_0_6px_#ECD28E]" />
            </div>
            <div className="relative w-14 h-14 bg-white rounded-2xl p-2 shadow-md ring-1 ring-[#DFC27D]/50 flex items-center justify-center">
              <Image
                src="/YFTI-11-Logo.jpg"
                alt="YFTI 11"
                width={42}
                height={42}
                className="object-contain"
              />
            </div>
          </div>

          <h3 className="relative z-10 text-lg tracking-tight text-white drop-shadow-sm">
            <span className="font-extrabold">YOUNG FTI</span>{' '}
            <span className="font-light text-[#ECD28E]">ELITE 11</span>
          </h3>
          <p className="relative z-10 text-xs text-[#F5E6BE] font-medium mt-0.5 flex items-center justify-center gap-1">
            <Sparkles className="w-3 h-3 text-[#ECD28E]" />
            <span>เข้าสู่ระบบสำหรับสมาชิกและผู้ดูแล</span>
          </p>
        </div>

        {/* Content */}
        <div className="p-6 space-y-5">
          {profile && (
            <div className="bg-[#FAF8F4] rounded-2xl p-3.5 flex items-center justify-between gap-2">
              <div className="flex items-center gap-3 min-w-0">
                <img
                  src={profile.picture_url || 'https://yfticonnect.com/wp-content/uploads/2025/07/YFTI-11-Logo.webp'}
                  alt={profile.display_name}
                  className="w-11 h-11 rounded-full object-cover ring-1 ring-[#DFC27D]/40 shrink-0"
                />
                <div className="min-w-0">
                  <p className="text-[11px] text-slate-400 font-medium">เข้าสู่ระบบในชื่อ</p>
                  <p className="text-xs sm:text-sm font-bold text-[#161C2C] truncate">{profile.display_name}</p>
                  <span className="inline-block text-[10px] px-2 py-0.5 rounded-full bg-[#FBF6E8] text-[#9A7320] font-bold">
                    {profile.role}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={logout}
                className="text-xs text-rose-600 hover:text-rose-700 font-bold px-3 py-1.5 rounded-full bg-rose-50 hover:bg-rose-100 transition shrink-0"
              >
                ออกจากระบบ
              </button>
            </div>
          )}

          {successMsg && (
            <div className="flex items-center gap-2 p-3 bg-emerald-50 text-emerald-700 rounded-xl text-xs font-bold">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{successMsg}</span>
            </div>
          )}

          {errorMsg && (
            <div className="flex items-center gap-2 p-3 bg-rose-50 text-rose-700 rounded-xl text-xs font-bold">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {!showSwitchList || !MEMBER_SWITCHER_ENABLED ? (
            <form onSubmit={handleLogin} className="space-y-3.5">
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">ชื่อผู้ใช้งาน (Username)</label>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="ชื่อผู้ใช้งานผู้ดูแลระบบ"
                    className="w-full pl-9 pr-3.5 py-2.5 bg-[#FAF8F4] rounded-xl text-sm font-medium text-[#161C2C] focus:ring-2 focus:ring-[#C5A059]/50 outline-none transition"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">รหัสผ่าน (Password)</label>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="รหัสผ่าน"
                    className="w-full pl-9 pr-3.5 py-2.5 bg-[#FAF8F4] rounded-xl text-sm font-medium text-[#161C2C] focus:ring-2 focus:ring-[#C5A059]/50 outline-none transition"
                    required
                  />
                </div>
              </div>

              <div className="pt-1">
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full py-3 px-4 rounded-full luxury-gold-btn font-bold text-sm transition disabled:opacity-60"
                >
                  {isSubmitting ? 'กำลังตรวจสอบ...' : 'เข้าสู่ระบบ'}
                </button>
              </div>

              {MEMBER_SWITCHER_ENABLED && (
              <div className="text-center pt-2">
                <button
                  type="button"
                  onClick={() => setShowSwitchList(true)}
                  className="text-xs font-bold text-slate-500 hover:text-[#161C2C] flex items-center justify-center gap-1.5 mx-auto transition"
                >
                  <Users className="w-3.5 h-3.5 text-[#B18A3B]" />
                  <span>สลับดูในมุมมองสมาชิกคนอื่น (โหมดพัฒนา)</span>
                </button>
              </div>
              )}
            </form>
          ) : (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold text-[#161C2C]">
                  เลือกโปรไฟล์สมาชิกที่ต้องการจำลอง ({filteredMembers.length} ท่าน)
                </h4>
                <button
                  type="button"
                  onClick={() => setShowSwitchList(false)}
                  className="text-xs font-bold text-[#B18A3B] hover:underline"
                >
                  ย้อนกลับ
                </button>
              </div>
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={memberSearch}
                  onChange={(e) => setMemberSearch(e.target.value)}
                  placeholder="ค้นหาชื่อ, ชื่อเล่น, บริษัท หรือรหัสสมาชิก..."
                  className="w-full pl-8 pr-3 py-2 bg-[#FAF8F4] rounded-xl text-xs font-medium outline-none focus:ring-2 focus:ring-[#C5A059]/50"
                />
              </div>
              <div className="max-h-60 overflow-y-auto space-y-1.5 pr-1">
                {filteredMembers.map((p) => {
                  const normalizedHouseId = (p.star_group || 'the_mars').replace(/-/g, '_');
                  const matchedHouse = mockHouses.find((h) => h.id === normalizedHouseId) || mockHouses[0];
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => {
                        const userObj: UserProfile = {
                          id: String(p.id),
                          line_user_id: `U_SIM_${p.id}`,
                          display_name: `${p.name_thai} (${p.nickname_eng || 'Member'})`,
                          picture_url: p.profile_picture_url || 'https://api.dicebear.com/7.x/avataaars/svg?seed=' + p.name_thai,
                          phone_number: p.tel_number,
                          company_name: p.company_name_thai,
                          position: p.business_position,
                          industry: p.industrial_groups_label,
                          cohort_batch: 'YFTI 11',
                          house_id: matchedHouse.id,
                          house: matchedHouse,
                          role: 'MEMBER',
                          approval_status: 'APPROVED',
                          points_balance: 320,
                          xp_balance: 1200,
                          attendance_rate: 90,
                        };
                        // Dev-only server session for this member (the endpoint is disabled in production).
                        fetch('/api/auth/dev-session', {
                          method: 'POST',
                          headers: { 'Content-Type': 'application/json' },
                          body: JSON.stringify({ memberId: String(p.id) }),
                        })
                          .catch(() => {})
                          .finally(() => {
                            switchProfile(userObj);
                            onClose();
                          });
                      }}
                      className="w-full flex items-center gap-2.5 p-2 rounded-xl hover:bg-[#FAF8F4] text-left transition"
                    >
                      <img
                        src={p.profile_picture_url || 'https://api.dicebear.com/7.x/avataaars/svg?seed=' + p.name_thai}
                        alt={p.name_thai}
                        className="w-8 h-8 rounded-full object-cover shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-bold text-[#161C2C] truncate">
                          {p.name_thai} ({p.nickname_eng})
                        </p>
                        <p className="text-[10px] text-slate-400 truncate">
                          {matchedHouse.name} • {p.company_name_thai || p.industrial_groups_label}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
};
