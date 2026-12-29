// Komponen Panggung Loading Kustom Simulasi Wawancara (LayarPersiapanSimulasi.tsx)
// Menampilkan 8 ilustrasi vektor lokal bergantian otomatis dengan transisi cross-fade halus,
// progres tahapan persiapan yang transparan, serta bebas elemen AI slop / kotak teks pastel.

import React, { useState, useEffect, useRef } from 'react';
import { Briefcase, MessageSquare, Mic, Video, CheckCircle2 } from 'lucide-react';
import { useBahasa } from '../../../i18n';
import { ModeSimulasiTipe } from './types';

interface PropertiLayarPersiapan {
  targetRole: string;
  modeSimulasi: ModeSimulasiTipe;
  siapMasuk: boolean;
  onSelesaiMasuk: () => void;
  varian?: 'persiapan' | 'evaluasi';
  tahapProgres?: 1 | 2 | 3;
}

const DAFTAR_ILUSTRASI_PERSIAPAN = [
  '/illustrations/online-resume.svg',
  '/illustrations/organize-resume.svg',
  '/illustrations/interview.svg',
  '/illustrations/audio-conversation.svg',
  '/illustrations/group-video.svg',
  '/illustrations/meeting.svg',
  '/illustrations/career-progress.svg',
  '/illustrations/job-offers.svg',
];

const DAFTAR_ILUSTRASI_EVALUASI = [
  '/illustrations/analytics.svg',
  '/illustrations/data-reports.svg',
  '/illustrations/file-analysis.svg',
  '/illustrations/career-progress.svg',
  '/illustrations/awards.svg',
  '/illustrations/progress-data.svg',
  '/illustrations/online-resume.svg',
  '/illustrations/job-offers.svg',
];

export const LayarPersiapanSimulasi: React.FC<PropertiLayarPersiapan> = ({
  targetRole,
  modeSimulasi,
  siapMasuk,
  onSelesaiMasuk,
  varian = 'persiapan',
  tahapProgres = 2,
}) => {
  const { t, bahasa } = useBahasa();
  const isEvaluasi = varian === 'evaluasi';
  const isEn = bahasa === 'en';
  const [indeksSlide, setIndeksSlide] = useState(0);
  const [progresPersen, setProgresPersen] = useState(3);
  const progresRef = useRef(3);
  const tahapProgresRef = useRef<1 | 2 | 3>(tahapProgres);
  const sudahSelesaiRef = useRef(false);
  const onSelesaiRef = useRef(onSelesaiMasuk);

  useEffect(() => {
    onSelesaiRef.current = onSelesaiMasuk;
  }, [onSelesaiMasuk]);

  useEffect(() => {
    tahapProgresRef.current = tahapProgres;
  }, [tahapProgres]);

  const daftarSlide = isEvaluasi
    ? [
        {
          gambar: DAFTAR_ILUSTRASI_EVALUASI[0],
          judul: isEn ? 'Auditing Your Transcript' : 'Membedah Transkrip Jawaban Anda',
          desc: isEn
            ? 'Bina reviews every response to identify concrete evidence, structure, and clarity.'
            : 'Bina menelaah setiap jawaban Anda untuk menangkap bukti konkret, alur cerita, dan kejelasan.',
        },
        {
          gambar: DAFTAR_ILUSTRASI_EVALUASI[1],
          judul: isEn ? 'Calculating 4-Pillar Scores' : 'Menghitung Skor 4 Pilar Evaluasi',
          desc: isEn
            ? 'Measuring CAR impact, tactical clarity, technical validity, and session composure.'
            : 'Mengukur dampak CAR, kejelasan komunikasi, validitas teknis, dan kesiapan sikap sesi Anda.',
        },
        {
          gambar: DAFTAR_ILUSTRASI_EVALUASI[2],
          judul: isEn ? 'Checking STAR/CAR Depth' : 'Menguji Kedalaman Struktur STAR/CAR',
          desc: isEn
            ? 'Validating whether your actions and measurable outcomes directly answered each prompt.'
            : 'Memverifikasi apakah aksi pribadi dan metrik hasil Anda benar-benar menjawab inti pertanyaan.',
        },
        {
          gambar: DAFTAR_ILUSTRASI_EVALUASI[3],
          judul: isEn ? 'Mapping Session Telemetry' : 'Menyelaraskan Telemetri Sesi',
          desc: isEn
            ? 'Combining delivery pace, vocal articulation, or MediaPipe eye contact metrics into your report.'
            : 'Menggabungkan ritme penyampaian, artikulasi suara, atau metrik kontak mata MediaPipe ke laporan.',
        },
        {
          gambar: DAFTAR_ILUSTRASI_EVALUASI[4],
          judul: isEn ? 'Drafting Targeted Feedback' : 'Menyusun Catatan Perbaikan Spesifik',
          desc: isEn
            ? 'Highlighting key strengths alongside exact areas to sharpen before your next real interview.'
            : 'Merangkum kekuatan utama sekaligus poin perbaikan presisi sebelum wawancara kerja sesungguhnya.',
        },
        {
          gambar: DAFTAR_ILUSTRASI_EVALUASI[5],
          judul: isEn ? 'Building Ideal Benchmarks' : 'Merangkai Contoh Jawaban Benchmark',
          desc: isEn
            ? 'Preparing concrete STAR/CAR answer references tailored to your target role.'
            : 'Menyiapkan referensi contoh jawaban STAR/CAR yang sesuai dengan posisi target Anda.',
        },
        {
          gambar: DAFTAR_ILUSTRASI_EVALUASI[6],
          judul: isEn ? 'Saving Session History' : 'Menyimpan Riwayat Evaluasi',
          desc: isEn
            ? 'Recording your scorecard so you can track progress across practice sessions.'
            : 'Mencatat hasil skor agar tren perkembangan latihan Anda langsung terlihat di Beranda.',
        },
        {
          gambar: DAFTAR_ILUSTRASI_EVALUASI[7],
          judul: isEn ? 'Finalizing PDF-Ready Scorecard' : 'Menyiapkan Kartu Skor Siap Unduh',
          desc: isEn
            ? 'Organizing your full breakdown into an interactive scorecard ready for PDF export.'
            : 'Menata rincian evaluasi menjadi kartu skor interaktif yang siap ditinjau dan diunduh ke PDF.',
        },
      ]
    : [
    {
      gambar: DAFTAR_ILUSTRASI_PERSIAPAN[0],
      judul: t.simulasiWawancara.loadingSlide1Judul,
      desc: t.simulasiWawancara.loadingSlide1Desc,
    },
    {
      gambar: DAFTAR_ILUSTRASI_PERSIAPAN[1],
      judul: t.simulasiWawancara.loadingSlide2Judul,
      desc: t.simulasiWawancara.loadingSlide2Desc,
    },
    {
      gambar: DAFTAR_ILUSTRASI_PERSIAPAN[2],
      judul: t.simulasiWawancara.loadingSlide3Judul,
      desc: t.simulasiWawancara.loadingSlide3Desc,
    },
    {
      gambar: DAFTAR_ILUSTRASI_PERSIAPAN[3],
      judul: t.simulasiWawancara.loadingSlide4Judul,
      desc: t.simulasiWawancara.loadingSlide4Desc,
    },
    {
      gambar: DAFTAR_ILUSTRASI_PERSIAPAN[4],
      judul: t.simulasiWawancara.loadingSlide5Judul,
      desc: t.simulasiWawancara.loadingSlide5Desc,
    },
    {
      gambar: DAFTAR_ILUSTRASI_PERSIAPAN[5],
      judul: t.simulasiWawancara.loadingSlide6Judul,
      desc: t.simulasiWawancara.loadingSlide6Desc,
    },
    {
      gambar: DAFTAR_ILUSTRASI_PERSIAPAN[6],
      judul: t.simulasiWawancara.loadingSlide7Judul,
      desc: t.simulasiWawancara.loadingSlide7Desc,
    },
    {
      gambar: DAFTAR_ILUSTRASI_PERSIAPAN[7],
      judul: t.simulasiWawancara.loadingSlide8Judul,
      desc: t.simulasiWawancara.loadingSlide8Desc,
    },
  ];

  // Preload seluruh 8 ilustrasi SVG agar pergantian slide instan tanpa kedip
  useEffect(() => {
    const daftarUrl = isEvaluasi ? DAFTAR_ILUSTRASI_EVALUASI : DAFTAR_ILUSTRASI_PERSIAPAN;
    daftarUrl.forEach((url) => {
      const img = new Image();
      img.src = url;
    });
  }, [isEvaluasi]);

  // Rotasi slide ilustrasi otomatis tiap 1,6 detik dan ikut maju saat tahap nyata berganti
  useEffect(() => {
    const timerSlide = window.setInterval(() => {
      setIndeksSlide((prev) => (prev + 1) % daftarSlide.length);
    }, 1600);
    return () => window.clearInterval(timerSlide);
  }, [daftarSlide.length]);

  useEffect(() => {
    if (tahapProgres > 1) {
      setIndeksSlide((prev) => (prev + 1) % daftarSlide.length);
    }
  }, [tahapProgres, daftarSlide.length]);

  // Fase 1 (Sinkron tahap nyata backend via rAF 60 FPS):
  // Lambat dan tenang di awal, lalu semakin cepat memasuki tahap tengah, dan tertahan halus di batas tahap aktif
  useEffect(() => {
    if (siapMasuk) return;

    let frameId: number | null = null;
    let waktuSebelumnya = performance.now();

    const langkahProgres = (sekarang: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (sekarang - waktuSebelumnya) / 1000));
      waktuSebelumnya = sekarang;

      const tahap = tahapProgresRef.current;
      const batasTahap = tahap === 1 ? 26 : tahap === 2 ? 82 : 91;
      const saatIni = progresRef.current;

      if (saatIni < batasTahap) {
        // Kurva kecepatan: lambat di awal (0-20%), meningkat di tengah (20-50%), lebih cepat mendekati akhir (50%+)
        const kecepatanDasar =
          saatIni < 20 ? 11 : saatIni < 48 ? 24 : 36;
        // Rem halus hanya di 7% terakhir sebelum batas tahap agar tidak berhenti kaku saat menunggu jaringan
        const sisaKeBatas = batasTahap - saatIni;
        const faktorRem = sisaKeBatas < 7 ? Math.max(0.14, sisaKeBatas / 7) : 1;
        const berikutnya = Math.min(batasTahap, saatIni + kecepatanDasar * faktorRem * dt);
        progresRef.current = berikutnya;
        setProgresPersen(berikutnya);
      }

      frameId = window.requestAnimationFrame(langkahProgres);
    };

    frameId = window.requestAnimationFrame(langkahProgres);
    return () => {
      if (frameId !== null) window.cancelAnimationFrame(frameId);
    };
  }, [siapMasuk]);

  // Fase 2 (Data server & chunk tampilan sudah 100% siap):
  // Akselerasi halus ease-in (lambat di awal, cepat di akhir) dengan durasi proporsional sisa jarak
  useEffect(() => {
    if (!siapMasuk) return;

    const nilaiAwal = progresRef.current;
    const sisa = Math.max(1, 100 - nilaiAwal);
    const durasiMs = Math.min(720, Math.max(260, sisa * 10));
    const mulai = performance.now();
    let frameId: number | null = null;
    let timerMasuk: number | null = null;

    const animasikanKeSeratus = (sekarang: number) => {
      const rasio = Math.min(1, (sekarang - mulai) / durasiMs);
      // Ease-in akseleratif: mulai tenang mengikuti momentum lalu melesat cepat di akhir menuju 100%
      const kurva = Math.pow(rasio, 2.2);
      const nilai = nilaiAwal + sisa * kurva;
      progresRef.current = nilai;
      setProgresPersen(nilai);

      if (rasio < 1) {
        frameId = window.requestAnimationFrame(animasikanKeSeratus);
      } else {
        progresRef.current = 100;
        setProgresPersen(100);
        if (!sudahSelesaiRef.current) {
          sudahSelesaiRef.current = true;
          timerMasuk = window.setTimeout(() => {
            onSelesaiRef.current();
          }, 140);
        }
      }
    };

    frameId = window.requestAnimationFrame(animasikanKeSeratus);

    return () => {
      if (frameId !== null) window.cancelAnimationFrame(frameId);
      if (timerMasuk !== null) window.clearTimeout(timerMasuk);
    };
  }, [siapMasuk]);

  const progresTampil = Math.round(progresPersen);
  const slideAktif = daftarSlide[indeksSlide];
  const tahapAktif =
    progresTampil >= 100
      ? 4
      : progresTampil < 25
      ? 0
      : progresTampil < 52
      ? 1
      : progresTampil < 78
      ? 2
      : 3;

  const daftarTahap = isEvaluasi
    ? [
        isEn ? 'Analyzing your full answer transcript' : 'Menganalisis seluruh transkrip jawaban Anda',
        isEn
          ? 'Scoring 4 pillars (CAR, Clarity, Technical, Composure)'
          : 'Menghitung skor 4 pilar (CAR, Komunikasi, Teknis, Sikap)',
        isEn
          ? 'Crafting targeted fixes & STAR/CAR benchmarks'
          : 'Menyusun koreksi spesifik & benchmark jawaban ideal',
        isEn
          ? 'Finalizing scorecard & PDF-ready report'
          : 'Menyiapkan kartu skor & laporan siap unduh PDF',
      ]
    : [
        t.simulasiWawancara.loadingTahap1,
        t.simulasiWawancara.loadingTahap2,
        t.simulasiWawancara.loadingTahap3,
        t.simulasiWawancara.loadingTahap4,
      ];

  const judulUtama = isEvaluasi
    ? isEn
      ? 'Building Evaluation Report...'
      : 'Menyusun Laporan Evaluasi...'
    : t.simulasiWawancara.sedangMemulai;

  const labelProgres = isEvaluasi
    ? isEn
      ? 'Evaluation progress'
      : 'Progres penyusunan evaluasi'
    : t.simulasiWawancara.loadingLabelProgres;

  const IconMode = modeSimulasi === 'video' ? Video : modeSimulasi === 'suara' ? Mic : MessageSquare;
  const labelMode =
    modeSimulasi === 'video'
      ? t.simulasiWawancara.modeVideoJudul
      : modeSimulasi === 'suara'
      ? t.simulasiWawancara.modeAudioJudul
      : t.simulasiWawancara.modeTeksJudul;

  return (
    <div
      role="status"
      aria-live="polite"
      className="bg-white rounded-2xl border border-[#E5DDD5] shadow-[0_2px_10px_-4px_rgba(28,25,23,0.06)] p-5 sm:p-8 lg:p-12 w-full min-h-[calc(100dvh-148px)] md:min-h-[calc(100vh-196px)] flex flex-col justify-center animate-fadeIn"
    >
      <div className="w-full max-w-5xl mx-auto grid grid-cols-1 md:grid-cols-12 gap-6 md:gap-8 lg:gap-12 items-center">
        {/* KIRI: Panggung 8 Ilustrasi Bergantian Cross-Fade */}
        <div className="md:col-span-6 flex flex-col items-center justify-center space-y-4 sm:space-y-5">
          <div className="relative w-full max-w-[270px] sm:max-w-[360px] lg:max-w-[420px] aspect-[4/3] flex items-center justify-center overflow-hidden">
            {daftarSlide.map((item, idx) => {
              const aktif = idx === indeksSlide;
              return (
                <img
                  key={item.gambar}
                  src={item.gambar}
                  alt={item.judul}
                  className={`absolute inset-0 w-full h-full object-contain p-2 transition-all duration-500 ease-out ${
                    aktif
                      ? 'opacity-100 scale-100 translate-y-0'
                      : 'opacity-0 scale-95 translate-y-2 pointer-events-none'
                  }`}
                />
              );
            })}
          </div>

          {/* Indikator Posisi Slide (Garis Tipis Bersih Tanpa Dot Slop) */}
          <div className="flex items-center gap-1.5" aria-hidden="true">
            {daftarSlide.map((item, idx) => (
              <span
                key={item.gambar}
                className={`h-1.5 rounded-full transition-all duration-300 ${
                  idx === indeksSlide ? 'w-6 bg-orange-700' : 'w-2 bg-stone-200'
                }`}
              />
            ))}
          </div>
        </div>

        {/* KANAN: Narasi Tahapan, Info Sesi & Progress Bar */}
        <div className="md:col-span-6 space-y-5 text-left">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-semibold text-stone-600">
              <span className="inline-flex items-center gap-1.5 text-orange-800">
                <Briefcase className="w-3.5 h-3.5 text-orange-700 shrink-0" />
                <span className="truncate max-w-[220px]">{targetRole}</span>
              </span>
              <span className="inline-flex items-center gap-1.5 text-stone-600">
                <IconMode className="w-3.5 h-3.5 text-stone-500 shrink-0" />
                <span>{labelMode}</span>
              </span>
            </div>

            <h2 className="text-lg sm:text-xl font-bold text-stone-900 tracking-tight leading-snug">
              {judulUtama}
            </h2>

            {/* Narasi Slide Aktif */}
            <div className="min-h-[60px] pt-0.5 space-y-1">
              <p className="text-sm font-bold text-orange-800 leading-snug">
                {slideAktif.judul}
              </p>
              <p className="text-xs sm:text-sm text-stone-600 leading-relaxed">
                {slideAktif.desc}
              </p>
            </div>
          </div>

          {/* Progress Bar Linier */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-stone-500">
                {labelProgres}
              </span>
              <span className="font-mono font-bold text-orange-800">{progresTampil}%</span>
            </div>
            <div className="w-full h-2 bg-stone-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-orange-700 rounded-full transition-none"
                style={{ width: `${progresPersen}%` }}
              />
            </div>
          </div>

          {/* Daftar 4 Tahapan Persiapan */}
          <ol className="space-y-2 pt-1 border-t border-stone-100">
            {daftarTahap.map((label, idx) => {
              const selesai = idx < tahapAktif;
              const berjalan = idx === tahapAktif;
              return (
                <li
                  key={label}
                  className={`flex items-center gap-2.5 text-xs ${
                    selesai
                      ? 'text-emerald-700 font-semibold'
                      : berjalan
                      ? 'text-stone-900 font-bold'
                      : 'text-stone-400 font-medium'
                  }`}
                >
                  {selesai ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  ) : (
                    <span
                      className={`w-4 h-4 rounded-full border-2 flex items-center justify-center shrink-0 text-[10px] font-mono ${
                        berjalan
                          ? 'border-orange-700 text-orange-800'
                          : 'border-stone-300 text-stone-400'
                      }`}
                    >
                      {idx + 1}
                    </span>
                  )}
                  <span>{label}</span>
                </li>
              );
            })}
          </ol>
        </div>
      </div>
    </div>
  );
};
