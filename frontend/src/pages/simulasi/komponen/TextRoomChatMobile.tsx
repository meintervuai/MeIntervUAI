// Komponen Ruang Chat Simulasi Teks Khusus Mobile (TextRoomChatMobile.tsx)
// Mengadopsi pola ruang obrolan layar penuh bergaya WhatsApp dengan palet warna MeIntervUAI,
// menyembunyikan navigasi global selama sesi aktif agar fokus mengetik dan bebas salah sentuh.

import React, { useEffect, useRef } from 'react';
import { useBahasa } from '../../../i18n';
import { PesanChat } from './types';
import { Bot, Send, AlertCircle, CheckCircle2, LogOut } from 'lucide-react';

interface PropertiTextRoomMobile {
  targetRole: string;
  daftarPesan: PesanChat[];
  inputJawaban: string;
  setInputJawaban: (val: string) => void;
  sedangMerespon: boolean;
  onKirimPesan: (e?: React.FormEvent) => void;
  onAkhiriSesi: () => void;
  ujungChatRef: React.RefObject<HTMLDivElement>;
}

export const TextRoomChatMobile: React.FC<PropertiTextRoomMobile> = ({
  targetRole,
  daftarPesan,
  inputJawaban,
  setInputJawaban,
  sedangMerespon,
  onKirimPesan,
  onAkhiriSesi,
  ujungChatRef,
}) => {
  const { t, bahasa } = useBahasa();
  const isEn = bahasa === 'en';
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Auto-resize tinggi textarea (1-4 baris) saat pengguna mengetik
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 120)}px`;
  }, [inputJawaban]);

  const tanganiKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (!sedangMerespon && inputJawaban.trim()) {
        onKirimPesan();
      }
    }
  };

  return (
    <div className="flex flex-col h-full w-full bg-[#F5F1EB] overflow-hidden">
      {/* 1. HEADER CHAT GAYA WHATSAPP (Warna MeIntervUAI) */}
      <header className="shrink-0 bg-[#fdfbf7] border-b border-[#E5DDD5] px-3.5 py-2.5 pt-[max(10px,env(safe-area-inset-top))] flex items-center justify-between gap-2.5 shadow-[0_1px_3px_rgba(28,25,23,0.04)]">
        <div className="flex items-center gap-2.5 min-w-0 flex-1">
          <div className="w-10 h-10 rounded-full bg-orange-700 text-white flex items-center justify-center shrink-0 shadow-xs">
            <Bot className="w-5 h-5" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <h1 className="text-[15px] font-extrabold text-stone-900 leading-tight truncate">
                Bina
              </h1>
              <span className="text-xs font-medium text-stone-400 truncate">
                · Head of TA
              </span>
            </div>
            <p
              className={`text-xs leading-tight truncate mt-0.5 ${
                sedangMerespon ? 'text-orange-700 font-semibold' : 'text-stone-500 font-medium'
              }`}
            >
              {sedangMerespon
                ? isEn
                  ? 'typing...'
                  : 'sedang mengetik...'
                : targetRole || t.simulasiWawancara.modeTeksJudul}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onAkhiriSesi}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-rose-200 bg-white active:bg-rose-50 text-rose-700 text-xs font-bold min-h-[40px] shrink-0 transition-colors cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5 shrink-0" />
          <span>{isEn ? 'End' : 'Akhiri'}</span>
        </button>
      </header>

      {/* 2. AREA PERCAKAPAN PENUH (Scrollable) */}
      <div className="flex-1 overflow-y-auto px-3.5 py-4 space-y-2.5">
        {daftarPesan.map((pesan) => {
          const adalahPewawancara = pesan.pengirim === 'pewawancara';
          return (
            <div
              key={pesan.id}
              className={`flex flex-col ${adalahPewawancara ? 'items-start' : 'items-end'} space-y-1`}
            >
              <div
                className={`max-w-[86%] px-3.5 py-2.5 text-[14.5px] leading-relaxed ${
                  adalahPewawancara
                    ? 'bg-white text-stone-900 border border-[#E5DDD5] rounded-2xl rounded-tl-sm shadow-[0_1px_2px_rgba(28,25,23,0.05)]'
                    : 'bg-orange-700 text-white rounded-2xl rounded-tr-sm shadow-[0_1px_2px_rgba(194,65,12,0.18)]'
                }`}
              >
                <p className="whitespace-pre-line break-words">{pesan.teks}</p>
                {pesan.waktu && (
                  <div
                    className={`text-[11px] leading-none mt-1.5 text-right ${
                      adalahPewawancara ? 'text-stone-400' : 'text-orange-100/90'
                    }`}
                  >
                    {pesan.waktu}
                  </div>
                )}
              </div>

              {/* Micro Feedback Jev bersih tanpa kotak pastel */}
              {pesan.kondisi_terdeteksi && (
                <div className="px-1 max-w-[86%] text-xs font-medium">
                  {pesan.kondisi_terdeteksi === 'BANYAK_KAMI' && (
                    <span className="text-amber-800 inline-flex items-center gap-1">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                      <span>{t.simulasiWawancara.peringatanKami}</span>
                    </span>
                  )}
                  {pesan.kondisi_terdeteksi === 'KLISE_HAFALAN' && (
                    <span className="text-rose-700 inline-flex items-center gap-1">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                      <span>{t.simulasiWawancara.peringatanKlise}</span>
                    </span>
                  )}
                  {pesan.kondisi_terdeteksi === 'SOLID_BERMETRIK' && (
                    <span className="text-emerald-700 inline-flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                      <span>{t.simulasiWawancara.apresiasiAngka}</span>
                    </span>
                  )}
                </div>
              )}
            </div>
          );
        })}

        {/* Bubble Mengetik Bina */}
        {sedangMerespon && (
          <div className="flex justify-start">
            <div className="bg-white border border-[#E5DDD5] text-stone-600 rounded-2xl rounded-tl-sm px-3.5 py-2.5 text-xs font-medium shadow-[0_1px_2px_rgba(28,25,23,0.05)]">
              {t.simulasiWawancara.sedangMerespon}
            </div>
          </div>
        )}

        <div ref={ujungChatRef} className="h-1" />
      </div>

      {/* 3. BAR INPUT MENEMPEL DI DASAR LAYAR (Gaya WhatsApp, 16px anti-zoom) */}
      <form
        onSubmit={onKirimPesan}
        className="shrink-0 bg-[#fdfbf7] border-t border-[#E5DDD5] px-3 pt-2.5 pb-[max(10px,env(safe-area-inset-bottom))] flex items-end gap-2"
      >
        <textarea
          ref={textareaRef}
          rows={1}
          value={inputJawaban}
          onChange={(e) => setInputJawaban(e.target.value)}
          onKeyDown={tanganiKeyDown}
          disabled={sedangMerespon}
          placeholder={
            isEn ? 'Type your answer...' : 'Ketik jawaban Anda...'
          }
          className="flex-1 px-4 py-2.5 rounded-3xl border border-stone-300 text-base leading-snug text-stone-900 bg-white placeholder-stone-400 focus:outline-none focus:border-orange-700 min-h-[44px] max-h-[120px] resize-none overflow-y-auto"
        />
        <button
          type="submit"
          aria-label={t.simulasiWawancara.tombolKirimJawaban}
          disabled={sedangMerespon || !inputJawaban.trim()}
          className="w-11 h-11 rounded-full bg-orange-700 hover:bg-orange-800 active:scale-95 disabled:opacity-40 text-white flex items-center justify-center shrink-0 transition-all shadow-xs cursor-pointer"
        >
          <Send className="w-4 h-4 translate-x-[1px]" />
        </button>
      </form>
    </div>
  );
};
