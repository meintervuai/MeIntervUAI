// Base Layout Autentikasi Adaptif (Desktop Opsi 3: 40/60 Studio Focus & Mobile Opsi 1: Terracotta Header Sheet)
// Komponen pembungkus seragam untuk seluruh modul autentikasi: Masuk, Daftar, OTP, dan Lupa Sandi.

import React from 'react';
import { Link } from 'react-router-dom';
import { useBahasa } from '../../i18n';
import { Globe, Check, ArrowLeft } from 'lucide-react';

interface PropsBaseAuth {
  children: React.ReactNode;
}

export const BaseAuth: React.FC<PropsBaseAuth> = ({ children }) => {
  const { bahasa, setBahasa, t } = useBahasa();

  return (
    <div className="min-h-screen lg:h-screen w-full flex flex-col lg:grid lg:grid-cols-12 bg-white lg:overflow-hidden select-none">
      {/* ================================================================= */}
      {/* DESKTOP KIRI (Opsi 3: 40% Sidebar Terakota Tipografis Bersih)     */}
      {/* ================================================================= */}
      <aside className="relative hidden lg:col-span-5 lg:flex h-full flex-col justify-between bg-gradient-to-b from-orange-800 via-[#9a3412] to-[#7c2d12] p-10 xl:p-12 text-white overflow-hidden">
        <Link
          to="/"
          className="inline-flex items-center gap-2.5 font-bold text-lg w-fit hover:opacity-90 transition-opacity focus-visible:outline-2 focus-visible:outline-white rounded-lg"
        >
          <div className="w-8 h-8 rounded-lg bg-white text-orange-800 flex items-center justify-center font-black text-sm shadow-sm">
            MI
          </div>
          <span className="tracking-tight text-white font-extrabold text-xl">
            MeIntervU<span className="text-orange-200">AI</span>
          </span>
        </Link>

        <div className="my-auto py-6 space-y-6 max-w-md">
          <div className="space-y-3">
            <h2 className="text-2xl xl:text-3xl font-extrabold tracking-tight text-white leading-tight">
              {t.auth.showcaseJudul}
            </h2>
            <p className="text-sm text-orange-100/90 leading-relaxed max-w-[46ch]">
              {t.auth.showcaseDesc}
            </p>
          </div>

          <div className="space-y-3 pt-4 border-t border-white/15">
            {t.auth.fiturPoin.map((poin, idx) => (
              <div key={idx} className="flex items-start gap-2.5 text-sm text-orange-50/95">
                <Check className="w-4 h-4 text-orange-200 shrink-0 mt-0.5" />
                <span className="leading-snug">
                  <strong className="text-white font-semibold">{poin.judul}:</strong> {poin.desc}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="border-t border-white/15 pt-4">
          <blockquote className="space-y-1">
            <p className="text-xs xl:text-sm text-orange-100 italic leading-relaxed max-w-[46ch]">
              &ldquo;{t.auth.kutipanShowcase}&rdquo;
            </p>
            <footer className="text-xs text-orange-200 font-medium">
              {t.auth.penulisShowcase}
            </footer>
          </blockquote>
        </div>
      </aside>

      {/* ================================================================= */}
      {/* MOBILE HEADER (Opsi 1: Header Gradasi Oranye + Tombol Kembali)    */}
      {/* ================================================================= */}
      <header className="lg:hidden bg-gradient-to-br from-orange-700 via-[#b43a0c] to-orange-800 px-5 pt-4 pb-8 text-white shrink-0">
        <div className="flex items-center justify-between gap-2">
          <Link
            to="/"
            aria-label={t.auth.kembaliKeBeranda}
            className="inline-flex items-center gap-2.5 min-h-[44px] pr-2 rounded-lg focus-visible:outline-2 focus-visible:outline-white"
          >
            <span className="w-9 h-9 rounded-xl bg-white/15 hover:bg-white/25 flex items-center justify-center transition-colors shrink-0">
              <ArrowLeft className="w-4 h-4 text-white" />
            </span>
            <span className="tracking-tight text-white font-extrabold text-lg">
              MeIntervU<span className="text-orange-200">AI</span>
            </span>
          </Link>

          <div className="inline-flex items-center gap-1 bg-white/15 border border-white/25 rounded-lg p-0.5 shrink-0">
            <Globe className="w-3.5 h-3.5 text-orange-100 ml-1.5" />
            <button
              type="button"
              onClick={() => setBahasa('id')}
              className={`px-2 py-1 text-xs font-bold rounded min-h-[30px] transition-colors cursor-pointer ${
                bahasa === 'id'
                  ? 'bg-white text-orange-800'
                  : 'text-orange-100 hover:text-white'
              }`}
            >
              ID
            </button>
            <button
              type="button"
              onClick={() => setBahasa('en')}
              className={`px-2 py-1 text-xs font-bold rounded min-h-[30px] transition-colors cursor-pointer ${
                bahasa === 'en'
                  ? 'bg-white text-orange-800'
                  : 'text-orange-100 hover:text-white'
              }`}
            >
              EN
            </button>
          </div>
        </div>

        <p className="text-xs sm:text-sm text-orange-100/95 mt-2.5 leading-snug">
          {bahasa === 'en'
            ? 'Adaptive Interview Simulation & ATS CV Builder'
            : 'Simulasi Wawancara Adaptif & Penyusun CV ATS'}
        </p>
      </header>

      {/* ================================================================= */}
      {/* PANEL FORM (Desktop 60% Putih Lega | Mobile Lembar Putih Sheet)   */}
      {/* ================================================================= */}
      <div className="lg:col-span-7 flex-1 lg:h-full flex flex-col justify-between bg-white rounded-t-3xl -mt-4 px-5 pt-6 pb-6 shadow-[0_-4px_20px_rgba(0,0,0,0.06)] lg:rounded-none lg:mt-0 lg:shadow-none lg:p-8 xl:p-10 lg:overflow-hidden relative">
        {/* Baris Atas Khusus Desktop: Kembali ke Menu Utama (Kiri) & Switcher Bahasa (Kanan) */}
        <div className="hidden lg:flex items-center justify-between gap-2 w-full shrink-0 pb-2">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-stone-600 hover:text-orange-800 transition-colors min-h-[44px] pr-2 rounded-lg focus-visible:outline-2 focus-visible:outline-orange-700"
          >
            <ArrowLeft className="w-4 h-4 shrink-0" />
            <span>{t.auth.kembaliKeBeranda}</span>
          </Link>

          <div className="inline-flex items-center gap-1 bg-white border border-stone-200 rounded-lg p-0.5 shadow-2xs shrink-0">
            <Globe className="w-3.5 h-3.5 text-stone-500 ml-1.5" />
            <button
              type="button"
              onClick={() => setBahasa('id')}
              className={`px-2 py-1 text-xs font-bold rounded min-h-[28px] transition-colors cursor-pointer ${
                bahasa === 'id'
                  ? 'bg-orange-700 text-white'
                  : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              ID
            </button>
            <button
              type="button"
              onClick={() => setBahasa('en')}
              className={`px-2 py-1 text-xs font-bold rounded min-h-[28px] transition-colors cursor-pointer ${
                bahasa === 'en'
                  ? 'bg-orange-700 text-white'
                  : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              EN
            </button>
          </div>
        </div>

        {/* Konten Halaman Auth */}
        <div className="w-full flex-1 flex flex-col lg:justify-center">
          {children}
        </div>

        {/* Footer Tautan Kebijakan & Privasi */}
        <div className="pt-5 lg:pt-2 text-center text-xs text-stone-500 shrink-0 leading-relaxed">
          {t.auth.disclaimerKetentuan}
        </div>
      </div>
    </div>
  );
};
