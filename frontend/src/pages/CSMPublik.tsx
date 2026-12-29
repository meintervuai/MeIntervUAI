// Halaman Utama Publik MeIntervUAI (CSMPublik.tsx)
// Konsep Opsi 3: Editorial Centered Hero + Wide Interactive App Preview (Simulasi Bina | CV ATS | Lowongan)
// Bebas seksi Bank Soal, bebas kotak/pill teks pastel, lebar seragam max-w-[1440px], penuh ID/EN.

import React, { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { GambarSkeleton } from '../components/ui/GambarSkeleton';
import { NotifikasiToast } from '../components/ui/NotifikasiToast';
import { CSMPublikMobile } from './csm/CSMPublikMobile';
import {
  AVATAR_BINA_SVG,
  ILUSTRASI_SIMULASI_TEKS,
  ILUSTRASI_SIMULASI_SUARA,
  ILUSTRASI_SIMULASI_VIDEO,
  ILUSTRASI_SIMULASI_CV_TERKUNCI,
  ILUSTRASI_SIMULASI_HISTORI_KOSONG,
} from '../assets/ilustrasi';
import {
  CheckCircle2,
  ChevronDown,
  Globe,
  HelpCircle,
  Mail,
  Send,
  ArrowRight,
  Star,
  Plus,
  MessageSquareText,
  Mic,
  Video,
  FileText,
  Briefcase,
} from 'lucide-react';
import { useBahasa } from '../i18n';
import { UlasanPenggunaItem } from '../i18n/types';
import { api } from '../services/api';

type TabPratinjau = 'simulasi' | 'cv' | 'lowongan';
const URUTAN_TAB_PRATINJAU: TabPratinjau[] = ['simulasi', 'cv', 'lowongan'];

// Komponen Scroll-Reveal berulang (looping saat scroll masuk/keluar layar)
const BagianReveal: React.FC<{
  children: React.ReactNode;
  className?: string;
  delayMs?: number;
}> = ({ children, className = '', delayMs = 0 }) => {
  const ref = useRef<HTMLDivElement | null>(null);
  const [terlihat, setTerlihat] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setTerlihat(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            setTerlihat(true);
          } else if (entry.intersectionRatio === 0) {
            setTerlihat(false);
          }
        });
      },
      { threshold: [0, 0.12], rootMargin: '0px 0px -24px 0px' }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      style={{
        transitionDelay: terlihat ? `${delayMs}ms` : '0ms',
        transitionTimingFunction: 'cubic-bezier(0.16, 1, 0.3, 1)',
      }}
      className={`transition-all duration-700 will-change-transform ${
        terlihat
          ? 'opacity-100 translate-y-0 scale-100'
          : 'opacity-0 translate-y-8 scale-[0.98]'
      } ${className}`}
    >
      {children}
    </div>
  );
};

export const CSMPublik: React.FC = () => {
  const { bahasa, setBahasa, t } = useBahasa();
  const isEn = bahasa === 'en';

  // Tab interaktif pada pratinjau aplikasi lebar di Hero (Auto-loop 4 detik, jeda saat hover)
  const [tabPratinjau, setTabPratinjau] = useState<TabPratinjau>('simulasi');
  const [jedaAutoTab, setJedaAutoTab] = useState(false);

  useEffect(() => {
    if (jedaAutoTab) return;

    const timer = window.setInterval(() => {
      setTabPratinjau((prev) => {
        const idx = URUTAN_TAB_PRATINJAU.indexOf(prev);
        return URUTAN_TAB_PRATINJAU[(idx + 1) % URUTAN_TAB_PRATINJAU.length];
      });
    }, 4000);
    return () => window.clearInterval(timer);
  }, [jedaAutoTab]);

  // State FAQ Terbuka
  const [faqTerbuka, setFaqTerbuka] = useState<number | null>(0);

  // State Formulir Kontak
  const [formNama, setFormNama] = useState('');
  const [formEmail, setFormEmail] = useState('');
  const [formPesan, setFormPesan] = useState('');
  const [notif, setNotif] = useState<{ tipe: 'sukses' | 'gagal'; pesan: string } | null>(null);

  // State Seksi Ulasan & Rating Pengguna (Database + Fallback Lokal)
  const [daftarUlasan, setDaftarUlasan] = useState<UlasanPenggunaItem[]>(t.ulasan.daftarAwal);
  const [formUlasanBuka, setFormUlasanBuka] = useState(false);
  const [namaPengulas, setNamaPengulas] = useState('');
  const [peranPengulas, setPeranPengulas] = useState('');
  const [ratingPengulas, setRatingPengulas] = useState(5);
  const [hoverRating, setHoverRating] = useState(0);
  const [komentarPengulas, setKomentarPengulas] = useState('');

  useEffect(() => {
    api
      .getUlasanPublik()
      .then((res) => {
        if (res.status === 'sukses' && res.ulasan && res.ulasan.length > 0) {
          const ulasanDb: UlasanPenggunaItem[] = res.ulasan.map((u: any) => ({
            id: u.ulasan_id,
            nama: u.pengguna?.nama_pengguna || 'Kandidat MeIntervUAI',
            peran:
              u.pengguna?.profil_pengguna?.[0]?.role_impian ||
              (isEn ? 'Verified Candidate' : 'Pengguna Terverifikasi'),
            rating: u.bintang_rating,
            tanggal: new Date(u.dibuat_pada).toLocaleDateString(isEn ? 'en-US' : 'id-ID', {
              day: 'numeric',
              month: 'short',
            }),
            komentar: u.isi_ulasan || '',
          }));
          setDaftarUlasan([...ulasanDb, ...t.ulasan.daftarAwal]);
        } else {
          setDaftarUlasan(t.ulasan.daftarAwal);
        }
      })
      .catch(() => {
        setDaftarUlasan(t.ulasan.daftarAwal);
      });
  }, [isEn, t.ulasan.daftarAwal]);

  const tanganiKirimUlasan = (e: React.FormEvent) => {
    e.preventDefault();
    if (!namaPengulas.trim() || !komentarPengulas.trim()) return;

    const ulasanBaru: UlasanPenggunaItem = {
      id: `rev-${Date.now()}`,
      nama: namaPengulas.trim(),
      peran: peranPengulas.trim() || (isEn ? 'Practice Candidate' : 'Pengguna Latihan'),
      rating: ratingPengulas,
      tanggal: isEn ? 'Just now' : 'Baru saja',
      komentar: komentarPengulas.trim(),
    };

    const updateList = [ulasanBaru, ...daftarUlasan];
    setDaftarUlasan(updateList);
    try {
      localStorage.setItem('meintervu_ulasan_pengguna', JSON.stringify(updateList));
    } catch {
      // Abaikan error storage
    }

    setNotif({ tipe: 'sukses', pesan: t.ulasan.form.suksesNotif });
    setNamaPengulas('');
    setPeranPengulas('');
    setKomentarPengulas('');
    setRatingPengulas(5);
    setFormUlasanBuka(false);
  };

  const tanganiKirimForm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formEmail.trim() || !formPesan.trim()) return;
    setNotif({ tipe: 'sukses', pesan: t.kontak.pesanTerkirim });
    setFormNama('');
    setFormEmail('');
    setFormPesan('');
  };

  const gambarModeInline: Record<string, string> = {
    teks: ILUSTRASI_SIMULASI_TEKS,
    suara: ILUSTRASI_SIMULASI_SUARA,
    video: ILUSTRASI_SIMULASI_VIDEO,
  };

  const tautanFooterBersih = t.footer.kolomTautan.map((kolom) => ({
    ...kolom,
    tautan: kolom.tautan.filter((item) => item.href !== '#bank-soal'),
  }));

  return (
    <div id="atas" className="min-h-screen bg-white text-stone-900 font-sans selection:bg-orange-200 selection:text-orange-950 flex flex-col">
      {notif && (
        <NotifikasiToast
          tipe={notif.tipe}
          pesan={notif.pesan}
          onTutup={() => setNotif(null)}
        />
      )}

      {/* TAMPILAN KHUSUS MOBILE (< 768px): TERPISAH, HEMAT SCROLL & ERGONOMIS IBU JARI */}
      <CSMPublikMobile
        daftarUlasan={daftarUlasan}
        onKirimUlasan={({ nama, peran, rating, komentar }) => {
          const ulasanBaru: UlasanPenggunaItem = {
            id: `rev-${Date.now()}`,
            nama,
            peran: peran || (isEn ? 'Practice Candidate' : 'Pengguna Latihan'),
            rating,
            tanggal: isEn ? 'Just now' : 'Baru saja',
            komentar,
          };
          const updateList = [ulasanBaru, ...daftarUlasan];
          setDaftarUlasan(updateList);
          try {
            localStorage.setItem('meintervu_ulasan_pengguna', JSON.stringify(updateList));
          } catch {
            // Abaikan error storage
          }
          setNotif({ tipe: 'sukses', pesan: t.ulasan.form.suksesNotif });
        }}
        onKirimKontak={() => {
          setNotif({ tipe: 'sukses', pesan: t.kontak.pesanTerkirim });
        }}
      />

      {/* TAMPILAN DESKTOP & TABLET (>= 768px) */}
      <div className="hidden md:flex md:flex-col flex-1">
      {/* 1. HEADER MANDIRI 1 BARIS RAPI (DESKTOP, MAX-W-1440PX) */}
      <header className="sticky top-0 z-50 bg-white/95 backdrop-blur-xs border-b border-[#E5DDD5]">
        <div className="max-w-[1440px] w-full mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16 gap-3">
            {/* Logo Brand Bersih */}
            <Link
              to="/"
              className="flex items-center gap-2.5 group focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-700 rounded-lg shrink-0"
            >
              <div className="w-8 h-8 rounded-xl bg-orange-700 text-white flex items-center justify-center font-black text-sm shadow-xs group-hover:bg-orange-800 transition-colors">
                MI
              </div>
              <span className="tracking-tight text-stone-900 font-extrabold text-lg">
                MeIntervU<span className="text-orange-700">AI</span>
              </span>
            </Link>

            {/* Navigasi Anchor Desktop (Tanpa Bank Soal) */}
            <nav aria-label="Navigasi Halaman Utama" className="hidden md:flex items-center gap-6 text-sm font-semibold text-stone-600">
              <a href="#simulator" className="hover:text-orange-800 transition-colors py-2">
                {isEn ? 'Features' : 'Fitur'}
              </a>
              <a href="#ulasan" className="hover:text-orange-800 transition-colors py-2">
                {isEn ? 'Reviews' : 'Ulasan'}
              </a>
              <a href="#faq" className="hover:text-orange-800 transition-colors py-2">
                FAQ
              </a>
              <a href="#bantuan" className="hover:text-orange-800 transition-colors py-2">
                {isEn ? 'Support' : 'Bantuan'}
              </a>
            </nav>

            {/* Kontrol Kanan: Pengalih Bahasa + Masuk + Daftar */}
            <div className="flex items-center gap-2 sm:gap-3 shrink-0">
              <div
                className="inline-flex items-center p-0.5 bg-stone-100 rounded-lg border border-stone-200/80"
                role="group"
                aria-label="Pilih Bahasa Antarmuka"
              >
                <Globe className="w-3.5 h-3.5 text-stone-500 ml-1.5 mr-0.5 hidden sm:block" />
                <button
                  type="button"
                  onClick={() => setBahasa('id')}
                  className={`px-2 py-1 text-xs font-bold rounded-md transition-colors min-h-[32px] cursor-pointer ${
                    bahasa === 'id'
                      ? 'bg-orange-700 text-white'
                      : 'text-stone-700 hover:text-stone-900'
                  }`}
                  aria-pressed={bahasa === 'id'}
                >
                  ID
                </button>
                <button
                  type="button"
                  onClick={() => setBahasa('en')}
                  className={`px-2 py-1 text-xs font-bold rounded-md transition-colors min-h-[32px] cursor-pointer ${
                    bahasa === 'en'
                      ? 'bg-orange-700 text-white'
                      : 'text-stone-700 hover:text-stone-900'
                  }`}
                  aria-pressed={bahasa === 'en'}
                >
                  EN
                </button>
              </div>

              <Link
                to="/masuk"
                className="hidden sm:inline-flex px-3.5 py-2 text-sm font-bold text-stone-700 hover:text-orange-800 transition-colors min-h-[44px] items-center whitespace-nowrap"
              >
                {t.nav.ctaMasuk}
              </Link>

              <Link
                to="/daftar"
                className="px-3 sm:px-4 py-1.5 sm:py-2 text-xs sm:text-sm font-bold rounded-lg sm:rounded-xl bg-orange-700 text-white hover:bg-orange-800 transition-colors shadow-xs min-h-[36px] sm:min-h-[42px] inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <span>{isEn ? 'Start Free' : 'Mulai Gratis'}</span>
                <ArrowRight className="w-3.5 h-3.5 hidden sm:block" />
              </Link>
            </div>
          </div>
        </div>
      </header>

      {/* 2. KONTEN UTAMA (FULL-BLEED SECTION BANDING, INNER MAX-W-1440PX) */}
      <main className="flex-1 w-full">
        {/* HERO OPSI 3 + LATAR OPSI 2 (RESPONSIF MOBILE & DESKTOP) */}
        <section className="w-full hero-ambient-dots">
          <div className="max-w-[1440px] w-full mx-auto px-4 sm:px-6 lg:px-8 pt-7 sm:pt-14 pb-12 sm:pb-24 space-y-8 sm:space-y-12">
          <div className="max-w-3xl mx-auto text-center space-y-4 sm:space-y-5">
            <h1 className="text-[26px] sm:text-5xl lg:text-[54px] font-extrabold sm:font-black text-stone-900 tracking-tight leading-[1.18] sm:leading-[1.12]">
              {isEn ? (
                <>
                  One Platform for <span className="text-orange-700">ATS CVs</span> &amp; Job Interview Practice
                </>
              ) : (
                <>
                  Satu Platform untuk <span className="text-orange-700">CV ATS</span> &amp; Latihan Wawancara Kerja
                </>
              )}
            </h1>

            <p className="text-sm sm:text-lg text-stone-600 leading-relaxed max-w-2xl mx-auto">
              {isEn
                ? 'Build recruiter-ready ATS CVs, practice answering with Bina across Text, Natural Voice, and MediaPipe Video modes, and match your profile with curated openings.'
                : 'Susun CV standar rekruter, uji kesiapan menjawab bersama Bina lewat mode Teks, Suara alami, hingga Video MediaPipe, lalu cocokkan profil Anda dengan lowongan terbaru.'}
            </p>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3 pt-1">
              <Link
                to="/daftar"
                className="px-6 py-3.5 text-sm sm:text-base font-bold rounded-xl bg-orange-700 text-white hover:bg-orange-800 transition-colors shadow-xs min-h-[48px] inline-flex items-center justify-center gap-2 group"
              >
                <span>{isEn ? 'Start Free (100 Tokens/Day)' : 'Mulai Gratis (100 Token/Hari)'}</span>
                <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
              </Link>
              <a
                href="#simulator"
                className="px-6 py-3.5 text-sm sm:text-base font-bold rounded-xl bg-white border border-stone-300 text-stone-800 hover:border-orange-400 hover:text-orange-800 transition-colors min-h-[48px] inline-flex items-center justify-center gap-2"
              >
                <span>{isEn ? 'Explore Studio Features' : 'Lihat Fitur Studio'}</span>
              </a>
            </div>

            <p className="text-xs sm:text-sm text-stone-500">
              {isEn
                ? 'Free 100 tokens refilled daily at 00:01 WIB · No credit card required'
                : 'Gratis 100 token diisi ulang otomatis tiap 00:01 WIB · Tanpa kartu kredit'}
            </p>
          </div>

          {/* WIDE INTERACTIVE APP PREVIEW FRAME (AUTO-LOOP 5 DETIK, JEDA SAAT HOVER) */}
          <div
            onMouseEnter={() => setJedaAutoTab(true)}
            onMouseLeave={() => setJedaAutoTab(false)}
            className="max-w-5xl mx-auto bg-white rounded-2xl sm:rounded-3xl border border-[#E5DDD5] shadow-[0_12px_36px_-16px_rgba(28,25,23,0.14)] overflow-hidden"
          >
            {/* Bilah Progres Auto-Loop Tipis */}
            <div className="h-1 w-full bg-stone-100 overflow-hidden">
              {!jedaAutoTab && (
                <div
                  key={tabPratinjau}
                  className="h-full w-full bg-orange-700 animate-tab-progress"
                />
              )}
            </div>

            {/* Bar Atas Frame Pratinjau */}
            <div className="bg-stone-50 border-b border-stone-200 px-4 sm:px-6 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="hidden sm:flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-stone-300" />
                <span className="w-2.5 h-2.5 rounded-full bg-stone-300" />
                <span className="w-2.5 h-2.5 rounded-full bg-stone-300" />
              </div>

              {/* Switcher 3 Modul Utama Aplikasi */}
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                {[
                  { id: 'simulasi' as TabPratinjau, icon: Video, label: isEn ? 'Bina Interview' : 'Simulasi Bina' },
                  { id: 'cv' as TabPratinjau, icon: FileText, label: isEn ? 'ATS CV & Audit' : 'CV ATS & Audit' },
                  { id: 'lowongan' as TabPratinjau, icon: Briefcase, label: isEn ? 'Matched Jobs' : 'Lowongan Cocok' },
                ].map((tab) => {
                  const Icon = tab.icon;
                  const aktif = tabPratinjau === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setTabPratinjau(tab.id)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs sm:text-sm font-bold transition-colors min-h-[38px] whitespace-nowrap cursor-pointer ${
                        aktif
                          ? 'bg-orange-700 text-white'
                          : 'text-stone-600 hover:text-stone-900 hover:bg-stone-200/70'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5 shrink-0" />
                      <span>{tab.label}</span>
                    </button>
                  );
                })}
              </div>

              <span className="hidden sm:inline-block text-xs font-mono font-bold text-orange-700 tabular-nums">
                100 Token / {isEn ? 'Day' : 'Hari'}
              </span>
            </div>

            {/* Isi Frame Pratinjau Dinamis */}
            <div key={tabPratinjau} className="p-5 sm:p-7 lg:p-8 animate-auth-fade">
              {tabPratinjau === 'simulasi' && (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
                  <div className="lg:col-span-5 rounded-2xl bg-gradient-to-br from-orange-700 via-[#b43a0c] to-orange-900 p-5 sm:p-6 text-white space-y-4">
                    <div className="flex items-center gap-3">
                      <GambarSkeleton
                        src={AVATAR_BINA_SVG}
                        alt="Bina - Head of Talent Acquisition"
                        wrapperClassName="w-11 h-11 rounded-full border-2 border-white/40 bg-white shrink-0"
                        skeletonClassName="rounded-full"
                        className="w-full h-full object-cover"
                      />
                      <div className="min-w-0">
                        <p className="text-sm font-extrabold leading-tight">Bina · Head of Talent Acquisition</p>
                        <p className="text-xs text-orange-100 mt-0.5">
                          {isEn ? 'Adaptive CV-grounded interviewer' : 'Pewawancara adaptif berbasis CV Anda'}
                        </p>
                      </div>
                    </div>
                    <p className="text-xs sm:text-sm text-orange-50 leading-relaxed">
                      {isEn
                        ? 'Every question digs directly into your CV projects and experience, scored across 4 objective pillars.'
                        : 'Setiap pertanyaan digali langsung dari pengalaman & proyek di CV Anda, lalu dinilai pada 4 pilar objektif.'}
                    </p>
                    <div className="flex flex-wrap gap-2 pt-1 text-xs font-bold">
                      <Link
                        to="/daftar"
                        className="px-3.5 py-2 rounded-lg bg-white text-orange-800 hover:bg-orange-50 transition-colors"
                      >
                        {isEn ? 'Try Now' : 'Coba Sekarang'}
                      </Link>
                      <span className="px-3 py-2 text-orange-100 font-medium">
                        {isEn ? 'Auto-refund on short sessions' : 'Auto-refund sesi singkat'}
                      </span>
                    </div>
                  </div>

                  <div className="lg:col-span-7 space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      {[
                        {
                          icon: MessageSquareText,
                          judul: isEn ? 'Text STAR' : 'Teks STAR',
                          biaya: '10T',
                          desc: isEn ? 'Structured written probing' : 'Dialog tertulis mendalam',
                        },
                        {
                          icon: Mic,
                          judul: isEn ? 'Natural Voice' : 'Suara Alami',
                          biaya: '20T',
                          desc: isEn ? 'Two-way spoken conversation' : 'Percakapan suara dua arah',
                        },
                        {
                          icon: Video,
                          judul: isEn ? 'Video & Posture' : 'Video & Postur',
                          biaya: '24T',
                          desc: isEn ? 'Eye contact & MediaPipe' : 'Kontak mata & MediaPipe',
                        },
                      ].map((m) => {
                        const Icon = m.icon;
                        return (
                          <div
                            key={m.judul}
                            className="p-3.5 rounded-xl border border-stone-200 bg-white space-y-1.5"
                          >
                            <div className="flex items-center justify-between">
                              <Icon className="w-4 h-4 text-orange-700" />
                              <span className="text-xs font-mono font-bold text-orange-700">{m.biaya}</span>
                            </div>
                            <p className="text-sm font-bold text-stone-900">{m.judul}</p>
                            <p className="text-xs text-stone-600 leading-snug">{m.desc}</p>
                          </div>
                        );
                      })}
                    </div>

                    <div className="flex flex-col sm:flex-row items-center gap-4 pt-3 border-t border-stone-100">
                      <GambarSkeleton
                        src={ILUSTRASI_SIMULASI_VIDEO}
                        alt={isEn ? 'Video Simulation Preview' : 'Pratinjau Simulasi Video'}
                        wrapperClassName="w-32 h-20 shrink-0 bg-white"
                        skeletonClassName="rounded-lg"
                        className="w-full h-full object-contain"
                      />
                      <p className="text-xs sm:text-sm text-stone-600 leading-relaxed text-center sm:text-left">
                        {isEn
                          ? 'Unlimited questions per session. Leaving at 0 answers refunds 100% of tokens; short sessions (1-8 answers) automatically refund 50%.'
                          : 'Bebas batas pertanyaan per sesi. Keluar pada 0 jawaban mengembalikan 100% token, dan sesi singkat (1-8 jawaban) otomatis kembali 50%.'}
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {tabPratinjau === 'cv' && (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
                  <div className="lg:col-span-5 flex justify-center">
                    <GambarSkeleton
                      src={ILUSTRASI_SIMULASI_CV_TERKUNCI}
                      alt={isEn ? 'ATS CV Builder' : 'Penyusun CV ATS'}
                      wrapperClassName="w-full max-w-[260px] h-44 bg-white"
                      skeletonClassName="rounded-xl"
                      className="w-full h-full object-contain"
                    />
                  </div>
                  <div className="lg:col-span-7 space-y-4">
                    <div className="space-y-1">
                      <h3 className="text-lg sm:text-xl font-bold text-stone-900">
                        {isEn ? '6 ATS Templates & 1:1 Vector PDF Export' : '6 Template CV ATS & Ekspor PDF Vektor 1:1'}
                      </h3>
                      <p className="text-sm text-stone-600 leading-relaxed">
                        {isEn
                          ? 'Draft clean 1-column resumes with dynamic experience/project categories, live multi-page preview, and instant AI recruiter audit.'
                          : 'Susun resume 1-kolom rapi dengan kategori pengalaman/proyek fleksibel, pratinjau multi-halaman presisi, dan audit kualitas rekruter AI.'}
                      </p>
                    </div>
                    <ul className="space-y-2 text-sm text-stone-700">
                      <li className="flex items-start gap-2">
                        <CheckCircle2 className="w-4 h-4 text-orange-700 shrink-0 mt-0.5" />
                        <span>{isEn ? '6-9 second skimming speed & CAR/XYZ impact verification' : 'Uji kecepatan skimming 6-9 detik & verifikasi formula dampak CAR/XYZ'}</span>
                      </li>
                      <li className="flex items-start gap-2">
                        <CheckCircle2 className="w-4 h-4 text-orange-700 shrink-0 mt-0.5" />
                        <span>{isEn ? 'Selectable vector PDF rendered natively via Headless Chrome' : 'PDF vektor asli yang teksnya terbaca mesin ATS 100% identik pratinjau'}</span>
                      </li>
                    </ul>
                  </div>
                </div>
              )}

              {tabPratinjau === 'lowongan' && (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
                  <div className="lg:col-span-5 flex justify-center">
                    <GambarSkeleton
                      src={ILUSTRASI_SIMULASI_HISTORI_KOSONG}
                      alt={isEn ? 'Job Matching' : 'Pencocokan Lowongan'}
                      wrapperClassName="w-full max-w-[260px] h-44 bg-white"
                      skeletonClassName="rounded-xl"
                      className="w-full h-full object-contain"
                    />
                  </div>
                  <div className="lg:col-span-7 space-y-4">
                    <div className="space-y-1">
                      <h3 className="text-lg sm:text-xl font-bold text-stone-900">
                        {isEn ? 'Curated Job Matching from Your CV' : 'Rekomendasi Lowongan Sesuai CV & Target Peran'}
                      </h3>
                      <p className="text-sm text-stone-600 leading-relaxed">
                        {isEn
                          ? 'Job catalogs refresh automatically twice daily and highlight openings aligned with your skills, experience, and interview readiness.'
                          : 'Katalog lowongan diperbarui otomatis dua kali sehari (03:00 & 10:00 WIB) dan diprioritaskan sesuai keahlian, pengalaman, serta target karier Anda.'}
                      </p>
                    </div>
                    <ul className="space-y-2 text-sm text-stone-700">
                      <li className="flex items-start gap-2">
                        <CheckCircle2 className="w-4 h-4 text-orange-700 shrink-0 mt-0.5" />
                        <span>{isEn ? 'Filter by work mode (Remote, Hybrid, Onsite) & save bookmarks' : 'Filter tipe kerja (Remote, Hybrid, Onsite) dan simpan lowongan favorit'}</span>
                      </li>
                      <li className="flex items-start gap-2">
                        <CheckCircle2 className="w-4 h-4 text-orange-700 shrink-0 mt-0.5" />
                        <span>{isEn ? 'Direct practice launch tailored to each target role' : 'Langsung mulai simulasi wawancara sesuai posisi lowongan yang diincar'}</span>
                      </li>
                    </ul>
                  </div>
                </div>
              )}
            </div>
          </div>
          </div>
        </section>

        {/* 3. TIGA PILIHAN MODE SIMULASI WAWANCARA (BAND WARM SAND TEGAS) */}
        <section id="simulator" className="w-full bg-[#EFE8DF] border-y border-[#DFD4C7] scroll-mt-20">
          <div className="max-w-[1440px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-20 space-y-8">
          <BagianReveal className="space-y-2 max-w-2xl">
            <h2 className="text-2xl sm:text-3xl lg:text-4xl font-black text-stone-900 tracking-tight">
              {t.simulator.judul}
            </h2>
            <p className="text-sm sm:text-base text-stone-600 leading-relaxed">
              {t.simulator.subjudul}
            </p>
          </BagianReveal>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-stretch">
            {t.simulator.daftarMode.map((mode, idx) => (
              <BagianReveal key={mode.id} delayMs={idx * 90} className="flex">
              <div
                className="w-full bg-white rounded-2xl border border-[#E5DDD5] shadow-[0_2px_10px_-4px_rgba(28,25,23,0.06)] p-6 flex flex-col justify-between space-y-5 hover:border-orange-300 transition-colors"
              >
                <div className="space-y-4">
                  <div className="w-full py-2 flex items-center justify-center">
                    <GambarSkeleton
                      src={gambarModeInline[mode.id] || mode.gambar}
                      alt={mode.nama}
                      wrapperClassName="w-full h-[150px] bg-white"
                      skeletonClassName="rounded-xl"
                      className="w-full h-full object-contain"
                    />
                  </div>

                  <div className="flex items-center justify-between gap-2 text-xs border-y border-stone-100 py-2">
                    <span className="font-bold text-orange-800">{mode.tag}</span>
                    <span className="font-semibold text-stone-500">{mode.durasi}</span>
                  </div>

                  <div className="space-y-1.5">
                    <h3 className="text-lg sm:text-xl font-bold text-stone-900 tracking-tight">
                      {mode.nama}
                    </h3>
                    <p className="text-sm font-semibold text-stone-800 leading-snug">
                      {mode.ringkasan}
                    </p>
                    <p className="text-xs sm:text-sm text-stone-600 leading-relaxed">
                      {mode.penjelasan}
                    </p>
                  </div>

                  <div className="space-y-2 pt-2 border-t border-stone-100">
                    {mode.fiturUtama.map((fitur, fIdx) => (
                      <div key={fIdx} className="flex items-start gap-2 text-xs sm:text-sm text-stone-700">
                        <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                        <span>{fitur}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="pt-2">
                  <Link
                    to="/daftar"
                    className="w-full py-2.5 px-4 rounded-xl font-bold text-sm bg-stone-900 text-white hover:bg-orange-700 transition-colors flex items-center justify-center gap-2 min-h-[44px]"
                  >
                    <span>{mode.ctaTeks}</span>
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                </div>
              </div>
              </BagianReveal>
            ))}
          </div>
          </div>
        </section>

        {/* 4. ULASAN & PENGALAMAN PENGGUNA (BAND PUTIH BERSIH + MARQUEE LOOPING) */}
        <section id="ulasan" className="w-full bg-white scroll-mt-20">
          <div className="max-w-[1440px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-20 space-y-8">
          <BagianReveal className="flex flex-col md:flex-row md:items-end justify-between gap-5">
            <div className="space-y-2 max-w-2xl">
              <h2 className="text-2xl sm:text-3xl lg:text-4xl font-black text-stone-900 tracking-tight">
                {t.ulasan.judul}
              </h2>
              <p className="text-sm sm:text-base text-stone-600 leading-relaxed">
                {t.ulasan.subjudul}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <div className="flex items-center gap-3 px-4 py-2.5 bg-white rounded-xl border border-[#E5DDD5]">
                <div className="flex items-center gap-1 text-amber-500">
                  <Star className="w-4 h-4 fill-amber-400 text-amber-500" />
                  <span className="text-xl font-black text-stone-900 font-mono leading-none">
                    {daftarUlasan.length > 0
                      ? (daftarUlasan.reduce((acc, curr) => acc + curr.rating, 0) / daftarUlasan.length).toFixed(1)
                      : '5.0'}
                  </span>
                </div>
                <div className="text-xs text-stone-600 border-l border-stone-200 pl-3">
                  <div className="font-bold text-stone-900">{t.ulasan.rataRataLabel}</div>
                  <div>{daftarUlasan.length} {t.ulasan.totalUlasanLabel}</div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setFormUlasanBuka(!formUlasanBuka)}
                className="px-4 py-2.5 bg-orange-700 text-white hover:bg-orange-800 rounded-xl font-bold text-sm transition-colors min-h-[44px] inline-flex items-center gap-2 cursor-pointer"
              >
                <Plus className={`w-4 h-4 transition-transform duration-200 ${formUlasanBuka ? 'rotate-45' : ''}`} />
                <span>{formUlasanBuka ? t.ulasan.tutupFormUlasan : t.ulasan.tombolTulisUlasan}</span>
              </button>
            </div>
          </BagianReveal>

          {formUlasanBuka && (
            <div className="bg-white rounded-2xl border border-orange-300 p-6 sm:p-8 shadow-xs space-y-5">
              <h3 className="text-lg font-bold text-stone-900 border-b border-stone-100 pb-3">
                {t.ulasan.form.judul}
              </h3>

              <form onSubmit={tanganiKirimUlasan} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="ulasan-nama" className="block text-sm font-semibold text-stone-700 mb-1.5">
                      {t.ulasan.form.labelNama}
                    </label>
                    <input
                      id="ulasan-nama"
                      type="text"
                      required
                      value={namaPengulas}
                      onChange={(e) => setNamaPengulas(e.target.value)}
                      placeholder={t.ulasan.form.placeholderNama}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 text-stone-900 placeholder:text-stone-400 text-base sm:text-[15px] focus:outline-none focus:ring-2 focus:ring-orange-600 min-h-[44px]"
                    />
                  </div>
                  <div>
                    <label htmlFor="ulasan-peran" className="block text-sm font-semibold text-stone-700 mb-1.5">
                      {t.ulasan.form.labelPeran}
                    </label>
                    <input
                      id="ulasan-peran"
                      type="text"
                      value={peranPengulas}
                      onChange={(e) => setPeranPengulas(e.target.value)}
                      placeholder={t.ulasan.form.placeholderPeran}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 text-stone-900 placeholder:text-stone-400 text-base sm:text-[15px] focus:outline-none focus:ring-2 focus:ring-orange-600 min-h-[44px]"
                    />
                  </div>
                </div>

                <div>
                  <span className="block text-sm font-semibold text-stone-700 mb-1.5">
                    {t.ulasan.form.labelRating}
                  </span>
                  <div className="flex items-center gap-2">
                    <div className="flex items-center gap-1" role="group" aria-label="Rating Bintang">
                      {[1, 2, 3, 4, 5].map((bintang) => {
                        const aktif = bintang <= (hoverRating || ratingPengulas);
                        return (
                          <button
                            key={bintang}
                            type="button"
                            onMouseEnter={() => setHoverRating(bintang)}
                            onMouseLeave={() => setHoverRating(0)}
                            onClick={() => setRatingPengulas(bintang)}
                            className="p-1 rounded-lg hover:scale-110 transition-transform min-h-[40px] min-w-[40px] flex items-center justify-center cursor-pointer"
                            aria-label={`${bintang} Bintang`}
                          >
                            <Star
                              className={`w-6 h-6 transition-colors ${
                                aktif ? 'fill-amber-400 text-amber-500' : 'text-stone-300 fill-transparent'
                              }`}
                            />
                          </button>
                        );
                      })}
                    </div>
                    <span className="text-xs sm:text-sm font-semibold text-stone-700">
                      {t.ulasan.form.ratingDesc[hoverRating || ratingPengulas]}
                    </span>
                  </div>
                </div>

                <div>
                  <label htmlFor="ulasan-komentar" className="block text-sm font-semibold text-stone-700 mb-1.5">
                    {t.ulasan.form.labelKomentar}
                  </label>
                  <textarea
                    id="ulasan-komentar"
                    rows={3}
                    required
                    value={komentarPengulas}
                    onChange={(e) => setKomentarPengulas(e.target.value)}
                    placeholder={t.ulasan.form.placeholderKomentar}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 text-stone-900 placeholder:text-stone-400 text-base sm:text-[15px] focus:outline-none focus:ring-2 focus:ring-orange-600"
                  />
                </div>

                <div className="flex justify-end gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => setFormUlasanBuka(false)}
                    className="px-4 py-2.5 text-stone-700 hover:text-stone-900 font-bold text-sm min-h-[44px] cursor-pointer"
                  >
                    {t.ulasan.tutupFormUlasan}
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2.5 bg-orange-700 text-white font-bold text-sm rounded-xl hover:bg-orange-800 transition-colors min-h-[44px] inline-flex items-center gap-2 cursor-pointer"
                  >
                    <Send className="w-4 h-4" />
                    <span>{t.ulasan.form.tombolKirim}</span>
                  </button>
                </div>
              </form>
            </div>
          )}

          <BagianReveal>
            <div className="relative overflow-hidden marquee-kontainer -mx-2 px-2 py-1">
              <div className="pointer-events-none absolute inset-y-0 left-0 w-10 sm:w-16 bg-gradient-to-r from-white to-transparent z-10" />
              <div className="pointer-events-none absolute inset-y-0 right-0 w-10 sm:w-16 bg-gradient-to-l from-white to-transparent z-10" />

              <div className="animate-marquee-ulasan gap-5">
                {[...daftarUlasan, ...daftarUlasan].map((rev, idx) => (
                  <div
                    key={`${rev.id}-${idx}`}
                    aria-hidden={idx >= daftarUlasan.length}
                    className="w-[290px] sm:w-[340px] shrink-0 bg-white rounded-2xl p-6 border border-[#E5DDD5] shadow-[0_2px_10px_-4px_rgba(28,25,23,0.06)] flex flex-col justify-between space-y-4 hover:border-orange-300 transition-colors"
                  >
                    <div className="space-y-3">
                      <div className="flex items-center gap-1" aria-label={`Rating ${rev.rating} dari 5`}>
                        {[1, 2, 3, 4, 5].map((s) => (
                          <Star
                            key={s}
                            className={`w-4 h-4 ${
                              s <= rev.rating ? 'fill-amber-400 text-amber-500' : 'text-stone-300 fill-transparent'
                            }`}
                          />
                        ))}
                      </div>
                      <p className="text-sm text-stone-700 leading-relaxed">&ldquo;{rev.komentar}&rdquo;</p>
                    </div>

                    <div className="pt-3 border-t border-stone-100 flex items-center gap-3">
                      <div className="w-9 h-9 rounded-full bg-stone-900 text-white flex items-center justify-center font-bold text-sm shrink-0">
                        {rev.nama.charAt(0).toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <h3 className="text-sm font-bold text-stone-900 truncate">{rev.nama}</h3>
                        <p className="text-xs text-stone-500 truncate">{rev.peran}</p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </BagianReveal>
          </div>
        </section>

        {/* 5. TANYA JAWAB (FAQ ACCORDION - BAND WARM SAND) */}
        <section id="faq" className="w-full bg-[#EFE8DF] border-y border-[#DFD4C7] scroll-mt-20">
          <div className="max-w-[1440px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-20 space-y-6">
          <BagianReveal className="space-y-2 max-w-2xl">
            <h2 className="text-2xl sm:text-3xl lg:text-4xl font-black text-stone-900 tracking-tight">
              {t.faq.judul}
            </h2>
            <p className="text-sm sm:text-base text-stone-600 leading-relaxed">
              {t.faq.subjudul}
            </p>
          </BagianReveal>

          <BagianReveal delayMs={80}>
          <div className="bg-white rounded-2xl border border-[#E5DDD5] divide-y divide-stone-200 overflow-hidden">
            {t.faq.daftarFaq.map((item, idx) => {
              const buka = faqTerbuka === idx;
              return (
                <div key={idx} className="p-5 sm:p-6">
                  <button
                    type="button"
                    onClick={() => setFaqTerbuka(buka ? null : idx)}
                    className="w-full flex items-center justify-between gap-4 text-left focus-visible:outline-2 focus-visible:outline-orange-700 rounded-lg min-h-[44px] cursor-pointer"
                    aria-expanded={buka}
                  >
                    <span className="font-bold text-sm sm:text-base text-stone-900">{item.tanya}</span>
                    <ChevronDown
                      className={`w-4 h-4 text-stone-600 shrink-0 transition-transform duration-200 ${
                        buka ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  {buka && (
                    <div className="mt-3 pr-6 text-sm text-stone-600 leading-relaxed border-t border-stone-100 pt-3">
                      {item.jawab}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
          </BagianReveal>
          </div>
        </section>

        {/* 6. FORMULIR BANTUAN & KONTAK (BAND PUTIH BERSIH) */}
        <section id="bantuan" className="w-full bg-white scroll-mt-20">
          <div className="max-w-[1440px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-20 space-y-6">
          <BagianReveal className="space-y-2 max-w-2xl">
            <h2 className="text-2xl sm:text-3xl lg:text-4xl font-black text-stone-900 tracking-tight">
              {t.kontak.judul}
            </h2>
            <p className="text-sm sm:text-base text-stone-600 leading-relaxed">
              {t.kontak.subjudul}
            </p>
          </BagianReveal>

          <BagianReveal delayMs={80}>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-7 bg-white p-6 sm:p-8 rounded-2xl border border-[#E5DDD5]">
              <form onSubmit={tanganiKirimForm} className="space-y-4">
                <div>
                  <label htmlFor="kontak-nama" className="block text-sm font-semibold text-stone-700 mb-1.5">
                    {isEn ? 'Full Name' : 'Nama Lengkap'}
                  </label>
                  <input
                    id="kontak-nama"
                    type="text"
                    required
                    value={formNama}
                    onChange={(e) => setFormNama(e.target.value)}
                    placeholder={t.kontak.placeholderNama}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 text-stone-900 placeholder:text-stone-400 text-base sm:text-[15px] focus:outline-none focus:ring-2 focus:ring-orange-600 min-h-[44px]"
                  />
                </div>

                <div>
                  <label htmlFor="kontak-email" className="block text-sm font-semibold text-stone-700 mb-1.5">
                    {isEn ? 'Active Email' : 'Email Aktif'}
                  </label>
                  <input
                    id="kontak-email"
                    type="email"
                    required
                    value={formEmail}
                    onChange={(e) => setFormEmail(e.target.value)}
                    placeholder={t.kontak.placeholderEmail}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 text-stone-900 placeholder:text-stone-400 text-base sm:text-[15px] focus:outline-none focus:ring-2 focus:ring-orange-600 min-h-[44px]"
                  />
                </div>

                <div>
                  <label htmlFor="kontak-pesan" className="block text-sm font-semibold text-stone-700 mb-1.5">
                    {isEn ? 'Question or Issue' : 'Pertanyaan atau Kendala'}
                  </label>
                  <textarea
                    id="kontak-pesan"
                    rows={4}
                    required
                    value={formPesan}
                    onChange={(e) => setFormPesan(e.target.value)}
                    placeholder={t.kontak.placeholderPesan}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 text-stone-900 placeholder:text-stone-400 text-base sm:text-[15px] focus:outline-none focus:ring-2 focus:ring-orange-600"
                  />
                </div>

                <button
                  type="submit"
                  className="w-full py-3 bg-orange-700 text-white font-bold text-sm rounded-xl hover:bg-orange-800 transition-colors min-h-[48px] inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Send className="w-4 h-4" />
                  <span>{t.kontak.tombolKirim}</span>
                </button>
              </form>
            </div>

            <div className="lg:col-span-5 space-y-4">
              <div className="p-6 rounded-2xl bg-white border border-[#E5DDD5] space-y-2.5">
                <div className="flex items-center gap-2 font-bold text-sm text-stone-900">
                  <Mail className="w-4 h-4 text-orange-700" />
                  <span>{isEn ? 'MeIntervUAI Technical Support' : 'Dukungan Teknis MeIntervUAI'}</span>
                </div>
                <p className="text-sm text-stone-600 leading-relaxed">{t.kontak.slaResponse}</p>
                <p className="text-sm font-semibold text-orange-800 pt-1">
                  Email: <span className="underline">support@meintervu.ai</span>
                </p>
              </div>

              <div className="p-6 rounded-2xl bg-white border border-[#E5DDD5] space-y-2.5">
                <div className="flex items-center gap-2 font-bold text-sm text-stone-900">
                  <HelpCircle className="w-4 h-4 text-orange-700" />
                  <span>{isEn ? 'Scheduled Support Queue' : 'Prioritas Penanganan Permintaan'}</span>
                </div>
                <p className="text-sm text-stone-600 leading-relaxed">
                  {isEn
                    ? 'Questions regarding interview calibration, CV ATS templates, and account access are handled in order by our team.'
                    : 'Pertanyaan seputar simulasi wawancara, template CV ATS, dan akses akun diproses secara terjadwal oleh tim kami.'}
                </p>
              </div>
            </div>
          </div>
          </BagianReveal>
          </div>
        </section>
      </main>

      {/* 7. FOOTER HITAM ARANG HANGAT (#1C1917) */}
      <footer className="bg-[#1C1917] text-stone-200 border-t border-stone-800 py-10 px-4 sm:px-6 lg:px-8">
        <div className="max-w-[1440px] w-full mx-auto space-y-8">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-8">
            <div className="md:col-span-5 space-y-3">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-orange-700 text-white flex items-center justify-center font-black text-sm">
                  MI
                </div>
                <span className="tracking-tight text-white font-extrabold text-base">
                  MeIntervU<span className="text-orange-400">AI</span>
                </span>
              </div>
              <p className="text-sm text-stone-400 leading-relaxed max-w-[46ch]">
                {t.footer.deskripsi}
              </p>
              <div className="flex items-center gap-3 text-xs font-semibold">
                <span className="inline-flex items-center gap-1.5 text-emerald-400">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>{t.footer.statusSistem}</span>
                </span>
                <span className="text-stone-600">·</span>
                <span className="text-stone-400">{t.footer.latency}</span>
              </div>
            </div>

            <div className="md:col-span-7 grid grid-cols-2 sm:grid-cols-3 gap-6">
              {tautanFooterBersih.map((kolom, idx) => (
                <div key={idx} className="space-y-2.5">
                  <h3 className="text-xs font-bold text-white uppercase tracking-wider">
                    {kolom.judul}
                  </h3>
                  <ul className="space-y-2 text-sm">
                    {kolom.tautan.map((taut, tIdx) => (
                      <li key={tIdx}>
                        <a
                          href={taut.href}
                          className="text-stone-400 hover:text-white transition-colors"
                        >
                          {taut.label}
                        </a>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>

          <div className="pt-6 border-t border-stone-800 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-stone-400">
            <p>{t.footer.hakCipta}</p>
            <a href="#atas" className="font-semibold text-stone-300 hover:text-white transition-colors">
              {isEn ? 'Back to Top' : 'Kembali ke Atas'}
            </a>
          </div>
        </div>
      </footer>
      </div>
    </div>
  );
};

export default CSMPublik;
