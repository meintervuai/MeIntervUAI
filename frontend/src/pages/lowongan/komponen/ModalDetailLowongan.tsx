// ModalDetailLowongan.tsx - Modal Desktop / Bottom Sheet Mobile Detail Lowongan Kerja
// Menampilkan ringkasan lengkap lowongan bebas teks terpotong (...), kecocokan profil,
// serta 2 aksi utama: Latih Wawancara Posisi Ini bersama Bina & Lamar di Portal Resmi.
// Patuh UX-21 (Zero Colored Text Box), FE-04 (Dwibahasa ID/EN), dan Figure-Ground Dimming.

import React, { useEffect, useState } from 'react';
import {
  X,
  MapPin,
  Briefcase,
  Building2,
  ExternalLink,
  Bookmark,
  BookmarkCheck,
  Clock,
  GraduationCap,
  CheckCircle2,
  FileText,
  TrendingUp,
  Video,
  Layers,
} from 'lucide-react';
import { GambarSkeleton } from '../../../components/ui/GambarSkeleton';
import { api } from '../../../services/api';
import { useBahasa } from '../../../i18n';
import type { LowonganItem } from '../LowonganKerja';
import type { KonteksLowonganSimulasi } from '../../simulasi/komponen/types';

interface DetailPortalLowongan {
  sumber_detail: 'portal_asli' | 'katalog';
  industri: string;
  level_senioritas: string;
  tipe_kontrak: string;
  deskripsi_lengkap: string;
  poin_kebutuhan: string[];
  ringkasan_kebutuhan: string;
}

const cacheDetailPortal = new Map<string, DetailPortalLowongan>();

export function formatGajiDwibahasa(gaji: string | undefined, isEn: boolean): string {
  const bersih = (gaji || '').trim();
  if (!bersih) return '';
  // Hanya tampilkan jika benar-benar memuat angka nominal gaji asli (buang placeholder "Kompetitif (...)")
  if (!/\d/.test(bersih)) return '';
  if (isEn) {
    return bersih
      .replace(/^Mulai\s+/i, 'From ')
      .replace(/\/\s*bln\b/gi, '/ mo')
      .replace(/\/\s*bulan\b/gi, '/ mo')
      .replace(/\/\s*tahun\b/gi, '/ yr')
      .replace(/\/\s*thn\b/gi, '/ yr');
  }
  return bersih
    .replace(/^From\s+/i, 'Mulai ')
    .replace(/\/\s*mo\b/gi, '/ bln')
    .replace(/\/\s*month\b/gi, '/ bln')
    .replace(/\/\s*yr\b/gi, '/ thn')
    .replace(/\/\s*year\b/gi, '/ thn');
}

export function formatPendidikanDwibahasa(pendidikan: string | undefined, isEn: boolean): string {
  if (!pendidikan) return '';
  if (!isEn) return pendidikan;
  return pendidikan
    .replace(/S1\s*\/\s*S2\s*Terkait/gi, "Bachelor's / Master's Degree (Relevant Field)")
    .replace(/D3\s*\/\s*S1\s*Terkait/gi, "Diploma / Bachelor's Degree (Relevant Field)")
    .replace(/D3\s*\/\s*S1/gi, "Diploma / Bachelor's Degree")
    .replace(/S1\s+Terkait/gi, "Bachelor's Degree (Relevant Field)")
    .replace(/S1\s+Semua\s+Jurusan/gi, "Bachelor's Degree (All Majors)")
    .replace(/S2\s+Terkait/gi, "Master's Degree (Relevant Field)")
    .replace(/D3\s+Terkait/gi, 'Diploma (Relevant Field)')
    .replace(/SMA\s*\/\s*SMK/gi, 'High School / Vocational')
    .replace(/Semua\s+Jurusan/gi, 'All Majors')
    .replace(/Terkait/gi, 'Relevant Field');
}

export function formatTanggalLowonganDwibahasa(tanggal: string | undefined, isEn: boolean): string {
  const bersih = (tanggal || '').trim();
  if (!bersih) return '';
  if (isEn) {
    return bersih
      .replace(/Baru saja/gi, 'Just now')
      .replace(/Hari ini/gi, 'Today')
      .replace(/Kemarin/gi, 'Yesterday')
      .replace(/^Aktif di\s+/i, 'Active on ')
      .replace(/(\d+)\s+menit\s+lalu/gi, (_, n) => `${n} ${n === '1' ? 'minute' : 'minutes'} ago`)
      .replace(/(\d+)\s+jam\s+lalu/gi, (_, n) => `${n} ${n === '1' ? 'hour' : 'hours'} ago`)
      .replace(/(\d+)\s+hari\s+lalu/gi, (_, n) => `${n} ${n === '1' ? 'day' : 'days'} ago`)
      .replace(/(\d+)\s+minggu\s+lalu/gi, (_, n) => `${n} ${n === '1' ? 'week' : 'weeks'} ago`)
      .replace(/(\d+)\s+bulan\s+lalu/gi, (_, n) => `${n} ${n === '1' ? 'month' : 'months'} ago`)
      .replace(/(\d+)\s+tahun\s+lalu/gi, (_, n) => `${n} ${n === '1' ? 'year' : 'years'} ago`);
  }
  return bersih
    .replace(/Just now/gi, 'Baru saja')
    .replace(/Today/gi, 'Hari ini')
    .replace(/Yesterday/gi, 'Kemarin')
    .replace(/^Active on\s+/i, 'Aktif di ')
    .replace(/(\d+)\s+(?:minutes?|mins?)\s+ago/gi, '$1 menit lalu')
    .replace(/(\d+)\s+hours?\s+ago/gi, '$1 jam lalu')
    .replace(/(\d+)\s+days?\s+ago/gi, '$1 hari lalu')
    .replace(/(\d+)\s+weeks?\s+ago/gi, '$1 minggu lalu')
    .replace(/(\d+)\s+months?\s+ago/gi, '$1 bulan lalu')
    .replace(/(\d+)\s+years?\s+ago/gi, '$1 tahun lalu');
}

interface ModalDetailLowonganProps {
  loker: LowonganItem | null;
  isBookmarked: boolean;
  cocokCv: boolean;
  cocokSimulasi: boolean;
  onTutup: () => void;
  onToggleBookmark: (loker: LowonganItem) => void;
  onLatihWawancara: (konteks: KonteksLowonganSimulasi) => void;
}

export const ModalDetailLowongan: React.FC<ModalDetailLowonganProps> = ({
  loker,
  isBookmarked,
  cocokCv,
  cocokSimulasi,
  onTutup,
  onToggleBookmark,
  onLatihWawancara,
}) => {
  const { t, bahasa } = useBahasa();
  const [detailPortal, setDetailPortal] = useState<DetailPortalLowongan | null>(null);
  const [sedangMuatDetail, setSedangMuatDetail] = useState(false);

  useEffect(() => {
    if (!loker) {
      setDetailPortal(null);
      setSedangMuatDetail(false);
      return;
    }

    const bahasaAktif: 'id' | 'en' = bahasa === 'en' ? 'en' : 'id';
    const kunciCache = `${loker.url_asli || loker.id}::${bahasaAktif}`;
    const tersimpan = cacheDetailPortal.get(kunciCache);
    if (tersimpan) {
      setDetailPortal(tersimpan);
      setSedangMuatDetail(false);
      return;
    }

    let aktif = true;
    setDetailPortal(null);
    setSedangMuatDetail(true);

    api
      .ambilDetailLowongan({
        url_asli: loker.url_asli,
        sumber: loker.sumber,
        judul: loker.judul,
        perusahaan: loker.perusahaan,
        lokasi: loker.lokasi,
        tipe_kerja: loker.tipe_kerja,
        pendidikan_min: loker.pendidikan_min,
        pengalaman_min_tahun: loker.pengalaman_min_tahun,
        kata_kunci: loker.kata_kunci,
        bahasa: bahasaAktif,
      })
      .then((res) => {
        if (!aktif) return;
        if (res?.status === 'sukses' && res.deskripsi_lengkap) {
          const data: DetailPortalLowongan = {
            sumber_detail: res.sumber_detail === 'portal_asli' ? 'portal_asli' : 'katalog',
            industri: res.industri || '',
            level_senioritas: res.level_senioritas || '',
            tipe_kontrak: res.tipe_kontrak || '',
            deskripsi_lengkap: res.deskripsi_lengkap || '',
            poin_kebutuhan: Array.isArray(res.poin_kebutuhan) ? res.poin_kebutuhan : [],
            ringkasan_kebutuhan: res.ringkasan_kebutuhan || res.deskripsi_lengkap || '',
          };
          cacheDetailPortal.set(kunciCache, data);
          setDetailPortal(data);
        }
      })
      .catch(() => {
        // Fallback aman ke ringkasan katalog bila jaringan portal timeout
      })
      .finally(() => {
        if (aktif) setSedangMuatDetail(false);
      });

    return () => {
      aktif = false;
    };
  }, [loker?.id, loker?.url_asli, bahasa]);

  if (!loker) return null;

  const isEn = bahasa === 'en';
  const gajiTampil = formatGajiDwibahasa(loker.gaji_tampil, isEn);
  const pendidikanTampil = formatPendidikanDwibahasa(loker.pendidikan_min, isEn);
  const tanggalTampil = formatTanggalLowonganDwibahasa(loker.tanggal_tayang, isEn);
  const infoIndustriKontrak = [
    detailPortal?.industri,
    detailPortal?.tipe_kontrak,
    detailPortal?.level_senioritas,
  ]
    .filter(Boolean)
    .join(' · ');

  const ringkasanPortal = isEn
    ? `This ${loker.tipe_kerja.toLowerCase()} ${loker.judul} opening at ${loker.perusahaan} (${loker.lokasi}) is indexed directly from ${loker.sumber}. Full application requirements and submission steps are available on the official ${loker.sumber} portal.`
    : `Lowongan ${loker.judul} (${loker.tipe_kerja}) di ${loker.perusahaan} untuk penempatan ${loker.lokasi} ini terindeks langsung dari ${loker.sumber}. Rincian persyaratan lengkap dan pengiriman lamaran tersedia di portal resmi ${loker.sumber}.`;

  const tanganiKlikLatihWawancara = () => {
    const konteks: KonteksLowonganSimulasi = {
      judul: loker.judul,
      perusahaan: loker.perusahaan,
      lokasi: loker.lokasi,
      tipe_kerja: loker.tipe_kerja,
      sumber: loker.sumber,
      url_asli: loker.url_asli,
      industri: detailPortal?.industri || '',
      level_senioritas: detailPortal?.level_senioritas || '',
      tipe_kontrak: detailPortal?.tipe_kontrak || '',
      ringkasan_kebutuhan: detailPortal?.ringkasan_kebutuhan || loker.deskripsi_singkat || ringkasanPortal,
      deskripsi_lengkap: detailPortal?.deskripsi_lengkap || loker.deskripsi_singkat || ringkasanPortal,
      sumber_detail: detailPortal?.sumber_detail || 'katalog',
    };
    onLatihWawancara(konteks);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="judul-detail-lowongan"
      onClick={onTutup}
      className="fixed inset-0 z-[80] bg-black/60 backdrop-blur-xs flex items-end md:items-center justify-center p-0 md:p-4 animate-fadeIn"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full md:max-w-xl bg-white rounded-t-3xl md:rounded-2xl border border-[#E5DDD5] shadow-2xl max-h-[90dvh] flex flex-col overflow-hidden"
      >
        {/* Drag Handle Khusus Mobile */}
        <div className="flex justify-center pt-2.5 pb-1 md:hidden shrink-0">
          <div className="w-10 h-1 rounded-full bg-stone-300" />
        </div>

        {/* Header Modal */}
        <div className="px-5 sm:px-6 py-4 border-b border-stone-200/80 flex items-start justify-between gap-3 shrink-0">
          <div className="flex items-start gap-3 min-w-0">
            {loker.logo_perusahaan ? (
              <GambarSkeleton
                src={loker.logo_perusahaan}
                alt={loker.perusahaan}
                referrerPolicy="no-referrer"
                wrapperClassName="w-12 h-12 rounded-xl border border-stone-200 shrink-0 bg-white"
                skeletonClassName="rounded-xl"
                className="w-full h-full object-cover"
                fallback={
                  <div className="w-12 h-12 rounded-xl bg-white border border-stone-200 text-stone-600 flex items-center justify-center shrink-0">
                    <Building2 className="w-5 h-5" />
                  </div>
                }
              />
            ) : (
              <div className="w-12 h-12 rounded-xl bg-white border border-stone-200 text-stone-600 flex items-center justify-center shrink-0">
                <Building2 className="w-5 h-5" />
              </div>
            )}
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap text-xs font-bold">
                <span className="uppercase tracking-wider text-orange-700">{loker.sumber}</span>
                <span className="text-stone-300">·</span>
                <span className="text-stone-600">{loker.tipe_kerja}</span>
              </div>
              <h2
                id="judul-detail-lowongan"
                className="text-base sm:text-lg font-extrabold text-stone-900 leading-snug mt-0.5"
              >
                {loker.judul}
              </h2>
              <p className="text-sm font-semibold text-stone-600">{loker.perusahaan}</p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => onToggleBookmark(loker)}
              aria-label={isBookmarked ? (isEn ? 'Remove bookmark' : 'Hapus simpanan') : (isEn ? 'Save job' : 'Simpan lowongan')}
              className={`w-10 h-10 rounded-xl border flex items-center justify-center transition-colors cursor-pointer ${
                isBookmarked
                  ? 'border-orange-700 text-orange-700 bg-white'
                  : 'border-stone-200 text-stone-500 hover:text-stone-900 bg-white'
              }`}
            >
              {isBookmarked ? <BookmarkCheck className="w-4 h-4" /> : <Bookmark className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={onTutup}
              aria-label={isEn ? 'Close' : 'Tutup'}
              className="w-10 h-10 rounded-xl border border-stone-200 text-stone-500 hover:text-stone-900 bg-white flex items-center justify-center transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Isi Detail (Scrollable jika perlu) */}
        <div className="p-5 sm:p-6 overflow-y-auto space-y-5 text-sm">
          {/* Grid Metadata Utama */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pb-4 border-b border-stone-100">
            <div className="flex items-start gap-2.5">
              <MapPin className="w-4 h-4 text-stone-400 shrink-0 mt-0.5" />
              <div>
                <span className="text-xs font-semibold text-stone-400 block">
                  {isEn ? 'Location' : 'Lokasi Penempatan'}
                </span>
                <span className="font-semibold text-stone-800">{loker.lokasi}</span>
              </div>
            </div>

            <div className="flex items-start gap-2.5">
              <Briefcase className="w-4 h-4 text-stone-400 shrink-0 mt-0.5" />
              <div>
                <span className="text-xs font-semibold text-stone-400 block">
                  {t.lowongan.kompensasiLabel}
                </span>
                {gajiTampil ? (
                  <span className="font-bold text-stone-900">{gajiTampil}</span>
                ) : (
                  <span className="font-medium text-stone-500">
                    {t.lowongan.gajiTidakDicantumkan}
                  </span>
                )}
              </div>
            </div>

            <div className="flex items-start gap-2.5">
              <Clock className="w-4 h-4 text-stone-400 shrink-0 mt-0.5" />
              <div>
                <span className="text-xs font-semibold text-stone-400 block">
                  {isEn ? 'Posted' : 'Waktu Tayang'}
                </span>
                <span className="font-semibold text-stone-800">{tanggalTampil}</span>
              </div>
            </div>

            {pendidikanTampil && (
              <div className="flex items-start gap-2.5">
                <GraduationCap className="w-4 h-4 text-stone-400 shrink-0 mt-0.5" />
                <div>
                  <span className="text-xs font-semibold text-stone-400 block">
                    {isEn ? 'Minimum Requirement' : 'Kualifikasi Dasar'}
                  </span>
                  <span className="font-semibold text-stone-800">
                    {pendidikanTampil}
                    {loker.pengalaman_min_tahun > 0
                      ? isEn
                        ? ` · Min. ${loker.pengalaman_min_tahun} yrs exp`
                        : ` · Min. ${loker.pengalaman_min_tahun} thn pengalaman`
                      : ''}
                  </span>
                </div>
              </div>
            )}

            {infoIndustriKontrak && (
              <div className="flex items-start gap-2.5 sm:col-span-2">
                <Layers className="w-4 h-4 text-stone-400 shrink-0 mt-0.5" />
                <div>
                  <span className="text-xs font-semibold text-stone-400 block">
                    {t.lowongan.industriLabel}
                  </span>
                  <span className="font-semibold text-stone-800">{infoIndustriKontrak}</span>
                </div>
              </div>
            )}
          </div>

          {/* Sinyal Kecocokan Profil MeIntervUAI (Bersih tanpa box warna pastel) */}
          {(cocokCv || cocokSimulasi || loker.skor_kecocokan) && (
            <div className="space-y-2 pb-4 border-b border-stone-100">
              <span className="text-xs font-extrabold uppercase tracking-wider text-stone-500 block">
                {isEn ? 'Profile Alignment' : 'Kesesuaian Profil Anda'}
              </span>
              <div className="space-y-1.5 text-xs sm:text-sm">
                {cocokCv && (
                  <p className="inline-flex items-center gap-2 font-semibold text-orange-800">
                    <FileText className="w-4 h-4 text-orange-700 shrink-0" />
                    <span>
                      {isEn
                        ? 'Matches skills and role direction from your ATS CV.'
                        : 'Selaras dengan keahlian dan target posisi di CV ATS Anda.'}
                    </span>
                  </p>
                )}
                {cocokSimulasi && (
                  <p className="flex items-center gap-2 font-semibold text-stone-800">
                    <TrendingUp className="w-4 h-4 text-orange-700 shrink-0" />
                    <span>
                      {isEn
                        ? 'Matches your recent interview simulation track.'
                        : 'Cocok dengan riwayat latihan simulasi wawancara Anda.'}
                    </span>
                  </p>
                )}
                {loker.skor_kecocokan && (
                  <p className="flex items-center gap-2 font-semibold text-stone-800">
                    <CheckCircle2 className="w-4 h-4 text-orange-700 shrink-0" />
                    <span>
                      {isEn ? 'Match' : 'Kecocokan'} {loker.skor_kecocokan}%
                      {loker.alasan_rekomendasi ? ` - ${loker.alasan_rekomendasi}` : ''}
                    </span>
                  </p>
                )}
              </div>
            </div>
          )}

          {/* Deskripsi & Kebutuhan Asli Perusahaan (On-Demand dengan Skeleton Shimmer FE-07) */}
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span className="text-xs font-extrabold uppercase tracking-wider text-stone-500">
                {t.lowongan.deskripsiKebutuhanJudul}
              </span>
              {!sedangMuatDetail && (
                <span className="text-xs font-medium text-stone-400">
                  {detailPortal?.sumber_detail === 'portal_asli'
                    ? t.lowongan.sumberDetailAsli
                    : t.lowongan.sumberDetailKatalog}
                </span>
              )}
            </div>

            {sedangMuatDetail ? (
              <div aria-busy="true" className="space-y-2.5 animate-pulse pt-1">
                <div className="h-3.5 bg-stone-200/80 rounded w-full" />
                <div className="h-3.5 bg-stone-200/80 rounded w-11/12" />
                <div className="h-3.5 bg-stone-100 rounded w-5/6" />
                <div className="h-3.5 bg-stone-100 rounded w-3/4" />
              </div>
            ) : detailPortal?.sumber_detail === 'portal_asli' && detailPortal.deskripsi_lengkap ? (
              <div className="text-stone-700 leading-relaxed whitespace-pre-line text-sm">
                {detailPortal.deskripsi_lengkap}
              </div>
            ) : (
              <p className="text-stone-700 leading-relaxed">{ringkasanPortal}</p>
            )}

            {Array.isArray(loker.kata_kunci) && loker.kata_kunci.length > 0 && (
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs font-semibold text-stone-500 pt-1">
                {loker.kata_kunci.map((tag, idx) => (
                  <span key={idx}>#{tag}</span>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Footer 2 Tombol Aksi Utama (Safe Area Mobile) */}
        <div className="px-5 sm:px-6 py-4 pb-[max(16px,env(safe-area-inset-bottom))] md:pb-4 border-t border-stone-200/80 bg-[#FAF8F5] flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 shrink-0">
          <button
            type="button"
            disabled={sedangMuatDetail}
            onClick={tanganiKlikLatihWawancara}
            className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-orange-700 hover:bg-orange-800 disabled:opacity-60 text-white text-sm font-extrabold min-h-[46px] transition-colors cursor-pointer shadow-xs"
          >
            <Video className="w-4 h-4 shrink-0" />
            <span>{t.lowongan.latihWawancaraBina}</span>
          </button>

          <a
            href={loker.url_asli}
            target="_blank"
            rel="noopener noreferrer"
            className="sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-stone-300 bg-white hover:bg-stone-50 text-stone-800 text-sm font-bold min-h-[46px] transition-colors cursor-pointer"
          >
            <span>{t.lowongan.lamarDiPortal.replace('{portal}', loker.sumber)}</span>
            <ExternalLink className="w-4 h-4 text-stone-500 shrink-0" />
          </a>
        </div>
      </div>
    </div>
  );
};
