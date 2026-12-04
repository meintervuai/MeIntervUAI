// Komponen Pemilihan Posisi & Format Simulasi (FormPersiapanSimulasi.tsx)
// Redesign Modern SaaS: Clean Cream Background (#FAF8F5), 2-Column Grid di Desktop,
// Horizontal Scrollable Pills di Mobile, Avatar Pria Profesional Bina, Tombol CTA Gradien Oranye Terakota.

import React from 'react';
import { Link } from 'react-router-dom';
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
        <div className="max-w-xl mx-auto py-8 sm:py-12 px-4 space-y-6 text-center">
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

          <div className="max-w-sm mx-auto pt-2 text-left space-y-2.5 text-xs">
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
        </div>
      ) : (
        /* KONDISI 3: 2-COLUMN GRID DESKTOP & COMPACT MOBILE LAYOUT */
        <div className="bg-white rounded-2xl border border-stone-200/90 p-4 md:p-6 shadow-xs grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-8">
          {/* ================= KOLOM KIRI: PEMILIHAN POSISI TARGET ================= */}
          <div className="lg:col-span-5 space-y-3">
            <div>
              <h2 className="text-base md:text-lg font-bold text-stone-900 tracking-tight leading-snug">
                {t.simulasiWawancara.pilihPosisiLabel}
              </h2>
              <p className="text-xs text-stone-500 mt-0.5 leading-relaxed">
                {t.simulasiWawancara.subjudulPosisi}
              </p>
            </div>

            {/* Input Pencarian Posisi */}
            <div className="relative">
              <Briefcase className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={targetRole}
                onChange={(e) => setTargetRole(e.target.value)}
                placeholder={t.simulasiWawancara.pilihPosisiPlaceholder}
                className="w-full pl-10 pr-3 py-2.5 rounded-xl border border-stone-200 text-base sm:text-sm text-stone-900 bg-white placeholder-stone-400 focus:ring-2 focus:ring-orange-500/20 focus:border-orange-600 outline-none min-h-[44px] truncate transition-all"
              />
            </div>

            {/* Rekomendasi: Horizontal Scroll di Mobile, Wrap di Desktop */}
            {daftarRoleSaran.length > 0 && (
              <div>
                <span className="text-[11px] font-semibold tracking-wider text-stone-400 uppercase block mb-2">
                  {t.simulasiWawancara.rekomendasiCvLabel}
                </span>
                <div className="flex lg:flex-wrap gap-2 overflow-x-auto pb-1 no-scrollbar -mx-1 px-1">
                  {daftarRoleSaran.map((role, idx) => {
                    const isActive = targetRole === role;
                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => setTargetRole(role)}
                        className={`shrink-0 px-3 py-1.5 rounded-lg text-xs font-medium border transition min-h-[38px] cursor-pointer ${
                          isActive
                            ? 'bg-orange-700 text-white border-orange-700'
                            : 'bg-white text-stone-700 border-stone-200 hover:border-orange-300'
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

          {/* ================= KOLOM KANAN: FORMAT & MULAI ================= */}
          <div className="lg:col-span-7 flex flex-col justify-between space-y-4 lg:border-l lg:border-stone-100 lg:pl-8">
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <h2 className="text-base md:text-lg font-bold text-stone-900 tracking-tight">
                  {t.simulasiWawancara.pilihModeLabel}
                </h2>
                <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold">
                  {kelayakan.cv_teranalisis ? (
                    <>
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                      <span className="text-emerald-700">{t.simulasiWawancara.statusCvTeranalisis}</span>
                    </>
                  ) : (
                    <>
                      <AlertCircle className="w-3.5 h-3.5 text-orange-700 shrink-0" />
                      <span className="text-stone-600">{t.simulasiWawancara.statusCvBelumAnalisis}</span>
                      <Link to="/" className="text-orange-700 hover:text-orange-800 font-bold underline ml-1">
                        {t.simulasiWawancara.tombolAnalisisSingkat}
                      </Link>
                    </>
                  )}
                </div>
              </div>

              {/* 3 Kolom Sejajar di Mobile & Desktop */}
              <div className="grid grid-cols-3 gap-2 md:gap-3">
                {[
                  {
                    id: 'teks' as ModeSimulasiTipe,
                    token: 10,
                    icon: MessageSquare,
                    shortTitle: t.simulasiWawancara.modeTeksJudul,
                    description: t.simulasiWawancara.modeTeksDesc,
                  },
                  {
                    id: 'suara' as ModeSimulasiTipe,
                    token: 15,
                    icon: Mic,
                    shortTitle: t.simulasiWawancara.modeAudioJudul,
                    description: t.simulasiWawancara.modeAudioDesc,
                  },
                  {
                    id: 'video' as ModeSimulasiTipe,
                    token: 25,
                    icon: Video,
                    shortTitle: t.simulasiWawancara.modeVideoJudul,
                    description: t.simulasiWawancara.modeVideoDesc,
                  },
                ].map((item) => {
                  const isActive = modeSimulasi === item.id;
                  const IconKomponen = item.icon;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setModeSimulasi(item.id)}
                      className={`p-2.5 md:p-3.5 rounded-xl border text-left transition flex flex-col justify-between cursor-pointer bg-white ${
                        isActive
                          ? 'border-orange-600 ring-1 ring-orange-600'
                          : 'border-stone-200 hover:border-stone-300'
                      }`}
                    >
                      <div className="flex items-center justify-between w-full mb-2 gap-1">
                        <IconKomponen className={`w-4 h-4 shrink-0 ${isActive ? 'text-orange-700' : 'text-stone-500'}`} />
                        <span className="text-[11px] font-bold text-orange-700 font-mono">
                          {item.token}T
                        </span>
                      </div>
                      <div>
                        <p className="text-xs md:text-sm font-bold text-stone-900 leading-tight line-clamp-2">
                          {item.shortTitle}
                        </p>
                        {/* Deskripsi lengkap hanya muncul di dalam kartu saat Desktop */}
                        <p className="hidden md:block text-xs text-stone-500 mt-1 line-clamp-3">
                          {item.description}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Deskripsi Dinamis Khusus Mobile (Tanpa kotak berwarna) */}
              <p className="md:hidden text-xs text-stone-600 pt-0.5 leading-relaxed">
                <strong className="text-stone-900">
                  {modeSimulasi === 'teks'
                    ? t.simulasiWawancara.modeTeksJudul
                    : modeSimulasi === 'suara'
                    ? t.simulasiWawancara.modeAudioJudul
                    : t.simulasiWawancara.modeVideoJudul}:
                </strong>{' '}
                {modeSimulasi === 'teks'
                  ? t.simulasiWawancara.modeTeksDesc
                  : modeSimulasi === 'suara'
                  ? t.simulasiWawancara.modeAudioDesc
                  : t.simulasiWawancara.modeVideoDesc}
              </p>

              {/* Persona Bina (Compact, bersih tanpa kotak berwarna) */}
              <div className="flex items-center gap-3 pt-2 border-t border-stone-100">
                <img
                  src="/illustrations/bina-male-avatar.svg"
                  alt="Bina - AI Head of Talent Acquisition"
                  className="w-10 h-10 rounded-full border border-stone-200 shrink-0 bg-white object-cover"
                />
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-sm font-bold text-stone-900">Bina</span>
                    <span className="text-xs text-stone-500 truncate">• Head of Talent Acquisition</span>
                  </div>
                  <p className="text-xs text-stone-600 line-clamp-2 mt-0.5 leading-relaxed">
                    {t.simulasiWawancara.deskripsiBinaLengkap}
                  </p>
                </div>
              </div>
            </div>

            {/* CTA Button (1 baris rapi) */}
            <div className="space-y-2">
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
                className="w-full py-3.5 px-4 bg-gradient-to-r from-orange-700 to-orange-600 hover:from-orange-800 hover:to-orange-700 text-white font-semibold text-sm rounded-xl shadow-sm min-h-[48px] flex items-center justify-center gap-2 transition active:scale-[0.99] cursor-pointer disabled:opacity-50 disabled:pointer-events-none"
              >
                <Play className="w-4 h-4 fill-current shrink-0" />
                <span>
                  {sedangMemuatMulai
                    ? t.simulasiWawancara.sedangMemulai
                    : `${t.simulasiWawancara.tombolMulaiWawancara} (${biayaToken} ${t.simulasiWawancara.biayaTokenUnit})`}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
