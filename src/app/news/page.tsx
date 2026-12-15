'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { mockNews } from '@/lib/mockData';
import { getNews } from '@/lib/dataService';
import { NewsItem } from '@/types';
import { ArrowLeft } from 'lucide-react';
import { NewsFeedView } from '@/components/news/NewsFeed.view';

export default function NewsPage() {
  const [newsList, setNewsList] = useState<NewsItem[]>(mockNews);

  useEffect(() => {
    let active = true;
    getNews().then((data) => {
      if (active && data && data.length > 0) {
        setNewsList(data);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="w-full bg-[#F6F4EF] text-[#161C2C] pb-4">
      {/* Curved Obsidian Luxury Stage Header */}
      <header className="sticky top-0 md:top-24 z-30 luxury-stage text-white pt-4 pb-5 px-4 sm:px-6 rounded-b-[28px] shadow-[0_14px_34px_rgba(9,13,24,0.28)] overflow-hidden">
        <div
          aria-hidden="true"
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              'radial-gradient(90% 80% at 85% 0%, rgba(197,155,56,0.16) 0%, transparent 65%)',
          }}
        />
        <div className="relative z-10 max-w-4xl mx-auto flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <Link
              href="/"
              aria-label="กลับหน้าหลัก"
              className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/15 backdrop-blur-md flex items-center justify-center transition shrink-0"
            >
              <ArrowLeft className="w-4 h-4 text-white" />
            </Link>
            <div className="min-w-0">
              <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#ECD28E]">
                ELITE 11 UPDATES
              </p>
              <h1 className="text-lg sm:text-xl font-extrabold text-white truncate">
                ข่าวสารและประกาศ
              </h1>
            </div>
          </div>
          <Link
            href="/"
            className="hidden sm:inline-flex px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-bold text-white transition shrink-0"
          >
            &larr; หน้าหลัก
          </Link>
        </div>
      </header>

      <NewsFeedView newsList={newsList} />
    </div>
  );
}
