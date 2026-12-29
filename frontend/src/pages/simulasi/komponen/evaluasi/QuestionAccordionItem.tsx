// QuestionAccordionItem.tsx - Item Accordion Evaluasi Komparatif Per Pertanyaan
// Menampilkan Skor, Kontak Mata MediaPipe, Transkrip Kandidat, Pemutar Audio,
// Komparasi 2-Kolom (Kekuatan vs Area Peningkatan & Koreksi Postur),
// dan Rekomendasi Jawaban Ideal dari Bina (STAR/CAR polish).
// Patuh anti-slop: Tanpa pulsing dots, tanpa sparkle icons, tanpa em-dash.

import React, { useState, useEffect } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Play,
  Pause,
  Volume2,
  CheckCircle2,
  AlertCircle,
  Eye,
  Check,
  Award,
} from 'lucide-react';
import { EvaluasiPertanyaanItem } from './evaluasiTypes';
import { EvaluasiI18nDict } from './evaluasiI18n';

interface QuestionAccordionItemProps {
  item: EvaluasiPertanyaanItem;
  isOpen: boolean;
  onToggle: () => void;
  dict: EvaluasiI18nDict;
  modeSimulasi?: string;
}

export const QuestionAccordionItem: React.FC<QuestionAccordionItemProps> = ({
  item,
  isOpen,
  onToggle,
  dict,
  modeSimulasi = 'video',
}) => {
  const isVideo = modeSimulasi === 'video';
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);
  const [currentAudioProgress, setCurrentAudioProgress] = useState(0);

  // Simulasi progress bar audio saat diputar
  useEffect(() => {
    let interval: ReturnType<typeof setInterval> | null = null;
    if (isPlayingAudio) {
      interval = setInterval(() => {
        setCurrentAudioProgress((prev) => {
          if (prev >= 100) {
            setIsPlayingAudio(false);
            return 0;
          }
          return prev + 5;
        });
      }, 500);
    } else {
      if (interval) clearInterval(interval);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [isPlayingAudio]);

  const togglePlayAudio = (e: React.MouseEvent) => {
    e.stopPropagation();
    setIsPlayingAudio((prev) => !prev);
  };

  // Format durasi audio mm:ss
  const formatDetik = (detik: number) => {
    const m = Math.floor(detik / 60);
    const s = detik % 60;
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  };

  return (
    <div className="bg-white rounded-2xl border border-[#E5E7EB] shadow-2xs overflow-hidden transition-all duration-200">
      {/* Header Accordion (Bisa diklik untuk expand/collapse) */}
      <button
        type="button"
        onClick={onToggle}
        className="w-full p-4 sm:p-5 text-left flex items-start sm:items-center justify-between gap-3 hover:bg-stone-50/80 transition-colors cursor-pointer select-none min-h-[56px]"
        aria-expanded={isOpen}
      >
        <div className="flex items-start sm:items-center gap-2.5 min-w-0 flex-1">
          {/* Nomor Urut Bersih */}
          <span className="text-xs sm:text-sm font-extrabold text-stone-500 font-mono shrink-0 mt-0.5 sm:mt-0">
            #{item.nomorUrut}
          </span>

          <div className="min-w-0 flex-1">
            <h4 className="text-sm sm:text-base font-bold text-[#18181B] leading-snug tracking-tight text-left">
              {item.pertanyaan}
            </h4>
          </div>
        </div>

        {/* Skor & Badges */}
        <div className="flex items-center gap-3 shrink-0 self-start sm:self-center mt-1 sm:mt-0">
          {/* Kontak Mata MediaPipe (Hanya ditampilkan pada Mode Video dan bila benar-benar terukur) */}
          {isVideo && item.kontakMataPersen !== null && (
            <div
              className="hidden sm:inline-flex items-center gap-1 text-stone-600 text-xs sm:text-sm font-bold"
              title={`${dict.accordion.kontakMataLabel}: ${item.kontakMataPersen}%`}
            >
              <Eye className="w-3.5 h-3.5 text-stone-500" />
              <span>{item.kontakMataPersen}%</span>
            </div>
          )}

          {/* Skor Jawaban (Monokromatik bersih + aksen oranye tunggal) */}
          <div className="inline-flex items-center gap-1 text-xs sm:text-sm font-black font-mono text-stone-900">
            <Award className="w-3.5 h-3.5 text-orange-700" />
            <span>{item.skor}/100</span>
          </div>

          {/* Chevron Toggle Icon */}
          <div className="p-1 text-stone-400">
            {isOpen ? (
              <ChevronUp className="w-4 h-4 text-stone-700" />
            ) : (
              <ChevronDown className="w-4 h-4 text-stone-500" />
            )}
          </div>
        </div>
      </button>

      {/* Konten Accordion Terbuka */}
      {isOpen && (
        <div className="px-4 sm:px-6 pb-6 pt-2 border-t border-stone-100 space-y-5 bg-white">
          {/* Transkrip Jawaban Kandidat & Pemutar Audio */}
          <div className="bg-white rounded-xl p-4 border border-[#E5E7EB] shadow-2xs space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-stone-100">
              <div className="flex items-center gap-2">
                <span className="text-xs sm:text-sm font-extrabold text-stone-800 uppercase tracking-wider">
                  {dict.accordion.transkripJawaban}
                </span>
                {isVideo && item.kontakMataPersen !== null && (
                  <span className="inline-block sm:hidden text-xs font-bold text-[#EA580C]">
                    {dict.accordion.kontakMataLabel}: {item.kontakMataPersen}%
                  </span>
                )}
              </div>

              {/* Pemutar Audio Interaktif (Hanya jika rekaman audio tersedia) */}
              {item.audioSimulasiUrl && (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={togglePlayAudio}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs sm:text-sm font-bold transition-colors min-h-[36px] cursor-pointer shadow-2xs ${
                      isPlayingAudio
                        ? 'bg-orange-600 text-white hover:bg-orange-700'
                        : 'bg-stone-100 text-stone-700 hover:bg-stone-200 border border-stone-200'
                    }`}
                  >
                    {isPlayingAudio ? (
                      <>
                        <Pause className="w-3.5 h-3.5" />
                        <span>{dict.accordion.jedaAudio}</span>
                      </>
                    ) : (
                      <>
                        <Play className="w-3.5 h-3.5" />
                        <span>{dict.accordion.putarAudio}</span>
                      </>
                    )}
                  </button>
                  <div className="flex items-center gap-1 text-xs font-mono text-stone-500">
                    <Volume2 className="w-3.5 h-3.5 text-stone-400" />
                    <span>{formatDetik(item.durasiAudioDetik)}</span>
                  </div>
                </div>
              )}
            </div>

            {/* Waveform / Visual Audio Bar jika sedang diputar */}
            {isPlayingAudio && (
              <div className="space-y-1 py-1">
                <div className="flex items-center gap-1 h-3">
                  {Array.from({ length: 24 }).map((_, i) => (
                    <div
                      key={i}
                      className="flex-1 bg-orange-400 rounded-full transition-all duration-300"
                      style={{
                        height: `${Math.max(20, ((i * 13 + currentAudioProgress) % 80) + 20)}%`,
                      }}
                    />
                  ))}
                </div>
                <div className="w-full bg-stone-100 h-1 rounded-full overflow-hidden">
                  <div
                    className="bg-orange-600 h-full transition-all duration-500"
                    style={{ width: `${currentAudioProgress}%` }}
                  />
                </div>
              </div>
            )}

            {/* Teks Kutipan Jawaban (tanpa garis warna sisi kiri) */}
            <p className="text-sm sm:text-[15px] text-stone-700 leading-relaxed italic font-sans">
              &ldquo;{item.jawabanKandidat}&rdquo;
            </p>
          </div>

          {/* Grid 2 Kolom Evaluasi Komparatif (Monokromatik Stone + Aksen Oranye Tunggal) */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-4">
            {/* Kekuatan & Bukti CAR */}
            <div className="bg-white rounded-xl p-4 border border-stone-200 shadow-2xs space-y-2.5">
              <div className="flex items-center gap-2 pb-1.5 border-b border-stone-100">
                <CheckCircle2 className="w-4 h-4 text-orange-700 shrink-0" />
                <h5 className="text-sm font-extrabold text-stone-900 tracking-tight">
                  {dict.accordion.kotakKekuatanJudul}
                </h5>
              </div>
              <ul className="space-y-2 text-xs sm:text-sm text-stone-700">
                {(item.kekuatanCAR ?? []).map((poin, idx) => (
                  <li key={idx} className="flex items-start gap-2 leading-relaxed">
                    <Check className="w-3.5 h-3.5 text-stone-500 shrink-0 mt-1" />
                    <span>{poin}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Area Peningkatan & Catatan Kritis */}
            <div className="bg-white rounded-xl p-4 border border-stone-200 shadow-2xs space-y-2.5">
              <div className="flex items-center gap-2 pb-1.5 border-b border-stone-100">
                <AlertCircle className="w-4 h-4 text-stone-600 shrink-0" />
                <h5 className="text-sm font-extrabold text-stone-900 tracking-tight">
                  {dict.accordion.kotakPeningkatanJudul}
                </h5>
              </div>
              <ul className="space-y-2 text-xs sm:text-sm text-stone-700">
                {(item.areaPeningkatan ?? []).map((poin, idx) => (
                  <li key={idx} className="flex items-start gap-2 leading-relaxed">
                    <span className="text-stone-400 font-bold shrink-0">-</span>
                    <span>{poin}</span>
                  </li>
                ))}
              </ul>

              {/* Koreksi Postur Real-Time MediaPipe (Hanya ditampilkan pada Mode Video) */}
              {isVideo && item.koreksiPosturMediaPipe && item.koreksiPosturMediaPipe.length > 0 && (
                <div className="pt-2 border-t border-stone-100 space-y-1.5">
                  <span className="text-xs font-bold text-stone-800 uppercase tracking-wide flex items-center gap-1.5">
                    <Eye className="w-3.5 h-3.5 text-stone-500" />
                    <span>{dict.accordion.koreksiPosturJudul}</span>
                  </span>
                  <div className="space-y-1">
                    {item.koreksiPosturMediaPipe.map((kor, kIdx) => (
                      <div
                        key={kIdx}
                        className="flex items-start gap-2 py-1 border-b border-stone-100 last:border-0 text-xs text-stone-700 font-medium"
                      >
                        <span className="text-orange-800 font-mono font-bold text-xs shrink-0">
                          [{kor.timestamp}]
                        </span>
                        <span className="flex-1 leading-snug">{kor.deskripsi}</span>
                        {kor.derajatDeviasi && (
                          <span className="text-stone-500 text-xs font-semibold shrink-0">
                            {kor.derajatDeviasi}
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Rekomendasi Jawaban Ideal dari Bina (Bersih tanpa border-l warna) */}
          <div className="bg-white rounded-xl p-4 sm:p-5 border border-stone-200 shadow-2xs space-y-3">
            <div className="flex items-center gap-2 pb-2 border-b border-stone-100">
              <Award className="w-4 h-4 text-orange-700 shrink-0" />
              <h5 className="text-sm sm:text-base font-extrabold text-stone-900 tracking-tight">
                {dict.accordion.rekomendasiBinaJudul}
              </h5>
            </div>

            <p className="text-sm sm:text-[15px] text-stone-800 leading-relaxed font-sans">
              {item.rekomendasiJawabanBina}
            </p>

            {Array.isArray(item.poinKunciBina) && item.poinKunciBina.length > 0 && (
              <div className="space-y-1 pt-1">
                <span className="text-xs font-extrabold text-stone-500 uppercase tracking-wider">
                  {dict.accordion.poinKunciJudul}:
                </span>
                <div className="flex flex-wrap gap-x-4 gap-y-1.5 pt-1">
                  {(item.poinKunciBina ?? []).map((pk, pkIdx) => (
                    <span
                      key={pkIdx}
                      className="inline-flex items-center gap-1 text-stone-700 text-xs sm:text-sm font-medium"
                    >
                      <Check className="w-3.5 h-3.5 text-orange-700" />
                      <span>{pk}</span>
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Contoh Jawaban Ideal Konkret (Monokromatik bersih tanpa border-l warna) */}
          {item.contohJawabanKonkret && (
            <div className="bg-white rounded-xl p-4 sm:p-5 border border-stone-200 shadow-2xs space-y-2.5">
              <div className="flex items-center justify-between pb-2 border-b border-stone-100">
                <div className="flex items-center gap-2">
                  <span className="text-orange-700 font-black text-xs sm:text-sm tracking-wider shrink-0">
                    CAR
                  </span>
                  <h5 className="text-sm sm:text-base font-extrabold text-stone-900 tracking-tight">
                    {dict.accordion.contohJawabanJudul}
                  </h5>
                </div>
                <span className="text-xs font-semibold text-stone-500 hidden sm:inline-block">
                  {dict.accordion.standarEksekutifBadge}
                </span>
              </div>

              <p className="text-sm sm:text-[15px] text-stone-800 leading-relaxed font-sans italic">
                &ldquo;{item.contohJawabanKonkret}&rdquo;
              </p>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs font-semibold text-stone-600">
                <span className="inline-flex items-center gap-1">
                  <Check className="w-3 h-3 text-stone-500" />
                  {dict.accordion.labelKonteks}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Check className="w-3 h-3 text-stone-500" />
                  {dict.accordion.labelAksi}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Check className="w-3 h-3 text-stone-500" />
                  {dict.accordion.labelHasil}
                </span>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
