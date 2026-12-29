/**
 * Komponen Khusus Ruang Simulasi Video & Evaluasi Bahasa Tubuh (VideoRoomDedicated.tsx)
 * Berdasarkan User Mockup Desain (media_1793290849010_571d9bae.jpg)
 * Panel Kiri (58%): Video Avatar Bina + PiP Kamera User (Skeleton Overlay) + 4 Telemetry Chips + PTT CTA
 * Panel Kanan (42%): Transkrip & Evaluasi Real-Time + Inline AI Vision Alert Card
 * Mematuhi: FE-04 (useBahasa), FE-06 (Split-View / Responsive), UX-11, UX-16, UX-18 & Anti-Slop (No pulsing dot, no em-dash)
 */

import React, { useState, useEffect, useRef } from 'react';
import { useBahasa } from '../../../i18n';
import { PesanChat } from './types';
import { usePostureAnalysis } from '../hooks/usePostureAnalysis';
import type { TelemetriSampel } from './evaluasi/evaluasiTypes';
import {
  Volume2,
  VolumeX,
  Mic,
  Square,
  Camera,
  CameraOff,
  SwitchCamera,
  RotateCcw,
  AlertTriangle,
  MessageSquareText,
  LogOut,
  X,
} from 'lucide-react';

interface PropertiVideoRoom {
  targetRole: string;
  daftarPesan: PesanChat[];
  sedangMemutarAudio: boolean;
  sedangMerekam: boolean;
  sedangMerespon: boolean;
  liveTranscriptUser?: string;
  modeInteraksiSuara: 'ptt' | 'handsfree';
  setModeInteraksiSuara: (m: 'ptt' | 'handsfree') => void;
  audioMuted: boolean;
  onToggleMute: () => void;
  onMulaiMerekam: () => void;
  onHentikanMerekam: () => void;
  onPutarAudio: (url?: string) => void;
  onAkhiriSesi?: () => void;
  ujungChatRef: React.RefObject<HTMLDivElement>;
  onTambahPesan?: (pesan: PesanChat) => void;
  // Sampel telemetri MediaPipe nyata saat kandidat menjawab, diteruskan
  // ke parent untuk direkam per soal dan dipakai laporan evaluasi.
  onSampelTelemetri?: (sampel: TelemetriSampel) => void;
}

export const VideoRoomDedicated: React.FC<PropertiVideoRoom> = ({
  targetRole,
  daftarPesan,
  sedangMemutarAudio,
  sedangMerekam,
  sedangMerespon,
  liveTranscriptUser = '',
  modeInteraksiSuara,
  setModeInteraksiSuara,
  audioMuted,
  onToggleMute,
  onMulaiMerekam,
  onHentikanMerekam,
  onPutarAudio,
  onAkhiriSesi,
  ujungChatRef,
  onSampelTelemetri,
}) => {
  const { t, bahasa } = useBahasa();
  const [daftarPesanLokal, setDaftarPesanLokal] = useState<PesanChat[]>(daftarPesan);
  // State overlay alert HUD mengambang di kanan atas panggung video avatar Bina
  const [hudAlert, setHudAlert] = useState<{ judul: string; teks: string; tipe: string } | null>(null);
  // State Bottom Sheet transkrip lengkap khusus layar seluler ala Google Gemini Live
  const [sheetTranskripTerbuka, setSheetTranskripTerbuka] = useState<boolean>(false);
  const pointerAktifMicRef = useRef<number | null>(null);

  // Ref untuk shortcut Spacebar PTT / Hands-Free agar selalu membaca state terbaru
  const spaceHeldRef = useRef<boolean>(false);
  const sedangMerekamRef = useRef<boolean>(sedangMerekam);
  const sedangMeresponRef = useRef<boolean>(sedangMerespon);
  const sedangMemutarAudioRef = useRef<boolean>(sedangMemutarAudio);
  const modeInteraksiRef = useRef<'ptt' | 'handsfree'>(modeInteraksiSuara);
  const onMulaiMerekamRef = useRef(onMulaiMerekam);
  const onHentikanMerekamRef = useRef(onHentikanMerekam);

  useEffect(() => {
    sedangMerekamRef.current = sedangMerekam;
    sedangMeresponRef.current = sedangMerespon;
    sedangMemutarAudioRef.current = sedangMemutarAudio;
    modeInteraksiRef.current = modeInteraksiSuara;
    onMulaiMerekamRef.current = onMulaiMerekam;
    onHentikanMerekamRef.current = onHentikanMerekam;
  }, [sedangMerekam, sedangMerespon, sedangMemutarAudio, modeInteraksiSuara, onMulaiMerekam, onHentikanMerekam]);

  useEffect(() => {
    const isEditableElement = (target: EventTarget | null): boolean => {
      if (!(target instanceof HTMLElement)) return false;
      const tag = target.tagName;
      return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable;
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code !== 'Space' && e.key !== ' ') return;
      if (isEditableElement(e.target)) return;
      e.preventDefault();
      if (e.repeat) return;
      if (!sedangMerekamRef.current && (sedangMeresponRef.current || sedangMemutarAudioRef.current)) return;

      if (modeInteraksiRef.current === 'ptt') {
        if (!sedangMerekamRef.current) {
          spaceHeldRef.current = true;
          onMulaiMerekamRef.current();
        }
      } else {
        if (sedangMerekamRef.current) {
          onHentikanMerekamRef.current();
        } else {
          onMulaiMerekamRef.current();
        }
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.code !== 'Space' && e.key !== ' ') return;
      if (isEditableElement(e.target)) return;
      e.preventDefault();
      if (spaceHeldRef.current) {
        spaceHeldRef.current = false;
        onHentikanMerekamRef.current();
      }
    };

    const handleBlur = () => {
      if (spaceHeldRef.current) {
        spaceHeldRef.current = false;
        onHentikanMerekamRef.current();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', handleBlur);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', handleBlur);
    };
  }, []);

  // Sinkronkan daftar pesan dari parent saat bertambah
  useEffect(() => {
    setDaftarPesanLokal(daftarPesan);
  }, [daftarPesan]);

  // Aktifkan Hook Analisis Postur & MediaPipe Tasks Vision
  const {
    videoRef,
    canvasRef,
    telemetri,
    daftarKamera,
    mulaiKamera,
    hentikanKamera,
    gantiKamera,
    pasangUlangStream,
  } = usePostureAnalysis({
    sedangBicara: sedangMerekam,
    onSampelTelemetri,
  });

  // Sinkronisasi Reaktif HUD Peringatan Mengambang dengan State Telemetri Riil
  // Begitu kondisi tangan atau postur kembali Normal, notifikasi seketika hilang
  useEffect(() => {
    if (telemetri.tangan === 'gestur_tidak_sopan') {
      setHudAlert({
        judul: t.simulasiWawancara.koreksiTanganJudul,
        teks: t.simulasiWawancara.alertTanganTidakSopan,
        tipe: 'gestur_tidak_sopan',
      });
    } else if (telemetri.tangan === 'menghalangi_kamera') {
      setHudAlert({
        judul: t.simulasiWawancara.koreksiTanganJudul,
        teks: t.simulasiWawancara.alertTanganMenghalangi,
        tipe: 'menghalangi_kamera',
      });
    } else if (telemetri.tangan === 'gestur_berlebihan') {
      setHudAlert({
        judul: t.simulasiWawancara.koreksiTanganJudul,
        teks: t.simulasiWawancara.alertTanganBerlebihan,
        tipe: 'gestur_berlebihan',
      });
    } else if (telemetri.tangan === 'menyentuh_wajah') {
      setHudAlert({
        judul: t.simulasiWawancara.koreksiTanganJudul,
        teks: t.simulasiWawancara.alertTanganMenyentuh,
        tipe: 'menyentuh_wajah',
      });
    } else if (telemetri.ekspresi === 'mengejek') {
      setHudAlert({
        judul: t.simulasiWawancara.koreksiEkspresiJudul,
        teks: t.simulasiWawancara.alertEkspresiMengejek,
        tipe: 'ekspresi_mengejek',
      });
    } else if (telemetri.ekspresi === 'marah') {
      setHudAlert({
        judul: t.simulasiWawancara.koreksiEkspresiJudul,
        teks: t.simulasiWawancara.alertEkspresiMarah,
        tipe: 'ekspresi_marah',
      });
    } else if (telemetri.ekspresi === 'konyol') {
      setHudAlert({
        judul: t.simulasiWawancara.koreksiEkspresiJudul,
        teks: t.simulasiWawancara.alertEkspresiKonyol,
        tipe: 'ekspresi_konyol',
      });
    } else if (telemetri.arahPandangan === 'tidak_terdeteksi') {
      setHudAlert({
        judul: t.simulasiWawancara.koreksiFokusJudul,
        teks: t.simulasiWawancara.alertFokusTidakTerdeteksi,
        tipe: 'fokus_pergi',
      });
    } else if (telemetri.arahPandangan !== 'kamera') {
      setHudAlert({
        judul: t.simulasiWawancara.koreksiFokusJudul,
        teks: t.simulasiWawancara.alertFokusMenatapSekitar,
        tipe: 'fokus_sekitar',
      });
    } else if (telemetri.postur === 'miring' || telemetri.postur === 'bungkuk') {
      setHudAlert({
        judul: t.simulasiWawancara.koreksiPosturJudul,
        teks: t.simulasiWawancara.alertPosturMiring,
        tipe: 'postur',
      });
    } else {
      // Jika status telemetri Normal (tangan normal, postur tegak), langsung hilangkan notif seketika
      setHudAlert(null);
    }
  }, [telemetri.tangan, telemetri.postur, telemetri.ekspresi, telemetri.arahPandangan, t]);

  // State deteksi ukuran layar mobile vs desktop agar ref tidak ganda di DOM
  const [isMobile, setIsMobile] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      return window.innerWidth < 768;
    }
    return false;
  });

  useEffect(() => {
    const handleResize = () => {
      setIsMobile(window.innerWidth < 768);
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Pasang ulang stream ke elemen <video> jika viewport berpindah antara mobile <-> desktop
  useEffect(() => {
    if (telemetri.kameraAktif) {
      pasangUlangStream();
    }
  }, [isMobile, telemetri.kameraAktif, pasangUlangStream]);

  // Jalankan kamera saat komponen terpasang di layar dan hentikan bersih saat unmount
  useEffect(() => {
    mulaiKamera();
    return () => {
      hentikanKamera();
    };
  }, [mulaiKamera, hentikanKamera]);

  // Handler tunggal Pointer Events untuk mencegah double-fire touch + mouse serta stuck recording
  const tanganiPointerDownMic = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (modeInteraksiSuara !== 'ptt') return;
    if (!sedangMerekam && (sedangMerespon || sedangMemutarAudio)) return;
    e.preventDefault();
    pointerAktifMicRef.current = e.pointerId;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Abaikan bila perangkat menolak pointer capture
    }
    onMulaiMerekam();
  };

  const tanganiPointerUpMic = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (modeInteraksiSuara !== 'ptt') return;
    if (pointerAktifMicRef.current === e.pointerId) {
      pointerAktifMicRef.current = null;
      try {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
          e.currentTarget.releasePointerCapture(e.pointerId);
        }
      } catch {
        // Abaikan bila capture sudah dilepas
      }
    }
    onHentikanMerekam();
  };

  const tanganiKlikMic = () => {
    if (modeInteraksiSuara !== 'handsfree') return;
    if (!sedangMerekam && (sedangMerespon || sedangMemutarAudio)) return;
    if (sedangMerekam) {
      onHentikanMerekam();
    } else {
      onMulaiMerekam();
    }
  };

  const tanganiToggleModeMic = () => {
    if (sedangMerekam) {
      onHentikanMerekam();
    }
    setModeInteraksiSuara(modeInteraksiSuara === 'ptt' ? 'handsfree' : 'ptt');
  };

  const pesanTerfilter = daftarPesanLokal.filter((p) => !p.kondisi_terdeteksi);
  const pesanBinaTerakhir = [...pesanTerfilter]
    .reverse()
    .find((p) => p.pengirim === 'pewawancara');

  const labelTombolMic = sedangMerekam
    ? modeInteraksiSuara === 'ptt'
      ? t.simulasiWawancara.lepasKirimCta
      : t.simulasiWawancara.ketukKirimCta
    : sedangMerespon
    ? t.simulasiWawancara.mengevaluasiCta
    : sedangMemutarAudio
    ? t.simulasiWawancara.binaSedangBicara
    : modeInteraksiSuara === 'ptt'
    ? t.simulasiWawancara.tahanBicaraCta
    : t.simulasiWawancara.ketukBicaraCta;

  return (
    <div className="w-full flex-1 min-h-0 flex flex-col md:flex-none md:h-[calc(100vh-168px)] md:min-h-[480px] md:max-h-[780px] animate-fadeIn">
      {/* ============================================================== */}
      {/* DESKTOP LAYOUT (SPLIT-VIEW 2-KOLOM 50% : 50% PROPORSIONAL)       */}
      {/* ============================================================== */}
      <div className="hidden md:grid md:grid-cols-12 gap-5 h-full min-h-0 overflow-hidden">
        {/* ============================================================== */}
        {/* PANEL KIRI (50% / 6 KOLOM) - VIDEO UTAMA & KONTROL TELEMETRI    */}
        {/* ============================================================== */}
        <div className="md:col-span-6 flex flex-col h-full min-h-0 bg-[#18181B] border border-stone-800 rounded-3xl p-4 shadow-xl justify-between relative overflow-hidden">
          {/* 1. Header Bar di Atas Kartu */}
          <div className="flex items-center justify-between pb-2.5 border-b border-stone-800/90 z-10 shrink-0">
            <div className="flex items-center gap-2 truncate">
              <span className="text-sm text-white font-bold tracking-tight">
                {t.simulasiWawancara.judulModeVideo}
              </span>
              <span className="text-stone-600">|</span>
              <span className="text-sm text-amber-400 font-semibold truncate" title={targetRole}>
                {targetRole}
              </span>
            </div>

            {/* Kontrol Cepat: Toggle Kamera, Ganti Kamera & Mute Audio */}
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => (telemetri.kameraAktif ? hentikanKamera() : mulaiKamera())}
                className={`p-2 rounded-xl border transition-colors cursor-pointer min-h-[44px] min-w-[44px] flex items-center justify-center ${
                  telemetri.kameraAktif
                    ? 'bg-stone-800/90 border-stone-700 text-stone-200 hover:bg-stone-800'
                    : 'bg-rose-500/20 border-rose-500/40 text-rose-300'
                }`}
                title={telemetri.kameraAktif ? t.simulasiWawancara.matikanKamera : t.simulasiWawancara.nyalakanKamera}
              >
                {telemetri.kameraAktif ? (
                  <Camera className="w-4 h-4" />
                ) : (
                  <CameraOff className="w-4 h-4" />
                )}
              </button>

              {daftarKamera.length > 1 && telemetri.kameraAktif && (
                <button
                  type="button"
                  onClick={gantiKamera}
                  className="p-2 rounded-xl border bg-stone-800/90 border-stone-700 text-stone-200 hover:bg-stone-800 transition-colors cursor-pointer min-h-[44px] min-w-[44px] flex items-center justify-center"
                  title={t.simulasiWawancara.gantiKamera}
                  aria-label={t.simulasiWawancara.gantiKamera}
                >
                  <SwitchCamera className="w-4 h-4" />
                </button>
              )}

              <button
                type="button"
                onClick={onToggleMute}
                className={`p-2 rounded-xl border transition-colors cursor-pointer min-h-[44px] min-w-[44px] flex items-center justify-center ${
                  audioMuted
                    ? 'bg-rose-500/20 border-rose-500/40 text-rose-300'
                    : 'bg-stone-800/90 border-stone-700 text-stone-200 hover:bg-stone-800'
                }`}
                title={audioMuted ? t.simulasiWawancara.nyalakanSpeaker : t.simulasiWawancara.bisukanSpeaker}
              >
                {audioMuted ? (
                  <VolumeX className="w-4 h-4" />
                ) : (
                  <Volume2 className="w-4 h-4" />
                )}
              </button>
            </div>
          </div>

          {/* 2. Panggung Video Utama: Feed Kamera Real-Time Kandidat + Overlay MediaPipe */}
          <div className="flex-1 min-h-0 my-2.5 rounded-2xl bg-stone-950 border border-stone-800 relative overflow-hidden flex items-center justify-center">
            {/* Badge Live Video & Status AI di Sudut Kiri Atas */}
            <div className="absolute top-3 left-3 z-30 flex items-center gap-2">
              <div className="px-3 py-1 rounded-full bg-black/60 backdrop-blur-md border border-stone-700/60 text-white text-xs font-bold shadow-md">
                <span>{t.simulasiWawancara.badgeLiveVideo}</span>
              </div>
              {telemetri.kameraAktif && (
                <div
                  className={`px-2.5 py-1 rounded-full bg-black/60 backdrop-blur-md border border-stone-700/60 text-xs font-semibold tracking-wider shadow-md ${
                    telemetri.sedangMemuatModel ? 'text-amber-300' : 'text-emerald-400'
                  }`}
                >
                  {telemetri.sedangMemuatModel ? 'AI Loading' : 'AI Active'}
                </div>
              )}
            </div>

            {/* Video Streaming Real-Time Kandidat (Mirrored) + Overlay Skeleton MediaPipe */}
            <div className="w-full h-full flex items-center justify-center bg-black relative">
              {!isMobile && (
                <>
                  <video
                    ref={videoRef}
                    autoPlay
                    playsInline
                    muted
                    className={`w-full h-full object-cover scale-x-[-1] ${telemetri.kameraAktif ? 'block' : 'hidden'}`}
                  />
                  <canvas
                    ref={canvasRef}
                    className={`absolute inset-0 w-full h-full object-cover scale-x-[-1] pointer-events-none ${telemetri.kameraAktif ? 'block' : 'hidden'}`}
                  />
                </>
              )}

              {!telemetri.kameraAktif && (
                <div className="w-full h-full flex flex-col items-center justify-center p-4 text-center bg-stone-900 text-stone-300 gap-3">
                  <CameraOff className="w-9 h-9 text-stone-500" />
                  <span className="text-xs font-semibold text-stone-300">
                    {t.simulasiWawancara.kameraNonaktif}
                  </span>
                  <button
                    type="button"
                    onClick={() => mulaiKamera()}
                    className="px-4 py-2 rounded-xl bg-[#EA580C] hover:bg-orange-700 text-white text-xs font-bold transition-colors cursor-pointer min-h-[44px]"
                  >
                    {t.simulasiWawancara.nyalakanKamera}
                  </button>
                </div>
              )}

              {/* Pojok Kanan Atas: Status Suara Bina & HUD Alert Telemetri */}
              {(sedangMemutarAudio || hudAlert) && (
                <div className="absolute top-3 right-3 z-30 flex flex-col items-end gap-2 max-w-[260px]">
                  {sedangMemutarAudio && (
                    <div className="px-3 py-1 rounded-xl bg-orange-950/85 border border-orange-500/50 text-orange-200 text-xs font-semibold flex items-center gap-2 shadow-lg">
                      <Volume2 className="w-3.5 h-3.5 text-orange-400" />
                      <span>{t.simulasiWawancara.binaSedangBicara}</span>
                    </div>
                  )}

                  {hudAlert && (
                    <div className="p-2.5 rounded-2xl bg-stone-900/95 backdrop-blur-md border border-amber-500/70 text-amber-200 text-xs shadow-2xl animate-fadeIn flex items-start gap-2">
                      <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                      <div className="space-y-0.5 min-w-0">
                        <span className="font-bold block text-white text-xs leading-tight">
                          {hudAlert.judul}
                        </span>
                        <p className="text-xs text-amber-100/90 leading-relaxed">
                          {hudAlert.teks}
                        </p>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* 3. Bar 4 Indikator Telemetri Bahasa Tubuh (Clean Badge - Bebas Lingkaran Bulat) */}
          <div className="grid grid-cols-4 gap-2 mb-2 shrink-0">
            {/* Telemetri 1: Kontak Mata */}
            <div
              className={`px-2.5 py-1.5 rounded-xl border flex items-center justify-center text-xs font-bold transition-colors ${
                telemetri.kontakMataPersen >= 70
                  ? 'bg-emerald-950/70 border-emerald-500/40 text-emerald-300'
                  : 'bg-amber-950/70 border-amber-500/40 text-amber-300'
              }`}
            >
              <span className="truncate">
                {t.simulasiWawancara.telemetriKontakMata} {telemetri.kontakMataPersen}%
              </span>
            </div>

            {/* Telemetri 2: Postur Tubuh */}
            <div
              className={`px-2.5 py-1.5 rounded-xl border flex items-center justify-center text-xs font-bold transition-colors ${
                telemetri.postur === 'tegak'
                  ? 'bg-emerald-950/70 border-emerald-500/40 text-emerald-300'
                  : 'bg-amber-950/70 border-amber-500/40 text-amber-300'
              }`}
            >
              <span className="truncate">
                {t.simulasiWawancara.telemetriPostur}{' '}
                {telemetri.postur === 'tegak'
                  ? t.simulasiWawancara.telemetriTegak
                  : t.simulasiWawancara.telemetriMiring}
              </span>
            </div>

            {/* Telemetri 3: Bibir / Gerak Bicara */}
            <div
              className={`px-2.5 py-1.5 rounded-xl border flex items-center justify-center text-xs font-bold transition-colors ${
                telemetri.bibirSuara === 'jelas'
                  ? 'bg-emerald-950/70 border-emerald-500/40 text-emerald-300'
                  : 'bg-stone-800 border-stone-700 text-stone-300'
              }`}
            >
              <span className="truncate">
                {t.simulasiWawancara.telemetriBibir}{' '}
                {telemetri.bibirSuara === 'jelas'
                  ? t.simulasiWawancara.telemetriJelas
                  : telemetri.bibirSuara === 'kurang_terbuka'
                  ? t.simulasiWawancara.telemetriKurangTerbuka
                  : t.simulasiWawancara.telemetriNormal}
              </span>
            </div>

            {/* Telemetri 4: Posisi Tangan & Gestur */}
            <div
              className={`px-2.5 py-1.5 rounded-xl border flex items-center justify-center gap-1.5 text-xs font-bold transition-colors ${
                telemetri.tangan === 'gestur_tidak_sopan'
                  ? 'bg-rose-900/90 border-rose-500 text-white shadow-sm'
                  : telemetri.tangan === 'menghalangi_kamera' ||
                    telemetri.tangan === 'menyentuh_wajah' ||
                    telemetri.tangan === 'gestur_berlebihan'
                  ? 'bg-amber-700/80 border-amber-500 text-white shadow-sm'
                  : 'bg-emerald-950/70 border-emerald-500/40 text-emerald-300'
              }`}
            >
              {telemetri.tangan === 'gestur_tidak_sopan' ? (
                <>
                  <AlertTriangle className="w-3.5 h-3.5 text-rose-200" />
                  <span className="truncate">{t.simulasiWawancara.telemetriGesturTidakSopan}</span>
                </>
              ) : telemetri.tangan === 'menghalangi_kamera' ? (
                <>
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-200" />
                  <span className="truncate">{t.simulasiWawancara.telemetriMenghalangiKamera}</span>
                </>
              ) : telemetri.tangan === 'gestur_berlebihan' ? (
                <>
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-200" />
                  <span className="truncate">{t.simulasiWawancara.telemetriGesturBerlebihan}</span>
                </>
              ) : telemetri.tangan === 'menyentuh_wajah' ? (
                <>
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-200" />
                  <span className="truncate">{t.simulasiWawancara.telemetriMenyentuhWajah}</span>
                </>
              ) : (
                <span className="truncate">
                  {t.simulasiWawancara.telemetriTangan} {t.simulasiWawancara.telemetriTanganNormal}
                </span>
              )}
            </div>
          </div>

          {/* 4. Kontrol Utama: Tombol PTT / Ketuk Bicara & Switch */}
          <div className="space-y-1.5 shrink-0">
            <button
              type="button"
              onPointerDown={tanganiPointerDownMic}
              onPointerUp={tanganiPointerUpMic}
              onPointerCancel={tanganiPointerUpMic}
              onClick={tanganiKlikMic}
              disabled={!sedangMerekam && (sedangMerespon || sedangMemutarAudio)}
              className={`w-full py-3 px-6 rounded-2xl font-extrabold text-sm sm:text-base flex items-center justify-center gap-2.5 transition-all shadow-lg select-none touch-none cursor-pointer min-h-[46px] disabled:opacity-45 disabled:pointer-events-none ${
                sedangMerekam
                  ? 'bg-rose-700 hover:bg-rose-800 text-white ring-4 ring-rose-500/30'
                  : sedangMerespon
                  ? 'bg-stone-800 text-stone-400 border border-stone-700 cursor-not-allowed'
                  : 'bg-amber-700 hover:bg-amber-800 text-white active:scale-[0.99]'
              }`}
            >
              {sedangMerekam ? <Square className="w-4 h-4 fill-current" /> : <Mic className="w-5 h-5" />}
              <span>{labelTombolMic}</span>
              {!sedangMerespon && !sedangMemutarAudio && (
                <span className="text-xs font-semibold opacity-85">
                  (Space)
                </span>
              )}
            </button>

            {/* Switch Mode PTT vs Hands-Free */}
            <div className="flex items-center justify-center gap-2 pt-1">
              <span className="text-xs text-stone-400 font-medium">
                {t.simulasiWawancara.modePttLabel}
              </span>
              <button
                type="button"
                onClick={tanganiToggleModeMic}
                className={`w-9 h-5 rounded-full transition-colors relative cursor-pointer min-h-[20px] ${
                  modeInteraksiSuara === 'ptt' ? 'bg-amber-700' : 'bg-stone-700'
                }`}
              >
                <span
                  className={`w-3.5 h-3.5 rounded-full bg-white absolute top-0.5 transition-transform ${
                    modeInteraksiSuara === 'ptt' ? 'left-4.5' : 'left-1'
                  }`}
                />
              </button>
            </div>
          </div>
        </div>

        {/* ============================================================== */}
        {/* PANEL KANAN (50% / 6 KOLOM) - TRANSKRIP & EVALUASI REAL-TIME    */}
        {/* ============================================================== */}
        <div className="md:col-span-6 flex flex-col h-full min-h-0 bg-white border border-stone-200/90 rounded-3xl p-5 shadow-sm overflow-hidden">
          {/* Header Transkrip */}
          <div className="flex items-center justify-between pb-3.5 border-b border-stone-200">
            <div className="flex items-center gap-2">
              <h2 className="text-base font-extrabold text-stone-900 tracking-tight">
                {t.simulasiWawancara.transkripEvaluasiJudul}
              </h2>
              <span className="text-xs sm:text-sm font-semibold text-stone-600">
                ({daftarPesanLokal.length} {t.simulasiWawancara.jumlahInteraksi})
              </span>
            </div>
            <Volume2 className="w-4 h-4 text-stone-400" />
          </div>

          {/* Area Pesan Mengalir */}
          <div className="flex-1 overflow-y-auto p-2 space-y-4 pr-1">
            {daftarPesanLokal
              .filter((p) => !p.kondisi_terdeteksi)
              .map((pesan) => {
                // KASUS 1: BUBBLE BINA (PEWAWANCARA)
                if (pesan.pengirim === 'pewawancara') {
                  return (
                    <div key={pesan.id} className="space-y-1.5 animate-fadeIn">
                      <div className="flex items-center justify-between text-xs sm:text-sm font-bold text-stone-800">
                        <div className="flex items-center gap-1.5">
                          <span>Bina</span>
                          <Volume2 className="w-3.5 h-3.5 text-stone-500" />
                        </div>
                        {pesan.audio_url && (
                          <button
                            type="button"
                            onClick={() => onPutarAudio(pesan.audio_url)}
                            className="text-xs text-amber-700 hover:text-amber-800 font-semibold flex items-center gap-1 cursor-pointer min-h-[30px]"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            <span>{t.simulasiWawancara.putarUlangAudio}</span>
                          </button>
                        )}
                      </div>
                      <div className="p-4 rounded-2xl bg-stone-50 border border-stone-200/90 text-sm sm:text-[15px] text-stone-800 leading-relaxed shadow-2xs">
                        {pesan.teks}
                      </div>
                    </div>
                  );
                }

                // KASUS 2: BUBBLE KANDIDAT
                return (
                  <div key={pesan.id} className="space-y-1 text-right animate-fadeIn">
                    <div className="text-xs sm:text-sm font-bold text-stone-700">{pesan.nama}</div>
                    <div className="p-4 rounded-2xl bg-orange-50/60 border border-orange-200/80 text-sm sm:text-[15px] text-stone-900 leading-relaxed inline-block text-left shadow-2xs">
                      {pesan.teks}
                    </div>
                  </div>
                );
              })}

            {/* Live Transcript Streaming saat bicara */}
            {liveTranscriptUser && (
              <div className="p-3 rounded-xl bg-orange-50/40 border border-orange-200/60 text-sm text-stone-700 italic flex items-start gap-2">
                <Mic className="w-3.5 h-3.5 text-orange-700 shrink-0 mt-0.5" />
                <span>{liveTranscriptUser}</span>
              </div>
            )}

            <div ref={ujungChatRef} />
          </div>
        </div>
      </div>

      {/* ============================================================== */}
      {/* MOBILE LAYOUT (< 768px: GOOGLE GEMINI LIVE CALL-STAGE)          */}
      {/* ============================================================== */}
      <div className="md:hidden relative flex-1 min-h-0 w-full flex flex-col overflow-hidden bg-[#111113]">
        {/* 1. Bar Atas Ringkas: Status Live, Target Role, Switch Kamera & Mode Input */}
        <div className="shrink-0 px-3.5 pt-2.5 pb-2 flex items-center justify-between gap-2">
          <div className="min-w-0 flex-1 space-y-0.5">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="px-2 py-0.5 rounded-full bg-white/10 border border-white/15 text-white text-[11px] font-bold tracking-wide">
                LIVE
              </span>
              {telemetri.kameraAktif && (
                <span
                  className={`px-2 py-0.5 rounded-full bg-white/10 border border-white/15 text-[11px] font-semibold ${
                    telemetri.sedangMemuatModel ? 'text-amber-300' : 'text-emerald-400'
                  }`}
                >
                  {telemetri.sedangMemuatModel ? 'AI...' : 'AI Active'}
                </span>
              )}
            </div>
            <p className="text-xs font-semibold text-white/95 truncate">
              {targetRole}
            </p>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {daftarKamera.length > 1 && telemetri.kameraAktif && (
              <button
                type="button"
                onClick={gantiKamera}
                className="w-9 h-9 rounded-full bg-stone-800/90 border border-white/15 text-white flex items-center justify-center cursor-pointer active:bg-stone-700"
                aria-label={t.simulasiWawancara.gantiKamera}
              >
                <SwitchCamera className="w-4 h-4" />
              </button>
            )}

            <button
              type="button"
              onClick={tanganiToggleModeMic}
              className={`h-9 px-3 rounded-full border text-xs font-bold flex items-center justify-center cursor-pointer transition-colors ${
                modeInteraksiSuara === 'handsfree'
                  ? 'bg-stone-800/90 border-orange-400/70 text-orange-200'
                  : 'bg-stone-800/90 border-white/25 text-white'
              }`}
              title={t.simulasiWawancara.modePttLabel}
            >
              {modeInteraksiSuara === 'handsfree'
                ? bahasa === 'en'
                  ? 'Tap'
                  : 'Ketuk'
                : bahasa === 'en'
                ? 'Hold'
                : 'Tahan'}
            </button>

            <button
              type="button"
              onClick={() => onAkhiriSesi?.()}
              aria-label={t.simulasiWawancara.akhiriSesi}
              className="w-9 h-9 rounded-full bg-rose-600 active:bg-rose-700 text-white flex items-center justify-center cursor-pointer shadow-md transition-colors"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* 2. Panggung Kamera Proporsional Anti-Zoom (object-contain presisi 1:1 dengan MediaPipe) */}
        <div className="flex-1 min-h-0 w-full px-3 flex items-center justify-center overflow-hidden">
          <div className="relative w-full h-full rounded-2xl bg-black border border-white/10 overflow-hidden flex items-center justify-center">
            {/* Peringatan Koreksi Postur/Gestur Melayang di Atas (Zero Layout Shift, Kamera Tetap Statis) */}
            {hudAlert && (
              <div className="absolute inset-x-2.5 top-2.5 z-30 pointer-events-none px-3 py-2 rounded-xl bg-stone-950/90 backdrop-blur-md border border-amber-500/75 text-amber-100 shadow-xl flex items-start gap-2 animate-fadeIn">
                <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <p className="text-xs leading-snug min-w-0">
                  <span className="font-bold text-white mr-1">
                    {hudAlert.judul.replace(/:+$/, '')}:
                  </span>
                  <span className="text-amber-100/95">{hudAlert.teks}</span>
                </p>
              </div>
            )}

            {isMobile && (
              <>
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  className={`w-full h-full object-contain scale-x-[-1] ${telemetri.kameraAktif ? 'block' : 'hidden'}`}
                />
                <canvas
                  ref={canvasRef}
                  className={`absolute inset-0 w-full h-full object-contain scale-x-[-1] pointer-events-none ${telemetri.kameraAktif ? 'block' : 'hidden'}`}
                />
              </>
            )}

            {!telemetri.kameraAktif && (
              <div className="w-full h-full flex flex-col items-center justify-center gap-3 bg-[#18181B] text-stone-300 p-6 text-center">
                <CameraOff className="w-10 h-10 text-stone-500" />
                <span className="text-sm font-semibold text-stone-300">
                  {t.simulasiWawancara.kameraNonaktif}
                </span>
                <button
                  type="button"
                  onClick={() => mulaiKamera()}
                  className="px-4 py-2.5 rounded-full bg-[#EA580C] active:bg-orange-700 text-white text-xs font-bold min-h-[44px] cursor-pointer"
                >
                  {t.simulasiWawancara.nyalakanKamera}
                </button>
              </div>
            )}
          </div>
        </div>

        {/* 3. Panel Telemetri & Subtitle Aktif (Di Bawah Frame Kamera, Bebas Menutup Wajah/Bahu) */}
        <div className="shrink-0 px-3 pt-2.5 pb-2 space-y-2">
          {/* Grid Telemetri 2x2 Presisi (Zero Horizontal Clipping di 320px-430px) */}
          <div className="grid grid-cols-2 gap-1.5">
            <div
              className={`px-2.5 py-1.5 rounded-xl border text-xs font-bold truncate text-center ${
                telemetri.kontakMataPersen >= 70
                  ? 'bg-emerald-950/80 border-emerald-500/45 text-emerald-200'
                  : 'bg-amber-950/85 border-amber-500/50 text-amber-200'
              }`}
            >
              {t.simulasiWawancara.telemetriKontakMata} {telemetri.kontakMataPersen}%
            </div>

            <div
              className={`px-2.5 py-1.5 rounded-xl border text-xs font-bold truncate text-center ${
                telemetri.postur === 'tegak'
                  ? 'bg-emerald-950/80 border-emerald-500/45 text-emerald-200'
                  : 'bg-amber-950/85 border-amber-500/50 text-amber-200'
              }`}
            >
              {t.simulasiWawancara.telemetriPostur}{' '}
              {telemetri.postur === 'tegak'
                ? t.simulasiWawancara.telemetriTegak
                : t.simulasiWawancara.telemetriMiring}
            </div>

            <div
              className={`px-2.5 py-1.5 rounded-xl border text-xs font-bold truncate text-center ${
                telemetri.bibirSuara === 'jelas'
                  ? 'bg-emerald-950/80 border-emerald-500/45 text-emerald-200'
                  : 'bg-stone-900/90 border-white/15 text-stone-200'
              }`}
            >
              {t.simulasiWawancara.telemetriBibir}{' '}
              {telemetri.bibirSuara === 'jelas'
                ? t.simulasiWawancara.telemetriJelas
                : telemetri.bibirSuara === 'kurang_terbuka'
                ? t.simulasiWawancara.telemetriKurangTerbuka
                : t.simulasiWawancara.telemetriNormal}
            </div>

            <div
              className={`px-2.5 py-1.5 rounded-xl border text-xs font-bold flex items-center justify-center gap-1 min-w-0 ${
                telemetri.tangan === 'gestur_tidak_sopan'
                  ? 'bg-rose-900/90 border-rose-500 text-white'
                  : telemetri.tangan === 'menghalangi_kamera' ||
                    telemetri.tangan === 'menyentuh_wajah' ||
                    telemetri.tangan === 'gestur_berlebihan'
                  ? 'bg-amber-800/90 border-amber-400 text-white'
                  : 'bg-emerald-950/80 border-emerald-500/45 text-emerald-200'
              }`}
            >
              {telemetri.tangan !== 'normal' && <AlertTriangle className="w-3.5 h-3.5 shrink-0" />}
              <span className="truncate">
                {telemetri.tangan === 'gestur_tidak_sopan'
                  ? t.simulasiWawancara.telemetriGesturTidakSopan
                  : telemetri.tangan === 'menghalangi_kamera'
                  ? t.simulasiWawancara.telemetriMenghalangiKamera
                  : telemetri.tangan === 'gestur_berlebihan'
                  ? t.simulasiWawancara.telemetriGesturBerlebihan
                  : telemetri.tangan === 'menyentuh_wajah'
                  ? t.simulasiWawancara.telemetriMenyentuhWajah
                  : `${t.simulasiWawancara.telemetriTangan} ${t.simulasiWawancara.telemetriTanganNormal}`}
              </span>
            </div>
          </div>

          {/* Kartu Subtitle Aktif Ala Gemini Live */}
          <div className="rounded-2xl bg-white/8 border border-white/15 px-3.5 py-2.5 text-white">
            {sedangMerekam ? (
              <div className="space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-emerald-300 flex items-center gap-1.5">
                    <Mic className="w-3.5 h-3.5" />
                    <span>{t.simulasiWawancara.binaMendengar}</span>
                  </span>
                </div>
                <p className="text-xs text-stone-100 leading-relaxed line-clamp-3 italic">
                  {liveTranscriptUser || '...'}
                </p>
              </div>
            ) : sedangMerespon ? (
              <div className="space-y-1.5">
                <span className="text-xs font-bold text-amber-300 block">
                  {t.simulasiWawancara.binaBerpikir}
                </span>
                <div className="h-3 w-4/5 rounded bg-white/15 animate-pulse" />
                <div className="h-3 w-3/5 rounded bg-white/10 animate-pulse" />
              </div>
            ) : pesanBinaTerakhir ? (
              <div className="space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-orange-300 flex items-center gap-1.5">
                    <span>Bina</span>
                    {sedangMemutarAudio && <Volume2 className="w-3.5 h-3.5 text-orange-400" />}
                  </span>
                  <div className="flex items-center gap-3">
                    {pesanBinaTerakhir.audio_url && (
                      <button
                        type="button"
                        onClick={() => onPutarAudio(pesanBinaTerakhir.audio_url)}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-orange-300 active:text-orange-100 cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>{t.simulasiWawancara.putarUlangAudio}</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setSheetTranskripTerbuka(true)}
                      className="text-xs font-semibold text-stone-300 active:text-white underline underline-offset-2 cursor-pointer"
                    >
                      {t.simulasiWawancara.bukaTranskrip}
                    </button>
                  </div>
                </div>
                <p
                  onClick={() => setSheetTranskripTerbuka(true)}
                  className="text-[13px] text-white/95 leading-relaxed line-clamp-3 cursor-pointer"
                >
                  {pesanBinaTerakhir.teks}
                </p>
              </div>
            ) : null}
          </div>
        </div>

        {/* 2. Bottom Circular Call-Control Dock Ala Google Gemini Live */}
        <div className="shrink-0 bg-[#111113] border-t border-white/10 px-4 pt-2.5 pb-[max(14px,env(safe-area-inset-bottom))]">
          <p className="text-xs font-semibold text-stone-300 text-center mb-2.5 truncate">
            {labelTombolMic}
          </p>

          <div className="flex items-center justify-between max-w-[310px] mx-auto gap-3">
            {/* Tombol 1: Kamera */}
            <button
              type="button"
              onClick={() => (telemetri.kameraAktif ? hentikanKamera() : mulaiKamera())}
              aria-label={telemetri.kameraAktif ? t.simulasiWawancara.matikanKamera : t.simulasiWawancara.nyalakanKamera}
              className={`w-12 h-12 rounded-full border flex items-center justify-center cursor-pointer transition-colors ${
                telemetri.kameraAktif
                  ? 'bg-stone-800 border-stone-700 text-white active:bg-stone-700'
                  : 'bg-rose-950/90 border-rose-500/70 text-rose-200'
              }`}
            >
              {telemetri.kameraAktif ? <Camera className="w-5 h-5" /> : <CameraOff className="w-5 h-5" />}
            </button>

            {/* Tombol 2: Speaker */}
            <button
              type="button"
              onClick={onToggleMute}
              aria-label={audioMuted ? t.simulasiWawancara.nyalakanSpeaker : t.simulasiWawancara.bisukanSpeaker}
              className={`w-12 h-12 rounded-full border flex items-center justify-center cursor-pointer transition-colors ${
                audioMuted
                  ? 'bg-rose-950/90 border-rose-500/70 text-rose-200'
                  : 'bg-stone-800 border-stone-700 text-white active:bg-stone-700'
              }`}
            >
              {audioMuted ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
            </button>

            {/* Tombol 3 (Tengah 60px): MIC / STOP Utama */}
            <button
              type="button"
              onPointerDown={tanganiPointerDownMic}
              onPointerUp={tanganiPointerUpMic}
              onPointerCancel={tanganiPointerUpMic}
              onClick={tanganiKlikMic}
              disabled={!sedangMerekam && (sedangMerespon || sedangMemutarAudio)}
              aria-label={labelTombolMic}
              className={`w-[60px] h-[60px] rounded-full flex items-center justify-center shadow-xl touch-none select-none cursor-pointer transition-all disabled:opacity-40 disabled:pointer-events-none ${
                sedangMerekam
                  ? 'bg-rose-600 text-white ring-4 ring-rose-500/40 scale-105'
                  : 'bg-[#EA580C] active:bg-orange-700 text-white ring-4 ring-orange-500/25'
              }`}
            >
              {sedangMerekam ? (
                <Square className="w-6 h-6 fill-current" />
              ) : (
                <Mic className="w-6 h-6" />
              )}
            </button>

            {/* Tombol 4: Buka Transkrip Lengkap */}
            <button
              type="button"
              onClick={() => setSheetTranskripTerbuka(true)}
              aria-label={t.simulasiWawancara.bukaTranskrip}
              className="relative w-12 h-12 rounded-full bg-stone-800 border border-stone-700 text-white active:bg-stone-700 flex items-center justify-center cursor-pointer transition-colors"
            >
              <MessageSquareText className="w-5 h-5" />
              {pesanTerfilter.length > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[20px] h-5 px-1 rounded-full bg-orange-600 text-white text-[10px] font-bold flex items-center justify-center">
                  {pesanTerfilter.length}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* 3. Bottom Sheet Transkrip Lengkap (z-[75], Figure-Ground Dimming) */}
        {sheetTranskripTerbuka && (
          <div
            className="fixed inset-0 z-[75] bg-black/65 backdrop-blur-xs flex flex-col justify-end animate-fadeIn"
            onClick={() => setSheetTranskripTerbuka(false)}
          >
            <div
              className="bg-[#FAF8F5] rounded-t-3xl max-h-[78dvh] flex flex-col shadow-2xl overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="pt-2.5 pb-1 flex justify-center shrink-0">
                <div className="w-10 h-1 rounded-full bg-stone-300" />
              </div>

              <div className="flex items-center justify-between px-4 pb-3 border-b border-stone-200 shrink-0">
                <div className="min-w-0">
                  <h3 className="text-sm font-extrabold text-stone-900">
                    {t.simulasiWawancara.transkripEvaluasiJudul}
                  </h3>
                  <p className="text-xs text-stone-500">
                    {pesanTerfilter.length} {t.simulasiWawancara.jumlahInteraksi}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSheetTranskripTerbuka(false)}
                  aria-label="Tutup"
                  className="w-11 h-11 rounded-full text-stone-700 active:bg-stone-200 flex items-center justify-center cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="flex-1 min-h-0 overflow-y-auto px-4 py-3 space-y-3 pb-[max(20px,env(safe-area-inset-bottom))]">
                {pesanTerfilter.map((pesan) => {
                  const adalahBina = pesan.pengirim === 'pewawancara';
                  return (
                    <div
                      key={pesan.id}
                      className={`p-3.5 rounded-2xl text-sm leading-relaxed ${
                        adalahBina
                          ? 'bg-white border border-stone-200 text-stone-900'
                          : 'bg-orange-50/70 border border-orange-200 text-stone-900 ml-6'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <span className="font-bold text-xs text-stone-800">{pesan.nama}</span>
                        {adalahBina && pesan.audio_url && (
                          <button
                            type="button"
                            onClick={() => onPutarAudio(pesan.audio_url)}
                            className="inline-flex items-center gap-1 text-xs font-bold text-orange-800 active:text-orange-950 min-h-[32px] px-1 cursor-pointer"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            <span>{t.simulasiWawancara.putarUlangAudio}</span>
                          </button>
                        )}
                      </div>
                      <p className="text-sm text-stone-800 whitespace-pre-line">{pesan.teks}</p>
                    </div>
                  );
                })}

                {liveTranscriptUser && (
                  <div className="p-3 rounded-2xl bg-white border border-orange-200 text-sm text-stone-700 italic flex items-start gap-2 ml-6">
                    <Mic className="w-4 h-4 text-orange-700 shrink-0 mt-0.5" />
                    <span>{liveTranscriptUser}</span>
                  </div>
                )}

                <div ref={ujungChatRef} />
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
