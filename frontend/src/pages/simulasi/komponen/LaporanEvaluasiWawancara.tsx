// LaporanEvaluasiWawancara.tsx - Post-Interview Scorecard & Feedback Report
// Berdasarkan Riset Praktisi HR (Vina Muliana, Eza Hazami, Yova Beltz, Apri Rokhyadi) & Metode Jev
// Visual Palette: Background #FAF8F5, Kartu #FFFFFF border #E5E7EB, Aksen #EA580C, Kekuatan #16A34A, Teks #18181B
// Responsive: Desktop 3-Kolom Bento & Mobile Stacked (<768px) dengan Sticky Footer Ergonomis >= 44px
// Anti-slop: Tanpa pulsing dots, tanpa sparkle icons, tanpa em-dash.

import React, { useState, useMemo, useEffect } from 'react';
import { api } from '../../../services/api';
import {
  ArrowLeft,
  Download,
  RotateCcw,
  Briefcase,
  Layers,
  Clock,
  ChevronDown,
  ChevronUp,
  FileText,
  Target,
  MessageSquare,
  Eye,
  Volume2,
  ShieldCheck,
  TrendingUp,
} from 'lucide-react';
import { useBahasa } from '../../../i18n';
import { PesanChat } from './types';
import { EvaluasiPertanyaanItem, SkorTelemetriInput } from './evaluasi/evaluasiTypes';
import { kamusEvaluasi } from './evaluasi/evaluasiI18n';
import {
  adaptasiRiwayatChatKeEvaluasi,
  hitungMetrikTelemetri,
} from './evaluasi/evaluasiData';
import { QuestionAccordionItem } from './evaluasi/QuestionAccordionItem';
import { LaporanEvaluasiMobile } from './evaluasi/LaporanEvaluasiMobile';
import { GambarSkeleton } from '../../../components/ui/GambarSkeleton';
import { AVATAR_BINA_SVG } from '../../../assets/ilustrasi';

export interface LaporanEvaluasiProps {
  onKembaliKeStudio: () => void;
  targetRole?: string;
  modeSimulasi?: string;
  riwayatChat?: PesanChat[];
  skorTelemetri?: SkorTelemetriInput;
  // Daftar soal yang sudah dihitung saat sesi berakhir (termasuk kontak
  // mata nyata per soal). Bila ada, dipakai apa adanya supaya laporan
  // yang dibuka ulang tidak menghitung ulang angka estimasi dari chat.
  daftarPertanyaanTersimpan?: EvaluasiPertanyaanItem[];
}

export const LaporanEvaluasiWawancara: React.FC<LaporanEvaluasiProps> = ({
  onKembaliKeStudio,
  targetRole = 'Senior Accounting & Financial Controller',
  modeSimulasi = 'video',
  riwayatChat = [],
  skorTelemetri,
  daftarPertanyaanTersimpan,
}) => {
  const { bahasa } = useBahasa();
  const dict = useMemo(() => kamusEvaluasi[bahasa === 'en' ? 'en' : 'id'], [bahasa]);

  // Siapkan daftar pertanyaan & jawaban evaluasi yang realistis.
  // Daftar tersimpan (dari akhir sesi) diutamakan: angka kontak mata
  // per soalnya sudah berasal dari sampel MediaPipe nyata, dan
  // menghitung ulang dari chat akan mengembalikan estimasi lama.
  const daftarPertanyaan = useMemo(() => {
    if (Array.isArray(daftarPertanyaanTersimpan)) {
      return daftarPertanyaanTersimpan;
    }
    return adaptasiRiwayatChatKeEvaluasi(riwayatChat, bahasa === 'en' ? 'en' : 'id', modeSimulasi);
  }, [riwayatChat, bahasa, modeSimulasi, daftarPertanyaanTersimpan]);

  const belumAdaJawaban = daftarPertanyaan.length === 0;

  // Hitung metrik 4 pilar & skor ringkasan, disesuaikan mode simulasi & bahasa aktif
  const metrikDasar = useMemo(() => {
    return hitungMetrikTelemetri(
      daftarPertanyaan,
      skorTelemetri,
      modeSimulasi,
      bahasa === 'en' ? 'en' : 'id',
      riwayatChat
    );
  }, [daftarPertanyaan, skorTelemetri, modeSimulasi, bahasa, riwayatChat]);

  const [terjemahanAktif, setTerjemahanAktif] = useState<{
    bahasa: 'id' | 'en';
    kutipan_bina?: string;
    catatan_postur?: string;
    daftar_pertanyaan?: any[];
  } | null>(null);

  useEffect(() => {
    const langTarget: 'id' | 'en' = bahasa === 'en' ? 'en' : 'id';
    const teksKutipan = (metrikDasar.kutipanEvaluasiBina || '').toLowerCase();
    const teksSoal = daftarPertanyaan
      .slice(0, 3)
      .map((q) => `${q.pertanyaan || ''} ${q.rekomendasiJawabanBina || ''}`)
      .join(' ')
      .toLowerCase();
    const gabunganCek = `${teksKutipan} ${teksSoal}`.trim();
    if (!gabunganCek) {
      setTerjemahanAktif(null);
      return;
    }

    const polaId = /\b(anda|evaluasi|peringatan|jawaban|berdasarkan|mode teks|pilar|kompetensi|selama sesi|saya bina|ceritakan|bagaimana)\b/;
    const polaEn = /\b(your|evaluation|warning|responses|based on|pillars|competency|during this session|i am bina|could you|walk me through)\b/;

    const kutipanTampakId = polaId.test(teksKutipan);
    const kutipanTampakEn = polaEn.test(teksKutipan);
    const soalTampakId = polaId.test(teksSoal);
    const soalTampakEn = polaEn.test(teksSoal);

    const perluTerjemah =
      (langTarget === 'en' && (kutipanTampakId || (soalTampakId && !soalTampakEn))) ||
      (langTarget === 'id' && ((kutipanTampakEn && !kutipanTampakId) || (soalTampakEn && !soalTampakId)));

    if (!perluTerjemah) {
      setTerjemahanAktif(null);
      return;
    }

    const sidik = `${targetRole}_${modeSimulasi}_${metrikDasar.skorKeseluruhan}_${metrikDasar.durasiSesiFormatted}_${daftarPertanyaan.length}_${langTarget}_v2`;
    const cacheKey = `intervu_eval_trans_${sidik}`;
    try {
      const cached = localStorage.getItem(cacheKey);
      if (cached) {
        const parsed = JSON.parse(cached);
        if (parsed && typeof parsed === 'object') {
          setTerjemahanAktif({ bahasa: langTarget, ...parsed });
          return;
        }
      }
    } catch {}

    // Terjemahan cepat deterministik untuk kutipan template standar sementara menunggu AI terjemah penuh
    if (langTarget === 'en' && kutipanTampakId) {
      const modeLabelEn =
        modeSimulasi === 'video' ? 'video mode' : modeSimulasi === 'suara' ? 'voice mode' : 'text mode';
      const matchPeringatan = (metrikDasar.kutipanEvaluasiBina || '').match(/menerima\s+(\d+)\s+peringatan/i);
      const kalimatPeringatan = matchPeringatan
        ? ` During this session you received ${matchPeringatan[1]} warning(s) for non-substantive responses, which reduced your overall score.`
        : '';
      const kalimatGagal = /gagal total|adalah nol/i.test(metrikDasar.kutipanEvaluasiBina || '')
        ? ' Therefore, your overall score is zero.'
        : '';
      setTerjemahanAktif({
        bahasa: 'en',
        kutipan_bina: `Competency evaluation for ${targetRole} in ${modeLabelEn} is assessed from your answer substance and clarity based on Bina's 4 evaluation pillars at MeIntervUAI.${kalimatPeringatan}${kalimatGagal}`,
      });
    }

    let batal = false;
    api
      .terjemahkanEvaluasiSimulasi({
        target_bahasa: langTarget,
        kutipan_bina: metrikDasar.kutipanEvaluasiBina,
        catatan_postur: metrikDasar.catatanPosturDominan,
        daftar_pertanyaan: daftarPertanyaan,
      })
      .then((res) => {
        if (batal || !res?.terjemahan) return;
        setTerjemahanAktif({ bahasa: langTarget, ...res.terjemahan });
        try {
          localStorage.setItem(cacheKey, JSON.stringify(res.terjemahan));
        } catch {}
      })
      .catch(() => {});

    return () => {
      batal = true;
    };
  }, [bahasa, targetRole, modeSimulasi, metrikDasar.kutipanEvaluasiBina, metrikDasar.catatanPosturDominan, metrikDasar.skorKeseluruhan, metrikDasar.durasiSesiFormatted, daftarPertanyaan]);

  const metrik = useMemo(() => {
    if (!terjemahanAktif || terjemahanAktif.bahasa !== (bahasa === 'en' ? 'en' : 'id')) {
      return metrikDasar;
    }
    return {
      ...metrikDasar,
      kutipanEvaluasiBina: terjemahanAktif.kutipan_bina || metrikDasar.kutipanEvaluasiBina,
      catatanPosturDominan: terjemahanAktif.catatan_postur || metrikDasar.catatanPosturDominan,
    };
  }, [metrikDasar, terjemahanAktif, bahasa]);

  const daftarPertanyaanTampil = useMemo(() => {
    if (
      !terjemahanAktif ||
      terjemahanAktif.bahasa !== (bahasa === 'en' ? 'en' : 'id') ||
      !Array.isArray(terjemahanAktif.daftar_pertanyaan)
    ) {
      return daftarPertanyaan;
    }
    return daftarPertanyaan.map((item, idx) => {
      const tr = terjemahanAktif.daftar_pertanyaan?.[idx];
      if (!tr) return item;
      return {
        ...item,
        pertanyaan: tr.pertanyaan || item.pertanyaan,
        kekuatanCAR: Array.isArray(tr.kekuatanCAR) && tr.kekuatanCAR.length > 0 ? tr.kekuatanCAR : item.kekuatanCAR,
        areaPeningkatan: Array.isArray(tr.areaPeningkatan) && tr.areaPeningkatan.length > 0 ? tr.areaPeningkatan : item.areaPeningkatan,
        rekomendasiJawabanBina: tr.rekomendasiJawabanBina || item.rekomendasiJawabanBina,
        poinKunciBina: Array.isArray(tr.poinKunciBina) && tr.poinKunciBina.length > 0 ? tr.poinKunciBina : item.poinKunciBina,
        contohJawabanKonkret: tr.contohJawabanKonkret || item.contohJawabanKonkret,
      };
    });
  }, [daftarPertanyaan, terjemahanAktif, bahasa]);

  // State Accordion per pertanyaan (Default pertanyaan pertama terbuka)
  const [openIds, setOpenIds] = useState<Record<string, boolean>>(() => {
    const initial: Record<string, boolean> = {};
    if (daftarPertanyaan.length > 0) {
      initial[daftarPertanyaan[0].id] = true;
    }
    return initial;
  });

  const handleToggle = (id: string) => {
    setOpenIds((prev) => ({
      ...prev,
      [id]: !prev[id],
    }));
  };

  const handleBukaSemua = () => {
    const semua: Record<string, boolean> = {};
    daftarPertanyaan.forEach((q) => {
      semua[q.id] = true;
    });
    setOpenIds(semua);
  };

  const handleTutupSemua = () => {
    setOpenIds({});
  };

  // Unduh Laporan PDF melalui Web Print Dialog dengan style teroptimasi
  const handleUnduhPDF = () => {
    // Buka semua accordion agar ter-print lengkap
    handleBukaSemua();
    setTimeout(() => {
      window.print();
    }, 250);
  };

  // Label mode interaksi yang ramah dibaca
  const labelModeTeks = useMemo(() => {
    if (modeSimulasi === 'video') {
      return bahasa === 'en' ? 'Video & Body Language Mode' : 'Mode Video & Bahasa Tubuh';
    }
    if (modeSimulasi === 'suara') {
      return bahasa === 'en' ? 'Dedicated Voice Mode' : 'Mode Interaksi Suara';
    }
    return bahasa === 'en' ? 'Interactive Text Mode' : 'Mode Percakapan Teks';
  }, [modeSimulasi, bahasa]);

  // Penentuan status kelayakan umum berdasarkan skor riil
  const statusLabel = useMemo(() => {
    if (belumAdaJawaban) return dict.bento.statusBelumAdaJawaban;
    if (metrik.skorKeseluruhan >= 85) return dict.bento.statusSangatBaik;
    if (metrik.skorKeseluruhan >= 70) return dict.bento.statusBaik;
    if (metrik.skorKeseluruhan >= 50) return dict.bento.statusCukup;
    if (metrik.skorKeseluruhan >= 30) return dict.bento.statusPerluLatihan;
    return dict.bento.statusTidakLolos;
  }, [belumAdaJawaban, metrik.skorKeseluruhan, dict]);

  const tagPersentil = useMemo(() => {
    if (belumAdaJawaban || metrik.skorKeseluruhan === 0) {
      return dict.bento.tagBelumDinilai;
    }
    return dict.bento.tagPersentil(metrik.persentilKandidat, targetRole);
  }, [belumAdaJawaban, metrik.skorKeseluruhan, metrik.persentilKandidat, dict, targetRole]);

  const subjudulAccordionTeks = useMemo(() => {
    if (modeSimulasi !== 'video') {
      return bahasa === 'en'
        ? 'Comparative breakdown of candidate responses, CAR metric validation, and concrete answer benchmarks.'
        : 'Bedah komparatif respon kandidat, validasi metrik CAR, dan benchmark contoh jawaban konkret.';
    }
    return dict.accordion.subjudulBagian;
  }, [modeSimulasi, bahasa, dict]);

  const isVideo = modeSimulasi === 'video';
  const isSuara = modeSimulasi === 'suara';
  const bahasaTubuhTerukur = !(isVideo && metrik.bahasaTubuh === 0);
  const jumlahPilarTerukur = bahasaTubuhTerukur ? 4 : 3;
  const rataPilarTerukur = Math.round(
    (metrik.metodeCar + metrik.komunikasi + metrik.penguasaanTeknis + (bahasaTubuhTerukur ? metrik.bahasaTubuh : 0)) /
      jumlahPilarTerukur
  );

  const pilarDesktop = [
    { id: 'car', nama: dict.bento.pilarCar, skor: metrik.metodeCar, desc: dict.bento.pilarCarDesc, icon: Target, terukur: true },
    { id: 'kom', nama: dict.bento.pilarKomunikasi, skor: metrik.komunikasi, desc: dict.bento.pilarKomunikasiDesc, icon: MessageSquare, terukur: true },
    { id: 'tek', nama: dict.bento.pilarTeknis, skor: metrik.penguasaanTeknis, desc: dict.bento.pilarTeknisDesc, icon: Briefcase, terukur: true },
    isVideo
      ? { id: 'vid', nama: dict.bento.pilarMediaPipe, skor: metrik.bahasaTubuh, desc: dict.bento.pilarMediaPipeDesc, icon: Eye, terukur: bahasaTubuhTerukur }
      : isSuara
      ? { id: 'voc', nama: dict.bento.pilarArtikulasiVokal, skor: metrik.bahasaTubuh, desc: dict.bento.pilarArtikulasiVokalDesc, icon: Volume2, terukur: true }
      : { id: 'gov', nama: dict.bento.pilarKepemimpinan, skor: metrik.bahasaTubuh, desc: dict.bento.pilarKepemimpinanDesc, icon: ShieldCheck, terukur: true },
  ];

  // Geometri SVG ring desktop sidebar (monokromatik putih di atas terakota)
  const ringR = 40;
  const ringKeliling = 2 * Math.PI * ringR;
  const ringProgress = Math.min(100, Math.max(0, metrik.skorKeseluruhan));
  const ringOffset = ringKeliling - (ringProgress / 100) * ringKeliling;
  const ringStroke = '#FFFFFF';

  return (
    <div className="min-h-screen bg-[#F5F1EB] text-[#18181B] font-sans antialiased print:bg-white">
      {/* VARIAN MOBILE (< 768px): Ringkas 2-Tab Anti-Scroll Panjang */}
      <LaporanEvaluasiMobile
        bahasa={bahasa === 'en' ? 'en' : 'id'}
        targetRole={targetRole}
        modeSimulasi={modeSimulasi}
        labelModeTeks={labelModeTeks}
        durasiFormatted={metrik.durasiSesiFormatted}
        skorKeseluruhan={metrik.skorKeseluruhan}
        persentil={metrik.persentilKandidat}
        statusLabel={statusLabel}
        tagPersentil={tagPersentil}
        metodeCar={metrik.metodeCar}
        komunikasi={metrik.komunikasi}
        penguasaanTeknis={metrik.penguasaanTeknis}
        bahasaTubuh={metrik.bahasaTubuh}
        kutipanBina={metrik.kutipanEvaluasiBina}
        catatanPostur={metrik.catatanPosturDominan}
        daftarPertanyaan={daftarPertanyaanTampil}
        belumAdaJawaban={belumAdaJawaban}
        openIds={openIds}
        onToggleSoal={handleToggle}
        onKembaliKeStudio={onKembaliKeStudio}
        onUnduhPDF={handleUnduhPDF}
        dict={dict}
      />

      {/* VARIAN DESKTOP (>= 768px & Print): Split 4:8 Sticky Workspace (UX Opsi 2) + Executive Dark Card (UI Opsi 1) */}
      <div className="hidden md:block print:block max-w-[1440px] w-full mx-auto px-6 lg:px-8 pt-6 pb-12 safe-padding-x space-y-6 print:p-0">
        {/* Top Utility Strip (1 Baris Ringkas) */}
        <header className="flex items-center justify-between gap-4 pb-4 border-b border-stone-200/80 print:border-none">
          <div className="flex items-center gap-4 min-w-0">
            <button
              type="button"
              onClick={onKembaliKeStudio}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-stone-300 bg-white hover:bg-stone-100 text-stone-700 text-sm font-bold transition-colors min-h-[42px] cursor-pointer shrink-0 print:hidden"
            >
              <ArrowLeft className="w-4 h-4 text-stone-600" />
              <span>{dict.header.kembaliKeStudio}</span>
            </button>
            <div className="min-w-0">
              <h1 className="text-xl lg:text-2xl font-black text-stone-900 tracking-tight truncate">
                {dict.header.judulLaporan}
              </h1>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs sm:text-sm text-stone-600 mt-0.5">
                <span className="inline-flex items-center gap-1.5 font-semibold text-stone-800">
                  <Briefcase className="w-3.5 h-3.5 text-stone-400" />
                  {targetRole}
                </span>
                <span className="inline-flex items-center gap-1.5 font-bold text-orange-700">
                  <Layers className="w-3.5 h-3.5" />
                  {labelModeTeks}
                </span>
                <span className="inline-flex items-center gap-1.5 font-mono text-stone-600">
                  <Clock className="w-3.5 h-3.5 text-stone-400" />
                  {metrik.durasiSesiFormatted}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0 print:hidden">
            <button
              type="button"
              onClick={onKembaliKeStudio}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-stone-300 bg-white hover:bg-stone-100 text-stone-800 text-sm font-bold transition-colors min-h-[42px] cursor-pointer"
            >
              <RotateCcw className="w-4 h-4 text-stone-600" />
              <span>{dict.header.latihUlang}</span>
            </button>
            <button
              type="button"
              onClick={handleUnduhPDF}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-orange-700 hover:bg-orange-800 text-white text-sm font-extrabold transition-colors min-h-[42px] cursor-pointer shadow-xs"
            >
              <Download className="w-4 h-4 text-white" />
              <span>{dict.header.unduhPdf}</span>
            </button>
          </div>
        </header>

        {/* SPLIT 4:8 WORKSPACE */}
        <div className="grid grid-cols-12 gap-6 items-start">
          {/* KOLOM KIRI (4/12, STICKY): Executive Dark Score Header + 4 Pillars */}
          <aside className="col-span-12 lg:col-span-4 lg:sticky lg:top-20 rounded-2xl overflow-hidden border border-[#E5DDD5] bg-white shadow-[0_2px_10px_-4px_rgba(28,25,23,0.06)]">
            {/* Blok Atas Oranye Terakota Brand */}
            <div className="bg-orange-700 text-white p-6 space-y-4">
              <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-orange-100">
                <span>{bahasa === 'en' ? 'Evaluation Result' : 'Hasil Evaluasi'}</span>
                {metrik.skorKeseluruhan > 0 && metrik.persentilKandidat < 100 && (
                  <span className="inline-flex items-center gap-1 text-white">
                    <TrendingUp className="w-3.5 h-3.5" />
                    Top {metrik.persentilKandidat}%
                  </span>
                )}
              </div>

              <div className="flex items-center gap-4">
                <div className="relative w-24 h-24 shrink-0 flex items-center justify-center">
                  <svg className="w-24 h-24 -rotate-90" viewBox="0 0 96 96">
                    <circle cx="48" cy="48" r={ringR} stroke="rgba(255,255,255,0.22)" strokeWidth="8" fill="none" />
                    <circle
                      cx="48"
                      cy="48"
                      r={ringR}
                      stroke={ringStroke}
                      strokeWidth="8"
                      strokeDasharray={ringKeliling}
                      strokeDashoffset={ringOffset}
                      strokeLinecap="round"
                      fill="none"
                      className="transition-all duration-700 ease-out"
                    />
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center">
                    <span className="text-3xl font-black font-mono leading-none">{metrik.skorKeseluruhan}</span>
                    <span className="text-[10px] font-bold uppercase text-orange-100 mt-1">
                      {bahasa === 'en' ? 'out of 100' : 'dari 100'}
                    </span>
                  </div>
                </div>

                <div className="min-w-0 space-y-1">
                  <p className="text-base font-extrabold text-white leading-snug">{statusLabel}</p>
                  <p className="text-xs text-orange-100 leading-relaxed">{tagPersentil}</p>
                </div>
              </div>
            </div>

            {/* Blok Bawah Putih: 4 Pilar Kompetensi */}
            <div className="p-6 space-y-4">
              <div className="flex items-center justify-between text-xs">
                <span className="font-extrabold uppercase tracking-wider text-stone-700">
                  {dict.bento.pilarMetrikJudul}
                </span>
                <span className="font-semibold text-stone-400">{dict.bento.standarBadge}</span>
              </div>

              <div className="space-y-3.5">
                {pilarDesktop.map((p) => {
                  const Icon = p.icon;
                  const barCls = !p.terukur ? 'bg-stone-300' : 'bg-orange-700';
                  const textCls = !p.terukur ? 'text-stone-400' : 'text-stone-900';

                  return (
                    <div key={p.id} className="space-y-1">
                      <div className="flex items-center justify-between gap-2 text-xs sm:text-sm">
                        <span className="inline-flex items-center gap-1.5 font-bold text-stone-800 truncate">
                          <Icon className="w-3.5 h-3.5 text-stone-500 shrink-0" />
                          <span className="truncate">{p.nama}</span>
                        </span>
                        <span className={`font-mono font-extrabold shrink-0 ${textCls}`}>
                          {p.terukur ? `${p.skor}%` : dict.bento.pilarTidakDiukur}
                        </span>
                      </div>
                      <div className="w-full h-1.5 bg-stone-100 rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-700 ${barCls}`}
                          style={{ width: `${p.terukur ? p.skor : 0}%` }}
                        />
                      </div>
                      <p className="text-xs text-stone-500 leading-snug">{p.desc}</p>
                    </div>
                  );
                })}
              </div>

              <div className="pt-3 border-t border-stone-100 flex items-center justify-between text-xs sm:text-sm">
                <span className="font-semibold text-stone-600">
                  {dict.bento.rataRataPilarLabel(jumlahPilarTerukur)}
                </span>
                <span className="font-mono font-black text-stone-900">{rataPilarTerukur}%</span>
              </div>
            </div>
          </aside>

          {/* KOLOM KANAN (8/12): Ringkasan Bina + Bedah Per Pertanyaan */}
          <main className="col-span-12 lg:col-span-8 space-y-6">
            {/* Kartu Ringkasan Eksekutif Bina */}
            <section className="bg-white rounded-2xl border border-[#E5DDD5] p-6 shadow-[0_2px_10px_-4px_rgba(28,25,23,0.06)] space-y-4">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <GambarSkeleton
                    src={AVATAR_BINA_SVG}
                    alt="Bina AI"
                    wrapperClassName="w-11 h-11 rounded-full border border-stone-200 overflow-hidden shrink-0"
                    skeletonClassName="rounded-full"
                    className="w-full h-full object-cover"
                  />
                  <div>
                    <h2 className="text-base font-extrabold text-stone-900 leading-tight">
                      {dict.bento.binaExecutiveJudul}
                    </h2>
                    <p className="text-xs text-stone-500">{dict.bento.binaRoleBadge}</p>
                  </div>
                </div>
                <span className="text-xs font-bold uppercase tracking-wider text-orange-700">
                  Scorecard &amp; Feedback
                </span>
              </div>

              <blockquote className="text-sm sm:text-[15px] text-stone-800 italic leading-relaxed">
                &ldquo;{metrik.kutipanEvaluasiBina}&rdquo;
              </blockquote>

              {metrik.catatanPosturDominan && (
                <p className="text-xs sm:text-sm text-stone-600 leading-relaxed pt-2 border-t border-stone-100">
                  {metrik.catatanPosturDominan}
                </p>
              )}
            </section>

            {/* Daftar Evaluasi Mendalam Per Pertanyaan */}
            <section className="space-y-4" aria-label="Detail Evaluasi Per Pertanyaan">
              <div className="flex items-center justify-between gap-3 pb-2 border-b border-stone-200">
                <div>
                  <h2 className="text-lg font-black text-stone-900 tracking-tight">
                    {dict.accordion.judulBagian}
                  </h2>
                  <p className="text-xs sm:text-sm text-stone-600">{subjudulAccordionTeks}</p>
                </div>

                {!belumAdaJawaban && (
                  <div className="flex items-center gap-2 shrink-0 print:hidden">
                    <button
                      type="button"
                      onClick={handleBukaSemua}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold text-stone-600 bg-white hover:bg-stone-100 border border-stone-200 transition-colors min-h-[38px] cursor-pointer"
                    >
                      <ChevronDown className="w-3.5 h-3.5" />
                      <span>{dict.accordion.bukaSemua}</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleTutupSemua}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold text-stone-600 bg-white hover:bg-stone-100 border border-stone-200 transition-colors min-h-[38px] cursor-pointer"
                    >
                      <ChevronUp className="w-3.5 h-3.5" />
                      <span>{dict.accordion.tutupSemua}</span>
                    </button>
                  </div>
                )}
              </div>

              {belumAdaJawaban ? (
                <div className="bg-white rounded-2xl border border-[#E5DDD5] p-8 text-center space-y-3">
                  <FileText className="w-8 h-8 text-stone-400 mx-auto" />
                  <h3 className="text-base font-extrabold text-stone-900">
                    {dict.accordion.kosongPertanyaanJudul}
                  </h3>
                  <p className="text-sm text-stone-600 max-w-lg mx-auto leading-relaxed">
                    {dict.accordion.kosongPertanyaanDesc}
                  </p>
                  <div className="pt-1">
                    <button
                      type="button"
                      onClick={onKembaliKeStudio}
                      className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-orange-700 hover:bg-orange-800 text-white text-sm font-extrabold min-h-[44px] cursor-pointer transition-colors"
                    >
                      <RotateCcw className="w-4 h-4" />
                      <span>{dict.header.latihUlang}</span>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-3.5">
                  {daftarPertanyaanTampil.map((item) => (
                    <QuestionAccordionItem
                      key={item.id}
                      item={item}
                      isOpen={!!openIds[item.id]}
                      onToggle={() => handleToggle(item.id)}
                      dict={dict}
                      modeSimulasi={modeSimulasi}
                    />
                  ))}
                </div>
              )}
            </section>
          </main>
        </div>
      </div>
    </div>
  );
};
export default LaporanEvaluasiWawancara;
