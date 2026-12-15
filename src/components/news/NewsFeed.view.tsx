import React from 'react';
import Link from 'next/link';
import { ArrowRight, Calendar } from 'lucide-react';
import { NewsItem } from '@/types';

export interface NewsFeedViewProps {
  newsList: NewsItem[];
}

export function NewsFeedView({ newsList }: NewsFeedViewProps) {
  return (
    <main
      data-ui-id="news-feed"
      className="max-w-4xl mx-auto px-4 sm:px-6 pt-5 space-y-4"
    >
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {newsList.map((item) => (
          <Link
            key={item.id}
            href={`/news/${item.id}`}
            className="bg-white rounded-[22px] overflow-hidden shadow-[0_8px_24px_rgba(13,19,33,0.05)] hover:shadow-[0_12px_28px_rgba(13,19,33,0.09)] hover:-translate-y-0.5 transition-all duration-300 flex flex-col justify-between group"
          >
            <div className="relative aspect-[16/10] overflow-hidden bg-[#0D1321]">
              <img
                src={item.image_url}
                alt={item.title}
                loading="lazy"
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
              />
              <span className="absolute top-3 left-3 px-2.5 py-0.5 rounded-full bg-[#0D1321]/80 backdrop-blur-sm text-[#ECD28E] text-[10px] font-bold">
                {item.category}
              </span>
            </div>

            <div className="p-4 sm:p-5 flex-1 flex flex-col justify-between space-y-3">
              <div>
                <span className="text-[11px] text-slate-400 font-medium flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-[#B18A3B]" />
                  {new Date(item.date).toLocaleDateString('th-TH', {
                    day: 'numeric',
                    month: 'long',
                    year: 'numeric',
                  })}
                </span>
                <h2 className="font-extrabold text-sm sm:text-base text-[#161C2C] group-hover:text-[#9A742B] transition-colors leading-snug line-clamp-2 mt-1.5">
                  {item.title}
                </h2>
                <p className="text-xs text-slate-600 line-clamp-3 leading-relaxed mt-2">
                  {item.summary}
                </p>
              </div>

              <div className="pt-3 border-t border-[#EFECE4] flex items-center justify-between text-xs font-bold text-[#161C2C] group-hover:text-[#9A742B] transition-colors">
                <span>อ่านรายละเอียด</span>
                <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
              </div>
            </div>
          </Link>
        ))}
      </div>
    </main>
  );
}
