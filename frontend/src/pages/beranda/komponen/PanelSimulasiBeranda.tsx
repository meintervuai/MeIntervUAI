// Komponen PanelSimulasiBeranda: Peluncur 3 mode wawancara padat dengan ilustrasi vektor dinamis per mode dan dukungan kunci sesi aktif.
import React from 'react';
import { MessageSquareText, Mic, Video, ArrowRight, Lock } from 'lucide-react';
import { GambarSkeleton } from '../../../components/ui/GambarSkeleton';
import {
  ILUSTRASI_SIMULASI_TEKS,
  ILUSTRASI_SIMULASI_SUARA,
  ILUSTRASI_SIMULASI_VIDEO,
} from '../../../assets/ilustrasi';
import { useBahasa } from '../../../i18n';

export type ModeSimulasiBeranda = 'teks' | 'suara' | 'video';

interface PanelSimulasiBerandaProps {
  modeAktif: ModeSimulasiBeranda;
  onPilihMode: (mode: ModeSimulasiBeranda) => void;
  cvTersedia: boolean;
  sesiAktif: { modeSimulasi: ModeSimulasiBeranda; targetRole?: string } | null;
  onMulaiSimulasi: () => void;
  onLanjutkanSesi: () => void;
}

const BIAYA_MODE: Record<ModeSimulasiBeranda, number> = {
  teks: 10,
  suara: 20,
  video: 24,
};

const ILUSTRASI_MODE: Record<ModeSimulasiBeranda, string> = {
  teks: ILUSTRASI_SIMULASI_TEKS,
  suara: ILUSTRASI_SIMULASI_SUARA,
  video: ILUSTRASI_SIMULASI_VIDEO,
};

export const PanelSimulasiBeranda: React.FC<PanelSimulasiBerandaProps> = ({
  modeAktif,
  onPilihMode,
  cvTersedia,
  sesiAktif,
  onMulaiSimulasi,
  onLanjutkanSesi,
}) => {
  const { t } = useBahasa();

  const daftarMode: Array<{
    id: ModeSimulasiBeranda;
    label: string;
    sub: string;
    biaya: number;
    desc: string;
    gambar: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    {
      id: 'teks',
      label: t.beranda.modeTeksSingkat,
      sub: t.beranda.modeTeksSub,
      biaya: BIAYA_MODE.teks,
      desc: t.beranda.modeTeksDesc,
      gambar: ILUSTRASI_MODE.teks,
      icon: MessageSquareText,
    },
    {
      id: 'suara',
      label: t.beranda.modeSuaraSingkat,
      sub: t.beranda.modeSuaraSub,
      biaya: BIAYA_MODE.suara,
      desc: t.beranda.modeSuaraDesc,
      gambar: ILUSTRASI_MODE.suara,
      icon: Mic,
    },
    {
      id: 'video',
      label: t.beranda.modeVideoSingkat,
      sub: t.beranda.modeVideoSub,
      biaya: BIAYA_MODE.video,
      desc: t.beranda.modeVideoDesc,
      gambar: ILUSTRASI_MODE.video,
      icon: Video,
    },
  ];

  const modeTerpilih = daftarMode.find((m) => m.id === modeAktif) || daftarMode[2];

  return (
    <section className="h-full rounded-2xl bg-white border border-[#E5DDD5] p-4 sm:p-5 shadow-[0_2px_10px_-4px_rgba(28,25,23,0.06)] flex flex-col justify-between gap-3">
      {/* Header */}
      <div className="flex items-start justify-between gap-2">
        <h2 className="text-base sm:text-lg font-bold text-stone-900 leading-snug">
          {t.beranda.peluncurJudul}
        </h2>
        <span className="text-xs sm:text-sm font-mono font-bold text-orange-700 shrink-0 pt-0.5 tabular-nums">
          {sesiAktif
            ? t.beranda.sesiAktifLabel
            : `${modeTerpilih.biaya} ${t.beranda.tokenPerSesi}`}
        </span>
      </div>

      {/* 3 Pilihan Mode Sejajar (Tanpa box pastel, aktif memakai border tegas) */}
      <div className="grid grid-cols-3 gap-2">
        {daftarMode.map((item) => {
          const Icon = item.icon;
          const aktif = modeAktif === item.id;
          const terkunci = Boolean(sesiAktif && sesiAktif.modeSimulasi !== item.id);
          return (
            <button
              key={item.id}
              type="button"
              disabled={terkunci}
              aria-pressed={aktif}
              onClick={() => onPilihMode(item.id)}
              className={`p-2.5 rounded-xl border text-left transition flex flex-col justify-between gap-1.5 min-h-[68px] bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-700 ${
                aktif
                  ? 'border-orange-700 ring-1 ring-orange-700'
                  : terkunci
                  ? 'border-stone-200 opacity-50 cursor-not-allowed'
                  : 'border-stone-200 hover:border-stone-400 cursor-pointer'
              }`}
            >
              <div className="flex items-center justify-between gap-1 w-full">
                <Icon
                  className={`w-4 h-4 shrink-0 ${
                    aktif ? 'text-orange-700' : 'text-stone-500'
                  }`}
                />
                <span
                  className={`text-xs font-mono font-bold tabular-nums ${
                    aktif ? 'text-orange-700' : 'text-stone-600'
                  }`}
                >
                  {item.biaya}T
                </span>
              </div>
              <div className="min-w-0">
                <p className="text-xs sm:text-sm font-bold text-stone-900 leading-snug">
                  {item.label}
                </p>
                <p className="hidden sm:block text-xs text-stone-600 leading-snug mt-0.5">
                  {item.sub}
                </p>
              </div>
            </button>
          );
        })}
      </div>

      {/* Ilustrasi Dinamis Per Mode (Kiri) + Deskripsi Mode (Kanan) di atas latar putih bersih */}
      <div className="flex flex-col sm:flex-row items-center gap-3.5 sm:gap-4 py-1">
        <GambarSkeleton
          src={modeTerpilih.gambar}
          alt={modeTerpilih.label}
          wrapperClassName="w-36 h-24 sm:w-40 sm:h-28 shrink-0 bg-white"
          skeletonClassName="rounded-xl"
          className="w-full h-full object-contain"
        />
        <div className="min-w-0 flex-1 space-y-1 text-center sm:text-left">
          <p className="text-sm sm:text-[15px] font-bold text-stone-900 leading-snug">
            {modeTerpilih.label}
          </p>
          <p className="text-xs sm:text-sm text-stone-600 leading-relaxed">
            {sesiAktif ? t.beranda.sesiAktifDesc : modeTerpilih.desc}
          </p>
        </div>
      </div>

      {/* CTA Utama + Info Auto-Refund */}
      <div className="space-y-1.5">
        {sesiAktif ? (
          <button
            type="button"
            onClick={onLanjutkanSesi}
            className="w-full py-2.5 px-4 rounded-xl bg-orange-700 hover:bg-orange-800 active:scale-[0.99] text-white font-bold text-sm sm:text-[15px] min-h-[44px] inline-flex items-center justify-center gap-2 transition cursor-pointer shadow-xs"
          >
            <span>
              {t.beranda.lanjutkanSesiTombol} {modeTerpilih.label}
            </span>
            <ArrowRight className="w-4 h-4 shrink-0" />
          </button>
        ) : cvTersedia ? (
          <button
            type="button"
            onClick={onMulaiSimulasi}
            className="w-full py-2.5 px-4 rounded-xl bg-orange-700 hover:bg-orange-800 active:scale-[0.99] text-white font-bold text-sm sm:text-[15px] min-h-[44px] inline-flex items-center justify-center gap-2 transition cursor-pointer shadow-xs"
          >
            <span>
              {t.beranda.mulaiSimulasiPrefix} {modeTerpilih.label} ({modeTerpilih.biaya}{' '}
              {t.simulasiWawancara.biayaTokenUnit})
            </span>
            <ArrowRight className="w-4 h-4 shrink-0" />
          </button>
        ) : (
          <button
            type="button"
            disabled
            className="w-full py-2.5 px-4 rounded-xl bg-stone-100 border border-stone-200 text-stone-500 font-bold text-xs sm:text-sm min-h-[44px] inline-flex items-center justify-center gap-2 cursor-not-allowed"
          >
            <Lock className="w-4 h-4 shrink-0" />
            <span>{t.beranda.simulasiTerkunci}</span>
          </button>
        )}

        <p className="text-xs text-stone-600 text-center leading-snug">
          {t.beranda.infoAutoRefundSingkat}
        </p>
      </div>
    </section>
  );
};
