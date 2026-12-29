// Komponen PanelLowonganBeranda: Menampilkan 3 rekomendasi lowongan nyata berbasis profil & CV tanpa boros ruang.
import React from 'react';
import { Briefcase, MapPin, ArrowRight, RefreshCw, AlertCircle } from 'lucide-react';
import { useBahasa } from '../../../i18n';

export interface ItemLowonganRingkas {
  id: string;
  judul: string;
  perusahaan: string;
  lokasi: string;
  tipe_kerja?: string;
  skor_kecocokan?: number;
}

interface PanelLowonganBerandaProps {
  daftarLowongan: ItemLowonganRingkas[];
  sedangMemuat: boolean;
  galatMuat: boolean;
  tanpaKartuLuar?: boolean;
  onCobaLagi: () => void;
  onKeLowongan: () => void;
}

export const PanelLowonganBeranda: React.FC<PanelLowonganBerandaProps> = ({
  daftarLowongan,
  sedangMemuat,
  galatMuat,
  tanpaKartuLuar = false,
  onCobaLagi,
  onKeLowongan,
}) => {
  const { t } = useBahasa();

  const bungkusKelas = tanpaKartuLuar
    ? 'flex flex-col justify-between gap-3 h-full'
    : 'rounded-2xl bg-white border border-[#E5DDD5] p-4 sm:p-5 shadow-[0_2px_10px_-4px_rgba(28,25,23,0.06)] flex flex-col justify-between gap-3 h-full';

  if (sedangMemuat) {
    return (
      <section className={bungkusKelas}>
        <div className="space-y-3">
          <div className="h-4 w-32 rounded skeleton-shimmer" />
          {[0, 1, 2].map((i) => (
            <div key={i} className="space-y-1.5 py-1.5 border-b border-stone-100 last:border-b-0">
              <div className="h-3.5 w-3/4 rounded skeleton-shimmer" />
              <div className="h-3 w-1/2 rounded skeleton-shimmer" />
            </div>
          ))}
        </div>
      </section>
    );
  }

  return (
    <section className={bungkusKelas}>
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <Briefcase className="w-4 h-4 text-orange-700 shrink-0" />
          <h2 className="text-base sm:text-lg font-bold text-stone-900 leading-snug">
            {t.beranda.panelLowonganJudul}
          </h2>
        </div>
        <button
          type="button"
          onClick={onKeLowongan}
          className="text-xs sm:text-sm font-bold text-orange-800 hover:underline shrink-0 cursor-pointer"
        >
          {t.beranda.lihatSemuaLowongan}
        </button>
      </div>

      {galatMuat ? (
        <div className="flex-1 flex flex-col justify-between gap-3 py-1">
          <div className="flex items-start gap-2 text-stone-700">
            <AlertCircle className="w-4 h-4 text-rose-700 shrink-0 mt-0.5" />
            <p className="text-xs leading-relaxed">{t.beranda.lowonganGagalMuat}</p>
          </div>
          <button
            type="button"
            onClick={onCobaLagi}
            className="w-full py-2.5 px-3 rounded-xl border border-[#D6D3D1] bg-white hover:border-orange-700 text-stone-900 font-bold text-xs min-h-[44px] sm:min-h-[40px] inline-flex items-center justify-center gap-1.5 transition cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5 shrink-0" />
            <span>{t.beranda.cobaLagi}</span>
          </button>
        </div>
      ) : daftarLowongan.length === 0 ? (
        <div className="flex-1 flex flex-col justify-between gap-3 py-1">
          <div className="space-y-1">
            <p className="text-sm sm:text-base font-bold text-stone-900">{t.beranda.lowonganKosongJudul}</p>
            <p className="text-xs sm:text-sm text-stone-600 leading-relaxed">{t.beranda.lowonganKosongDesc}</p>
          </div>
          <button
            type="button"
            onClick={onKeLowongan}
            className="w-full py-2.5 px-3 rounded-xl border border-[#D6D3D1] bg-white hover:border-orange-700 text-stone-900 font-bold text-xs sm:text-sm min-h-[44px] sm:min-h-[42px] inline-flex items-center justify-center gap-1.5 transition cursor-pointer"
          >
            <span>{t.beranda.cariLowongan}</span>
            <ArrowRight className="w-3.5 h-3.5 shrink-0" />
          </button>
        </div>
      ) : (
        <div className="flex-1 flex flex-col justify-between">
          <div className="divide-y divide-stone-100">
            {daftarLowongan.slice(0, 3).map((job) => (
              <div
                key={job.id}
                className="py-2.5 first:pt-0 last:pb-0 flex items-center justify-between gap-3"
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="flex items-baseline flex-wrap gap-x-2 gap-y-0.5">
                    <p className="text-xs sm:text-sm font-bold text-stone-900 leading-snug">{job.judul}</p>
                    {typeof job.skor_kecocokan === 'number' && job.skor_kecocokan > 0 && (
                      <span className="text-xs font-mono font-bold text-emerald-700 shrink-0 tabular-nums">
                        {Math.round(job.skor_kecocokan)}%
                      </span>
                    )}
                  </div>
                  <p className="text-xs sm:text-sm text-stone-600 leading-snug">{job.perusahaan}</p>
                  <p className="text-xs text-stone-500 inline-flex items-start gap-1 leading-snug">
                    <MapPin className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                    <span>
                      {job.lokasi}
                      {job.tipe_kerja ? ` · ${job.tipe_kerja}` : ''}
                    </span>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onKeLowongan}
                  className="px-3.5 py-1.5 rounded-lg border border-stone-200 hover:border-orange-700 bg-white text-xs sm:text-sm font-bold text-orange-800 min-h-[38px] shrink-0 transition cursor-pointer"
                >
                  {t.beranda.lihatDetailLowongan}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
};
