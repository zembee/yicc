'use client';

import React, { useEffect, useState, useRef, useCallback } from 'react';
import { ModalPortal } from '@/components/ui/ModalPortal';
import { Html5QrcodeScanner } from 'html5-qrcode';
import { EventItem } from '@/types';
import { useLiffAuth } from '@/contexts/LiffContext';
import type { EventCheckinRecord } from '@/app/api/events/checkins/route';
import {
  AlertTriangle,
  X,
  ShieldCheck,
  UserCheck,
  Calendar,
  Users,
  CheckCircle2,
  Camera,
  QrCode,
} from 'lucide-react';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (data: any) => void;
  event?: EventItem | null;
  adminName?: string;
}

export const QrScannerModal: React.FC<Props> = ({
  isOpen,
  onClose,
  onSuccess,
  event = null,
  adminName = 'Admin',
}) => {
  const { liff } = useLiffAuth();
  const [scanResult, setScanResult] = useState<any | null>(null);
  const [scanError, setScanError] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isOpeningLineCamera, setIsOpeningLineCamera] = useState(false);
  const [useWebCamera, setUseWebCamera] = useState(false);
  const [selectedSessionId, setSelectedSessionId] = useState<string>('');
  const [checkins, setCheckins] = useState<EventCheckinRecord[]>([]);

  const canUseLineScanner = Boolean(
    liff &&
      typeof liff.isInClient === 'function' &&
      liff.isInClient() &&
      typeof liff.scanCodeV2 === 'function'
  );

  const scannerRef = useRef<Html5QrcodeScanner | null>(null);
  const processingRef = useRef(false);
  const eventRef = useRef<EventItem | null>(event);
  const sessionIdRef = useRef<string>('');
  const adminNameRef = useRef<string>(adminName);

  eventRef.current = event;
  sessionIdRef.current = selectedSessionId;
  adminNameRef.current = adminName;

  const sessions = Array.isArray(event?.sessions) ? event.sessions : [];

  // Default to first session if event is a multi-session course
  useEffect(() => {
    if (!isOpen) return;
    setScanResult(null);
    setScanError(null);
    setUseWebCamera(false);
    if (sessions.length > 0) {
      setSelectedSessionId(sessions[0].id);
    } else {
      setSelectedSessionId('');
    }
  }, [isOpen, event?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // Load existing check-ins for this event
  const loadCheckins = useCallback(async () => {
    if (!event?.id) {
      setCheckins([]);
      return;
    }
    try {
      const res = await fetch(
        `/api/events/checkins?eventId=${encodeURIComponent(String(event.id))}`,
        { cache: 'no-store' }
      );
      if (res.ok) {
        const data = (await res.json()) as { checkins?: EventCheckinRecord[] };
        if (Array.isArray(data.checkins)) {
          setCheckins(data.checkins);
        }
      }
    } catch {}
  }, [event?.id]);

  useEffect(() => {
    if (isOpen && event?.id) {
      loadCheckins();
    }
  }, [isOpen, event?.id, loadCheckins]);

  const handleDecodedText = useCallback(
    async (decodedText: string) => {
      if (processingRef.current) return;
      processingRef.current = true;
      setIsProcessing(true);
      setScanError(null);

      try {
        const payload = JSON.parse(decodedText);
        const now = Date.now();

        // ตรวจสอบความถูกต้องของ Token (เฉพาะ Rolling QR ที่มีอายุ 60 วินาที)
        if (payload.rolling && payload.ts && Math.abs(now - payload.ts) > 60000) {
          setScanError('QR Code นี้หมดอายุแล้ว (กรุณาให้สมาชิกเปิดหน้าจอสด)');
          return;
        }

        const activeEvent = eventRef.current;
        const activeSessions = Array.isArray(activeEvent?.sessions) ? activeEvent.sessions : [];
        const matchedSession = activeSessions.find((s) => s.id === sessionIdRef.current);

        const memberId = String(payload.profileId || payload.memberId || '').trim() || undefined;
        const lineUserId = String(payload.lineUserId || payload.memberId || '').trim() || undefined;
        const displayName = payload.displayName || payload.name || 'สมาชิก Cohort';
        const rewardPoints = activeEvent?.reward_points ?? 50;
        const rewardXp = activeEvent?.reward_xp ?? 100;

        let alreadyCheckedIn = false;
        const targetEventId = activeEvent?.id || payload.eventId || 'general-checkin';
        const targetEventTitle =
          activeEvent?.title ||
          payload.eventTitle ||
          (payload.type === 'YFTI_MEMBER_PASSPORT'
            ? `Member Passport (${payload.house || 'YFTI 11'})`
            : 'กิจกรรมพิเศษ');

        // Persist check-in to server store
        try {
          const res = await fetch('/api/events/checkins', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              eventId: String(targetEventId),
              eventTitle: targetEventTitle,
              sessionId: matchedSession?.id,
              sessionTitle: matchedSession
                ? `ครั้งที่ ${matchedSession.session_number}: ${matchedSession.title}`
                : undefined,
              memberId,
              lineUserId,
              displayName,
              house: payload.house,
              rewardPoints,
              rewardXp,
              checkedInBy: adminNameRef.current,
            }),
          });
          if (res.ok) {
            const json = (await res.json()) as {
              alreadyCheckedIn?: boolean;
              checkins?: EventCheckinRecord[];
            };
            alreadyCheckedIn = Boolean(json.alreadyCheckedIn);
            if (Array.isArray(json.checkins)) {
              setCheckins(json.checkins);
            }
          }
        } catch {}

        const normalizedPayload = {
          ...payload,
          profileId: memberId,
          memberName: displayName,
          displayName,
          lineUserId: lineUserId || 'Verified',
          eventId: targetEventId,
          eventTitle: targetEventTitle,
          sessionTitle: matchedSession
            ? `ครั้งที่ ${matchedSession.session_number}: ${matchedSession.title}`
            : undefined,
          rewardPoints,
          rewardXp,
          alreadyCheckedIn,
        };

        setScanResult(normalizedPayload);
        onSuccess(normalizedPayload);
      } catch {
        setScanError('รูปแบบ QR Code ไม่ถูกต้องสำหรับระบบ YFTI');
      } finally {
        processingRef.current = false;
        setIsProcessing(false);
      }
    },
    [onSuccess]
  );

  const handleScanWithLine = useCallback(async () => {
    if (!liff || typeof liff.scanCodeV2 !== 'function') {
      setScanError('ไม่สามารถเปิดกล้อง LINE ได้ กรุณาใช้กล้องเว็บแทน');
      setUseWebCamera(true);
      return;
    }
    setScanError(null);
    setIsOpeningLineCamera(true);
    try {
      const result = await liff.scanCodeV2();
      if (result?.value) {
        await handleDecodedText(result.value);
      }
    } catch (err: any) {
      const msg = String(err?.message || '');
      if (msg.toLowerCase().includes('cancel')) {
        // User cancelled camera — stay on scanner screen silently
      } else if (msg.toLowerCase().includes('not allowed') || msg.toLowerCase().includes('permission') || msg.toLowerCase().includes('scope')) {
        setScanError(
          'ยังไม่ได้เปิดสิทธิ์ Scan QR ใน LINE LIFF Console (กรุณาเปิด Scan QR = On ใน LINE Developers หรือใช้กล้องเว็บด้านล่าง)'
        );
        setUseWebCamera(true);
      } else {
        setScanError('เปิดกล้อง LINE ไม่สำเร็จ กรุณาลองใหม่หรือใช้กล้องเว็บแทน');
        setUseWebCamera(true);
      }
    } finally {
      setIsOpeningLineCamera(false);
    }
  }, [liff, handleDecodedText]);

  const shouldRenderWebScanner = isOpen && !scanResult && (!canUseLineScanner || useWebCamera);

  useEffect(() => {
    if (!shouldRenderWebScanner) return;

    const timeout = setTimeout(() => {
      try {
        const container = document.getElementById('qr-reader');
        if (!container) return;
        const scanner = new Html5QrcodeScanner(
          'qr-reader',
          {
            fps: 10,
            qrbox: { width: 250, height: 250 },
            aspectRatio: 1.0,
          },
          false
        );

        scanner.render(
          (decodedText) => {
            handleDecodedText(decodedText);
          },
          () => {
            // silent scan error loop
          }
        );

        scannerRef.current = scanner;
      } catch (err) {
        console.error('QR Scanner init error:', err);
      }
    }, 200);

    return () => {
      clearTimeout(timeout);
      if (scannerRef.current) {
        scannerRef.current.clear().catch(() => {});
        scannerRef.current = null;
      }
    };
  }, [shouldRenderWebScanner, handleDecodedText]);

  const handleReset = () => {
    setScanResult(null);
    setScanError(null);
  };

  if (!isOpen) return null;

  const visibleCheckins = selectedSessionId
    ? checkins.filter((c) => (c.sessionId || '') === selectedSessionId)
    : checkins;

  return (
    <ModalPortal>
<div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#212542]/70 backdrop-blur-md"
      onClick={onClose}
    >
      <div
        className="bg-white border border-[#EEEEEE] w-full max-w-sm rounded-3xl p-5 relative shadow-2xl flex flex-col items-center max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 p-2 rounded-full text-[#6B7280] hover:text-[#212542] bg-[#F8F9FC]"
          aria-label="ปิดหน้าต่างสแกน"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-2 mb-3">
          <ShieldCheck className="w-5 h-5 text-[#212542]" />
          <h3 className="text-base font-extrabold text-[#212542]">Staff QR Check-in Scanner</h3>
        </div>

        {/* Bound Event / Course Context */}
        {event && (
          <div className="w-full mb-3 p-3 rounded-2xl bg-[#FAF8F4] border border-[#EFE2C2] space-y-2 text-left">
            <div className="flex items-start gap-2">
              <Calendar className="w-4 h-4 text-[#B38728] shrink-0 mt-0.5" />
              <div className="min-w-0 flex-1">
                <p className="text-[10px] font-bold uppercase tracking-wider text-[#9A7320]">
                  {event.event_type === 'course' ? 'เช็คอินคอร์สเรียน' : 'เช็คอินกิจกรรม'}
                </p>
                <p className="text-xs font-extrabold text-[#1E2538] line-clamp-2">{event.title}</p>
              </div>
            </div>

            {sessions.length > 0 && (
              <div className="space-y-1">
                <label className="block text-[10px] font-bold text-slate-600">
                  เลือกครั้งที่เรียน (Session)
                </label>
                <select
                  value={selectedSessionId}
                  onChange={(e) => setSelectedSessionId(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-bold text-[#1E2538] focus:outline-none focus:border-[#C59B38]"
                >
                  {sessions.map((s) => (
                    <option key={s.id} value={s.id}>
                      ครั้งที่ {s.session_number}: {s.title}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="flex items-center justify-between text-[11px] font-bold text-slate-600 pt-1 border-t border-[#EFE2C2]/70">
              <span className="inline-flex items-center gap-1 text-[#1E2538]">
                <Users className="w-3.5 h-3.5 text-[#B38728]" />
                เช็คอินแล้ว {visibleCheckins.length} คน
              </span>
              <span className="text-[#9A7320]">
                +{event.reward_points ?? 50} Coins / +{event.reward_xp ?? 100} XP
              </span>
            </div>
          </div>
        )}

        {/* Viewfinder or Success Card */}
        {!scanResult ? (
          <div className="w-full space-y-3">
            {canUseLineScanner && (
              <div className="space-y-2">
                <button
                  type="button"
                  onClick={handleScanWithLine}
                  disabled={isOpeningLineCamera || isProcessing}
                  className="w-full py-3.5 px-4 rounded-2xl bg-[#06C755] hover:bg-[#05b34c] disabled:opacity-60 text-white font-extrabold text-sm shadow-[0_8px_20px_rgba(6,199,85,0.28)] flex items-center justify-center gap-2 transition active:scale-[0.98]"
                >
                  <Camera className="w-4 h-4" />
                  <span>
                    {isOpeningLineCamera
                      ? 'กำลังเปิดกล้อง LINE...'
                      : 'เปิดกล้องสแกน QR ด้วย LINE'}
                  </span>
                </button>

                {!useWebCamera && (
                  <button
                    type="button"
                    onClick={() => setUseWebCamera(true)}
                    className="w-full py-2 px-3 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-600 text-[11px] font-bold flex items-center justify-center gap-1.5 transition"
                  >
                    <QrCode className="w-3.5 h-3.5" />
                    <span>หรือใช้กล้องเว็บ / เลือกรูป QR</span>
                  </button>
                )}
              </div>
            )}

            {(!canUseLineScanner || useWebCamera) && (
              <div>
                <div
                  id="qr-reader"
                  className="w-full rounded-2xl overflow-hidden bg-[#F8F9FC] border border-[#EEEEEE] text-[#292929]"
                />
                <p className="text-xs text-[#6B7280] text-center mt-3 font-medium">
                  {isProcessing
                    ? 'กำลังบันทึกการเช็คชื่อ...'
                    : 'สแกน QR Code บัตรสมาชิกจากหน้าจอสมาร์ทโฟนของสมาชิก'}
                </p>
              </div>
            )}

            {scanError && (
              <div className="mt-3 p-3 rounded-xl bg-[#FFF5F5] border border-[#FFD7D7] text-[#FB7170] text-xs flex items-center gap-2 font-bold">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{scanError}</span>
              </div>
            )}

            {/* Recent check-ins for this event */}
            {event && visibleCheckins.length > 0 && (
              <div className="mt-4 pt-3 border-t border-slate-100 space-y-1.5">
                <p className="text-[11px] font-bold text-slate-500">
                  รายชื่อเช็คอินล่าสุด ({visibleCheckins.length})
                </p>
                <div className="max-h-28 overflow-y-auto space-y-1 pr-0.5">
                  {visibleCheckins.slice(0, 8).map((c) => (
                    <div
                      key={c.id}
                      className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-slate-50 text-[11px]"
                    >
                      <span className="font-bold text-[#1E2538] truncate flex items-center gap-1">
                        <CheckCircle2 className="w-3 h-3 text-emerald-600 shrink-0" />
                        <span className="truncate">{c.displayName}</span>
                      </span>
                      <span className="text-[10px] text-slate-400 shrink-0 font-mono">
                        {new Date(c.checkedInAt).toLocaleTimeString('th-TH', {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="w-full flex flex-col items-center text-center py-4 animate-in zoom-in-95">
            <div
              className={`w-16 h-16 rounded-full border flex items-center justify-center mb-3 ${
                scanResult.alreadyCheckedIn
                  ? 'bg-amber-50 border-amber-200 text-amber-600'
                  : 'bg-emerald-50 border-emerald-200 text-emerald-600'
              }`}
            >
              <UserCheck className="w-8 h-8" />
            </div>

            <h4 className="text-lg font-extrabold text-[#212542] mb-1">
              {scanResult.alreadyCheckedIn ? 'เช็คชื่อไปแล้วก่อนหน้านี้' : 'เช็คชื่อสำเร็จ!'}
            </h4>
            <p className="text-sm font-bold text-emerald-600 mb-1">
              {scanResult.displayName || 'สมาชิก Cohort'}
            </p>
            <p className="text-xs text-[#6B7280] mb-1">{scanResult.eventTitle || 'กิจกรรมพิเศษ'}</p>
            {scanResult.sessionTitle && (
              <p className="text-[11px] font-semibold text-[#9A7320] mb-3">
                {scanResult.sessionTitle}
              </p>
            )}

            <div className="w-full bg-[#F8F9FC] p-3.5 rounded-2xl border border-[#EEEEEE] text-xs text-[#292929] mb-5 space-y-1 text-left font-mono mt-2">
              <div className="flex justify-between gap-2">
                <span className="text-[#6B7280]">Member:</span>
                <span className="font-semibold text-[#212542] truncate">
                  {scanResult.lineUserId || 'Verified'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#6B7280]">Reward:</span>
                <span className="text-[#FB7170] font-extrabold">
                  {scanResult.alreadyCheckedIn
                    ? 'ได้รับสิทธิ์แล้ว'
                    : `+${scanResult.rewardPoints ?? 50} Coins / +${scanResult.rewardXp ?? 100} XP`}
                </span>
              </div>
            </div>

            <div className="flex gap-2 w-full">
              <button
                type="button"
                onClick={() => {
                  handleReset();
                  if (canUseLineScanner && !useWebCamera) {
                    setTimeout(() => {
                      handleScanWithLine();
                    }, 100);
                  }
                }}
                className="flex-1 py-3 px-4 rounded-2xl bg-[#F8F9FC] text-[#212542] text-xs font-bold border border-[#EEEEEE] hover:bg-[#EEEEEE]"
              >
                สแกนคนถัดไป
              </button>
              <button
                type="button"
                onClick={onClose}
                className="flex-1 py-3 px-4 rounded-2xl bg-[#212542] text-white font-extrabold text-xs hover:bg-[#2d335a] shadow-md shadow-[#212542]/20"
              >
                เสร็จสิ้น
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
</ModalPortal>
  );
};
