'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Home,
  Gift,
  QrCode,
  Users,
  User,
} from 'lucide-react';
import { QuickQrHubSheet } from './QuickQrHubSheet';

interface NavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
}

const LEFT_ITEMS: NavItem[] = [
  { label: 'หน้าแรก', href: '/', icon: Home },
  { label: 'สิทธิพิเศษ', href: '/privileges', icon: Gift },
];

const RIGHT_ITEMS: NavItem[] = [
  { label: 'Y CONNECT', href: '/directory', icon: Users },
  { label: 'โปรไฟล์', href: '/profile', icon: User },
];

export const BottomNavigation: React.FC = () => {
  const pathname = usePathname();
  const [pendingHref, setPendingHref] = useState<string | null>(null);
  const [isQrSheetOpen, setIsQrSheetOpen] = useState(false);

  useEffect(() => {
    setPendingHref(null);
  }, [pathname]);

  if (pathname === '/register') {
    return null;
  }

  const activePath = pendingHref ?? pathname;

  const isRouteActive = (href: string) =>
    activePath === href ||
    (href !== '/' && activePath.startsWith(href)) ||
    (href === '/directory' && activePath.startsWith('/yfti_participants'));

  const renderTab = (item: NavItem) => {
    const Icon = item.icon;
    const isActive = isRouteActive(item.href);

    return (
      <Link
        key={item.href}
        href={item.href}
        onClick={() => {
          if (pathname !== item.href) {
            setPendingHref(item.href);
          }
        }}
        className={`relative flex-1 flex flex-col items-center justify-center py-2.5 px-1 transition-all duration-200 ease-out active:scale-95 ${
          isActive ? 'text-[#161C2C]' : 'text-slate-400 hover:text-slate-700'
        }`}
      >
        <span
          aria-hidden="true"
          className={`absolute top-0 left-1/2 -translate-x-1/2 h-[3px] rounded-b-full bg-[#C5A059] transition-all duration-200 ${
            isActive ? 'w-8 opacity-100' : 'w-0 opacity-0'
          }`}
        />
        <Icon
          className={`w-[22px] h-[22px] transition-colors duration-200 ${
            isActive ? 'text-[#161C2C] stroke-[2.2]' : 'text-slate-400 stroke-[1.7]'
          }`}
        />
        <span
          className={`text-[10px] mt-1 tracking-tight leading-none whitespace-nowrap transition-colors duration-200 ${
            isActive ? 'text-[#161C2C] font-extrabold' : 'text-slate-400 font-semibold'
          }`}
        >
          {item.label}
        </span>
      </Link>
    );
  };

  return (
    <>
      <nav
        aria-label="เมนูหลัก"
        data-ui-id="global-bottom-nav"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-[#E8E2D4] pb-safe shadow-[0_-6px_20px_rgba(13,19,33,0.05)]"
      >
        <div className="max-w-md mx-auto flex items-end justify-between px-1.5">
          {LEFT_ITEMS.map(renderTab)}

          {/* Center Floating Satin Champagne-Gold QR Button */}
          <div className="relative flex-1 flex flex-col items-center justify-end pb-1.5">
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setIsQrSheetOpen((prev) => !prev);
              }}
              aria-label="เปิด Quick QR และ Hub"
              aria-expanded={isQrSheetOpen}
              className="flex flex-col items-center group -mt-7 active:scale-95 transition-transform"
            >
              <span
                className={`w-[60px] h-[60px] rounded-full flex items-center justify-center ring-4 ring-white shadow-[0_10px_24px_rgba(159,122,48,0.4)] transition-all duration-200 luxury-gold-btn ${
                  isQrSheetOpen
                    ? 'ring-[#0D1321] scale-105'
                    : ''
                }`}
              >
                <QrCode className="w-6 h-6 stroke-[2.2]" />
              </span>
              <span className="text-[10px] mt-1 text-[#9A742B] font-extrabold tracking-tight leading-none whitespace-nowrap">
                QR และคูปอง
              </span>
            </button>
          </div>

          {RIGHT_ITEMS.map(renderTab)}
        </div>
      </nav>

      <QuickQrHubSheet
        isOpen={isQrSheetOpen}
        onClose={() => setIsQrSheetOpen(false)}
      />
    </>
  );
};
