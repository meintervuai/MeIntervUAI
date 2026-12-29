// Komponen Khusus Ruang Simulasi Suara (VoiceRoomDedicated.tsx)
// Redesign Modern Split-View (Desktop Fit to Screen h-[calc(100vh-140px)]) & Sticky Control (Mobile)
// Sesuai Spesifikasi: Dark Charcoal Card (#18181B - #1F1F23), Concentric Audio Wave Rings, 
// Avatar Pria Profesional Bina, Transkrip Independen Putih Bersih (#FFFFFF)

import React, { useState, useRef, useEffect } from 'react';
import { useBahasa } from '../../../i18n';
import { GambarSkeleton } from '../../../components/ui/GambarSkeleton';
import { AVATAR_BINA_SVG } from '../../../assets/ilustrasi';
import { PesanChat } from './types';
import {
  FileText,
  Volume2,
  VolumeX,
  Radio,
  Mic,
  Square,
  MessageSquareText,
  LogOut,
  RotateCcw,
  X,
  User,
} from 'lucide-react';

interface PropertiVoiceRoom {
  targetRole: string;
  daftarPesan: PesanChat[];
  sedangMemutarAudio: boolean;
  sedangMerekam: boolean;
  sedangMerespon: boolean;
  liveTranscriptUser?: string;
  modeInteraksiSuara: 'ptt' | 'handsfree';
  setModeInteraksiSuara: (m: 'ptt' | 'handsfree') => void;
  tampilkanTranskripSuara: boolean;
  setTampilkanTranskripSuara: (t: boolean) => void;
  audioMuted: boolean;
  onToggleMute: () => void;
  onMulaiMerekam: () => void;
  onHentikanMerekam: () => void;
  onPutarAudio: (url?: string) => void;
  onAkhiriSesi?: () => void;
  ujungChatRef: React.RefObject<HTMLDivElement>;
}

export const VoiceRoomDedicated: React.FC<PropertiVoiceRoom> = ({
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
}) => {
  const { t, bahasa } = useBahasa();
  const [sheetTranskripTerbuka, setSheetTranskripTerbuka] = useState<boolean>(false);
  const pointerAktifMicRef = useRef<number | null>(null);

  // Ref untuk shortcut Spacebar (Hands-Free toggle & PTT hold) agar selalu membaca state terbaru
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

  const pesanBinaTerakhir = [...daftarPesan]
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
    <div className="w-full flex-1 min-h-0 flex flex-col md:flex-none md:h-[calc(100vh-168px)] md:min-h-[500px] md:max-h-[760px] animate-fadeIn">
      
      {/* ============================================================== */}
      {/* DESKTOP LAYOUT (TWO-COLUMN 4:8 - SIDEBAR KONTROL + TRANSKRIP)   */}
      {/* ============================================================== */}
      <div className="hidden md:grid md:grid-cols-12 gap-5 h-full overflow-hidden">
        
        {/* KOLOM KIRI (33% / 4 KOLOM - SIDEBAR KONTROL SUARA RINGKAS) */}
        <div className="md:col-span-4 flex flex-col h-full bg-[#18181B] border border-stone-800 rounded-3xl p-5 shadow-xl relative overflow-hidden justify-between">
          
          {/* Subtle Background Glow Oranye Terakota */}
          <div 
            className={`absolute -top-16 -left-16 w-64 h-64 rounded-full blur-3xl pointer-events-none transition-opacity duration-700 ${
              sedangMemutarAudio 
                ? 'bg-orange-600/35 opacity-100 scale-115' 
                : sedangMerekam 
                ? 'bg-emerald-600/30 opacity-100 scale-110'
                : sedangMerespon 
                ? 'bg-amber-600/25 opacity-90'
                : 'bg-orange-600/15 opacity-40'
            }`} 
          />

          {/* 1. Header Ringkas Di Atas Kartu Gelap */}
          <div className="space-y-2.5 pb-3 border-b border-stone-800/80 z-10">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <span className="text-sm text-white font-bold block">
                  {t.simulasiWawancara.modeAudioJudul}
                </span>
                <span className="text-xs lg:text-sm text-orange-400 font-semibold block truncate mt-0.5" title={targetRole}>
                  {targetRole}
                </span>
              </div>

              <button
                type="button"
                onClick={onToggleMute}
                className={`p-2 rounded-xl border transition-colors cursor-pointer shrink-0 min-h-[38px] min-w-[38px] flex items-center justify-center ${
                  audioMuted 
                    ? 'bg-rose-500/20 border-rose-500/40 text-rose-300' 
                    : 'bg-stone-800/80 border-stone-700 text-stone-300 hover:bg-stone-800'
                }`}
                title={audioMuted ? t.simulasiWawancara.nyalakanSpeaker : t.simulasiWawancara.bisukanSpeaker}
              >
                {audioMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4 text-stone-200" />}
              </button>
            </div>

            <button
              type="button"
              onClick={tanganiToggleModeMic}
              className={`w-full px-3 py-1.5 rounded-xl text-xs lg:text-sm font-bold border transition-all flex items-center justify-center gap-1.5 cursor-pointer min-h-[38px] ${
                modeInteraksiSuara === 'handsfree'
                  ? 'bg-orange-500/20 border-orange-500/40 text-orange-300'
                  : 'bg-stone-800/80 border-stone-700 text-stone-300 hover:bg-stone-800'
              }`}
              title={t.simulasiWawancara.modePttLabel}
            >
              <Radio className="w-3.5 h-3.5 text-orange-400 shrink-0" />
              <span className="truncate">
                {modeInteraksiSuara === 'handsfree'
                  ? t.simulasiWawancara.modeHandsFree
                  : t.simulasiWawancara.modePushToTalk}
              </span>
            </button>
          </div>

          {/* 2. Area Tengah: Avatar Bina & Concentric Audio Rings Proporsional */}
          <div className="flex-1 flex flex-col items-center justify-center relative py-4 z-10">
            <div className="relative flex items-center justify-center">
              <div 
                className={`absolute w-44 h-44 rounded-full border transition-all duration-700 pointer-events-none ${
                  sedangMemutarAudio ? 'border-orange-500/35 scale-110 opacity-90' : sedangMerekam ? 'border-emerald-500/35 scale-110 opacity-90' : 'border-white/10 opacity-20 scale-95'
                }`} 
              />
              <div 
                className={`absolute w-36 h-36 rounded-full border transition-all duration-500 pointer-events-none ${
                  sedangMemutarAudio ? 'border-orange-400/50 scale-105 opacity-100' : sedangMerekam ? 'border-emerald-400/50 scale-105 opacity-100' : 'border-white/15 opacity-25'
                }`} 
              />

              {/* Avatar Pria Profesional Bina */}
              <div className={`relative w-24 h-24 rounded-full p-1 transition-all duration-300 shadow-2xl ${
                sedangMemutarAudio
                  ? 'ring-4 ring-orange-500 shadow-orange-500/40 scale-105'
                  : sedangMerekam
                  ? 'ring-4 ring-emerald-500 shadow-emerald-500/40 scale-105'
                  : sedangMerespon
                  ? 'ring-4 ring-amber-500/80'
                  : 'ring-2 ring-stone-700/80'
              }`}>
                <div className="w-full h-full rounded-full overflow-hidden bg-stone-900 border-2 border-stone-800">
                  <GambarSkeleton
                    src={AVATAR_BINA_SVG}
                    alt="Bina - Head of Talent Acquisition"
                    wrapperClassName="w-full h-full rounded-full"
                    skeletonClassName="rounded-full bg-stone-700/80"
                    className="w-full h-full object-cover"
                  />
                </div>
              </div>
            </div>

            {/* Teks Status Dinamis & Live Transcript Kandidat */}
            <div className="text-center mt-4 space-y-1.5 z-10 w-full px-1">
              <h3 className="text-base font-bold text-white tracking-wide">
                {sedangMemutarAudio ? (
                  <span className="text-orange-400">{t.simulasiWawancara.binaBicara}</span>
                ) : sedangMerekam ? (
                  <span className="text-emerald-400">
                    {t.simulasiWawancara.binaMendengar}
                  </span>
                ) : sedangMerespon ? (
                  <span className="text-amber-400">{t.simulasiWawancara.binaBerpikir}</span>
                ) : (
                  <span>{t.simulasiWawancara.siapMendengarkan}</span>
                )}
              </h3>

              {sedangMerekam && (
                <div className="p-2.5 rounded-xl bg-stone-900/90 border border-emerald-500/40 text-left max-h-24 overflow-y-auto animate-fadeIn">
                  <p className="text-sm text-stone-200 italic leading-relaxed">
                    "{liveTranscriptUser || '...'}"
                  </p>
                </div>
              )}

              <p className="text-xs text-stone-400">
                Bina - Head of Talent Acquisition
              </p>
            </div>
          </div>

          {/* 3. Area Bawah: Tombol Utama Oranye Terakota (Pointer Events Anti-Stuck) */}
          <div className="pt-2 z-10">
            <button
              type="button"
              disabled={!sedangMerekam && (sedangMerespon || sedangMemutarAudio)}
              onPointerDown={tanganiPointerDownMic}
              onPointerUp={tanganiPointerUpMic}
              onPointerCancel={tanganiPointerUpMic}
              onClick={tanganiKlikMic}
              className={`w-full py-3.5 px-5 rounded-2xl font-extrabold text-sm flex items-center justify-center gap-2.5 transition-all cursor-pointer shadow-lg select-none touch-none min-h-[48px] ${
                sedangMerekam
                  ? 'bg-rose-600 hover:bg-rose-700 text-white scale-[0.99] ring-4 ring-rose-500/35'
                  : modeInteraksiSuara === 'handsfree'
                  ? 'bg-emerald-600 hover:bg-emerald-500 text-white ring-4 ring-emerald-500/20'
                  : 'bg-[#EA580C] hover:bg-[#C84B11] text-white ring-4 ring-orange-500/20 hover:scale-[1.01] active:scale-[0.99]'
              } disabled:opacity-40 disabled:pointer-events-none`}
            >
              {sedangMerekam ? <Square className="w-4 h-4 fill-current" /> : <Mic className="w-5 h-5" />}
              <span>{labelTombolMic}</span>
              {(sedangMerekam || (!sedangMerespon && !sedangMemutarAudio)) && (
                <span className="text-xs font-semibold opacity-85">
                  (Space)
                </span>
              )}
            </button>
          </div>

        </div>

        {/* KOLOM KANAN (67% / 8 KOLOM - PANEL TRANSKRIP REAL-TIME LUAS) */}
        <div className="md:col-span-8 flex flex-col h-full bg-white border border-stone-200/90 rounded-3xl shadow-sm overflow-hidden">
          
          {/* Header Kartu Transkrip (Bersih Tanpa Kotak/Pill Warna Pastel) */}
          <div className="flex items-center justify-between px-6 py-4 border-b border-stone-200/80 bg-white">
            <div className="flex items-center gap-2.5">
              <FileText className="w-4 h-4 text-orange-700 shrink-0" />
              <h3 className="text-base font-extrabold text-stone-900 tracking-tight">
                {t.simulasiWawancara.transkripEvaluasiJudul}
              </h3>
            </div>
            <span className="text-sm font-semibold text-stone-600">
              {daftarPesan.length} {t.simulasiWawancara.jumlahInteraksi}
            </span>
          </div>

          {/* Body Transkrip Independen Scrollable */}
          <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-3.5 scrollbar-thin">
            {daftarPesan.map((pesan) => {
              const adalahBina = pesan.pengirim === 'pewawancara';
              return (
                <div
                  key={pesan.id}
                  className={`flex flex-col ${adalahBina ? 'items-start' : 'items-end'}`}
                >
                  <div className="flex items-center gap-2 mb-1 px-1">
                    {adalahBina ? (
                      <>
                        <div className="w-5 h-5 rounded-full overflow-hidden border border-orange-200 shrink-0 bg-orange-50">
                          <GambarSkeleton
                            src={AVATAR_BINA_SVG}
                            alt="Bina"
                            wrapperClassName="w-full h-full rounded-full"
                            skeletonClassName="rounded-full"
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <span className="text-xs font-bold text-stone-800">
                          Bina (Head of Talent Acquisition)
                        </span>
                        {pesan.audio_url && (
                          <button
                            type="button"
                            onClick={() => onPutarAudio(pesan.audio_url)}
                            className="text-orange-700 hover:text-orange-800 inline-flex items-center gap-1 font-bold text-xs ml-1 cursor-pointer"
                            title={t.simulasiWawancara.dengarkanUlangJudul}
                          >
                            <Volume2 className="w-3.5 h-3.5" /> {t.simulasiWawancara.putarUlangAudio}
                          </button>
                        )}
                      </>
                    ) : (
                      <>
                        <span className="text-xs font-bold text-stone-700">
                          {pesan.nama}
                        </span>
                        <div className="w-5 h-5 rounded-full bg-orange-100 text-orange-800 flex items-center justify-center shrink-0">
                          <User className="w-3 h-3" />
                        </div>
                      </>
                    )}
                  </div>

                  {/* Bubble Chat */}
                  <div
                    className={`p-3.5 rounded-2xl text-sm leading-relaxed max-w-[90%] shadow-2xs ${
                      adalahBina
                        ? 'bg-stone-50 border border-stone-200 text-stone-900 rounded-tl-sm'
                        : 'bg-orange-50/80 border border-orange-200 text-stone-900 rounded-tr-sm font-medium'
                    }`}
                  >
                    <p className="whitespace-pre-line">{pesan.teks}</p>
                  </div>
                </div>
              );
            })}

            {/* LIVE BUBBLE KANDIDAT REAL-TIME SAAT MEREKAM / BERBICARA */}
            {sedangMerekam && (
              <div className="flex flex-col items-end animate-fadeIn">
                <div className="flex items-center gap-1.5 mb-1 px-1">
                  <span className="text-xs font-bold text-emerald-700">
                    {t.simulasiWawancara.merekamSuaraLabel}
                  </span>
                  <div className="w-5 h-5 rounded-full bg-emerald-100 text-emerald-800 flex items-center justify-center shrink-0">
                    <User className="w-3 h-3" />
                  </div>
                </div>
                <div className="p-3.5 rounded-2xl text-sm leading-relaxed max-w-[90%] bg-emerald-50/80 border border-emerald-300 text-emerald-950 rounded-tr-sm font-medium shadow-2xs">
                  <p className="whitespace-pre-line italic">
                    "{liveTranscriptUser || t.simulasiWawancara.mendengarkanUcapanPlaceholder}"
                  </p>
                </div>
              </div>
            )}

            <div ref={ujungChatRef} />
          </div>

        </div>

      </div>

      {/* ============================================================== */}
      {/* MOBILE LAYOUT (< 768px - GOOGLE GEMINI LIVE AUDIO-STAGE)        */}
      {/* ============================================================== */}
      <div className="flex md:hidden relative flex-1 min-h-0 w-full flex-col overflow-hidden bg-[#111113] text-white">
        {/* Glow Atmosfer Dinamis */}
        <div
          className={`absolute top-1/4 left-1/2 -translate-x-1/2 w-72 h-72 rounded-full blur-3xl pointer-events-none transition-all duration-700 ${
            sedangMemutarAudio
              ? 'bg-orange-600/35 opacity-100 scale-115'
              : sedangMerekam
              ? 'bg-emerald-600/30 opacity-100 scale-110'
              : sedangMerespon
              ? 'bg-amber-600/25 opacity-90'
              : 'bg-orange-600/15 opacity-45'
          }`}
        />

        {/* 1. Bar Atas Ringkas: Status Live Audio, Target Role & Switch Mode */}
        <div className="relative z-10 px-4 pt-3.5 pb-2 flex items-start justify-between gap-2 shrink-0">
          <div className="min-w-0 flex-1 space-y-1">
            <span className="inline-block px-2.5 py-0.5 rounded-full bg-white/10 border border-white/15 text-[11px] font-bold tracking-wide text-orange-300">
              LIVE AUDIO
            </span>
            <p className="text-xs font-semibold text-white/95 truncate">
              {targetRole}
            </p>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={tanganiToggleModeMic}
              className={`h-9 px-3 rounded-full border text-xs font-bold flex items-center justify-center cursor-pointer transition-colors ${
                modeInteraksiSuara === 'handsfree'
                  ? 'bg-white/10 border-orange-400/70 text-orange-200'
                  : 'bg-white/10 border-white/25 text-white'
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

        {/* 2. Panggung Tengah: Avatar Bina & Concentric Audio Rings */}
        <div className="relative z-10 flex-1 min-h-0 flex flex-col items-center justify-center px-5 text-center">
          <div className="relative flex items-center justify-center">
            <div
              className={`absolute w-52 h-52 rounded-full border transition-all duration-700 pointer-events-none ${
                sedangMemutarAudio
                  ? 'border-orange-500/35 scale-110 opacity-90'
                  : sedangMerekam
                  ? 'border-emerald-500/35 scale-110 opacity-90'
                  : 'border-white/10 scale-95 opacity-30'
              }`}
            />
            <div
              className={`absolute w-40 h-40 rounded-full border transition-all duration-500 pointer-events-none ${
                sedangMemutarAudio
                  ? 'border-orange-400/50 scale-105 opacity-100'
                  : sedangMerekam
                  ? 'border-emerald-400/50 scale-105 opacity-100'
                  : 'border-white/15 scale-95 opacity-40'
              }`}
            />

            <div
              className={`relative w-28 h-28 rounded-full p-1 transition-all duration-300 shadow-2xl ${
                sedangMemutarAudio
                  ? 'ring-4 ring-orange-500 shadow-orange-500/40 scale-105'
                  : sedangMerekam
                  ? 'ring-4 ring-emerald-500 shadow-emerald-500/40 scale-105'
                  : sedangMerespon
                  ? 'ring-4 ring-amber-500/80'
                  : 'ring-2 ring-stone-700'
              }`}
            >
              <div className="w-full h-full rounded-full overflow-hidden bg-stone-900 border-2 border-stone-800">
                <GambarSkeleton
                  src={AVATAR_BINA_SVG}
                  alt="Bina - Head of Talent Acquisition"
                  wrapperClassName="w-full h-full rounded-full"
                  skeletonClassName="rounded-full bg-stone-700/80"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>
          </div>

          <div className="mt-5 space-y-1 max-w-xs">
            <h3 className="text-sm font-bold tracking-wide">
              {sedangMemutarAudio ? (
                <span className="text-orange-400">{t.simulasiWawancara.binaBicara}</span>
              ) : sedangMerekam ? (
                <span className="text-emerald-400">{t.simulasiWawancara.binaMendengar}</span>
              ) : sedangMerespon ? (
                <span className="text-amber-400">{t.simulasiWawancara.binaBerpikir}</span>
              ) : (
                <span className="text-white">{t.simulasiWawancara.siapMendengarkan}</span>
              )}
            </h3>
            <p className="text-xs text-stone-400">
              Bina - Head of Talent Acquisition
            </p>
          </div>
        </div>

        {/* 3. Kartu Subtitle Aktif Ala Gemini Live */}
        <div className="relative z-10 shrink-0 px-3.5 pb-2.5">
          <div className="rounded-2xl bg-white/8 backdrop-blur-md border border-white/15 px-3.5 py-2.5 text-white">
            {sedangMerekam ? (
              <div className="space-y-1">
                <span className="text-xs font-bold text-emerald-300 flex items-center gap-1.5">
                  <Mic className="w-3.5 h-3.5" />
                  <span>{t.simulasiWawancara.binaMendengar}</span>
                </span>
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

        {/* 4. Bottom Circular Call-Control Dock Ala Google Gemini Live */}
        <div className="relative z-10 shrink-0 bg-[#111113] border-t border-white/10 px-4 pt-2.5 pb-[max(14px,env(safe-area-inset-bottom))]">
          <p className="text-xs font-semibold text-stone-300 text-center mb-2.5 truncate">
            {labelTombolMic}
          </p>

          <div className="flex items-center justify-between max-w-[260px] mx-auto gap-4">
            {/* Tombol 1: Speaker */}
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

            {/* Tombol 2 (Tengah 60px): MIC / STOP Utama */}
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

            {/* Tombol 3: Buka Transkrip Lengkap */}
            <button
              type="button"
              onClick={() => setSheetTranskripTerbuka(true)}
              aria-label={t.simulasiWawancara.bukaTranskrip}
              className="relative w-12 h-12 rounded-full bg-stone-800 border border-stone-700 text-white active:bg-stone-700 flex items-center justify-center cursor-pointer transition-colors"
            >
              <MessageSquareText className="w-5 h-5" />
              {daftarPesan.length > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[20px] h-5 px-1 rounded-full bg-orange-600 text-white text-[10px] font-bold flex items-center justify-center">
                  {daftarPesan.length}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* 5. Bottom Sheet Transkrip Lengkap (z-[75], Figure-Ground Dimming) */}
        {sheetTranskripTerbuka && (
          <div
            className="fixed inset-0 z-[75] bg-black/65 backdrop-blur-xs flex flex-col justify-end animate-fadeIn"
            onClick={() => setSheetTranskripTerbuka(false)}
          >
            <div
              className="bg-[#FAF8F5] rounded-t-3xl max-h-[78dvh] flex flex-col shadow-2xl overflow-hidden text-stone-900"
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
                    {daftarPesan.length} {t.simulasiWawancara.jumlahInteraksi}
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
                {daftarPesan.map((pesan) => {
                  const adalahBina = pesan.pengirim === 'pewawancara';
                  return (
                    <div
                      key={pesan.id}
                      className={`p-3.5 rounded-2xl text-sm leading-relaxed ${
                        adalahBina
                          ? 'bg-white border border-stone-200 text-stone-900'
                          : 'bg-orange-50/80 border border-orange-200/80 text-stone-900 ml-6 font-medium'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 font-bold text-xs mb-1">
                        <span className={adalahBina ? 'text-stone-800' : 'text-stone-700'}>
                          {adalahBina ? 'Bina' : pesan.nama}
                        </span>
                        {adalahBina && pesan.audio_url && (
                          <button
                            type="button"
                            onClick={() => onPutarAudio(pesan.audio_url)}
                            className="inline-flex items-center gap-1 text-orange-800 text-xs font-bold min-h-[32px] px-1 cursor-pointer"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            <span>{t.simulasiWawancara.putarUlangAudio}</span>
                          </button>
                        )}
                      </div>
                      <p className="text-sm whitespace-pre-line">{pesan.teks}</p>
                    </div>
                  );
                })}

                {sedangMerekam && (
                  <div className="p-3 rounded-2xl text-sm leading-relaxed bg-white border border-emerald-300 text-emerald-950 ml-6 font-medium animate-fadeIn">
                    <div className="flex items-center gap-1.5 font-bold text-xs mb-1 text-emerald-800">
                      <Mic className="w-3.5 h-3.5 text-emerald-700" />
                      <span>{t.simulasiWawancara.binaMendengar}</span>
                    </div>
                    <p className="whitespace-pre-line italic">
                      "{liveTranscriptUser || '...'}"
                    </p>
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
