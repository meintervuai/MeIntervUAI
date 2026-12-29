// Komponen Ruang Chat Simulasi Teks (TextRoomChat.tsx)
// Mengorkestrasi varian Mobile-Native (gaya WhatsApp layar penuh) dan varian Desktop lega.
import React from 'react';
import { useBahasa } from '../../../i18n';
import { PesanChat } from './types';
import { Bot, Send, AlertCircle, CheckCircle2 } from 'lucide-react';
import { TextRoomChatMobile } from './TextRoomChatMobile';

interface PropertiTextRoom {
  targetRole: string;
  daftarPesan: PesanChat[];
  inputJawaban: string;
  setInputJawaban: (val: string) => void;
  sedangMerespon: boolean;
  onKirimPesan: (e?: React.FormEvent) => void;
  onAkhiriSesi: () => void;
  ujungChatRef: React.RefObject<HTMLDivElement>;
}

export const TextRoomChat: React.FC<PropertiTextRoom> = ({
  targetRole,
  daftarPesan,
  inputJawaban,
  setInputJawaban,
  sedangMerespon,
  onKirimPesan,
  onAkhiriSesi,
  ujungChatRef,
}) => {
  const { t } = useBahasa();

  return (
    <>
      {/* Varian Mobile (< 768px): Gaya WhatsApp Layar Penuh */}
      <div className="md:hidden flex-1 flex flex-col min-h-0 h-full">
        <TextRoomChatMobile
          targetRole={targetRole}
          daftarPesan={daftarPesan}
          inputJawaban={inputJawaban}
          setInputJawaban={setInputJawaban}
          sedangMerespon={sedangMerespon}
          onKirimPesan={onKirimPesan}
          onAkhiriSesi={onAkhiriSesi}
          ujungChatRef={ujungChatRef}
        />
      </div>

      {/* Varian Desktop (>= 768px): Panel Chat Lega */}
      <div className="hidden md:flex md:flex-col md:h-[calc(100vh-210px)] space-y-4 animate-fadeIn">
        {/* Box Area Pesan Chat */}
        <div className="flex-1 min-h-0 bg-white rounded-2xl border border-[#E5DDD5] p-6 overflow-y-auto space-y-4 shadow-2xs">
          {daftarPesan.map((pesan) => {
            const adalahPewawancara = pesan.pengirim === 'pewawancara';
            return (
              <div
                key={pesan.id}
                className={`flex flex-col ${adalahPewawancara ? 'items-start' : 'items-end'} space-y-1 max-w-[78%] ${
                  adalahPewawancara ? 'mr-auto' : 'ml-auto'
                }`}
              >
                <div className="flex items-center gap-1.5 text-xs font-semibold text-stone-500 px-1">
                  {adalahPewawancara ? (
                    <>
                      <Bot className="w-3.5 h-3.5 text-orange-700" />
                      <span className="text-orange-950 font-bold">{pesan.nama}</span>
                      {pesan.peran && <span className="text-xs text-stone-400">({pesan.peran})</span>}
                    </>
                  ) : (
                    <span>{pesan.nama}</span>
                  )}
                </div>

                <div
                  className={`p-4 rounded-2xl text-[15px] leading-relaxed ${
                    adalahPewawancara
                      ? 'bg-[#F5F1EB] text-stone-900 rounded-tl-sm border border-[#E5DDD5]'
                      : 'bg-orange-700 text-white rounded-tr-sm shadow-2xs'
                  }`}
                >
                  <p className="whitespace-pre-line">{pesan.teks}</p>
                </div>

                {/* Micro Feedback Jev bersih tanpa kotak pastel */}
                {pesan.kondisi_terdeteksi && (
                  <div className="px-1 text-xs font-medium">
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

          {/* Indikator Typing Saat Pewawancara Merumuskan Pertanyaan */}
          {sedangMerespon && (
            <div className="flex items-center gap-2 p-3 rounded-xl bg-[#F5F1EB] border border-[#E5DDD5] text-sm text-stone-600 max-w-sm">
              <Bot className="w-4 h-4 text-orange-700 shrink-0" />
              <span>{t.simulasiWawancara.sedangMerespon}</span>
            </div>
          )}

          <div ref={ujungChatRef} />
        </div>

        {/* Kolom Input Chat Jawaban Kandidat */}
        <form onSubmit={onKirimPesan} className="shrink-0 flex gap-2 items-center">
          <input
            type="text"
            value={inputJawaban}
            onChange={(e) => setInputJawaban(e.target.value)}
            disabled={sedangMerespon}
            placeholder={t.simulasiWawancara.ketikJawabanPlaceholder}
            className="flex-1 px-4 py-3 rounded-xl border border-stone-300 text-[15px] text-stone-900 bg-white placeholder-stone-400 focus:outline-none focus:ring-2 focus:ring-orange-600 min-h-[48px] shadow-2xs"
          />
          <button
            type="submit"
            disabled={sedangMerespon || !inputJawaban.trim()}
            className="px-5 py-3 rounded-xl bg-orange-700 hover:bg-orange-800 disabled:opacity-40 text-white font-bold text-sm min-h-[48px] flex items-center justify-center gap-1.5 transition-colors shadow-2xs cursor-pointer"
          >
            <span>{t.simulasiWawancara.tombolKirimJawaban}</span>
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>
    </>
  );
};

