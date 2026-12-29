// LowonganKerja.tsx - Halaman Agregator Rekomendasi Lowongan Kerja (JobStreet, Glints, LinkedIn)
// Modular SaaS Design: Palette #FAF8F5, Border #E5E7EB, Aksen Oranye #EA580C
// Multi-Device Responsive (320px - 1920px+), Skeleton Loading (FE-07 / UX-17), NotifikasiToast (FE-02 / UX-16), Anti-Slop (No pulsing dots, no em-dash).

import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { GambarSkeleton } from '../../components/ui/GambarSkeleton';
import { ModalDetailLowongan, formatGajiDwibahasa, formatTanggalLowonganDwibahasa } from './komponen/ModalDetailLowongan';
import { KUNCI_KONTEKS_LOWONGAN_SIMULASI } from '../simulasi/komponen/types';
import { 
  Search, 
  MapPin, 
  Briefcase, 
  Bookmark, 
  BookmarkCheck, 
  FileText, 
  Building2,
  CheckCircle2,
  TrendingUp,
  ChevronLeft,
  ChevronRight,
  SlidersHorizontal,
  Check,
  X
} from 'lucide-react';
import { Kartu } from '../../components/ui/Kartu';
import { NotifikasiToast } from '../../components/ui/NotifikasiToast';
import { api } from '../../services/api';
import { useBahasa } from '../../i18n';

export interface LowonganItem {
  id: string;
  judul: string;
  perusahaan: string;
  lokasi: string;
  tipe_kerja: 'Remote' | 'Hybrid' | 'Onsite';
  sumber: string;
  logo_perusahaan?: string;
  gaji_tampil?: string;
  url_asli: string;
  kategori: string;
  kata_kunci: string[];
  deskripsi_singkat: string;
  pengalaman_min_tahun: number;
  pendidikan_min: string;
  tanggal_tayang: string;
  skor_kecocokan?: number;
  alasan_rekomendasi?: string;
}

export const LowonganKerja: React.FC<{ pengguna: any }> = ({ pengguna }) => {
  const { t, bahasa } = useBahasa();
  const isEn = bahasa === 'en';
  const navigate = useNavigate();
  const [lokerTerpilih, setLokerTerpilih] = useState<LowonganItem | null>(null);
  const PENGGUNA_ID = pengguna?.pengguna_id || 'guest';
  const CACHE_KEY = `intervu_lowongan_cache_${PENGGUNA_ID}`;
  const BOOKMARK_KEY = `intervu_lowongan_bookmarks_${PENGGUNA_ID}`;

  // State Utama
  const [hanyaBookmark, setHanyaBookmark] = useState(false);
  const [daftarLowongan, setDaftarLowongan] = useState<LowonganItem[]>(() => {
    try {
      const c = localStorage.getItem(CACHE_KEY);
      if (c) return JSON.parse(c);
    } catch {}
    return [];
  });
  const [rekomendasiCv, setRekomendasiCv] = useState<LowonganItem[]>([]);
  const [rekomendasiSimulasi, setRekomendasiSimulasi] = useState<LowonganItem[]>([]);
  const [bookmarkIds, setBookmarkIds] = useState<string[]>(() => {
    try {
      const b = localStorage.getItem(BOOKMARK_KEY);
      if (b) return JSON.parse(b);
    } catch {}
    return [];
  });

  const [kataKunci, setKataKunci] = useState('');
  const [filterSumber, setFilterSumber] = useState('semua');
  const [filterTipeKerja, setFilterTipeKerja] = useState('semua');
  const [menuTipeTerbuka, setMenuTipeTerbuka] = useState(false);
  const tipeMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const tanganiKlikLuar = (e: MouseEvent) => {
      if (tipeMenuRef.current && !tipeMenuRef.current.contains(e.target as Node)) {
        setMenuTipeTerbuka(false);
      }
    };
    document.addEventListener('mousedown', tanganiKlikLuar);
    return () => document.removeEventListener('mousedown', tanganiKlikLuar);
  }, []);
  const [halamanAktif, setHalamanAktif] = useState(1);
  const [itemPerHalaman, setItemPerHalaman] = useState<number>(25);
  const [sedangMemuat, setSedangMemuat] = useState(() => daftarLowongan.length === 0);
  const [notif, setNotif] = useState<{ teks: string; tipe: 'sukses' | 'gagal' | 'info' } | null>(null);

  // 1. Fetch Lowongan Utama & Rekomendasi dari Katalog Terjadwal (Stale-While-Revalidate: FE-07 / UX-17)
  const muatDataLowongan = async (tampilkanSkeleton: boolean = false) => {
    if (tampilkanSkeleton) setSedangMemuat(true);
    try {
      const [resKatalog, resRekom, resBm] = await Promise.all([
        api.cariLowongan(),
        PENGGUNA_ID !== 'guest' ? api.ambilRekomendasiLowongan(PENGGUNA_ID) : Promise.resolve(null),
        PENGGUNA_ID !== 'guest' ? api.ambilBookmarkLowongan(PENGGUNA_ID) : Promise.resolve(null),
      ]);

      if (resKatalog.status === 'sukses' && Array.isArray(resKatalog.data)) {
        setDaftarLowongan(resKatalog.data);
        localStorage.setItem(CACHE_KEY, JSON.stringify(resKatalog.data));
      }

      if (resRekom && resRekom.status === 'sukses') {
        if (Array.isArray(resRekom.rekomendasi_cv)) setRekomendasiCv(resRekom.rekomendasi_cv);
        if (Array.isArray(resRekom.rekomendasi_simulasi)) setRekomendasiSimulasi(resRekom.rekomendasi_simulasi);
      }

      if (resBm && resBm.status === 'sukses' && Array.isArray(resBm.bookmark_ids)) {
        setBookmarkIds(resBm.bookmark_ids);
        localStorage.setItem(BOOKMARK_KEY, JSON.stringify(resBm.bookmark_ids));
      }
    } catch (err: any) {
      console.warn('Gagal sinkronisasi lowongan dari API:', err);
    } finally {
      setSedangMemuat(false);
    }
  };

  useEffect(() => {
    muatDataLowongan(daftarLowongan.length === 0);
  }, [PENGGUNA_ID]);

  // Toggle Bookmark
  const tanganiToggleBookmark = async (loker: LowonganItem) => {
    const id = loker.id;
    const isBookmarked = bookmarkIds.includes(id);
    const updatedIds = isBookmarked
      ? bookmarkIds.filter((b) => b !== id)
      : [id, ...bookmarkIds];

    setBookmarkIds(updatedIds);
    localStorage.setItem(BOOKMARK_KEY, JSON.stringify(updatedIds));

    setNotif({
      teks: isBookmarked ? 'Lowongan dihapus dari daftar simpanan.' : 'Lowongan berhasil disimpan ke bookmark.',
      tipe: 'sukses',
    });

    if (PENGGUNA_ID !== 'guest') {
      try {
        await api.toggleBookmarkLowongan(PENGGUNA_ID, id, loker);
      } catch (err) {
        console.warn('Sinkronisasi bookmark gagal:', err);
      }
    }
  };

  const cvJobIds = useMemo(() => new Set(rekomendasiCv.map((j) => j.id)), [rekomendasiCv]);
  const simJobIds = useMemo(() => new Set(rekomendasiSimulasi.map((j) => j.id)), [rekomendasiSimulasi]);

  // Komputasi Daftar Lowongan Terfilter
  const daftarTampil = useMemo(() => {
    let list: LowonganItem[] = daftarLowongan;

    if (hanyaBookmark) {
      list = list.filter((item) => bookmarkIds.includes(item.id));
    }

    // Filter Kata Kunci
    if (kataKunci.trim()) {
      const kw = kataKunci.toLowerCase();
      list = list.filter(
        (item) =>
          item.judul.toLowerCase().includes(kw) ||
          item.perusahaan.toLowerCase().includes(kw) ||
          item.kategori.toLowerCase().includes(kw) ||
          item.kata_kunci.some((k) => k.toLowerCase().includes(kw))
      );
    }

    // Filter Sumber
    if (filterSumber !== 'semua') {
      list = list.filter((item) => item.sumber.toLowerCase() === filterSumber.toLowerCase());
    }

    // Filter Tipe Kerja
    if (filterTipeKerja !== 'semua') {
      list = list.filter((item) => item.tipe_kerja.toLowerCase() === filterTipeKerja.toLowerCase());
    }

    return list;
  }, [hanyaBookmark, daftarLowongan, bookmarkIds, kataKunci, filterSumber, filterTipeKerja]);

  // Reset ke halaman 1 setiap kali filter, kata kunci, atau jumlah per halaman berubah
  useEffect(() => {
    setHalamanAktif(1);
  }, [hanyaBookmark, kataKunci, filterSumber, filterTipeKerja, itemPerHalaman]);

  // Perhitungan Pagination
  const totalHalaman = Math.max(1, Math.ceil(daftarTampil.length / itemPerHalaman));
  const indeksAwal = (halamanAktif - 1) * itemPerHalaman;
  const daftarTampilHalaman = useMemo(() => {
    return daftarTampil.slice(indeksAwal, indeksAwal + itemPerHalaman);
  }, [daftarTampil, indeksAwal, itemPerHalaman]);

  return (
    <div className="mx-auto font-sans safe-padding-x max-w-[1440px] w-full px-4 sm:px-6 lg:px-8 pt-4 sm:pt-6 space-y-6 pb-28 md:pb-10">
      {/* Notifikasi Toast Mengambang Standar (FE-02 / UX-16) */}
      {notif && (
        <NotifikasiToast
          pesan={notif.teks}
          tipe={notif.tipe}
          onTutup={() => setNotif(null)}
        />
      )}

      {/* Baris Kontrol: Search Bar, Filter Tipe Kerja, Filter Bookmark & Portal */}
      <div className="space-y-4">
        {/* Input Pencarian + Tombol Tipe Kerja + Tombol Bookmark & Portal Sumber */}
        <div className="space-y-2.5">
          <div className="flex items-center gap-2">
            <div className="relative flex-1 min-w-0">
              <Search className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={kataKunci}
                onChange={(e) => setKataKunci(e.target.value)}
                placeholder={t.lowongan.pencarianPlaceholder}
                className="w-full pl-10 pr-10 py-2.5 rounded-xl border border-stone-300 text-base sm:text-[15px] text-stone-900 bg-white placeholder-stone-400 focus:outline-none focus:ring-2 focus:ring-orange-600 min-h-[44px] transition-all"
              />
              {kataKunci && (
                <button
                  type="button"
                  onClick={() => setKataKunci('')}
                  aria-label="Batal mencari"
                  title="Batal mencari"
                  className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-lg flex items-center justify-center text-stone-400 hover:text-stone-700 hover:bg-stone-100 transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            {/* Tipe Kerja (Tombol Ikon + Popover Ringkas di Sebelah Form Search) */}
            <div className="relative shrink-0" ref={tipeMenuRef}>
              <button
                type="button"
                onClick={() => setMenuTipeTerbuka((prev) => !prev)}
                aria-label={t.lowongan.filterTipeKerja}
                aria-expanded={menuTipeTerbuka}
                title={t.lowongan.filterTipeKerja}
                className={`w-[44px] h-[44px] rounded-xl border flex items-center justify-center transition-colors cursor-pointer bg-white ${
                  filterTipeKerja !== 'semua' || menuTipeTerbuka
                    ? 'border-orange-600 text-orange-700'
                    : 'border-stone-300 text-stone-600 hover:border-stone-400 hover:text-stone-900'
                }`}
              >
                <SlidersHorizontal className="w-4 h-4" />
              </button>

              {menuTipeTerbuka && (
                <div className="absolute right-0 mt-2 w-48 rounded-xl bg-white border border-stone-200 shadow-lg py-1.5 z-30">
                  <div className="px-3 py-1 text-xs font-bold text-stone-400 uppercase tracking-wider">
                    {t.lowongan.filterTipeKerja}
                  </div>
                  {[
                    { id: 'semua', label: t.lowongan.filterSemua },
                    { id: 'remote', label: t.lowongan.tipeRemote },
                    { id: 'hybrid', label: t.lowongan.tipeHybrid },
                    { id: 'onsite', label: t.lowongan.tipeOnsite },
                  ].map((tipe) => {
                    const aktif = filterTipeKerja === tipe.id;
                    return (
                      <button
                        key={tipe.id}
                        type="button"
                        onClick={() => {
                          setFilterTipeKerja(tipe.id);
                          setMenuTipeTerbuka(false);
                        }}
                        className={`w-full px-3 py-2 text-left text-sm flex items-center justify-between hover:bg-stone-50 transition-colors cursor-pointer ${
                          aktif ? 'text-orange-700 font-bold' : 'text-stone-700 font-medium'
                        }`}
                      >
                        <span>{tipe.label}</span>
                        {aktif && <Check className="w-3.5 h-3.5 text-orange-600 shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Tombol Filter Bookmark di Samping Tipe Kerja */}
            <button
              type="button"
              onClick={() => setHanyaBookmark((prev) => !prev)}
              aria-label={t.lowongan.filterBookmark}
              aria-pressed={hanyaBookmark}
              title={`${t.lowongan.filterBookmark} (${bookmarkIds.length})`}
              className={`w-[44px] h-[44px] rounded-xl border flex items-center justify-center transition-colors cursor-pointer bg-white shrink-0 ${
                hanyaBookmark
                  ? 'border-orange-600 text-orange-700'
                  : 'border-stone-300 text-stone-600 hover:border-stone-400 hover:text-stone-900'
              }`}
            >
              {hanyaBookmark ? (
                <BookmarkCheck className="w-4 h-4 fill-orange-600 text-orange-700" />
              ) : (
                <Bookmark className="w-4 h-4" />
              )}
            </button>
          </div>

          {/* Portal Sumber (Dijabarkan) */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            {[
              { id: 'semua', label: t.lowongan.filterSumber },
              { id: 'linkedin', label: 'LinkedIn' },
              { id: 'indeed', label: 'Indeed' },
              { id: 'kalibrr', label: 'Kalibrr' },
              { id: 'glassdoor', label: 'Glassdoor' },
              { id: 'remotive', label: 'Remotive' },
              { id: 'remoteok', label: 'RemoteOK' },
              { id: 'himalayas', label: 'Himalayas' },
              { id: 'arbeitnow', label: 'Arbeitnow' },
            ].map((portal) => {
              const aktif = filterSumber === portal.id;
              return (
                <button
                  key={portal.id}
                  type="button"
                  onClick={() => setFilterSumber(portal.id)}
                  className={`px-3.5 py-1.5 rounded-full text-xs sm:text-sm font-semibold border transition-colors min-h-[38px] shrink-0 cursor-pointer ${
                    aktif
                      ? 'bg-stone-900 text-white border-stone-900'
                      : 'bg-white text-stone-700 border-stone-300 hover:border-stone-400'
                  }`}
                >
                  {portal.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* DAFTAR KARTU LOWONGAN ATAU SKELETON */}
      {sedangMemuat ? (
        /* Skeleton Shimmer Loading Bento Grid (FE-07 / UX-17) */
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-4 animate-pulse">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="p-4 rounded-2xl bg-white border border-stone-200 space-y-3 flex flex-col justify-between h-[230px]">
              <div className="space-y-2.5">
                <div className="flex items-center gap-2.5">
                  <div className="w-10 h-10 bg-stone-200 rounded-xl shrink-0" />
                  <div className="space-y-1.5 flex-1 min-w-0">
                    <div className="h-3.5 bg-stone-200 rounded w-3/4" />
                    <div className="h-3 bg-stone-100 rounded w-1/2" />
                  </div>
                </div>
                <div className="h-10 bg-stone-50 rounded-lg w-full" />
              </div>
              <div className="h-9 bg-stone-100 rounded-xl w-full" />
            </div>
          ))}
        </div>
      ) : daftarTampil.length === 0 ? (
        /* Empty State */
        <Kartu className="p-10 sm:p-14 text-center bg-white border border-stone-200/90 rounded-3xl space-y-4 shadow-xs">
          <div className="w-16 h-16 rounded-2xl bg-white border border-stone-200 text-stone-700 flex items-center justify-center mx-auto shadow-xs">
            <Briefcase className="w-7 h-7" />
          </div>
          <div className="space-y-1.5 max-w-md mx-auto">
            <h3 className="text-base sm:text-lg font-bold text-stone-900 tracking-tight">
              {t.lowongan.lokerKosongJudul}
            </h3>
            <p className="text-xs sm:text-sm text-stone-500 leading-relaxed">
              {t.lowongan.lokerKosongDesc}
            </p>
          </div>
          <div className="pt-2">
            <button
              type="button"
              onClick={() => {
                setKataKunci('');
                setFilterSumber('semua');
                setFilterTipeKerja('semua');
                setHanyaBookmark(false);
              }}
              className="px-5 py-2.5 rounded-xl bg-white hover:bg-stone-50 border border-stone-300 text-stone-800 text-sm font-bold transition-all min-h-[44px] cursor-pointer"
            >
              Reset Filter Pencarian
            </button>
          </div>
        </Kartu>
      ) : (
        /* Bento Grid Card Lowongan Kerja (Kompak, Dense & Memuat Banyak seperti E-Commerce / Shopee) */
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-4 animate-fadeIn">
            {daftarTampilHalaman.map((loker) => {
              const isBookmarked = bookmarkIds.includes(loker.id);
              const gajiTampil = formatGajiDwibahasa(loker.gaji_tampil, isEn);
              return (
                <div
                  key={loker.id}
                  onClick={() => setLokerTerpilih(loker)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setLokerTerpilih(loker);
                    }
                  }}
                  className="p-4 rounded-2xl bg-white border border-[#E5DDD5] hover:border-orange-700/60 shadow-2xs hover:shadow-md transition-all flex flex-col justify-between h-full group cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-700"
                >
                  {/* Bagian Atas: Badges, Logo, Judul & Perusahaan */}
                  <div className="space-y-3">
                    {/* Top Bar Card: Sumber, Tipe Kerja & Tombol Bookmark */}
                    <div className="flex items-center justify-between gap-1.5">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-xs font-bold uppercase tracking-wider text-stone-700">
                          {loker.sumber}
                        </span>
                        <span className="text-stone-300 text-xs" aria-hidden="true">·</span>
                        <span className="text-xs font-semibold text-stone-500">
                          {loker.tipe_kerja}
                        </span>
                        {cvJobIds.has(loker.id) && (
                          <span
                            title={isEn ? 'Matches your CV' : 'Sesuai CV Anda'}
                            className="inline-flex items-center gap-0.5 text-xs font-bold text-orange-700 ml-1"
                          >
                            <FileText className="w-3.5 h-3.5 shrink-0" />
                            <span>CV</span>
                          </span>
                        )}
                        {simJobIds.has(loker.id) && (
                          <span
                            title={isEn ? 'Matches your simulation' : 'Sesuai Hasil Simulasi'}
                            className="inline-flex items-center gap-0.5 text-xs font-bold text-orange-700 ml-1"
                          >
                            <TrendingUp className="w-3.5 h-3.5 shrink-0" />
                            <span>{isEn ? 'Sim' : 'Simulasi'}</span>
                          </span>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          tanganiToggleBookmark(loker);
                        }}
                        className={`p-1.5 rounded-lg border transition-all cursor-pointer min-h-[36px] min-w-[36px] flex items-center justify-center shrink-0 ${
                          isBookmarked
                            ? 'bg-white border-orange-700 text-orange-700'
                            : 'bg-white hover:bg-stone-50 border-stone-200/80 text-stone-400 hover:text-stone-700'
                        }`}
                        title={isBookmarked ? (isEn ? 'Remove bookmark' : 'Hapus bookmark') : (isEn ? 'Save job' : 'Simpan lowongan')}
                      >
                        {isBookmarked ? (
                          <BookmarkCheck className="w-3.5 h-3.5 text-orange-700" />
                        ) : (
                          <Bookmark className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>

                    {/* Header Job: Logo + Judul Utuh (Bebas Elipsis ...) */}
                    <div className="flex items-start gap-2.5 pt-0.5">
                      {loker.logo_perusahaan ? (
                        <GambarSkeleton
                          src={loker.logo_perusahaan}
                          alt={loker.perusahaan}
                          referrerPolicy="no-referrer"
                          loading="lazy"
                          wrapperClassName="w-10 h-10 rounded-xl border border-stone-200 shrink-0 bg-white"
                          skeletonClassName="rounded-xl"
                          className="w-full h-full object-cover"
                          fallback={
                            <div className="w-10 h-10 rounded-xl bg-white border border-stone-200 text-stone-600 flex items-center justify-center shrink-0">
                              <Building2 className="w-5 h-5" />
                            </div>
                          }
                        />
                      ) : (
                        <div className="w-10 h-10 rounded-xl bg-white border border-stone-200 text-stone-600 flex items-center justify-center shrink-0">
                          <Building2 className="w-5 h-5" />
                        </div>
                      )}

                      <div className="min-w-0 flex-1">
                        <h3 className="text-sm sm:text-[15px] font-bold text-stone-900 tracking-tight leading-snug group-hover:text-orange-700 transition-colors break-words">
                          {loker.judul}
                        </h3>
                        <p className="text-xs sm:text-sm font-semibold text-stone-600 mt-0.5 break-words">
                          {loker.perusahaan}
                        </p>
                      </div>
                    </div>

                    {/* Metadata Lokasi & Gaji (Utuh tanpa elipsis, dwibahasa) */}
                    <div className="space-y-1.5 pt-2 border-t border-stone-100 text-xs sm:text-sm">
                      <div className="flex items-start gap-1.5 text-stone-500">
                        <MapPin className="w-3.5 h-3.5 text-stone-400 shrink-0 mt-0.5" />
                        <span className="leading-snug">{loker.lokasi}</span>
                      </div>

                      {gajiTampil && (
                        <p className="font-bold text-stone-800 leading-snug">
                          {gajiTampil}
                        </p>
                      )}
                    </div>

                    {/* Skor Kecocokan AI jika ada */}
                    {loker.skor_kecocokan && (
                      <div className="flex items-start gap-1.5 text-xs text-orange-700 font-semibold leading-snug">
                        <CheckCircle2 className="w-3.5 h-3.5 text-orange-700 shrink-0 mt-0.5" />
                        <span>
                          {isEn ? 'Match' : 'Cocok'} {loker.skor_kecocokan}%: {loker.alasan_rekomendasi}
                        </span>
                      </div>
                    )}

                    {/* Tag Keahlian Ringkas */}
                    <div className="flex items-center gap-x-2.5 gap-y-1 flex-wrap pt-0.5">
                      {loker.kata_kunci.slice(0, 3).map((tag, idx) => (
                        <span
                          key={idx}
                          className="text-xs font-medium text-stone-500"
                        >
                          #{tag}
                        </span>
                      ))}
                    </div>
                  </div>

                  {/* Bagian Bawah Card: Waktu Tayang & Tombol Lihat Detail */}
                  <div className="pt-3 border-t border-stone-100 flex items-center justify-between gap-2 mt-4">
                    <span className="text-xs text-stone-400">
                      {formatTanggalLowonganDwibahasa(loker.tanggal_tayang, isEn)}
                    </span>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setLokerTerpilih(loker);
                      }}
                      className="inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-orange-700 hover:bg-orange-800 text-white font-bold text-xs sm:text-sm transition-all min-h-[38px] shadow-2xs cursor-pointer shrink-0"
                    >
                      <span>{t.lowongan.lihatDetail}</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Modal / Bottom Sheet Detail Lowongan (Opsi B) */}
          <ModalDetailLowongan
            loker={lokerTerpilih}
            isBookmarked={Boolean(lokerTerpilih && bookmarkIds.includes(lokerTerpilih.id))}
            cocokCv={Boolean(lokerTerpilih && cvJobIds.has(lokerTerpilih.id))}
            cocokSimulasi={Boolean(lokerTerpilih && simJobIds.has(lokerTerpilih.id))}
            onTutup={() => setLokerTerpilih(null)}
            onToggleBookmark={tanganiToggleBookmark}
            onLatihWawancara={(konteks) => {
              try {
                sessionStorage.setItem(KUNCI_KONTEKS_LOWONGAN_SIMULASI, JSON.stringify(konteks));
              } catch {
                // Abaikan bila storage terbatas
              }
              setLokerTerpilih(null);
              navigate(`/simulasi?role=${encodeURIComponent(konteks.judul)}&dari_lowongan=1`);
            }}
          />

          {/* Bar Kontrol Pagination & Pilihan Jumlah Tampil (25, 50, 100) */}
          <div className="pt-4 border-t border-stone-200/80 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs sm:text-sm">
            <div className="flex items-center flex-wrap justify-center sm:justify-start gap-3 order-2 sm:order-1">
              <p className="text-stone-500 font-medium">
                {t.lowongan.menampilkanHalaman
                  .replace('{current}', String(halamanAktif))
                  .replace('{total}', String(totalHalaman))}
                <span className="text-stone-400 ml-1">
                  ({daftarTampil.length} lowongan total)
                </span>
              </p>

              <div className="flex items-center gap-1.5">
                <span className="text-stone-500 font-medium">Tampilkan:</span>
                {[25, 50, 100].map((jumlah) => (
                  <button
                    key={jumlah}
                    type="button"
                    onClick={() => setItemPerHalaman(jumlah)}
                    className={`px-2.5 py-1 rounded-lg border text-xs sm:text-sm font-bold transition-colors min-h-[34px] cursor-pointer ${
                      itemPerHalaman === jumlah
                        ? 'bg-stone-900 text-white border-stone-900'
                        : 'bg-white text-stone-600 border-stone-200 hover:border-stone-400'
                    }`}
                  >
                    {jumlah}
                  </button>
                ))}
              </div>
            </div>

            {totalHalaman > 1 && (
              <div className="flex items-center gap-1.5 order-1 sm:order-2">
                <button
                  type="button"
                  onClick={() => {
                    setHalamanAktif((prev) => Math.max(1, prev - 1));
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  disabled={halamanAktif === 1}
                  className={`inline-flex items-center gap-1 px-3 py-2 rounded-xl border font-bold transition-all min-h-[40px] cursor-pointer ${
                    halamanAktif === 1
                      ? 'bg-stone-50 text-stone-300 border-stone-200 cursor-not-allowed'
                      : 'bg-white text-stone-700 hover:text-orange-700 hover:border-orange-300 border-stone-200 shadow-2xs'
                  }`}
                >
                  <ChevronLeft className="w-4 h-4" />
                  <span className="hidden sm:inline">{t.lowongan.halamanSebelumnya}</span>
                </button>

                {/* Nomor Halaman */}
                <div className="flex items-center gap-1">
                  {Array.from({ length: totalHalaman }, (_, i) => i + 1).map((nomor) => {
                    // Batasi display nomor halaman jika lebih dari 5
                    if (
                      totalHalaman > 5 &&
                      Math.abs(nomor - halamanAktif) > 1 &&
                      nomor !== 1 &&
                      nomor !== totalHalaman
                    ) {
                      if (nomor === 2 || nomor === totalHalaman - 1) {
                        return (
                          <span key={nomor} className="px-1 text-stone-400">
                            ...
                          </span>
                        );
                      }
                      return null;
                    }

                    const isAktif = nomor === halamanAktif;
                    return (
                      <button
                        key={nomor}
                        type="button"
                        onClick={() => {
                          setHalamanAktif(nomor);
                          window.scrollTo({ top: 0, behavior: 'smooth' });
                        }}
                        className={`w-9 h-9 rounded-xl font-extrabold text-xs sm:text-sm transition-all flex items-center justify-center border cursor-pointer ${
                          isAktif
                            ? 'bg-orange-600 text-white border-orange-600 shadow-xs'
                            : 'bg-white text-stone-600 hover:text-orange-700 hover:border-orange-300 border-stone-200 shadow-2xs'
                        }`}
                      >
                        {nomor}
                      </button>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setHalamanAktif((prev) => Math.min(totalHalaman, prev + 1));
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  disabled={halamanAktif === totalHalaman}
                  className={`inline-flex items-center gap-1 px-3 py-2 rounded-xl border font-bold transition-all min-h-[40px] cursor-pointer ${
                    halamanAktif === totalHalaman
                      ? 'bg-stone-50 text-stone-300 border-stone-200 cursor-not-allowed'
                      : 'bg-white text-stone-700 hover:text-orange-700 hover:border-orange-300 border-stone-200 shadow-2xs'
                  }`}
                >
                  <span className="hidden sm:inline">{t.lowongan.halamanBerikutnya}</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
