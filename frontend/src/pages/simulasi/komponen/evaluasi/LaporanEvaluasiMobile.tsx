// LaporanEvaluasiMobile.tsx - Varian Mobile-Native Laporan Evaluasi Simulasi (< 768px)
// Gabungan UI Opsi 1 (Kartu Skor Executive Charcoal #1C1917) + UX Opsi 2 (2-Tab Ringkas: Ringkasan & Detail Soal)
// Menghemat ~65% tinggi gulir mobile agar tidak memakan banyak halaman, tanpa bentrok Bottom Nav.

import React, { useState } from 'react';
import {
  ArrowLeft,
  RotateCcw,
  Download,
  Target,
  MessageSquare,
  Briefcase,
  Eye,
  Volume2,
  ShieldCheck,
  FileText,
} from 'lucide-react';
import { EvaluasiI18nDict } from './evaluasiI18n';
import { EvaluasiPertanyaanItem } from './evaluasiTypes';
import { QuestionAccordionItem } from './QuestionAccordionItem';
import { GambarSkeleton } from '../../../../components/ui/GambarSkeleton';
import { AVATAR_BINA_SVG } from '../../../../assets/ilustrasi';

interface LaporanEvaluasiMobileProps {
  bahasa: 'id' | 'en';
  targetRole: string;
  modeSimulasi: string;
  labelModeTeks: string;
  durasiFormatted: string;
  skorKeseluruhan: number;
  persentil: number;
  statusLabel: string;
  tagPersentil: string;
  metodeCar: number;
  komunikasi: number;
  penguasaanTeknis: number;
  bahasaTubuh: number;
  kutipanBina: string;
  catatanPostur: string;
  daftarPertanyaan: EvaluasiPertanyaanItem[];
  belumAdaJawaban: boolean;
  openIds: Record<string, boolean>;
  onToggleSoal: (id: string) => void;
  onKembaliKeStudio: () => void;
  onUnduhPDF: () => void;
  dict: EvaluasiI18nDict;
}

export const LaporanEvaluasiMobile: React.FC<LaporanEvaluasiMobileProps> = ({
  bahasa,
  targetRole,
  modeSimulasi,
  labelModeTeks,
  durasiFormatted,
  skorKeseluruhan,
  persentil,
  statusLabel,
  tagPersentil,
  metodeCar,
  komunikasi,
  penguasaanTeknis,
  bahasaTubuh,
  kutipanBina,
  catatanPostur,
  daftarPertanyaan,
  belumAdaJawaban,
  openIds,
  onToggleSoal,
  onKembaliKeStudio,
  onUnduhPDF,
  dict,
}) => {
  const [tabAktif, setTabAktif] = useState<'ringkasan' | 'soal'>('ringkasan');
  const isEn = bahasa === 'en';
  const isVideo = modeSimulasi === 'video';
  const isSuara = modeSimulasi === 'suara';
  const bahasaTubuhTerukur = !(isVideo && bahasaTubuh === 0);

  // Geometri ring mini SVG (monokromatik putih di atas terakota)
  const radius = 26;
  const keliling = 2 * Math.PI * radius;
  const clamped = Math.min(100, Math.max(0, skorKeseluruhan));
  const offset = keliling - (clamped / 100) * keliling;
  const warnaStroke = '#FFFFFF';

  const pilarList = [
    { id: 'car', nama: isEn ? 'CAR Method' : 'Metode CAR', skor: metodeCar, icon: Target, terukur: true },
    { id: 'kom', nama: isEn ? 'Articulation' : 'Artikulasi', skor: komunikasi, icon: MessageSquare, terukur: true },
    { id: 'tek', nama: isEn ? 'Technical' : 'Teknis', skor: penguasaanTeknis, icon: Briefcase, terukur: true },
    isVideo
      ? { id: 'vid', nama: isEn ? 'Body Lang.' : 'Bahasa Tubuh', skor: bahasaTubuh, icon: Eye, terukur: bahasaTubuhTerukur }
      : isSuara
      ? { id: 'voc', nama: isEn ? 'Vocal Pace' : 'Vokal', skor: bahasaTubuh, icon: Volume2, terukur: true }
      : { id: 'gov', nama: isEn ? 'Governance' : 'Tata Kelola', skor: bahasaTubuh, icon: ShieldCheck, terukur: true },
  ];

  const warnaSkorTeks = () => 'text-stone-900';
  const warnaBar = () => 'bg-orange-700';

  return (
    <div className="md:hidden print:hidden min-h-[calc(100dvh-120px)] bg-[#F5F1EB] pb-24">
      {/* Bar Utilitas Ringkas Atas (1 Baris, bebas tabrak Bottom Nav) */}
      <div className="bg-[#fdfbf7] border-b border-[#E5DDD5] px-4 py-2 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onKembaliKeStudio}
          className="inline-flex items-center gap-1.5 text-xs font-bold text-stone-700 active:text-orange-800 min-h-[40px] pr-2 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4 shrink-0" />
          <span>{isEn ? 'Studio' : 'Studio'}</span>
        </button>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onKembaliKeStudio}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-stone-300 bg-white text-stone-800 text-xs font-bold min-h-[36px] cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5 text-stone-600" />
            <span>{isEn ? 'Retrain' : 'Ulang'}</span>
          </button>
          <button
            type="button"
            onClick={onUnduhPDF}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-orange-700 text-white text-xs font-extrabold min-h-[36px] cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>PDF</span>
          </button>
        </div>
      </div>

      <div className="px-4 pt-3.5 space-y-3.5">
        {/* Kartu Skor Oranye Terakota Brand */}
        <div className="bg-orange-700 text-white rounded-2xl p-4 shadow-sm space-y-2.5">
          <div className="flex items-center gap-3.5">
            <div className="relative w-16 h-16 shrink-0 flex items-center justify-center">
              <svg className="w-16 h-16 -rotate-90" viewBox="0 0 64 64">
                <circle cx="32" cy="32" r={radius} stroke="rgba(255,255,255,0.22)" strokeWidth="6" fill="none" />
                <circle
                  cx="32"
                  cy="32"
                  r={radius}
                  stroke={warnaStroke}
                  strokeWidth="6"
                  strokeDasharray={keliling}
                  strokeDashoffset={offset}
                  strokeLinecap="round"
                  fill="none"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-xl font-black font-mono leading-none">{skorKeseluruhan}</span>
                <span className="text-[10px] text-orange-100 mt-0.5">/100</span>
              </div>
            </div>

            <div className="min-w-0 flex-1 space-y-0.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-orange-100 truncate">
                  {statusLabel}
                </span>
                {skorKeseluruhan > 0 && persentil < 100 && (
                  <span className="text-[11px] font-bold text-white shrink-0">
                    Top {persentil}%
                  </span>
                )}
              </div>
              <h1 className="text-sm font-extrabold text-white leading-snug truncate">
                {targetRole}
              </h1>
              <p className="text-xs text-orange-100 truncate">
                {labelModeTeks} · {durasiFormatted}
              </p>
            </div>
          </div>

          <p className="text-xs text-orange-50 pt-2 border-t border-orange-600/80 leading-relaxed">
            {tagPersentil}
          </p>
        </div>

        {/* 2-Tab Segmented Hub (UX Opsi 2) */}
        <div className="grid grid-cols-2 border-b border-stone-200 text-xs font-bold">
          <button
            type="button"
            onClick={() => setTabAktif('ringkasan')}
            className={`py-2.5 text-center transition-colors min-h-[44px] cursor-pointer border-b-2 ${
              tabAktif === 'ringkasan'
                ? 'text-orange-800 border-orange-700 font-extrabold'
                : 'text-stone-500 border-transparent'
            }`}
          >
            {isEn ? 'Summary & Pillars' : 'Ringkasan & Pilar'}
          </button>
          <button
            type="button"
            onClick={() => setTabAktif('soal')}
            className={`py-2.5 text-center transition-colors min-h-[44px] cursor-pointer border-b-2 ${
              tabAktif === 'soal'
                ? 'text-orange-800 border-orange-700 font-extrabold'
                : 'text-stone-500 border-transparent'
            }`}
          >
            {isEn
              ? `Questions (${daftarPertanyaan.length})`
              : `Detail Soal (${daftarPertanyaan.length})`}
          </button>
        </div>

        {/* Konten Tab 1: 4 Pilar Grid 2x2 + Ringkasan Bina Menyatu */}
        {tabAktif === 'ringkasan' ? (
          <div className="bg-white rounded-2xl border border-[#E5DDD5] p-4 space-y-4 shadow-2xs animate-fadeIn">
            <div className="grid grid-cols-2 gap-3.5">
              {pilarList.map((p) => {
                const Icon = p.icon;
                return (
                  <div key={p.id} className="space-y-1.5">
                    <div className="flex items-center justify-between gap-1 text-xs">
                      <span className="inline-flex items-center gap-1 font-bold text-stone-800 truncate">
                        <Icon className="w-3.5 h-3.5 text-stone-500 shrink-0" />
                        <span className="truncate">{p.nama}</span>
                      </span>
                      <span className={`font-mono font-extrabold shrink-0 ${p.terukur ? warnaSkorTeks() : 'text-stone-400'}`}>
                        {p.terukur ? `${p.skor}%` : '-'}
                      </span>
                    </div>
                    <div className="w-full h-1.5 bg-stone-100 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full ${p.terukur ? warnaBar() : 'bg-stone-300'}`}
                        style={{ width: `${p.terukur ? p.skor : 0}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Ringkasan Eksekutif Bina */}
            <div className="pt-3.5 border-t border-stone-200/80 space-y-2">
              <div className="flex items-center gap-2.5">
                <GambarSkeleton
                  src={AVATAR_BINA_SVG}
                  alt="Bina AI"
                  wrapperClassName="w-8 h-8 rounded-full border border-stone-200 overflow-hidden shrink-0"
                  skeletonClassName="rounded-full"
                  className="w-full h-full object-cover"
                />
                <div className="min-w-0">
                  <p className="text-xs font-extrabold text-stone-900 leading-tight">
                    {dict.bento.binaExecutiveJudul}
                  </p>
                  <p className="text-xs text-stone-500 leading-tight">
                    {dict.bento.binaRoleBadge}
                  </p>
                </div>
              </div>
              <p className="text-xs text-stone-800 italic leading-relaxed">
                &ldquo;{kutipanBina}&rdquo;
              </p>
              {catatanPostur && (
                <p className="text-xs text-stone-600 leading-relaxed pt-1">
                  {catatanPostur}
                </p>
              )}
            </div>
          </div>
        ) : (
          /* Konten Tab 2: Detail Soal */
          <div className="space-y-3 animate-fadeIn">
            {belumAdaJawaban ? (
              <div className="bg-white rounded-2xl border border-[#E5DDD5] p-6 text-center space-y-2.5">
                <FileText className="w-7 h-7 text-stone-400 mx-auto" />
                <h2 className="text-sm font-extrabold text-stone-900">
                  {dict.accordion.kosongPertanyaanJudul}
                </h2>
                <p className="text-xs text-stone-600 leading-relaxed">
                  {dict.accordion.kosongPertanyaanDesc}
                </p>
              </div>
            ) : (
              daftarPertanyaan.map((item) => (
                <QuestionAccordionItem
                  key={item.id}
                  item={item}
                  isOpen={!!openIds[item.id]}
                  onToggle={() => onToggleSoal(item.id)}
                  dict={dict}
                  modeSimulasi={modeSimulasi}
                />
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
};
