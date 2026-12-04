// Komponen Pemilihan Posisi & Format Simulasi (FormPersiapanSimulasi.tsx)
// Redesign Modern SaaS: Clean Cream Background (#FAF8F5), 2-Column Grid di Desktop,
// Horizontal Scrollable Pills di Mobile, Avatar Pria Profesional Bina, Tombol CTA Gradien Oranye Terakota.

import React from 'react';
import { Link } from 'react-router-dom';
import { Kartu } from '../../../components/ui/Kartu';
import { useBahasa } from '../../../i18n';
import { ModeSimulasiTipe } from './types';
import { 
  Briefcase, 
  Play, 
  Lock, 
  MessageSquare, 
  Mic, 
  Video,
  CheckCircle2,
  AlertCircle
} from 'lucide-react';

interface PropertiFormPersiapan {
  targetRole: string;
  setTargetRole: (role: string) => void;
  modeSimulasi: ModeSimulasiTipe;
  setModeSimulasi: (mode: ModeSimulasiTipe) => void;
  daftarRoleSaran: string[];
  kelayakan: {
    bisa_simulasi: boolean;
    alasan: string;
    cv_tersedia: boolean;
    kontak_terisi: boolean;
    edukasi_terisi: boolean;
    cv_teranalisis: boolean;
  };
  sedangMemeriksaKelayakan: boolean;
  sedangMemuatMulai: boolean;
  saldoTokenPengguna?: number;
  onMulaiSesi: () => void;
  tabAktif: 'persiapan' | 'histori';
  setTabAktif: (tab: 'persiapan' | 'histori') => void;
}

export const FormPersiapanSimulasi: React.FC<PropertiFormPersiapan> = ({
  targetRole,
  setTargetRole,
  modeSimulasi,
  setModeSimulasi,
  daftarRoleSaran,
  kelayakan,
  sedangMemeriksaKelayakan,
  sedangMemuatMulai,
  saldoTokenPengguna,
  onMulaiSesi,
  tabAktif,
  setTabAktif,
}) => {
  const { t } = useBahasa();

  // Biaya token dinamis & validasi saldo pra-klik
  const biayaToken = modeSimulasi === 'suara' ? 15 : modeSimulasi === 'video' ? 25 : 10;
  const saldoTersedia = saldoTokenPengguna ?? 1000;
  const saldoCukup = saldoTersedia >= biayaToken;

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Switcher Tab Navigasi: Mulai Sesi Baru | Histori Simulasi */}
      <div className="flex items-center gap-6 border-b border-stone-200">
        <button
          type="button"
          onClick={() => setTabAktif('persiapan')}
          className={`pb-3 text-xs sm:text-sm transition-colors min-h-[44px] cursor-pointer border-b-2 ${
            tabAktif === 'persiapan'
              ? 'font-bold text-orange-800 border-orange-700'
              : 'font-semibold text-stone-600 hover:text-stone-900 border-transparent'
          }`}
        >
          {t.simulasiWawancara.tabPersiapan}
        </button>
        <button
          type="button"
          onClick={() => setTabAktif('histori')}
          className={`pb-3 text-xs sm:text-sm transition-colors min-h-[44px] cursor-pointer border-b-2 ${
            tabAktif === 'histori'
              ? 'font-bold text-orange-800 border-orange-700'
              : 'font-semibold text-stone-600 hover:text-stone-900 border-transparent'
          }`}
        >
          {t.simulasiWawancara.tabHistori}
        </button>
      </div>

      {/* KONDISI 1: SKELETON SHIMMER LOADING (FE-07 / UX-17) */}
      {sedangMemeriksaKelayakan ? (
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 p-6 sm:p-8 rounded-3xl bg-white border border-stone-200/80 shadow-xs animate-pulse">
          <div className="md:col-span-5 space-y-4">
            <div className="h-6 bg-stone-200 rounded-lg w-2/3" />
            <div className="h-11 bg-stone-100 rounded-xl w-full" />
            <div className="h-28 bg-stone-100 rounded-xl w-full" />
          </div>
          <div className="md:col-span-7 space-y-4">
            <div className="h-6 bg-stone-200 rounded-lg w-1/2" />
            <div className="grid grid-cols-3 gap-3">
              <div className="h-28 bg-stone-100 rounded-xl" />
              <div className="h-28 bg-stone-100 rounded-xl" />
              <div className="h-28 bg-stone-100 rounded-xl" />
            </div>
            <div className="h-24 bg-stone-100 rounded-2xl" />
          </div>
        </div>
      ) : !kelayakan.bisa_simulasi ? (
        /* KONDISI 2: CV BELUM MEMENUHI SYARAT (TERKUNCI) */
        <Kartu className="max-w-xl mx-auto p-6 sm:p-8 space-y-6 bg-white border border-stone-200/90 shadow-sm text-center rounded-3xl">
          <div className="flex justify-center">
            <Lock className="w-8 h-8 text-orange-700" />
          </div>
          <div className="space-y-2 max-w-md mx-auto">
            <h2 className="text-lg font-bold text-stone-900 tracking-tight">
              Simulasi Wawancara Terkunci
            </h2>
            <p className="text-xs text-stone-600 leading-relaxed">
              {kelayakan.alasan || 'Pewawancara AI membutuhkan poin kontak dan riwayat edukasi di CV Anda agar dapat menyusun pertanyaan wawancara yang kontekstual dan personal.'}
            </p>
          </div>

          <div className="max-w-sm mx-auto pt-4 border-t border-stone-200 text-left space-y-2.5 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-stone-600">Informasi Kontak (Nama & Email):</span>
              <span className={`font-semibold ${kelayakan.kontak_terisi ? 'text-emerald-700' : 'text-rose-700'}`}>
                {kelayakan.kontak_terisi ? 'Terisi' : 'Belum Terisi'}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-stone-600">Riwayat Edukasi (Minimal 1):</span>
              <span className={`font-semibold ${kelayakan.edukasi_terisi ? 'text-emerald-700' : 'text-rose-700'}`}>
                {kelayakan.edukasi_terisi ? 'Terisi' : 'Belum Terisi'}
              </span>
            </div>
          </div>

          <div className="pt-1">
            <Link
              to="/cv"
              className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-orange-700 hover:bg-orange-800 text-white font-bold text-xs transition-colors min-h-[44px] shadow-sm shadow-orange-700/20"
            >
              <span>Lengkapi Data CV Sekarang</span>
            </Link>
          </div>
        </Kartu>
      ) : (
        /* KONDISI 3: 2-COLUMN GRID DESKTOP (ABOVE THE FOLD - MINIMAL SCROLL) */
        <div className="bg-white rounded-3xl border border-stone-200/90 shadow-sm overflow-hidden">
          <div className="grid grid-cols-1 md:grid-cols-12 divide-y md:divide-y-0 md:divide-x divide-stone-200/80">
            
            {/* ================= KOLOM KIRI (45%): PEMILIHAN POSISI TARGET ================= */}
            <div className="md:col-span-5 p-5 sm:p-7 space-y-5 bg-white">
              <div className="space-y-1">
                <h2 className="text-sm sm:text-base font-bold text-stone-900 tracking-tight leading-snug">
                  {t.simulasiWawancara.pilihPosisiLabel}
                </h2>
                <p className="text-xs text-stone-600 leading-relaxed">
                  {t.simulasiWawancara.subjudulPosisi}
                </p>
              </div>

              {/* Input Pencarian Posisi */}
              <div className="relative">
                <Briefcase className="w-4 h-4 text-stone-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={targetRole}
                  onChange={(e) => setTargetRole(e.target.value)}
                  placeholder={t.simulasiWawancara.pilihPosisiPlaceholder}
                  className="w-full pl-10 pr-4 py-3 rounded-xl border border-stone-300 text-base sm:text-sm text-stone-900 bg-white placeholder-stone-400 focus:outline-none focus:ring-2 focus:ring-orange-600 min-h-[46px] transition-all"
                />
              </div>

              {/* Rekomendasi dari Riwayat CV Anda (Wrap utuh tanpa terpotong di Mobile & Desktop) */}
              {daftarRoleSaran.length > 0 && (
                <div className="space-y-2.5 pt-1">
                  <span className="text-xs font-bold text-stone-700 uppercase tracking-wider block">
                    {t.simulasiWawancara.rekomendasiCvLabel}
                  </span>
                  
                  <div className="flex flex-wrap gap-2">
                    {daftarRoleSaran.map((role, idx) => {
                      const isActive = targetRole === role;
                      return (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => setTargetRole(role)}
                          className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-all border cursor-pointer min-h-[44px] text-left leading-snug ${
                            isActive
                              ? 'bg-orange-700 text-white border-orange-700 shadow-sm shadow-orange-700/25'
                              : 'bg-white text-stone-800 border-stone-200 hover:border-stone-400'
                          }`}
                        >
                          {role}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* ================= KOLOM KANAN (55%): FORMAT & PROFIL BINA ================= */}
            <div className="md:col-span-7 p-5 sm:p-7 space-y-5 bg-white flex flex-col justify-between">
              <div className="space-y-4">
                {/* 1. Pilih Format Simulasi Wawancara */}
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-1">
                    <label className="text-xs sm:text-sm font-bold text-stone-900">
                      {t.simulasiWawancara.pilihModeLabel}
                    </label>
                    <span className="text-xs font-normal text-stone-500">{t.simulasiWawancara.instruksiPilihFormat}</span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    {/* Format A: Teks */}
                    <button
                      type="button"
                      onClick={() => setModeSimulasi('teks')}
                      className={`p-3.5 rounded-2xl border text-left cursor-pointer transition-all bg-white flex flex-col justify-between ${
                        modeSimulasi === 'teks'
                          ? 'border-2 border-orange-700 shadow-xs'
                          : 'border-stone-200 hover:border-stone-400'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 mb-2 w-full">
                        <MessageSquare className={`w-4 h-4 shrink-0 ${modeSimulasi === 'teks' ? 'text-orange-700' : 'text-stone-500'}`} />
                        <span className={`text-xs font-mono font-bold ${modeSimulasi === 'teks' ? 'text-orange-800' : 'text-stone-700'}`}>
                          10 {t.simulasiWawancara.biayaTokenUnit}
                        </span>
                      </div>
                      <div>
                        <div className={`font-bold text-xs leading-snug ${modeSimulasi === 'teks' ? 'text-orange-900' : 'text-stone-900'}`}>
                          {t.simulasiWawancara.modeTeksJudul}
                        </div>
                        <p className="text-xs text-stone-600 mt-1 leading-snug">
                          {t.simulasiWawancara.modeTeksDesc}
                        </p>
                      </div>
                    </button>

                    {/* Format B: Suara / Audio AI */}
                    <button
                      type="button"
                      onClick={() => setModeSimulasi('suara')}
                      className={`p-3.5 rounded-2xl border text-left cursor-pointer transition-all bg-white flex flex-col justify-between ${
                        modeSimulasi === 'suara'
                          ? 'border-2 border-orange-700 shadow-xs'
                          : 'border-stone-200 hover:border-stone-400'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 mb-2 w-full">
                        <Mic className={`w-4 h-4 shrink-0 ${modeSimulasi === 'suara' ? 'text-orange-700' : 'text-stone-500'}`} />
                        <span className={`text-xs font-mono font-bold ${modeSimulasi === 'suara' ? 'text-orange-800' : 'text-stone-700'}`}>
                          15 {t.simulasiWawancara.biayaTokenUnit}
                        </span>
                      </div>
                      <div>
                        <div className={`font-bold text-xs leading-snug ${modeSimulasi === 'suara' ? 'text-orange-900' : 'text-stone-900'}`}>
                          {t.simulasiWawancara.modeAudioJudul}
                        </div>
                        <p className="text-xs text-stone-600 mt-1 leading-snug">
                          {t.simulasiWawancara.modeAudioDesc}
                        </p>
                      </div>
                    </button>

                    {/* Format C: Video & Bahasa Tubuh (25 Token) */}
                    <button
                      type="button"
                      onClick={() => setModeSimulasi('video')}
                      className={`p-3.5 rounded-2xl border text-left cursor-pointer transition-all bg-white flex flex-col justify-between ${
                        modeSimulasi === 'video'
                          ? 'border-2 border-orange-700 shadow-xs'
                          : 'border-stone-200 hover:border-stone-400'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 mb-2 w-full">
                        <Video className={`w-4 h-4 shrink-0 ${modeSimulasi === 'video' ? 'text-orange-700' : 'text-stone-500'}`} />
                        <span className={`text-xs font-mono font-bold ${modeSimulasi === 'video' ? 'text-orange-800' : 'text-stone-700'}`}>
                          25 {t.simulasiWawancara.biayaTokenUnit}
                        </span>
                      </div>
                      <div>
                        <div className={`font-bold text-xs leading-snug ${modeSimulasi === 'video' ? 'text-orange-900' : 'text-stone-900'}`}>
                          {t.simulasiWawancara.modeVideoJudul}
                        </div>
                        <p className="text-xs text-stone-600 mt-1 leading-snug">
                          {t.simulasiWawancara.modeVideoDesc}
                        </p>
                      </div>
                    </button>
                  </div>
                </div>

                {/* 2. Status Analisis CV (Bersih di atas permukaan putih tanpa box berwarna) */}
                <div className="pt-2 pb-1 border-b border-stone-100 text-xs flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2 min-w-0">
                    {kelayakan.cv_teranalisis ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                    ) : (
                      <AlertCircle className="w-4 h-4 text-orange-700 shrink-0" />
                    )}
                    <span className={`font-medium leading-snug ${kelayakan.cv_teranalisis ? 'text-emerald-800' : 'text-stone-700'}`}>
                      {kelayakan.cv_teranalisis
                        ? t.simulasiWawancara.statusCvTeranalisis
                        : t.simulasiWawancara.statusCvBelumAnalisis}
                    </span>
                  </div>
                  {!kelayakan.cv_teranalisis && (
                    <Link to="/" className="text-orange-700 hover:text-orange-800 font-bold underline shrink-0 text-xs">
                      {t.simulasiWawancara.tombolAnalisisSingkat}
                    </Link>
                  )}
                </div>

                {/* 3. Profil Pewawancara AI: Bina (Bersih tanpa pill berwarna) */}
                <div className="pt-1 flex items-start gap-3.5">
                  <div className="w-12 h-12 rounded-2xl overflow-hidden shrink-0 border border-stone-200 bg-white">
                    <img 
                      src="/illustrations/bina-male-avatar.svg" 
                      alt="Bina - AI Head of Talent Acquisition" 
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-baseline gap-2 flex-wrap">
                      <strong className="text-sm font-extrabold text-stone-900">
                        Bina
                      </strong>
                      <span className="text-xs font-semibold text-stone-600">
                        Head of Talent Acquisition
                      </span>
                    </div>
                    <p className="text-xs text-stone-600 mt-0.5 leading-relaxed">
                      {t.simulasiWawancara.deskripsiBinaLengkap}
                    </p>
                  </div>
                </div>
              </div>

              {/* ================= FOOTER CTA: TOMBOL MULAI SIMULASI ================= */}
              <div className="space-y-2.5 pt-3 border-t border-stone-100">
                {!saldoCukup && (
                  <div className="flex items-center gap-2 text-rose-700 text-xs font-semibold">
                    <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                    <span>{t.simulasiWawancara.saldoKurangPeringatan}</span>
                  </div>
                )}
                <button
                  type="button"
                  disabled={sedangMemuatMulai || !targetRole.trim() || !saldoCukup}
                  onClick={onMulaiSesi}
                  className="w-full py-3.5 px-6 rounded-2xl bg-gradient-to-r from-orange-700 via-orange-600 to-amber-600 hover:from-orange-800 hover:to-orange-700 text-white font-extrabold text-sm min-h-[50px] shadow-md shadow-orange-700/25 flex items-center justify-center gap-2.5 transition-all cursor-pointer disabled:opacity-50 disabled:pointer-events-none hover:scale-[1.01] active:scale-[0.99]"
                >
                  <Play className="w-4 h-4 fill-white" />
                  <span>
                    {sedangMemuatMulai
                      ? t.simulasiWawancara.sedangMemulai
                      : `${t.simulasiWawancara.tombolMulaiWawancara} (${biayaToken} ${t.simulasiWawancara.biayaTokenUnit})`
                    }
                  </span>
                </button>
              </div>
            </div>

          </div>
        </div>
      )}
    </div>
  );
};
