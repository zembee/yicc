'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { yftiParticipants } from '@/lib/mockData';
import { useLiffAuth } from '@/contexts/LiffContext';
import { fetchCollection, upsertCollection } from '@/lib/collectionsClient';
import { ArrowLeft, Send, Building2, Sparkles } from 'lucide-react';

interface ChatMessage {
  id: string;
  threadId: string;
  senderId: string;
  senderName: string;
  text: string;
  createdAt: string;
}

const POLL_INTERVAL_MS = 5000;

const QUICK_REPLIES = [
  'สวัสดีครับ สนใจพูดคุยเรื่อง Business Synergy ครับ',
  'ขออนุญาตสอบถามข้อมูลสินค้า/บริการเพิ่มเติมครับ',
  'ยินดีที่ได้รู้จักเพื่อนร่วมรุ่น YFTI 11 ครับ',
];

const byCreatedAt = (a: ChatMessage, b: ChatMessage) =>
  new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();

const formatTime = (iso: string) => {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit', hour12: false });
};

export default function PrivateChatPage() {
  const params = useParams();
  const id = String(params?.id || '');
  const participant = yftiParticipants.find((p) => String(p.id) === id) || null;
  const { profile } = useLiffAuth();
  const myId = profile?.id !== undefined && profile?.id !== null ? String(profile.id) : '';

  const threadId =
    myId && participant ? [myId, String(participant.id)].sort().join('__') : '';

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputText, setInputText] = useState('');
  const [sendError, setSendError] = useState<string | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  // Optimistic messages not yet confirmed by the server; kept across polls.
  const pendingRef = useRef<Map<string, ChatMessage>>(new Map());

  useEffect(() => {
    setMessages([]);
    pendingRef.current = new Map();
    if (!threadId) return;

    let cancelled = false;
    const load = async () => {
      const items = await fetchCollection<ChatMessage>('chat-messages', { threadId });
      if (cancelled || !items) return;
      const serverIds = new Set(items.map((m) => m.id));
      pendingRef.current.forEach((_m, pid) => {
        if (serverIds.has(pid)) pendingRef.current.delete(pid);
      });
      const merged = [...items, ...Array.from(pendingRef.current.values())].sort(byCreatedAt);
      setMessages((prev) => {
        const same =
          prev.length === merged.length && prev.every((m, i) => m.id === merged[i].id);
        return same ? prev : merged;
      });
    };

    load();
    const timer = window.setInterval(load, POLL_INTERVAL_MS);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [threadId]);

  useEffect(() => {
    if (listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight;
    }
  }, [messages]);

  const sendMessage = useCallback(
    async (text: string) => {
      const trimmed = text.trim();
      if (!trimmed) return;
      if (!profile || !myId || !threadId) {
        setSendError('กรุณาเข้าสู่ระบบก่อนส่งข้อความ');
        return;
      }
      setSendError(null);
      const newMsg: ChatMessage = {
        id: `m-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        threadId,
        senderId: myId,
        senderName: profile.display_name || '',
        text: trimmed,
        createdAt: new Date().toISOString(),
      };
      pendingRef.current.set(newMsg.id, newMsg);
      setMessages((prev) => [...prev, newMsg].sort(byCreatedAt));
      setInputText('');

      const ok = await upsertCollection('chat-messages', [newMsg]);
      if (!ok) {
        pendingRef.current.delete(newMsg.id);
        setMessages((prev) => prev.filter((m) => m.id !== newMsg.id));
        setSendError('ส่งข้อความไม่สำเร็จ กรุณาลองใหม่อีกครั้ง');
      }
    },
    [profile, myId, threadId]
  );

  if (!participant) {
    return (
      <div className="max-w-2xl mx-auto my-12 px-5">
        <div className="bg-white rounded-3xl border border-slate-200 p-8 text-center space-y-4 shadow-sm">
          <h1 className="text-xl font-black text-[#1E2538]">ไม่พบสมาชิกที่ต้องการสนทนา</h1>
          <p className="text-xs sm:text-sm text-slate-500">
            สมาชิกนี้อาจไม่มีอยู่ในทำเนียบรุ่น
          </p>
          <Link
            href="/directory"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#1E2538] text-white text-xs font-bold hover:bg-[#2B3550] transition"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>กลับไปหน้าทำเนียบรุ่น</span>
          </Link>
        </div>
      </div>
    );
  }

  const canSend = Boolean(profile && threadId);

  return (
    <div className="max-w-2xl mx-auto w-full h-[calc(100dvh-160px)] md:h-[calc(100dvh-140px)] min-h-[480px] px-4 sm:px-6 py-4 flex flex-col">
      {/* Chat Header */}
      <div className="bg-[#1E2538] text-white rounded-t-3xl p-4 flex items-center gap-3 shadow-md shrink-0">
        <Link
          href={`/yfti_participants/${participant.id}`}
          aria-label="กลับหน้าโปรไฟล์"
          className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center transition shrink-0"
        >
          <ArrowLeft className="w-4 h-4" />
        </Link>
        <img
          src={participant.profile_picture_url || 'https://xhiwjcofjxuaepvavwag.supabase.co/storage/v1/object/public/participants-assets/participants/p_3296.webp'}
          alt={participant.name_thai}
          className="w-10 h-10 rounded-full object-cover border border-white/30 shrink-0"
          onError={(e) => {
            (e.target as HTMLImageElement).src = 'https://xhiwjcofjxuaepvavwag.supabase.co/storage/v1/object/public/participants-assets/participants/p_3296.webp';
          }}
        />
        <div className="min-w-0 flex-1">
          <h1 className="text-sm font-black truncate">
            {participant.name_thai} {participant.nickname_eng ? `(${participant.nickname_eng})` : ''}
          </h1>
          <p className="text-[11px] text-slate-300 truncate flex items-center gap-1">
            <Building2 className="w-3 h-3 text-[#E5C158] shrink-0" />
            {participant.company_name_thai || participant.company_name_eng || 'YFTI 11 Member'}
          </p>
        </div>
      </div>

      {/* Chat Messages Area */}
      <div ref={listRef} className="flex-1 bg-white border-x border-slate-200 overflow-y-auto p-4 space-y-3">
        {messages.length === 0 && (
          <p className="text-center text-xs text-slate-400 py-6">
            {canSend ? 'ยังไม่มีข้อความ เริ่มทักทายได้เลย' : 'กรุณาเข้าสู่ระบบเพื่อเริ่มสนทนา'}
          </p>
        )}
        {messages.map((msg) => {
          const isMe = msg.senderId === myId;
          return (
          <div
            key={msg.id}
            className={`flex flex-col ${isMe ? 'items-end' : 'items-start'}`}
          >
            <div
              className={`max-w-[80%] px-4 py-2.5 rounded-2xl text-xs sm:text-sm leading-relaxed ${
                isMe
                  ? 'bg-[#1E2538] text-white rounded-br-sm'
                  : 'bg-slate-100 text-[#1E2538] rounded-bl-sm'
              }`}
            >
              {msg.text}
            </div>
            <span className="text-[10px] text-slate-400 mt-1 px-1">{formatTime(msg.createdAt)}</span>
          </div>
          );
        })}
      </div>

      {/* Quick Replies + Input */}
      <div className="bg-slate-50 border border-slate-200 rounded-b-3xl p-3 space-y-2.5 shrink-0">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          <Sparkles className="w-3.5 h-3.5 text-[#B38728] shrink-0" />
          {QUICK_REPLIES.map((qr) => (
            <button
              key={qr}
              onClick={() => sendMessage(qr)}
              disabled={!canSend}
              className="px-3 py-1 rounded-full bg-white border border-slate-200 text-[11px] font-medium text-slate-600 hover:border-[#C59B38] hover:text-[#1E2538] whitespace-nowrap transition disabled:opacity-40"
            >
              {qr}
            </button>
          ))}
        </div>

        {sendError && (
          <p className="text-[11px] font-medium text-red-500 px-1">{sendError}</p>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendMessage(inputText);
          }}
          className="flex items-center gap-2"
        >
          <input
            type="text"
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            placeholder="พิมพ์ข้อความถึงเจ้าของธุรกิจ..."
            className="flex-1 px-4 py-2.5 rounded-2xl bg-white border border-slate-200 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-[#1E2538]"
          />
          <button
            type="submit"
            disabled={!canSend || !inputText.trim()}
            className="w-10 h-10 rounded-2xl bg-[#C59B38] hover:bg-[#b58b2e] disabled:opacity-40 text-white flex items-center justify-center transition shrink-0"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
}
