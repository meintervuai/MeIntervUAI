// Komponen AuditKualitasCVCard: Kartu penuh baris bawah dengan 2 radial gauge, 3 bar Jev teratas, dan Detail 3 Tab inline collapsible.
import React, { useState, useEffect } from 'react';
import {
  UserCheck,
  RefreshCw,
  ArrowRight,
  AlertCircle,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { Tombol } from '../../components/ui/Tombol';
import { PanelDetailAuditCV } from './komponen/PanelDetailAuditCV';
import { useBahasa } from '../../i18n';

interface RadialGaugeProps {
  score: number;
  label: string;
}

const RadialGauge: React.FC<RadialGaugeProps> = ({ score, label }) => {
  const radius = 24;
  const circumference = 2 * Math.PI * radius;
  const safeScore = Math.max(0, Math.min(100, score));
  const offset = circumference - (safeScore / 100) * circumference;
  const strokeColor = safeScore >= 85 ? '#15803D' : safeScore >= 65 ? '#B45309' : '#BE123C';

  return (
    <div className="flex items-center gap-3 min-w-0">
      <div className="relative w-12 h-12 sm:w-[52px] sm:h-[52px] shrink-0">
        <svg className="w-full h-full -rotate-90" viewBox="0 0 60 60">
          <circle cx="30" cy="30" r={radius} fill="none" stroke="#E7E5E4" strokeWidth="5.5" />
          <circle
            cx="30"
            cy="30"
            r={radius}
            fill="none"
            stroke={strokeColor}
            strokeWidth="5.5"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={offset}
          />
        </svg>
        <span className="absolute inset-0 flex items-center justify-center text-xs sm:text-sm font-extrabold font-mono tabular-nums text-stone-900">
          {safeScore}
        </span>
      </div>
      <div className="min-w-0">
        <p className="text-xs sm:text-sm font-bold text-stone-900 leading-snug">{label}</p>
        <p className="text-xs font-mono text-stone-600 tabular-nums mt-0.5">{safeScore}/100</p>
      </div>
    </div>
  );
};

interface AuditKualitasCVCardProps {
  dataCvPengguna: any;
  skorAts: number | null;
  rekomendasiAi: any;
  sedangAnalisis: boolean;
  tanpaKartuLuar?: boolean;
  onJalankanAnalisis: () => void;
  onMulaiSimulasi: () => void;
  onSalinTeks: (teks: string) => void;
}

export const AuditKualitasCVCard: React.FC<AuditKualitasCVCardProps> = ({
  dataCvPengguna,
  skorAts,
  rekomendasiAi,
  sedangAnalisis,
  tanpaKartuLuar = false,
  onJalankanAnalisis,
  onMulaiSimulasi,
  onSalinTeks,
}) => {
  const { t, bahasa } = useBahasa();
  const isEn = bahasa === 'en';
  const [detailTerbuka, setDetailTerbuka] = useState(false);
  const [konfirmasiAnalisisTerbuka, setKonfirmasiAnalisisTerbuka] = useState(false);

  useEffect(() => {
    if (!konfirmasiAnalisisTerbuka) return;
    const tanganiEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setKonfirmasiAnalisisTerbuka(false);
    };
    document.addEventListener('keydown', tanganiEsc);
    return () => document.removeEventListener('keydown', tanganiEsc);
  }, [konfirmasiAnalisisTerbuka]);

  const bungkusKelas = tanpaKartuLuar
    ? 'flex flex-col justify-between gap-3 h-full'
    : 'rounded-2xl bg-white border border-[#E5DDD5] p-4 sm:p-5 shadow-[0_2px_10px_-4px_rgba(28,25,23,0.06)] flex flex-col justify-between gap-3 h-full';

  // State 1: CV Belum Diaudit
  if (!rekomendasiAi || skorAts === null) {
    return (
      <section className={bungkusKelas}>
        <div className={`flex flex-col ${tanpaKartuLuar ? 'gap-3' : 'lg:flex-row lg:items-center justify-between gap-4'}`}>
          <div className="space-y-1.5 min-w-0 flex-1">
            <div className="flex flex-wrap items-center justify-between lg:justify-start gap-x-3 gap-y-1">
              <div className="flex items-center gap-1.5">
                <UserCheck className="w-4 h-4 text-orange-700 shrink-0" />
                <h2 className="text-base sm:text-lg font-bold text-stone-900 leading-snug">
                  {t.beranda.analisisCardJudul}
                </h2>
              </div>
              <span className="text-xs sm:text-sm font-mono font-bold text-orange-800 shrink-0">
                {t.beranda.analisisBiayaBadge}
              </span>
            </div>
            <p className="text-xs sm:text-sm text-stone-600 leading-relaxed">
              {dataCvPengguna ? t.beranda.statusBelumDianalisis : t.beranda.analisisCardDesc}
            </p>
          </div>

          <Tombol
            varian="primer"
            ukuran="sm"
            disabled={!dataCvPengguna || sedangAnalisis}
            sedangMemuat={sedangAnalisis}
            onClick={onJalankanAnalisis}
            className={`${tanpaKartuLuar ? 'w-full' : 'w-full lg:w-auto lg:px-5'} bg-orange-700 hover:bg-orange-800 text-white font-bold text-xs sm:text-sm min-h-[44px] sm:min-h-[42px] rounded-xl shrink-0`}
          >
            <span>
              {sedangAnalisis ? t.beranda.analisisSedangMemproses : t.beranda.analisisUlangTombol}
            </span>
            <ArrowRight className="w-4 h-4 ml-1.5" />
          </Tombol>
        </div>
      </section>
    );
  }

  const skorHuman = rekomendasiAi?.skor_human ?? skorAts;
  const barRingkasJev = [
    { label: t.beranda.radarKriteria.skimmability, skor: rekomendasiAi?.kriteria_jev?.skimmability?.skor },
    { label: t.beranda.radarKriteria.formulaXYZ, skor: rekomendasiAi?.kriteria_jev?.formula_xyz?.skor },
    { label: t.beranda.radarKriteria.relevansiRole, skor: rekomendasiAi?.kriteria_jev?.relevansi_role?.skor },
  ].filter((item) => typeof item.skor === 'number');

  return (
    <section className={bungkusKelas}>
      {/* Header Kartu */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <UserCheck className="w-4 h-4 text-orange-700 shrink-0" />
          <h2 className="text-base sm:text-lg font-bold text-stone-900 leading-snug">
            {t.beranda.analisisCardJudul}
          </h2>
        </div>
        <span className="text-xs sm:text-sm font-mono font-bold text-orange-800 shrink-0">
          {t.beranda.analisisBiayaBadge}
        </span>
      </div>

      {/* Ringkasan Horizontal Lega di Desktop (12-col: 5 Gauge + 5 Bar Jev + 2 Aksi) & Vertikal di Mobile */}
      <div
        className={`grid grid-cols-1 ${
          tanpaKartuLuar ? 'gap-3.5' : 'lg:grid-cols-12 gap-5 lg:items-center'
        } py-3 border-t border-stone-100`}
      >
        {/* 2 Radial Gauge Sejajar (Teks 100% Utuh Tanpa Elipsis) */}
        <div
          className={`${
            tanpaKartuLuar ? '' : 'lg:col-span-5 lg:pr-4 lg:border-r lg:border-stone-100'
          } grid grid-cols-1 sm:grid-cols-2 gap-4`}
        >
          <RadialGauge score={skorAts} label={t.beranda.skorAtsLabel} />
          <RadialGauge score={skorHuman} label={t.beranda.skorHumanAppealLabel} />
        </div>

        {/* Ringkasan Bar Jev Nyata */}
        <div className={tanpaKartuLuar ? '' : 'lg:col-span-5'}>
          {barRingkasJev.length > 0 ? (
            <div className="space-y-2">
              {barRingkasJev.map((item) => (
                <div key={item.label}>
                  <div className="flex items-baseline justify-between text-xs sm:text-sm mb-1 gap-3">
                    <span className="text-stone-700 leading-snug">{item.label}</span>
                    <span className="font-mono font-bold text-stone-900 tabular-nums shrink-0">
                      {item.skor}%
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-stone-100 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-emerald-700"
                      style={{ width: `${Math.min(100, item.skor || 0)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs sm:text-sm text-stone-600 leading-relaxed">
              {rekomendasiAi?.ringkasan_status || t.beranda.analisisCardDesc}
            </p>
          )}
        </div>

        {/* 2 Tombol Aksi: Toggle Detail 3 Tab Inline + Analisis Ulang */}
        <div
          className={`${
            tanpaKartuLuar ? 'grid-cols-2' : 'grid-cols-2 lg:col-span-2 lg:grid-cols-1'
          } grid gap-2`}
        >
          <button
            type="button"
            aria-expanded={detailTerbuka}
            onClick={() => setDetailTerbuka((prev) => !prev)}
            className={`py-2 px-3 rounded-xl border bg-white text-xs sm:text-sm font-bold min-h-[44px] sm:min-h-[42px] inline-flex items-center justify-center gap-1.5 transition cursor-pointer ${
              detailTerbuka
                ? 'border-orange-700 text-orange-800'
                : 'border-stone-300 hover:border-orange-700 text-stone-900'
            }`}
          >
            <span>{detailTerbuka ? t.beranda.tutupDetailAudit : t.beranda.detailAuditTombol}</span>
            {detailTerbuka ? (
              <ChevronUp className="w-4 h-4 text-orange-700 shrink-0" />
            ) : (
              <ChevronDown className="w-4 h-4 text-orange-700 shrink-0" />
            )}
          </button>

          <button
            type="button"
            disabled={sedangAnalisis}
            onClick={() => setKonfirmasiAnalisisTerbuka(true)}
            className="py-2 px-3 rounded-xl border border-stone-300 bg-white hover:border-stone-500 text-stone-800 text-xs sm:text-sm font-bold min-h-[44px] sm:min-h-[42px] inline-flex items-center justify-center gap-1.5 transition cursor-pointer disabled:opacity-40"
          >
            <RefreshCw className={`w-3.5 h-3.5 shrink-0 ${sedangAnalisis ? 'animate-spin' : ''}`} />
            <span>
              {sedangAnalisis ? t.beranda.analisisSedangMemproses : isEn ? 'Re-Analyze' : 'Analisis Ulang'}
            </span>
          </button>
        </div>
      </div>

      {/* Detail 3 Tab Inline Collapsible (Tersembunyi sampai tombol Detail 3 Tab diklik, BUKAN Pop-up) */}
      <PanelDetailAuditCV
        terbuka={detailTerbuka}
        rekomendasiAi={rekomendasiAi}
        onMulaiSimulasi={onMulaiSimulasi}
        onSalinTeks={onSalinTeks}
      />

      {/* Modal Konfirmasi Analisis Ulang */}
      {konfirmasiAnalisisTerbuka && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setKonfirmasiAnalisisTerbuka(false)}
        >
          <div
            className="bg-white rounded-2xl border border-stone-200 max-w-sm w-full p-5 shadow-xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-orange-700 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <h3 className="text-base font-bold text-stone-900">
                  {t.beranda.konfirmasiAuditJudul}
                </h3>
                <p className="text-xs sm:text-sm text-stone-600 leading-relaxed">
                  {t.beranda.konfirmasiAuditDesc}
                </p>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setKonfirmasiAnalisisTerbuka(false)}
                className="px-4 py-2 rounded-xl border border-stone-300 bg-white hover:bg-stone-50 text-stone-700 text-xs sm:text-sm font-bold min-h-[40px] cursor-pointer transition"
              >
                {t.beranda.konfirmasiBatal}
              </button>
              <button
                type="button"
                onClick={() => {
                  setKonfirmasiAnalisisTerbuka(false);
                  onJalankanAnalisis();
                }}
                className="px-4 py-2 rounded-xl bg-orange-700 hover:bg-orange-800 text-white text-xs sm:text-sm font-bold min-h-[40px] cursor-pointer transition"
              >
                {t.beranda.konfirmasiYaAudit}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
