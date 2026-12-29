// Komponen Khusus Halaman Utama Publik Mobile (< 768px) - FE-06 & UX-16
// Dirancang khusus untuk ergonomi ibu jari & hemat scroll:
// 1. Header 1 baris bersih + Hero Kartu Terakota padat di lipatan pertama
// 2. Horizontal Snap Carousel (~18% peek) untuk 3 Mode Simulasi, CV ATS, & Lowongan
// 3. 1 Wadah Bertab Terpadu (Ulasan | FAQ | Bantuan)
// 4. Footer Hitam Arang Ringkas (#1C1917)

import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { GambarSkeleton } from '../../components/ui/GambarSkeleton';
import {
  AVATAR_BINA_SVG,
  ILUSTRASI_SIMULASI_TEKS,
  ILUSTRASI_SIMULASI_SUARA,
  ILUSTRASI_SIMULASI_VIDEO,
  ILUSTRASI_SIMULASI_CV_TERKUNCI,
  ILUSTRASI_SIMULASI_HISTORI_KOSONG,
} from '../../assets/ilustrasi';
import {
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  Globe,
  Mail,
  Plus,
  Send,
  Star,
} from 'lucide-react';
import { useBahasa } from '../../i18n';
import { UlasanPenggunaItem } from '../../i18n/types';

interface PropsCSMPublikMobile {
  daftarUlasan: UlasanPenggunaItem[];
  onKirimUlasan: (data: { nama: string; peran: string; rating: number; komentar: string }) => void;
  onKirimKontak: (data: { nama: string; email: string; pesan: string }) => void;
}

type TabMobile = 'ulasan' | 'faq' | 'bantuan';

export const CSMPublikMobile: React.FC<PropsCSMPublikMobile> = ({
  daftarUlasan,
  onKirimUlasan,
  onKirimKontak,
}) => {
  const { bahasa, setBahasa, t } = useBahasa();
  const isEn = bahasa === 'en';

  const [tabAktif, setTabAktif] = useState<TabMobile>('ulasan');
  const [faqTerbuka, setFaqTerbuka] = useState<number | null>(0);
  const [formUlasanBuka, setFormUlasanBuka] = useState(false);

  const [namaPengulas, setNamaPengulas] = useState('');
  const [peranPengulas, setPeranPengulas] = useState('');
  const [ratingPengulas, setRatingPengulas] = useState(5);
  const [komentarPengulas, setKomentarPengulas] = useState('');

  const [formNama, setFormNama] = useState('');
  const [formEmail, setFormEmail] = useState('');
  const [formPesan, setFormPesan] = useState('');

  const kartuCarousel = [
    {
      id: 'teks',
      label: isEn ? 'Text STAR · 10T' : 'Teks STAR · 10T',
      judul: isEn ? 'Interactive Text Interview' : 'Simulasi Teks Interaktif',
      desc: isEn
        ? 'Written STAR/CAR probing directly grounded in your CV.'
        : 'Dialog tertulis mendalam berbasis pengalaman di CV Anda.',
      gambar: ILUSTRASI_SIMULASI_TEKS,
    },
    {
      id: 'suara',
      label: isEn ? 'Natural Voice · 20T' : 'Suara Alami · 20T',
      judul: isEn ? 'Two-Way Voice with Bina' : 'Percakapan Suara Dua Arah',
      desc: isEn
        ? 'Speak naturally with Bina and review vocal clarity scores.'
        : 'Berbicara langsung bersama Bina disertai skor artikulasi vokal.',
      gambar: ILUSTRASI_SIMULASI_SUARA,
    },
    {
      id: 'video',
      label: isEn ? 'Video & Posture · 24T' : 'Video & Postur · 24T',
      judul: isEn ? 'Live Video & MediaPipe' : 'Video Tatap Muka & Postur',
      desc: isEn
        ? 'Real-time eye contact, posture, and gesture feedback in browser.'
        : 'Analisis kontak mata, postur bahu, dan gestur real-time privat.',
      gambar: ILUSTRASI_SIMULASI_VIDEO,
    },
    {
      id: 'cv',
      label: isEn ? '6 ATS Templates' : '6 Template ATS',
      judul: isEn ? 'ATS CV Builder & 1:1 PDF' : 'CV Builder ATS & PDF 1:1',
      desc: isEn
        ? 'Audit recruiter readability and export clean selectable vector PDF.'
        : 'Audit keterbacaan ATS dan ekspor PDF vektor identik pratinjau.',
      gambar: ILUSTRASI_SIMULASI_CV_TERKUNCI,
    },
    {
      id: 'lowongan',
      label: isEn ? 'Updated Twice Daily' : 'Update 2x Sehari',
      judul: isEn ? 'Curated Job Matching' : 'Rekomendasi Lowongan Cocok',
      desc: isEn
        ? 'Discover roles aligned with your CV skills and practice directly.'
        : 'Temukan lowongan sesuai keahlian CV dan langsung mulai latihan.',
      gambar: ILUSTRASI_SIMULASI_HISTORI_KOSONG,
    },
  ];

  const rataRataRating =
    daftarUlasan.length > 0
      ? (daftarUlasan.reduce((acc, cur) => acc + cur.rating, 0) / daftarUlasan.length).toFixed(1)
      : '5.0';

  const submitUlasan = (e: React.FormEvent) => {
    e.preventDefault();
    if (!namaPengulas.trim() || !komentarPengulas.trim()) return;
    onKirimUlasan({
      nama: namaPengulas.trim(),
      peran: peranPengulas.trim(),
      rating: ratingPengulas,
      komentar: komentarPengulas.trim(),
    });
    setNamaPengulas('');
    setPeranPengulas('');
    setKomentarPengulas('');
    setRatingPengulas(5);
    setFormUlasanBuka(false);
  };

  const submitKontak = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formEmail.trim() || !formPesan.trim()) return;
    onKirimKontak({
      nama: formNama.trim(),
      email: formEmail.trim(),
      pesan: formPesan.trim(),
    });
    setFormNama('');
    setFormEmail('');
    setFormPesan('');
  };

  return (
    <div className="md:hidden min-h-screen bg-[#F5F1EB] text-stone-900 font-sans flex flex-col">
      {/* 1. HEADER MOBILE 1 BARIS RAMPING */}
      <header className="sticky top-0 z-50 bg-white/95 backdrop-blur-xs border-b border-[#E5DDD5] px-4 h-14 flex items-center justify-between gap-2">
        <Link to="/" className="flex items-center gap-2 shrink-0">
          <div className="w-7 h-7 rounded-lg bg-orange-700 text-white flex items-center justify-center font-black text-xs">
            MI
          </div>
          <span className="tracking-tight text-stone-900 font-extrabold text-base">
            MeIntervU<span className="text-orange-700">AI</span>
          </span>
        </Link>

        <div className="flex items-center gap-2 shrink-0">
          <div className="inline-flex items-center p-0.5 bg-stone-100 rounded-lg border border-stone-200">
            <Globe className="w-3 h-3 text-stone-500 ml-1 mr-0.5" />
            <button
              type="button"
              onClick={() => setBahasa('id')}
              className={`px-2 py-1 text-xs font-bold rounded min-h-[28px] ${
                bahasa === 'id' ? 'bg-orange-700 text-white' : 'text-stone-600'
              }`}
            >
              ID
            </button>
            <button
              type="button"
              onClick={() => setBahasa('en')}
              className={`px-2 py-1 text-xs font-bold rounded min-h-[28px] ${
                bahasa === 'en' ? 'bg-orange-700 text-white' : 'text-stone-600'
              }`}
            >
              EN
            </button>
          </div>

          <Link
            to="/masuk"
            className="px-3 py-1.5 rounded-lg bg-orange-700 text-white text-xs font-bold min-h-[36px] inline-flex items-center whitespace-nowrap"
          >
            {t.nav.ctaMasuk}
          </Link>
        </div>
      </header>

      {/* 2. KONTEN PADAT HEMAT SCROLL */}
      <main className="flex-1 px-4 pt-4 pb-8 space-y-5">
        {/* HERO KARTU TERAKOTA PADAT (LIPATAN PERTAMA) */}
        <section className="rounded-2xl bg-gradient-to-br from-orange-700 via-[#b43a0c] to-orange-900 p-5 text-white shadow-sm space-y-4">
          <div className="flex items-center gap-2.5">
            <GambarSkeleton
              src={AVATAR_BINA_SVG}
              alt="Bina AI Interviewer"
              wrapperClassName="w-10 h-10 rounded-full border-2 border-white/40 bg-white shrink-0"
              skeletonClassName="rounded-full"
              className="w-full h-full object-cover"
            />
            <div className="min-w-0">
              <p className="text-xs font-bold text-orange-100">Bina · AI HR Interviewer</p>
              <p className="text-xs text-orange-200/95">
                {isEn ? 'Free 100 tokens daily (00:01 WIB)' : 'Gratis 100 token/hari (00:01 WIB)'}
              </p>
            </div>
          </div>

          <div className="space-y-1.5">
            <h1 className="text-[22px] font-extrabold tracking-tight leading-snug">
              {isEn
                ? 'Practice Job Interviews & Build ATS CVs in One Place'
                : 'Latihan Wawancara Kerja & Susun CV ATS dalam Satu Aplikasi'}
            </h1>
            <p className="text-sm text-orange-100 leading-relaxed">
              {isEn
                ? 'Test STAR/CAR answers across Text, Voice, and Video with instant 4-pillar scoring.'
                : 'Uji jawaban STAR/CAR lewat mode Teks, Suara, dan Video lengkap dengan skor 4 pilar.'}
            </p>
          </div>

          <Link
            to="/daftar"
            className="w-full py-3 px-4 rounded-xl bg-white text-orange-800 hover:bg-orange-50 font-extrabold text-sm min-h-[46px] inline-flex items-center justify-center gap-2 shadow-xs transition-colors"
          >
            <span>{isEn ? 'Start Free (100 Tokens/Day)' : 'Mulai Gratis (100 Token/Hari)'}</span>
            <ArrowRight className="w-4 h-4 shrink-0" />
          </Link>

          <div className="grid grid-cols-3 gap-2 pt-1 border-t border-white/15 text-center">
            <div>
              <p className="text-xs font-bold text-white">{isEn ? 'Text' : 'Teks'}</p>
              <p className="text-xs font-mono text-orange-200">10T</p>
            </div>
            <div className="border-x border-white/15">
              <p className="text-xs font-bold text-white">{isEn ? 'Voice' : 'Suara'}</p>
              <p className="text-xs font-mono text-orange-200">20T</p>
            </div>
            <div>
              <p className="text-xs font-bold text-white">Video</p>
              <p className="text-xs font-mono text-orange-200">24T</p>
            </div>
          </div>
        </section>

        {/* HORIZONTAL SNAP CAROUSEL (PEEK ~18% ANTI SCROLL PANJANG) */}
        <section className="space-y-2.5">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-extrabold text-stone-900 tracking-tight">
              {isEn ? 'Explore Studio Modules' : 'Jelajahi Fitur Studio'}
            </h2>
            <span className="text-xs font-semibold text-stone-500">
              {isEn ? 'Swipe ->' : 'Geser ->'}
            </span>
          </div>

          <div className="flex gap-3 overflow-x-auto snap-x snap-mandatory no-scrollbar -mx-4 px-4 pb-1">
            {kartuCarousel.map((item) => (
              <div
                key={item.id}
                className="w-[82%] shrink-0 snap-start bg-white rounded-2xl border border-[#E5DDD5] p-4 shadow-2xs flex flex-col justify-between gap-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-orange-700 font-mono">{item.label}</span>
                  <Link
                    to="/daftar"
                    className="text-xs font-bold text-stone-700 hover:text-orange-700 inline-flex items-center gap-1"
                  >
                    <span>{isEn ? 'Try' : 'Coba'}</span>
                    <ArrowRight className="w-3 h-3" />
                  </Link>
                </div>

                <GambarSkeleton
                  src={item.gambar}
                  alt={item.judul}
                  wrapperClassName="w-full h-28 bg-white"
                  skeletonClassName="rounded-xl"
                  className="w-full h-full object-contain"
                />

                <div className="space-y-1">
                  <h3 className="text-sm font-extrabold text-stone-900 leading-snug">{item.judul}</h3>
                  <p className="text-xs text-stone-600 leading-relaxed">{item.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* 1 WADAH BERTAB TERPADU: ULASAN | FAQ | BANTUAN */}
        <section className="bg-white rounded-2xl border border-[#E5DDD5] shadow-2xs overflow-hidden">
          <div className="grid grid-cols-3 border-b border-stone-200">
            {[
              { id: 'ulasan' as TabMobile, label: isEn ? 'Reviews' : 'Ulasan' },
              { id: 'faq' as TabMobile, label: 'FAQ' },
              { id: 'bantuan' as TabMobile, label: isEn ? 'Support' : 'Bantuan' },
            ].map((tab) => {
              const aktif = tabAktif === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setTabAktif(tab.id)}
                  className={`py-3 text-sm font-bold min-h-[44px] border-b-2 transition-colors ${
                    aktif
                      ? 'text-orange-800 border-orange-700'
                      : 'text-stone-600 border-transparent'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div className="p-4">
            {tabAktif === 'ulasan' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <Star className="w-4 h-4 fill-amber-400 text-amber-500" />
                    <span className="text-base font-black font-mono text-stone-900">{rataRataRating}</span>
                    <span className="text-xs text-stone-500">
                      ({daftarUlasan.length} {t.ulasan.totalUlasanLabel})
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setFormUlasanBuka(!formUlasanBuka)}
                    className="inline-flex items-center gap-1 text-xs font-bold text-orange-700 min-h-[36px] px-2"
                  >
                    <Plus className={`w-3.5 h-3.5 transition-transform ${formUlasanBuka ? 'rotate-45' : ''}`} />
                    <span>{formUlasanBuka ? t.ulasan.tutupFormUlasan : t.ulasan.tombolTulisUlasan}</span>
                  </button>
                </div>

                {formUlasanBuka && (
                  <form onSubmit={submitUlasan} className="space-y-3 pb-3 border-b border-stone-200">
                    <input
                      type="text"
                      required
                      value={namaPengulas}
                      onChange={(e) => setNamaPengulas(e.target.value)}
                      placeholder={t.ulasan.form.placeholderNama}
                      className="w-full px-3 py-2.5 rounded-xl border border-stone-300 text-base text-stone-900 min-h-[44px]"
                    />
                    <input
                      type="text"
                      value={peranPengulas}
                      onChange={(e) => setPeranPengulas(e.target.value)}
                      placeholder={t.ulasan.form.placeholderPeran}
                      className="w-full px-3 py-2.5 rounded-xl border border-stone-300 text-base text-stone-900 min-h-[44px]"
                    />
                    <div className="flex items-center gap-1">
                      {[1, 2, 3, 4, 5].map((b) => (
                        <button
                          key={b}
                          type="button"
                          onClick={() => setRatingPengulas(b)}
                          className="p-1.5 min-h-[40px] min-w-[40px] flex items-center justify-center"
                          aria-label={`${b} Bintang`}
                        >
                          <Star
                            className={`w-5 h-5 ${
                              b <= ratingPengulas ? 'fill-amber-400 text-amber-500' : 'text-stone-300'
                            }`}
                          />
                        </button>
                      ))}
                    </div>
                    <textarea
                      rows={2}
                      required
                      value={komentarPengulas}
                      onChange={(e) => setKomentarPengulas(e.target.value)}
                      placeholder={t.ulasan.form.placeholderKomentar}
                      className="w-full px-3 py-2.5 rounded-xl border border-stone-300 text-base text-stone-900"
                    />
                    <button
                      type="submit"
                      className="w-full py-2.5 rounded-xl bg-orange-700 text-white font-bold text-sm min-h-[44px]"
                    >
                      {t.ulasan.form.tombolKirim}
                    </button>
                  </form>
                )}

                <div className="relative overflow-hidden marquee-kontainer -mx-1 px-1">
                  <div className="animate-marquee-ulasan gap-3">
                    {[...daftarUlasan, ...daftarUlasan].map((rev, idx) => (
                      <div
                        key={`m-${rev.id}-${idx}`}
                        aria-hidden={idx >= daftarUlasan.length}
                        className="w-[240px] shrink-0 rounded-xl border border-stone-200 p-3.5 bg-white space-y-2"
                      >
                        <div className="flex gap-0.5">
                          {[1, 2, 3, 4, 5].map((s) => (
                            <Star
                              key={s}
                              className={`w-3.5 h-3.5 ${
                                s <= rev.rating ? 'fill-amber-400 text-amber-500' : 'text-stone-300'
                              }`}
                            />
                          ))}
                        </div>
                        <p className="text-xs text-stone-700 leading-relaxed line-clamp-3">
                          &ldquo;{rev.komentar}&rdquo;
                        </p>
                        <p className="text-xs font-bold text-stone-900 truncate">{rev.nama}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {tabAktif === 'faq' && (
              <div className="divide-y divide-stone-200">
                {t.faq.daftarFaq.map((item, idx) => {
                  const buka = faqTerbuka === idx;
                  return (
                    <div key={idx} className="py-2.5 first:pt-0 last:pb-0">
                      <button
                        type="button"
                        onClick={() => setFaqTerbuka(buka ? null : idx)}
                        className="w-full flex items-center justify-between gap-3 text-left min-h-[44px]"
                        aria-expanded={buka}
                      >
                        <span className="text-sm font-bold text-stone-900 leading-snug">{item.tanya}</span>
                        <ChevronDown
                          className={`w-4 h-4 text-stone-500 shrink-0 transition-transform ${
                            buka ? 'rotate-180' : ''
                          }`}
                        />
                      </button>
                      {buka && (
                        <p className="text-xs text-stone-600 leading-relaxed pt-1 pb-2">{item.jawab}</p>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {tabAktif === 'bantuan' && (
              <form onSubmit={submitKontak} className="space-y-3">
                <input
                  type="text"
                  required
                  value={formNama}
                  onChange={(e) => setFormNama(e.target.value)}
                  placeholder={t.kontak.placeholderNama}
                  className="w-full px-3 py-2.5 rounded-xl border border-stone-300 text-base text-stone-900 min-h-[44px]"
                />
                <input
                  type="email"
                  required
                  value={formEmail}
                  onChange={(e) => setFormEmail(e.target.value)}
                  placeholder={t.kontak.placeholderEmail}
                  className="w-full px-3 py-2.5 rounded-xl border border-stone-300 text-base text-stone-900 min-h-[44px]"
                />
                <textarea
                  rows={3}
                  required
                  value={formPesan}
                  onChange={(e) => setFormPesan(e.target.value)}
                  placeholder={t.kontak.placeholderPesan}
                  className="w-full px-3 py-2.5 rounded-xl border border-stone-300 text-base text-stone-900"
                />
                <button
                  type="submit"
                  className="w-full py-2.5 rounded-xl bg-orange-700 text-white font-bold text-sm min-h-[44px] inline-flex items-center justify-center gap-2"
                >
                  <Send className="w-4 h-4" />
                  <span>{t.kontak.tombolKirim}</span>
                </button>
                <div className="flex items-center gap-2 pt-1 text-xs text-stone-600">
                  <Mail className="w-3.5 h-3.5 text-orange-700 shrink-0" />
                  <span>support@meintervu.ai</span>
                </div>
              </form>
            )}
          </div>
        </section>
      </main>

      {/* 3. FOOTER HITAM RINGKAS 1 BLOK */}
      <footer className="bg-[#1C1917] text-stone-300 border-t border-stone-800 px-4 py-6 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-orange-700 text-white flex items-center justify-center font-black text-xs">
              MI
            </div>
            <span className="font-extrabold text-sm text-white">
              MeIntervU<span className="text-orange-400">AI</span>
            </span>
          </div>
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-400">
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>{t.footer.statusSistem}</span>
          </span>
        </div>
        <p className="text-xs text-stone-400 leading-relaxed">{t.footer.hakCipta}</p>
      </footer>
    </div>
  );
};
