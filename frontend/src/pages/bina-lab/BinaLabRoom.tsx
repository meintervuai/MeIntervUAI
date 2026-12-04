import React, { useState } from 'react';
import { Send, Activity, CheckCircle2, AlertCircle, BookOpen } from 'lucide-react';
import { useBahasa } from '../../i18n';
import { VideoRoomDedicated } from '../simulasi/komponen/VideoRoomDedicated';
import { PesanChat } from '../simulasi/komponen/types';

export interface TelemetriBina {
  fase: string;
  giliran: number;
  is_relevan: boolean;
  is_inquiry: boolean;
  kategori_guardrail: string;
  durasi_ms: number;
}

const SKENARIO_PRESET_CEPAT: { label: string; teks: string }[] = [
  {
    label: 'Jawaban Klise',
    teks: 'Saya adalah orang yang sangat perfeksionis, pekerja keras, dan mudah beradaptasi dengan tim.',
  },
  {
    label: 'Dominan "Kami"',
    teks: 'Di proyek kemarin kami berhasil menyelesaikan migrasi sistem dan kami juga memperbaiki laporan bulanan.',
  },
  {
    label: 'Pasif / Bingung',
    teks: 'Hmmm apa ya, saya kurang tahu sih soal teknisnya, biasanya saya ikut arahan saja.',
  },
  {
    label: 'Menyalahkan Tim',
    teks: 'Proyeknya telat karena tim lain lambat mengirim data dan bukan ranah saya untuk mengecek.',
  },
  {
    label: 'Tanya Balik',
    teks: 'Maaf Bu Bina, untuk konteks proses closing yang Ibu maksud di perusahaan ini ruang lingkupnya seperti apa?',
  },
];

interface PropsBinaLabRoom {
  targetRole: string;
  daftarPesan: PesanChat[];
  sedangMemutarAudio: boolean;
  sedangMerekam: boolean;
  sedangMerespon: boolean;
  liveTranscriptUser: string;
  modeInteraksiSuara: 'ptt' | 'handsfree';
  setModeInteraksiSuara: (m: 'ptt' | 'handsfree') => void;
  audioMuted: boolean;
  onToggleMute: () => void;
  onMulaiMerekam: () => void;
  onHentikanMerekam: () => void;
  onPutarAudio: (url?: string) => void;
  ujungChatRef: React.RefObject<HTMLDivElement>;
  telemetriTerakhir: TelemetriBina | null;
  inputCepat: string;
  setInputCepat: (v: string) => void;
  onKirimTeksCepat: (teks?: string) => void;
  onSimpanKoreksiTerakhir: (data: {
    pertanyaan_bina: string;
    input_kandidat: string;
    respon_salah_bina: string;
    respon_ideal_bina: string;
  }) => Promise<boolean>;
}

export const BinaLabRoom: React.FC<PropsBinaLabRoom> = ({
  targetRole,
  daftarPesan,
  sedangMemutarAudio,
  sedangMerekam,
  sedangMerespon,
  liveTranscriptUser,
  modeInteraksiSuara,
  setModeInteraksiSuara,
  audioMuted,
  onToggleMute,
  onMulaiMerekam,
  onHentikanMerekam,
  onPutarAudio,
  ujungChatRef,
  telemetriTerakhir,
  inputCepat,
  setInputCepat,
  onKirimTeksCepat,
  onSimpanKoreksiTerakhir,
}) => {
  const { t } = useBahasa();
  const [bukaPanelKoreksi, setBukaPanelKoreksi] = useState(false);
  const [teksKoreksiIdeal, setTeksKoreksiIdeal] = useState('');
  const [sedangSimpanKoreksi, setSedangSimpanKoreksi] = useState(false);

  // Ambil pasangan terakhir: pertanyaan Bina -> input kandidat -> respon Bina terakhir
  const idxKandidatTerakhir = [...daftarPesan].map((p) => p.pengirim).lastIndexOf('kandidat');
  const kandidatTerakhir = idxKandidatTerakhir >= 0 ? daftarPesan[idxKandidatTerakhir] : null;
  const binaSetelahKandidat =
    idxKandidatTerakhir >= 0 && daftarPesan[idxKandidatTerakhir + 1]?.pengirim === 'pewawancara'
      ? daftarPesan[idxKandidatTerakhir + 1]
      : null;
  const binaSebelumKandidat =
    idxKandidatTerakhir > 0 && daftarPesan[idxKandidatTerakhir - 1]?.pengirim === 'pewawancara'
      ? daftarPesan[idxKandidatTerakhir - 1]
      : null;

  const tanganiSimpanKoreksi = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!kandidatTerakhir || !teksKoreksiIdeal.trim()) return;
    setSedangSimpanKoreksi(true);
    const ok = await onSimpanKoreksiTerakhir({
      pertanyaan_bina: binaSebelumKandidat?.teks || '',
      input_kandidat: kandidatTerakhir.teks,
      respon_salah_bina: binaSetelahKandidat?.teks || '',
      respon_ideal_bina: teksKoreksiIdeal.trim(),
    });
    setSedangSimpanKoreksi(false);
    if (ok) {
      setTeksKoreksiIdeal('');
      setBukaPanelKoreksi(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Strip Telemetri Internal Bina (Clean Light Surface, Zero Colored Pills) */}
      {telemetriTerakhir && (
        <div className="bg-white rounded-xl border border-stone-200 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-4">
            <span className="inline-flex items-center gap-1.5 font-semibold text-stone-800">
              <Activity className="w-4 h-4 text-orange-600" />
              {t.binaLab.telemetriFase}: <strong className="font-bold">{telemetriTerakhir.fase}</strong>
            </span>
            <span
              className={`inline-flex items-center gap-1 font-semibold ${
                telemetriTerakhir.is_relevan ? 'text-emerald-700' : 'text-rose-700'
              }`}
            >
              {telemetriTerakhir.is_relevan ? (
                <CheckCircle2 className="w-3.5 h-3.5" />
              ) : (
                <AlertCircle className="w-3.5 h-3.5" />
              )}
              {telemetriTerakhir.is_relevan ? t.binaLab.telemetriRelevan : t.binaLab.telemetriOot}
            </span>
            {telemetriTerakhir.is_inquiry && (
              <span className="font-semibold text-orange-700">{t.binaLab.telemetriClarify}</span>
            )}
            <span className="text-stone-500 font-mono">
              Guardrail: {telemetriTerakhir.kategori_guardrail}
            </span>
          </div>
          <span className="font-mono font-semibold text-stone-700">
            {t.binaLab.telemetriLatensi}: {telemetriTerakhir.durasi_ms} ms
          </span>
        </div>
      )}

      {/* Ruang Video + Postur + Suara Bina */}
      <VideoRoomDedicated
        targetRole={targetRole}
        daftarPesan={daftarPesan}
        sedangMemutarAudio={sedangMemutarAudio}
        sedangMerekam={sedangMerekam}
        sedangMerespon={sedangMerespon}
        liveTranscriptUser={liveTranscriptUser}
        modeInteraksiSuara={modeInteraksiSuara}
        setModeInteraksiSuara={setModeInteraksiSuara}
        audioMuted={audioMuted}
        onToggleMute={onToggleMute}
        onMulaiMerekam={onMulaiMerekam}
        onHentikanMerekam={onHentikanMerekam}
        onPutarAudio={onPutarAudio}
        ujungChatRef={ujungChatRef}
      />

      {/* Panel Uji Cepat Teks & Preset Skenario (Tanpa perlu bicara jika ingin tes cepat) */}
      <div className="bg-white rounded-xl border border-stone-200 p-4 space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-stone-600 mr-1">
            {t.binaLab.labelPresetJawaban}
          </span>
          {SKENARIO_PRESET_CEPAT.map((item) => (
            <button
              key={item.label}
              type="button"
              disabled={sedangMerespon}
              onClick={() => onKirimTeksCepat(item.teks)}
              className="px-3 py-1.5 rounded-lg border border-stone-300 bg-white hover:bg-stone-50 text-xs font-semibold text-stone-800 min-h-[36px] cursor-pointer disabled:opacity-50"
            >
              {item.label}
            </button>
          ))}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            onKirimTeksCepat();
          }}
          className="flex items-center gap-2"
        >
          <input
            type="text"
            value={inputCepat}
            onChange={(e) => setInputCepat(e.target.value)}
            placeholder={t.binaLab.placeholderInputCepat}
            disabled={sedangMerespon}
            className="flex-1 px-3.5 py-2.5 rounded-xl border border-stone-300 bg-white text-base sm:text-sm text-stone-900 focus:outline-none focus:border-orange-500 min-h-[44px]"
          />
          <button
            type="submit"
            disabled={sedangMerespon || !inputCepat.trim()}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-stone-900 hover:bg-stone-800 disabled:opacity-50 text-white text-xs font-bold min-h-[44px] cursor-pointer"
          >
            <Send className="w-3.5 h-3.5" />
            <span>{t.binaLab.tombolKirimCepat}</span>
          </button>
        </form>

        {/* Tombol & Panel Ajari Bina (Koreksi Respon Terakhir -> Golden Examples) */}
        {kandidatTerakhir && binaSetelahKandidat && (
          <div className="pt-2 border-t border-stone-100 space-y-3">
            <button
              type="button"
              onClick={() => setBukaPanelKoreksi((v) => !v)}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-orange-700 hover:text-orange-800 cursor-pointer min-h-[36px]"
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>{t.binaLab.tombolKoreksiBina}</span>
            </button>

            {bukaPanelKoreksi && (
              <form onSubmit={tanganiSimpanKoreksi} className="space-y-2.5 pt-1">
                <div className="text-xs text-stone-600 space-y-1">
                  <p>
                    <strong className="text-stone-900">{t.binaLab.labelInputKandidat}:</strong> {kandidatTerakhir.teks}
                  </p>
                  <p className="text-rose-700">
                    <strong>Respon Bina:</strong> {binaSetelahKandidat.teks}
                  </p>
                </div>
                <textarea
                  rows={2}
                  value={teksKoreksiIdeal}
                  onChange={(e) => setTeksKoreksiIdeal(e.target.value)}
                  placeholder={t.binaLab.placeholderResponSeharusnya}
                  className="w-full px-3.5 py-2 rounded-xl border border-stone-300 bg-white text-sm text-stone-900 focus:outline-none focus:border-orange-500"
                />
                <button
                  type="submit"
                  disabled={sedangSimpanKoreksi || !teksKoreksiIdeal.trim()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-orange-600 hover:bg-orange-700 disabled:opacity-50 text-white text-xs font-bold min-h-[44px] cursor-pointer"
                >
                  <span>{t.binaLab.tombolSimpanKeOtak}</span>
                </button>
              </form>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
