// HistoriSimulasiList.tsx - Daftar Riwayat Sesi Simulasi & Laporan Evaluasi
// Gabungan Filter Mode (Opsi 1) + Grid 2 Kolom Desktop / 1 Kolom Mobile Monokromatik (Opsi 3)
// Patuh UX-21 (Zero Colored Text Box), FE-04 (Dwibahasa ID/EN), dan ergonomi sentuh >= 44px.

import React, { useMemo, useState } from 'react';
import { useBahasa } from '../../../i18n';
import { GambarSkeleton } from '../../../components/ui/GambarSkeleton';
import { ILUSTRASI_SIMULASI_HISTORI_KOSONG } from '../../../assets/ilustrasi';
import {
  Clock,
  FileText,
  ChevronRight,
  CheckCircle2,
  MessageSquare,
  Mic,
  Video,
} from 'lucide-react';

export interface HistoriSimulasiItem {
  id: string;
  sesi_id?: string;
  target_role: string;
  mode_simulasi: string;
  skor_keseluruhan: number;
  persentil?: number;
  skor_car?: number;
  skor_komunikasi?: number;
  skor_teknis?: number;
  skor_bahasa_tubuh?: number;
  kontak_mata_rata_rata?: number;
  catatan_postur?: string;
  kutipan_bina?: string;
  durasi_formatted?: string;
  riwayat_pertanyaan?: any[];
  riwayat_chat?: any[];
  tanggal: string;
}

interface PropertiHistoriSimulasi {
  daftarHistori: HistoriSimulasiItem[];
  sedangMemuat: boolean;
  onPilihItem: (item: HistoriSimulasiItem) => void;
  onMulaiBaru: () => void;
}

type FilterModeTipe = 'semua' | 'teks' | 'suara' | 'video';

const normalisasiMode = (mode: string): 'teks' | 'suara' | 'video' => {
  const m = (mode || '').toLowerCase().trim();
  if (m === 'video' || m === 'vid') return 'video';
  if (m === 'suara' || m === 'audio' || m === 'voice') return 'suara';
  return 'teks';
};

export const HistoriSimulasiList: React.FC<PropertiHistoriSimulasi> = ({
  daftarHistori,
  sedangMemuat,
  onPilihItem,
  onMulaiBaru,
}) => {
  const { t, bahasa } = useBahasa();
  const isEn = bahasa === 'en';
  const [filterMode, setFilterMode] = useState<FilterModeTipe>('semua');

  const hitunganMode = useMemo(() => {
    const counts = { semua: daftarHistori.length, teks: 0, suara: 0, video: 0 };
    daftarHistori.forEach((item) => {
      counts[normalisasiMode(item.mode_simulasi)] += 1;
    });
    return counts;
  }, [daftarHistori]);

  const skorTerbaik = useMemo(() => {
    if (daftarHistori.length === 0) return 0;
    return Math.max(...daftarHistori.map((item) => item.skor_keseluruhan || 0));
  }, [daftarHistori]);

  const daftarTersaring = useMemo(() => {
    if (filterMode === 'semua') return daftarHistori;
    return daftarHistori.filter((item) => normalisasiMode(item.mode_simulasi) === filterMode);
  }, [daftarHistori, filterMode]);

  const infoMode = (modeRaw: string) => {
    const m = normalisasiMode(modeRaw);
    if (m === 'video') {
      return {
        Icon: Video,
        label: isEn ? 'Video & Posture Mode' : 'Mode Video & Postur',
      };
    }
    if (m === 'suara') {
      return {
        Icon: Mic,
        label: isEn ? 'Voice & AI Audio Mode' : 'Mode Audio & Suara',
      };
    }
    return {
      Icon: MessageSquare,
      label: isEn ? 'Interactive Text Mode' : 'Mode Teks Interaktif',
    };
  };

  if (sedangMemuat) {
    return (
      <div aria-busy="true" className="space-y-4 animate-pulse">
        <div className="space-y-1.5">
          <div className="h-5 bg-stone-200/90 rounded-lg w-52" />
          <div className="h-3.5 bg-stone-100 rounded w-72" />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="p-5 bg-white rounded-2xl border border-[#E5DDD5] space-y-4"
            >
              <div className="flex items-start justify-between gap-4">
                <div className="space-y-2 flex-1">
                  <div className="h-3.5 bg-stone-200/80 rounded w-32" />
                  <div className="h-4 bg-stone-200/90 rounded w-48" />
                </div>
                <div className="h-8 w-14 bg-stone-200/80 rounded-lg" />
              </div>
              <div className="pt-3 border-t border-stone-100 flex justify-between">
                <div className="h-3 bg-stone-100 rounded w-32" />
                <div className="h-3 bg-stone-200/80 rounded w-24" />
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (daftarHistori.length === 0) {
    return (
      <div className="bg-white rounded-2xl border border-[#E5DDD5] p-6 sm:p-8 lg:p-12 shadow-[0_2px_10px_-4px_rgba(28,25,23,0.06)] grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-12 items-center lg:min-h-[calc(100vh-248px)]">
        <div className="lg:col-span-5 flex items-center justify-center">
          <GambarSkeleton
            src={ILUSTRASI_SIMULASI_HISTORI_KOSONG}
            alt={t.simulasiWawancara.historiKosongJudul}
            wrapperClassName="w-full max-w-[260px] sm:max-w-[300px] lg:max-w-[360px] h-44 sm:h-52 lg:h-72 bg-white"
            skeletonClassName="rounded-xl"
            className="w-full h-full object-contain"
          />
        </div>

        <div className="lg:col-span-7 space-y-5 text-left">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 text-orange-700">
              <FileText className="w-5 h-5 shrink-0" />
              <h2 className="text-xl lg:text-2xl font-bold text-stone-900 tracking-tight leading-snug">
                {t.simulasiWawancara.historiKosongJudul}
              </h2>
            </div>
            <p className="text-sm sm:text-[15px] text-stone-600 leading-relaxed">
              {t.simulasiWawancara.historiKosongDesc}
            </p>
          </div>

          <ul className="border-y border-stone-200/80 py-4 space-y-2.5 text-sm text-stone-700">
            {[
              t.simulasiWawancara.historiKosongPoin1,
              t.simulasiWawancara.historiKosongPoin2,
              t.simulasiWawancara.historiKosongPoin3,
            ].map((poin, idx) => (
              <li key={idx} className="flex items-start gap-2.5 leading-relaxed">
                <CheckCircle2 className="w-4 h-4 text-orange-700 shrink-0 mt-0.5" />
                <span>{poin}</span>
              </li>
            ))}
          </ul>

          <div className="pt-1">
            <button
              type="button"
              onClick={onMulaiBaru}
              className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-orange-700 hover:bg-orange-800 text-white font-bold text-sm sm:text-[15px] min-h-[44px] shadow-xs transition-colors cursor-pointer w-full sm:w-auto focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-700"
            >
              <span>{t.simulasiWawancara.tabPersiapan}</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  const daftarTabFilter: { id: FilterModeTipe; label: string; count: number }[] = [
    { id: 'semua', label: isEn ? 'All' : 'Semua', count: hitunganMode.semua },
    { id: 'teks', label: isEn ? 'Text' : 'Teks', count: hitunganMode.teks },
    { id: 'suara', label: isEn ? 'Voice' : 'Suara', count: hitunganMode.suara },
    { id: 'video', label: 'Video', count: hitunganMode.video },
  ];

  return (
    <div className="space-y-5 animate-fadeIn">
      {/* Ringkasan Singkat (Desktop) & Filter Mode */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <p className="hidden md:block text-sm font-medium text-stone-500">
          {isEn
            ? `${daftarHistori.length} recorded sessions · Best score ${skorTerbaik}/100`
            : `${daftarHistori.length} sesi tercatat · Skor terbaik ${skorTerbaik}/100`}
        </p>

        {/* Bar Filter Mode (Bersih, tanpa pill warna) */}
        <div
          role="tablist"
          aria-label={isEn ? 'Filter simulation history by mode' : 'Filter histori simulasi berdasarkan mode'}
          className="flex items-center gap-5 border-b border-stone-200 overflow-x-auto no-scrollbar"
        >
          {daftarTabFilter.map((tab) => {
            const aktif = filterMode === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={aktif}
                onClick={() => setFilterMode(tab.id)}
                className={`pb-2.5 text-xs sm:text-sm whitespace-nowrap transition-colors min-h-[40px] cursor-pointer border-b-2 ${
                  aktif
                    ? 'text-orange-800 border-orange-700 font-extrabold'
                    : 'text-stone-500 border-transparent hover:text-stone-900 font-semibold'
                }`}
              >
                {tab.label} ({tab.count})
              </button>
            );
          })}
        </div>
      </div>

      {/* Empty State Saat Filter Mode Belum Punya Sesi */}
      {daftarTersaring.length === 0 ? (
        <div className="bg-white rounded-2xl border border-[#E5DDD5] p-8 text-center space-y-3">
          <p className="text-sm font-bold text-stone-800">
            {isEn
              ? 'No simulation sessions recorded in this mode yet.'
              : 'Belum ada riwayat sesi simulasi pada mode ini.'}
          </p>
          <div className="flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => setFilterMode('semua')}
              className="px-4 py-2 rounded-xl border border-stone-300 bg-white hover:bg-stone-50 text-stone-800 text-xs sm:text-sm font-bold min-h-[42px] cursor-pointer transition-colors"
            >
              {isEn ? 'Show All Modes' : 'Tampilkan Semua Mode'}
            </button>
            <button
              type="button"
              onClick={onMulaiBaru}
              className="px-4 py-2 rounded-xl bg-orange-700 hover:bg-orange-800 text-white text-xs sm:text-sm font-bold min-h-[42px] cursor-pointer transition-colors"
            >
              {t.simulasiWawancara.tabPersiapan}
            </button>
          </div>
        </div>
      ) : (
        /* Grid 2 Kolom Desktop / 1 Kolom Mobile (UI Opsi 3) */
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 sm:gap-4">
          {daftarTersaring.map((item) => {
            const { Icon, label } = infoMode(item.mode_simulasi);
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onPilihItem(item)}
                className="w-full text-left bg-white rounded-2xl border border-[#E5DDD5] hover:border-orange-700/60 p-4 sm:p-5 shadow-[0_2px_10px_-4px_rgba(28,25,23,0.06)] hover:shadow-md transition-all flex flex-col justify-between gap-4 cursor-pointer group focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-700"
              >
                {/* Atas: Mode + Posisi di kiri, Skor Besar di kanan */}
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 space-y-1.5">
                    <div className="inline-flex items-center gap-1.5 text-xs font-bold text-orange-700">
                      <Icon className="w-3.5 h-3.5 shrink-0" />
                      <span>{label}</span>
                    </div>
                    <h3 className="text-sm sm:text-base font-extrabold text-stone-900 group-hover:text-orange-800 transition-colors leading-snug truncate">
                      {item.target_role}
                    </h3>
                  </div>

                  <div className="text-right shrink-0">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-stone-400 block">
                      {t.simulasiWawancara.skorBadge}
                    </span>
                    <div className="flex items-baseline justify-end gap-0.5 mt-0.5">
                      <span className="text-2xl font-black font-mono text-stone-900 leading-none">
                        {item.skor_keseluruhan}
                      </span>
                      <span className="text-xs font-bold text-stone-400">/100</span>
                    </div>
                  </div>
                </div>

                {/* Bawah: Tanggal & Durasi di kiri, CTA Lihat Laporan di kanan */}
                <div className="pt-3 border-t border-stone-100 flex items-center justify-between gap-3 text-xs sm:text-sm">
                  <div className="flex items-center gap-2 text-stone-500 min-w-0 truncate">
                    <Clock className="w-3.5 h-3.5 text-stone-400 shrink-0" />
                    <span className="truncate">{item.tanggal}</span>
                    {item.durasi_formatted && (
                      <>
                        <span className="text-stone-300">·</span>
                        <span className="font-mono text-stone-500 shrink-0">{item.durasi_formatted}</span>
                      </>
                    )}
                  </div>

                  <span className="inline-flex items-center gap-1 font-bold text-orange-700 group-hover:text-orange-800 shrink-0">
                    <span>{t.simulasiWawancara.tombolLihatLaporan}</span>
                    <ChevronRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
