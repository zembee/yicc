'use client';

import React, { useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { Copy, Check, Download } from 'lucide-react';

interface BankTransferPaymentBoxProps {
  eventId: string | number;
  amount: number;
  qrElementId?: string;
}

const BANK_ACCOUNT_NUMBER = '123-4-56789-0';
const BANK_NAME = 'ธนาคารกรุงเทพ';
const ACCOUNT_NAME = 'โครงการ Young FTI ELITE 11';

export default function BankTransferPaymentBox({
  eventId,
  amount,
  qrElementId = 'promptpay-qr-code',
}: BankTransferPaymentBoxProps) {
  const [copiedAccount, setCopiedAccount] = useState(false);

  const handleCopyAccount = () => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(BANK_ACCOUNT_NUMBER);
      setCopiedAccount(true);
      window.setTimeout(() => setCopiedAccount(false), 2000);
    }
  };

  const handleSavePromptPayQr = () => {
    const svgEl = document.getElementById(qrElementId);
    if (!svgEl) return;
    const xml = new XMLSerializer().serializeToString(svgEl);
    const blob = new Blob([xml], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `promptpay-${eventId}.svg`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="rounded-2xl border border-[#EFE7D6] bg-white p-4 space-y-3">
      <div className="flex items-center gap-4">
        {/* Left: THAI QR PAYMENT Card */}
        <div className="rounded-xl border border-[#12192B]/15 overflow-hidden bg-white shrink-0 shadow-sm">
          <div className="bg-[#12192B] text-white text-[9px] font-bold tracking-wider text-center py-1 px-2.5">
            THAI QR PAYMENT
          </div>
          <div className="p-2.5 flex items-center justify-center bg-white">
            <QRCodeSVG
              id={qrElementId}
              value={`PROMPTPAY|YFTI11|${eventId}|${amount}`}
              size={88}
              level="M"
              fgColor="#12192B"
            />
          </div>
        </div>

        {/* Right: Bank Account Info */}
        <div className="min-w-0 flex-1 space-y-2">
          <div>
            <p className="text-[11px] font-medium text-slate-500">เลขที่บัญชี</p>
            <div className="flex flex-wrap items-center gap-2 mt-0.5">
              <span className="text-base sm:text-lg font-extrabold text-[#161C2C] tabular-nums tracking-tight">
                {BANK_ACCOUNT_NUMBER}
              </span>
              <button
                type="button"
                onClick={handleCopyAccount}
                className="px-2.5 py-1 rounded-lg bg-[#F6F4EF] hover:bg-[#EFECE4] border border-[#E6E0D4] text-[11px] font-bold text-[#161C2C] inline-flex items-center gap-1 transition shrink-0"
              >
                {copiedAccount ? (
                  <>
                    <Check className="w-3 h-3 text-emerald-600" />
                    <span>คัดลอกแล้ว</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3 h-3 text-[#9A742B]" />
                    <span>คัดลอก</span>
                  </>
                )}
              </button>
            </div>
          </div>

          <p className="text-xs font-bold text-[#161C2C]">{BANK_NAME}</p>

          <div>
            <p className="text-[11px] font-medium text-slate-500">ชื่อบัญชี</p>
            <p className="text-xs sm:text-sm font-bold text-[#161C2C] leading-snug">
              {ACCOUNT_NAME}
            </p>
          </div>
        </div>
      </div>

      <button
        type="button"
        onClick={handleSavePromptPayQr}
        className="w-full py-2.5 px-3 rounded-xl bg-[#F6F4EF] hover:bg-[#EFECE4] border border-[#E6E0D4] text-xs font-bold text-[#161C2C] inline-flex items-center justify-center gap-1.5 transition"
      >
        <Download className="w-3.5 h-3.5 text-[#9A742B]" />
        <span>บันทึก QR Code</span>
      </button>
    </div>
  );
}
