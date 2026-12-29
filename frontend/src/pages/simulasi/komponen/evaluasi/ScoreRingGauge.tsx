// ScoreRingGauge.tsx - Circular SVG Ring Gauge untuk Skor Keseluruhan
// Patuh anti-slop: Tanpa pulsing dots, tanpa sparkle icons, tanpa em-dash.

import React from 'react';
import { Award, TrendingUp } from 'lucide-react';
import { useBahasa } from '../../../../i18n';

interface ScoreRingGaugeProps {
  skor: number; // 0 - 100
  persentil: number;
  statusLabel: string;
  tagPersentilText: string;
}

export const ScoreRingGauge: React.FC<ScoreRingGaugeProps> = ({
  skor,
  persentil,
  statusLabel,
  tagPersentilText,
}) => {
  const { bahasa } = useBahasa();
  const isEn = bahasa === 'en';
  // Geometri Lingkaran SVG
  const radius = 54;
  const strokeWidth = 10;
  const keliling = 2 * Math.PI * radius;
  const progressClamped = Math.min(100, Math.max(0, skor));
  const offset = keliling - (progressClamped / 100) * keliling;

  // Warna adaptif skor (skor >= 80 hijau, 60-79 amber/orange, < 60 rose merah)
  const warnaStroke = skor >= 75 ? '#16A34A' : skor >= 50 ? '#EA580C' : '#E11D48';
  const warnaBgRing = skor >= 75 ? '#DCFCE7' : skor >= 50 ? '#FFEDD5' : '#FFE4E6';

  const statusTextClass =
    skor >= 75
      ? 'text-emerald-700'
      : skor >= 50
      ? 'text-amber-700'
      : 'text-rose-700';

  return (
    <div className="flex flex-col items-center text-center p-5 sm:p-6 bg-white rounded-2xl border border-[#E5E7EB] shadow-2xs h-full justify-between">
      {/* Label Kicker Atas */}
      <div className="w-full flex items-center justify-between pb-3 border-b border-stone-100">
        <div className="flex items-center gap-2">
          <Award className="w-4 h-4 text-emerald-700 shrink-0" />
          <span className="text-xs font-bold text-stone-700 uppercase tracking-wider">
            {isEn ? 'Evaluation Result' : 'Hasil Evaluasi'}
          </span>
        </div>
        {skor > 0 && persentil < 100 && (
          <div className="flex items-center gap-1 text-stone-600 text-xs font-semibold">
            <TrendingUp className="w-3.5 h-3.5 text-stone-500" />
            <span>Top {persentil}%</span>
          </div>
        )}
      </div>

      {/* Circular SVG Ring Gauge */}
      <div className="relative my-4 flex items-center justify-center">
        <svg
          className="w-36 h-36 sm:w-40 sm:h-40 transform -rotate-90 drop-shadow-2xs"
          viewBox="0 0 130 130"
          aria-label={isEn ? `Interview score ${skor} out of 100` : `Skor wawancara ${skor} dari 100`}
        >
          {/* Background Track Circle */}
          <circle
            cx="65"
            cy="65"
            r={radius}
            stroke={warnaBgRing}
            strokeWidth={strokeWidth}
            fill="transparent"
          />
          {/* Foreground Progress Circle */}
          <circle
            cx="65"
            cy="65"
            r={radius}
            stroke={warnaStroke}
            strokeWidth={strokeWidth}
            strokeDasharray={keliling}
            strokeDashoffset={offset}
            strokeLinecap="round"
            fill="transparent"
            className="transition-all duration-1000 ease-out"
          />
        </svg>

        {/* Center Score Typography */}
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="text-4xl sm:text-5xl font-black text-[#18181B] tracking-tight leading-none">
            {skor}
          </span>
          <span className="text-xs font-bold text-stone-500 uppercase tracking-widest mt-1">
            {isEn ? 'out of 100' : 'dari 100'}
          </span>
        </div>
      </div>

      {/* Status Kelayakan & Tag Persentil */}
      <div className="w-full space-y-1.5 pt-2">
        <p className={`text-sm sm:text-base font-extrabold ${statusTextClass}`}>
          {statusLabel}
        </p>
        <p className="text-xs sm:text-sm text-stone-600 font-medium">
          {tagPersentilText}
        </p>
      </div>
    </div>
  );
};
