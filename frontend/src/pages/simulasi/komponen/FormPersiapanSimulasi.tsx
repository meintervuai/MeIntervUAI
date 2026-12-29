// Komponen Pemilihan Posisi & Format Simulasi (FormPersiapanSimulasi.tsx)
// Redesign Modern SaaS: Clean Cream Background (#FAF8F5), 2-Column Grid di Desktop,
// Horizontal Scrollable Pills di Mobile, Avatar Pria Profesional Bina, Tombol CTA Gradien Oranye Terakota.

import React from 'react';
import { Link } from 'react-router-dom';
import { useBahasa } from '../../../i18n';
import { GambarSkeleton } from '../../../components/ui/GambarSkeleton';
import {
  AVATAR_BINA_SVG,
  ILUSTRASI_SIMULASI_CV_TERKUNCI,
  ILUSTRASI_SIMULASI_SUARA,
  ILUSTRASI_SIMULASI_TEKS,
  ILUSTRASI_SIMULASI_VIDEO,
} from '../../../assets/ilustrasi';
import { KonteksLowonganSimulasi, ModeSimulasiTipe } from './types';
import { ComboboxLowonganSimulasi } from './ComboboxLowonganSimulasi';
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
  penggunaId?: string;
  targetRole: string;
  setTargetRole: (role: string) => void;
  konteksLowongan: KonteksLowonganSimulasi | null;
  setKonteksLowongan: (konteks: KonteksLowonganSimulasi | null) => void;
  modeSimulasi: ModeSimulasiTipe;
  setModeSimulasi: (mode: ModeSimulasiTipe) => void;
  daftarRoleSaran: string[];
  kelayakan: {
    bisa_simulasi: boolean;
    alasan: string;
    alasan_en?: string;
    cv_tersedia: boolean;
    kontak_terisi: boolean;
    edukasi_terisi: boolean;
    pengalaman_atau_proyek_terisi?: boolean;
    keahlian_terisi?: boolean;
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
  penggunaId,
  targetRole,
  setTargetRole,
  konteksLowongan,
  setKonteksLowongan,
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
  const { t, bahasa } = useBahasa();

  // Biaya token dinamis (tarif sesi menengah; sesi pendek kembali 50%, 0 jawaban kembali 100%)
  const biayaToken = modeSimulasi === 'suara' ? 20 : modeSimulasi === 'video' ? 24 : 10;
  const saldoTersedia = saldoTokenPengguna ?? 1000;
  const saldoCukup = saldoTersedia >= biayaToken;
  const ilustrasiModeAktif =
    modeSimulasi === 'suara'
      ? ILUSTRASI_SIMULASI_SUARA
      : modeSimulasi === 'video'
      ? ILUSTRASI_SIMULASI_VIDEO
      : ILUSTRASI_SIMULASI_TEKS;
  const judulModeAktif =
    modeSimulasi === 'suara'
      ? t.simulasiWawancara.modeAudioJudul
      : modeSimulasi === 'video'
      ? t.simulasiWawancara.modeVideoJudul
      : t.simulasiWawancara.modeTeksJudul;
  const descModeAktif =
    modeSimulasi === 'suara'
      ? t.simulasiWawancara.modeAudioDesc
      : modeSimulasi === 'video'
      ? t.simulasiWawancara.modeVideoDesc
      : t.simulasiWawancara.modeTeksDesc;

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Switcher Tab Navigasi: Mulai Sesi Baru | Histori Simulasi */}
      <div className="flex items-center gap-6 border-b border-stone-200">
        <button
          type="button"
          onClick={() => setTabAktif('persiapan')}
          className={`pb-3 text-sm transition-colors min-h-[44px] cursor-pointer border-b-2 ${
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
          className={`pb-3 text-sm transition-colors min-h-[44px] cursor-pointer border-b-2 ${
            tabAktif === 'histori'
              ? 'font-bold text-orange-800 border-orange-700'
              : 'font-semibold text-stone-600 hover:text-stone-900 border-transparent'
          }`}
        >
          {t.simulasiWawancara.tabHistori}
        </button>
      </div>

      {/* KONDISI 1: SKELETON SHIMMER LOADING 1:1 GEOMETRI LAYOUT ASLI (FE-07 / UX-17) */}
      {sedangMemeriksaKelayakan ? (
        <div
          aria-busy="true"
          className="bg-white rounded-2xl border border-stone-200/90 p-4 md:p-6 shadow-xs grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-8 lg:min-h-[calc(100vh-248px)] animate-pulse"
        >
          {/* Skeleton Kolom Kiri: Posisi Target & Chip Rekomendasi */}
          <div className="lg:col-span-5 space-y-3">
            <div className="space-y-2">
              <div className="h-6 bg-stone-200/90 rounded-lg w-3/5" />
              <div className="h-3.5 bg-stone-100 rounded w-4/5" />
            </div>
            <div className="h-[44px] bg-stone-100 rounded-xl border border-stone-200/60 w-full" />
            <div className="space-y-2 pt-1">
              <div className="h-3 bg-stone-200/70 rounded w-40" />
              <div className="flex flex-wrap gap-2">
                <div className="h-[38px] w-44 bg-stone-200/80 rounded-lg" />
                <div className="h-[38px] w-40 bg-stone-100 rounded-lg" />
                <div className="h-[38px] w-48 bg-stone-100 rounded-lg" />
                <div className="h-[38px] w-36 bg-stone-100 rounded-lg" />
              </div>
            </div>
          </div>

          {/* Skeleton Kolom Kanan: 3 Format, Persona Bina & Tombol CTA */}
          <div className="lg:col-span-7 flex flex-col justify-between space-y-4 lg:border-l lg:border-stone-100 lg:pl-8">
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="h-6 bg-stone-200/90 rounded-lg w-52" />
                <div className="h-4 bg-stone-100 rounded w-44" />
              </div>
              <div className="grid grid-cols-3 gap-2 md:gap-3">
                {[1, 2, 3].map((item) => (
                  <div key={item} className="p-3 rounded-xl border border-stone-200/70 bg-stone-50/60 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <div className="w-4 h-4 bg-stone-200 rounded" />
                      <div className="w-8 h-3.5 bg-stone-200 rounded" />
                    </div>
                    <div className="h-4 bg-stone-200/90 rounded w-4/5" />
                    <div className="hidden md:block space-y-1.5">
                      <div className="h-3 bg-stone-100 rounded w-full" />
                      <div className="h-3 bg-stone-100 rounded w-3/4" />
                    </div>
                  </div>
                ))}
              </div>
              <div className="flex items-center gap-3 pt-2 border-t border-stone-100">
                <div className="w-10 h-10 rounded-full bg-stone-200 shrink-0" />
                <div className="flex-1 space-y-1.5">
                  <div className="h-4 bg-stone-200/90 rounded w-44" />
                  <div className="h-3 bg-stone-100 rounded w-full" />
                </div>
              </div>
            </div>
            <div className="h-[48px] bg-stone-200/90 rounded-xl w-full" />
          </div>
        </div>
      ) : !kelayakan.bisa_simulasi ? (
        /* KONDISI 2: CV BELUM MEMENUHI SYARAT (TERKUNCI) - KARTU 2-KOLOM BERILUSTRASI */
        <div className="bg-white rounded-2xl border border-[#E5DDD5] p-6 sm:p-8 lg:p-12 shadow-[0_2px_10px_-4px_rgba(28,25,23,0.06)] grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-12 items-center lg:min-h-[calc(100vh-248px)]">
          <div className="lg:col-span-5 flex items-center justify-center">
            <GambarSkeleton
              src={ILUSTRASI_SIMULASI_CV_TERKUNCI}
              alt={t.simulasiWawancara.simulasiTerkunciJudul}
              wrapperClassName="w-full max-w-[260px] sm:max-w-[300px] lg:max-w-[360px] h-44 sm:h-52 lg:h-72 bg-white"
              skeletonClassName="rounded-xl"
              className="w-full h-full object-contain"
            />
          </div>

          <div className="lg:col-span-7 space-y-5 text-left">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-2 text-orange-700">
                <Lock className="w-5 h-5 shrink-0" />
                <h2 className="text-xl lg:text-2xl font-bold text-stone-900 tracking-tight leading-snug">
                  {t.simulasiWawancara.simulasiTerkunciJudul}
                </h2>
              </div>
              <p className="text-sm sm:text-[15px] text-stone-600 leading-relaxed">
                {bahasa === 'en'
                  ? (kelayakan.alasan_en || t.simulasiWawancara.simulasiTerkunciFallbackDesc)
                  : (kelayakan.alasan || t.simulasiWawancara.simulasiTerkunciFallbackDesc)}
              </p>
            </div>

            <div className="border-y border-stone-200/80 py-4 space-y-3 text-sm">
              {[
                {
                  label: bahasa === 'en'
                    ? 'Contact Info & Target Role'
                    : 'Informasi Kontak & Target Posisi',
                  terisi: Boolean(kelayakan.kontak_terisi),
                },
                {
                  label: t.simulasiWawancara.simulasiTerkunciEdukasiLabel,
                  terisi: Boolean(kelayakan.edukasi_terisi),
                },
                {
                  label: bahasa === 'en'
                    ? 'Work Experience or Project (Minimum 1)'
                    : 'Pengalaman Kerja atau Proyek (Minimal 1)',
                  terisi: Boolean(kelayakan.pengalaman_atau_proyek_terisi),
                },
                {
                  label: bahasa === 'en'
                    ? 'Skills & Competencies (Minimum 3)'
                    : 'Keahlian / Skills (Minimal 3)',
                  terisi: Boolean(kelayakan.keahlian_terisi),
                },
              ].map((syarat) => (
                <div key={syarat.label} className="flex items-center justify-between gap-4">
                  <span className="text-stone-700 font-medium">{syarat.label}</span>
                  <span
                    className={`inline-flex items-center gap-1.5 font-semibold shrink-0 ${
                      syarat.terisi ? 'text-stone-900' : 'text-orange-800'
                    }`}
                  >
                    {syarat.terisi ? (
                      <CheckCircle2 className="w-4 h-4 text-orange-700 shrink-0" />
                    ) : (
                      <AlertCircle className="w-4 h-4 text-stone-400 shrink-0" />
                    )}
                    <span>
                      {syarat.terisi
                        ? t.simulasiWawancara.simulasiTerkunciStatusTerisi
                        : t.simulasiWawancara.simulasiTerkunciStatusBelum}
                    </span>
                  </span>
                </div>
              ))}
            </div>

            <div className="space-y-2.5 pt-1">
              <Link
                to="/cv"
                className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-orange-700 hover:bg-orange-800 text-white font-bold text-sm sm:text-[15px] transition-colors min-h-[44px] shadow-xs w-full sm:w-auto focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-700"
              >
                <span>{t.simulasiWawancara.simulasiTerkunciCta}</span>
              </Link>
              <p className="text-xs sm:text-sm text-stone-500 leading-relaxed">
                {t.simulasiWawancara.simulasiTerkunciCatatanBina}
              </p>
            </div>
          </div>
        </div>
      ) : (
        /* KONDISI 3: 2-COLUMN GRID DESKTOP & COMPACT MOBILE LAYOUT */
        <div className="bg-white rounded-2xl border border-stone-200/90 p-4 md:p-6 lg:p-8 shadow-xs grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-8 lg:min-h-[calc(100vh-248px)]">
          {/* ================= KOLOM KIRI: PEMILIHAN POSISI TARGET ================= */}
          <div className="lg:col-span-5 flex flex-col gap-4">
            <div className="space-y-3">
              <div>
                <h2 className="text-base md:text-lg lg:text-xl font-bold text-stone-900 tracking-tight leading-snug">
                  {t.simulasiWawancara.pilihPosisiLabel}
                </h2>
                <p className="text-xs sm:text-sm text-stone-500 mt-0.5 leading-relaxed">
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
                  className="w-full pl-10 pr-3 py-2.5 rounded-xl border border-stone-200 text-base sm:text-[15px] text-stone-900 bg-white placeholder-stone-400 focus:ring-2 focus:ring-orange-500/20 focus:border-orange-600 outline-none min-h-[44px] truncate transition-all"
                />
              </div>

              {/* Rekomendasi: Horizontal Scroll di Mobile, Wrap di Desktop */}
              {daftarRoleSaran.length > 0 && (
                <div>
                  <span className="text-xs font-semibold tracking-wider text-stone-400 uppercase block mb-2">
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
                          className={`shrink-0 px-3 py-1.5 rounded-lg text-xs sm:text-sm font-medium border transition min-h-[38px] cursor-pointer ${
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

              {/* Combobox Pilih Lowongan dari Katalog Jobs & Editor Konteks Perusahaan */}
              <ComboboxLowonganSimulasi
                penggunaId={penggunaId}
                targetRole={targetRole}
                onUbahTargetRole={setTargetRole}
                konteksLowongan={konteksLowongan}
                onUbahKonteksLowongan={setKonteksLowongan}
              />
            </div>
          </div>

          {/* ================= KOLOM KANAN: FORMAT & MULAI (STICKY, BEBAS RUANG KOSONG) ================= */}
          <div className="lg:col-span-7 flex flex-col space-y-5 lg:border-l lg:border-stone-100 lg:pl-8 lg:sticky lg:top-24 lg:self-start">
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <h2 className="text-base md:text-lg lg:text-xl font-bold text-stone-900 tracking-tight">
                  {t.simulasiWawancara.pilihModeLabel}
                </h2>
                <div className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold">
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
                    token: 20,
                    icon: Mic,
                    shortTitle: t.simulasiWawancara.modeAudioJudul,
                    description: t.simulasiWawancara.modeAudioDesc,
                  },
                  {
                    id: 'video' as ModeSimulasiTipe,
                    token: 24,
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
                        <span className="text-xs font-bold text-orange-700 font-mono">
                          {item.token}T
                        </span>
                      </div>
                      <div>
                        <p className="text-xs sm:text-sm md:text-[15px] font-bold text-stone-900 leading-tight line-clamp-2">
                          {item.shortTitle}
                        </p>
                        {/* Deskripsi lengkap hanya muncul di dalam kartu saat Desktop */}
                        <p className="hidden md:block text-xs lg:text-sm text-stone-500 mt-1 line-clamp-3 leading-relaxed">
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

              {/* Pratinjau Ilustrasi Mode Dinamis Desktop (Menyatu dengan Pilihan Format) */}
              <div className="hidden lg:flex items-center gap-4 pt-3 border-t border-stone-100">
                <GambarSkeleton
                  src={ilustrasiModeAktif}
                  alt={judulModeAktif}
                  wrapperClassName="w-32 h-20 shrink-0 bg-white"
                  skeletonClassName="rounded-xl"
                  className="w-full h-full object-contain"
                />
                <div className="min-w-0 space-y-1">
                  <p className="text-sm font-bold text-stone-900 leading-snug">
                    {judulModeAktif}
                  </p>
                  <p className="text-xs text-stone-600 leading-relaxed">
                    {descModeAktif}
                  </p>
                </div>
              </div>

              {/* Persona Bina (Compact, bersih tanpa kotak berwarna) */}
              <div className="flex items-center gap-3 pt-3 border-t border-stone-100">
                <GambarSkeleton
                  src={AVATAR_BINA_SVG}
                  alt="Bina - AI Head of Talent Acquisition"
                  wrapperClassName="w-10 h-10 rounded-full border border-stone-200 shrink-0 bg-white"
                  skeletonClassName="rounded-full"
                  className="w-full h-full object-cover"
                />
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-sm sm:text-base font-bold text-stone-900">Bina</span>
                    <span className="text-xs sm:text-sm text-stone-500 truncate">• Head of Talent Acquisition</span>
                  </div>
                  <p className="text-xs sm:text-sm text-stone-600 line-clamp-2 mt-0.5 leading-relaxed">
                    {t.simulasiWawancara.deskripsiBinaLengkap}
                  </p>
                </div>
              </div>
            </div>

            {/* CTA Button (1 baris rapi) */}
            <div className="space-y-2">
              {!saldoCukup && (
                <div className="flex items-center gap-2 text-rose-700 text-xs sm:text-sm font-semibold">
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                  <span>{t.simulasiWawancara.saldoKurangPeringatan}</span>
                </div>
              )}
              <button
                type="button"
                disabled={sedangMemuatMulai || !targetRole.trim() || !saldoCukup}
                onClick={onMulaiSesi}
                className="w-full py-3.5 px-4 bg-gradient-to-r from-orange-700 to-orange-600 hover:from-orange-800 hover:to-orange-700 text-white font-semibold text-sm sm:text-[15px] rounded-xl shadow-sm min-h-[48px] flex items-center justify-center gap-2 transition active:scale-[0.99] cursor-pointer disabled:opacity-50 disabled:pointer-events-none"
              >
                <Play className="w-4 h-4 fill-current shrink-0" />
                <span>
                  {sedangMemuatMulai
                    ? t.simulasiWawancara.sedangMemulai
                    : `${t.simulasiWawancara.tombolMulaiWawancara} (${biayaToken} ${t.simulasiWawancara.biayaTokenUnit})`}
                </span>
              </button>
              <p className="text-xs text-stone-500 text-center leading-relaxed">
                {bahasa === 'en'
                  ? 'Unlimited questions per session. 0 answers refunds 100%; short sessions (1-8 answers) refund 50%.'
                  : 'Bebas batas pertanyaan. Keluar di 0 jawaban kembali 100% token; sesi singkat (1-8 jawaban) kembali 50%.'}
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
