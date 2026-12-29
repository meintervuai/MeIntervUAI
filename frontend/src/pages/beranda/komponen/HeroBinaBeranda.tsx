// Komponen HeroBinaBeranda: Kartu pembuka terakota padat dengan avatar Bina, 3 metrik nyata, dan aksi cepat.
import React from 'react';
import { ArrowRight, Search, UserCog } from 'lucide-react';
import { GambarSkeleton } from '../../../components/ui/GambarSkeleton';
import { AVATAR_BINA_SVG } from '../../../assets/ilustrasi';
import { useBahasa } from '../../../i18n';

interface HeroBinaBerandaProps {
  namaPengguna: string;
  targetPeranTampil: string;
  cvTersedia: boolean;
  skorAts: number | null;
  skorWawancaraTerakhir: number | null;
  jumlahLowonganCocok: number | null;
  catatanBinaDinamis: string;
  onKeCv: () => void;
  onKeProfil: () => void;
  onKeLowongan: () => void;
}

export const HeroBinaBeranda: React.FC<HeroBinaBerandaProps> = ({
  namaPengguna,
  targetPeranTampil,
  cvTersedia,
  skorAts,
  skorWawancaraTerakhir,
  jumlahLowonganCocok,
  catatanBinaDinamis,
  onKeCv,
  onKeProfil,
  onKeLowongan,
}) => {
  const { t } = useBahasa();

  return (
    <section className="h-full rounded-2xl bg-gradient-to-br from-orange-700 via-[#b43a0c] to-orange-800 p-4 sm:p-5 text-white shadow-[0_10px_24px_-12px_rgba(154,52,18,0.45)] flex flex-col justify-between gap-3.5 relative overflow-hidden">
      {/* Aksen geometris halus sebagai bingkai identitas visual */}
      <svg
        aria-hidden="true"
        className="absolute -right-12 -top-12 w-48 h-48 opacity-15 pointer-events-none"
        viewBox="0 0 200 200"
      >
        <circle cx="100" cy="100" r="88" fill="none" stroke="#FFFFFF" strokeWidth="1.5" />
        <circle cx="100" cy="100" r="60" fill="none" stroke="#FFFFFF" strokeWidth="1.5" />
        <circle cx="100" cy="100" r="34" fill="none" stroke="#FFFFFF" strokeWidth="1.5" />
      </svg>

      {/* Baris Atas: Nama + Target Peran di kiri, 3 Metrik Nyata di kanan */}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 relative z-10">
        <div className="min-w-0">
          <h1 className="text-2xl sm:text-[28px] lg:text-3xl font-extrabold tracking-tight leading-tight text-white">
            {t.beranda.haloPengguna} {namaPengguna}
          </h1>
          <p className="text-xs sm:text-sm lg:text-[15px] text-[#FFEDD5] mt-1 leading-snug">
            {t.beranda.posisiImpian}{' '}
            <strong className="font-semibold text-white">{targetPeranTampil}</strong>
          </p>
        </div>

        {/* 3 Metrik Nyata Tanpa Box Berwarna */}
        <div className="grid grid-cols-3 sm:flex items-center gap-3 sm:gap-4 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-white/20">
          <div className="min-w-0">
            <p className="text-xs lg:text-[13px] text-[#FFEDD5] leading-tight">{t.beranda.metrikCvAts}</p>
            <p className="text-base sm:text-xl font-extrabold font-mono tabular-nums text-white leading-tight mt-0.5">
              {skorAts !== null ? skorAts : '-'}
              {skorAts !== null && <span className="text-xs font-normal text-[#FFEDD5]">/100</span>}
            </p>
          </div>
          <div className="hidden sm:block w-px h-8 bg-white/25" />
          <div className="min-w-0">
            <p className="text-xs lg:text-[13px] text-[#FFEDD5] leading-tight">{t.beranda.metrikWawancara}</p>
            <p className="text-base sm:text-xl font-extrabold font-mono tabular-nums text-white leading-tight mt-0.5">
              {skorWawancaraTerakhir !== null ? skorWawancaraTerakhir : '-'}
              {skorWawancaraTerakhir !== null && (
                <span className="text-xs font-normal text-[#FFEDD5]">/100</span>
              )}
            </p>
          </div>
          <div className="hidden sm:block w-px h-8 bg-white/25" />
          <div className="min-w-0">
            <p className="text-xs lg:text-[13px] text-[#FFEDD5] leading-tight">{t.beranda.metrikLowongan}</p>
            <p className="text-base sm:text-xl font-extrabold font-mono tabular-nums text-white leading-tight mt-0.5">
              {jumlahLowonganCocok !== null ? jumlahLowonganCocok : '-'}
              {jumlahLowonganCocok !== null && jumlahLowonganCocok > 0 && (
                <span className="text-xs font-normal text-[#FFEDD5]"> {t.beranda.metrikCocokUnit}</span>
              )}
            </p>
          </div>
        </div>
      </div>

      {/* Baris Tengah: Kehadiran Bina & Catatan Strategis Nyata */}
      <div className="flex items-start gap-3 pt-3 border-t border-white/20 relative z-10">
        <GambarSkeleton
          src={AVATAR_BINA_SVG}
          alt="Bina - Head of Talent Acquisition"
          wrapperClassName="w-10 h-10 sm:w-12 sm:h-12 rounded-full border-2 border-orange-200 bg-[#FAF8F5] shrink-0"
          skeletonClassName="rounded-full"
          className="w-full h-full object-cover"
        />
        <div className="min-w-0 flex-1">
          <p className="text-xs sm:text-sm font-bold text-[#FFEDD5] leading-snug">
            {t.beranda.catatanBinaJudul}
          </p>
          <p className="text-xs sm:text-sm text-white leading-relaxed mt-0.5">
            {catatanBinaDinamis}
          </p>
        </div>
      </div>

      {/* Baris Bawah: Tombol Aksi Cepat Ringkas */}
      <div className="flex items-center flex-wrap gap-2 pt-0.5 relative z-10">
        <button
          type="button"
          onClick={onKeCv}
          className="px-4 py-2 rounded-xl bg-white hover:bg-orange-50 active:scale-[0.99] text-orange-800 font-bold text-xs sm:text-sm min-h-[44px] sm:min-h-[42px] inline-flex items-center justify-center gap-1.5 shadow-sm transition cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
        >
          <span>{cvTersedia ? t.beranda.tombolPerbaruiCV : t.beranda.tombolBuatCV}</span>
          <ArrowRight className="w-4 h-4 shrink-0" />
        </button>

        <button
          type="button"
          onClick={onKeProfil}
          className="px-3.5 py-2 rounded-xl border border-white/40 hover:bg-white/10 text-white font-semibold text-xs sm:text-sm min-h-[44px] sm:min-h-[42px] inline-flex items-center justify-center gap-1.5 transition cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
        >
          <UserCog className="w-4 h-4 shrink-0" />
          <span>{t.beranda.ubahProfil}</span>
        </button>

        <button
          type="button"
          onClick={onKeLowongan}
          className="px-3.5 py-2 rounded-xl border border-white/40 hover:bg-white/10 text-white font-semibold text-xs sm:text-sm min-h-[44px] sm:min-h-[42px] inline-flex items-center justify-center gap-1.5 transition cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
        >
          <Search className="w-4 h-4 shrink-0" />
          <span>{t.beranda.cariLowongan}</span>
        </button>
      </div>
    </section>
  );
};
