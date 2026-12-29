// Halaman Studio Simulasi Wawancara Adaptif (pages/simulasi/SimulasiWawancara.tsx)
// Berdasarkan Riset Praktisi HR (Vina Muliana, Eza Hazami, Yova Beltz, Apri Rokhyadi) & Metode Jev
// Modular Component Architecture (FE-02, FE-06, FE-07):
// - FormPersiapanSimulasi: Seleksi posisi kerja & format (Teks/Suara/Video) dengan Stale-While-Revalidate
// - VoiceRoomDedicated: Dedicated voice orb & waveform visualizer (Gemini Live / ChatGPT Voice Experience)
// - TextRoomChat: Dialog tertulis mengalir adaptif STAR/CAR dengan micro-feedback

import React, { useState, useEffect, useRef, useCallback, lazy, Suspense } from 'react';
import { useSearchParams } from 'react-router-dom';
import { LogOut, MessageSquareText, Mic, Video } from 'lucide-react';
import { NotifikasiToast } from '../../components/ui/NotifikasiToast';
import { api } from '../../services/api';
import { useBahasa } from '../../i18n';
import {
  PesanChat,
  ModeSimulasiTipe,
  KonteksLowonganSimulasi,
  KUNCI_KONTEKS_LOWONGAN_SIMULASI,
} from './komponen/types';
import { FormPersiapanSimulasi } from './komponen/FormPersiapanSimulasi';
import { LayarPersiapanSimulasi } from './komponen/LayarPersiapanSimulasi';
import { HistoriSimulasiList, HistoriSimulasiItem } from './komponen/HistoriSimulasiList';

const VoiceRoomDedicated = lazy(() =>
  import('./komponen/VoiceRoomDedicated').then((m) => ({ default: m.VoiceRoomDedicated }))
);
const VideoRoomDedicated = lazy(() =>
  import('./komponen/VideoRoomDedicated').then((m) => ({ default: m.VideoRoomDedicated }))
);
const TextRoomChat = lazy(() =>
  import('./komponen/TextRoomChat').then((m) => ({ default: m.TextRoomChat }))
);
const LaporanEvaluasiWawancara = lazy(() =>
  import('./komponen/LaporanEvaluasiWawancara').then((m) => ({ default: m.LaporanEvaluasiWawancara }))
);

const preloadLaporanEvaluasi = () => import('./komponen/LaporanEvaluasiWawancara').catch(() => null);
const preloadRuangSimulasi = (mode: ModeSimulasiTipe) => {
  if (mode === 'video') return import('./komponen/VideoRoomDedicated').catch(() => null);
  if (mode === 'suara') return import('./komponen/VoiceRoomDedicated').catch(() => null);
  return import('./komponen/TextRoomChat').catch(() => null);
};

const SkeletonRuangSimulasi: React.FC = () => (
  <div aria-busy="true" className="bg-white rounded-2xl border border-[#E5DDD5] p-6 sm:p-8 min-h-[420px] space-y-4 animate-pulse">
    <div className="h-6 w-52 rounded-lg bg-stone-200/80" />
    <div className="h-64 w-full rounded-xl bg-stone-100/80" />
    <div className="h-11 w-full rounded-xl bg-stone-200/70" />
  </div>
);
import {
  adaptasiRiwayatChatKeEvaluasi,
  apakahJawabanPlaceholder,
  bangunKoreksiPosturNyata,
  hitungMetrikTelemetri,
  hitungRingkasanKeseriusan,
} from './komponen/evaluasi/evaluasiData';
import type { EvaluasiPertanyaanItem, KontakMataPerSoal, TelemetriSampel } from './komponen/evaluasi/evaluasiTypes';

export const SimulasiWawancara: React.FC<{ pengguna: any }> = ({ pengguna }) => {
  const { t, bahasa } = useBahasa();
  const bahasaAktif: 'id' | 'en' = bahasa === 'en' ? 'en' : 'id';
  const [searchParams, setSearchParams] = useSearchParams();
  const modeDariUrlRaw = searchParams.get('mode');
  const roleDariUrl = (searchParams.get('role') || '').trim();
  const dariLowonganUrl = searchParams.get('dari_lowongan') === '1';
  const modeDariUrl: ModeSimulasiTipe | null =
    modeDariUrlRaw === 'teks' || modeDariUrlRaw === 'suara' || modeDariUrlRaw === 'video'
      ? modeDariUrlRaw
      : null;

  // Inisialisasi dari cache lokal browser (Stale-While-Revalidate: FE-07 / UX-17)
  const CACHE_KEY = `intervu_simulasi_kelayakan_${pengguna?.pengguna_id || 'guest'}`;
  const ACTIVE_SESSION_KEY = `intervu_simulasi_sesi_aktif_${pengguna?.pengguna_id || 'guest'}`;
  const HISTORI_KEY = `intervu_histori_simulasi_${pengguna?.pengguna_id || 'guest'}`;

  // Sanitasi pesan agar audio_url base64 WAV besar tidak pernah masuk localStorage (batas 5MB)
  const ringkasPesanUntukCache = (daftar: any[]) =>
    (Array.isArray(daftar) ? daftar : []).map(({ id, pengirim, nama, peran, teks, waktu }) => ({
      id,
      pengirim,
      nama,
      peran,
      teks,
      waktu,
    }));

  const ringkasHistoriUntukCache = (daftar: HistoriSimulasiItem[]) =>
    (Array.isArray(daftar) ? daftar : []).slice(0, 15).map((item) => ({
      ...item,
      riwayat_chat: ringkasPesanUntukCache(item.riwayat_chat || []),
    }));

  const simpanCacheAman = (kunci: string, data: any) => {
    const serialized = JSON.stringify(data);
    try {
      localStorage.setItem(kunci, serialized);
    } catch {
      // Bila kuota penuh oleh cache audio lama, bersihkan cache histori/sesi lalu coba ulang
      try {
        localStorage.removeItem(HISTORI_KEY);
        localStorage.removeItem(ACTIVE_SESSION_KEY);
        localStorage.setItem(kunci, serialized);
      } catch {
        // Jangan pernah biarkan kegagalan cache menjatuhkan UI
      }
    }
  };

  // State Tab Navigasi & Histori Sesi
  const [tabAktif, setTabAktif] = useState<'persiapan' | 'histori'>('persiapan');
  const [daftarHistori, setDaftarHistori] = useState<HistoriSimulasiItem[]>(() => {
    try {
      const raw = localStorage.getItem(HISTORI_KEY);
      if (raw) return JSON.parse(raw);
    } catch {}
    return [];
  });
  const [sedangMemuatHistori, setSedangMemuatHistori] = useState(false);
  const [evaluasiTerpilih, setEvaluasiTerpilih] = useState<HistoriSimulasiItem | null>(null);
  const [evaluasiBaru, setEvaluasiBaru] = useState<HistoriSimulasiItem | null>(null);

  // Cek apakah ada sesi wawancara aktif yang tersimpan di localStorage (< 4 jam)
  // Sesi berbayar token otomatis dipulihkan dan tetap terkunci hingga diselesaikan resmi
  const savedActiveSession = (() => {
    try {
      const raw = localStorage.getItem(ACTIVE_SESSION_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.sesiId && Array.isArray(parsed.daftarPesan) && parsed.daftarPesan.length > 0) {
          const waktuMulai = parsed.waktuMulai || 0;
          const empatJamMs = 4 * 60 * 60 * 1000;
          if (Date.now() - waktuMulai < empatJamMs) {
            return parsed;
          } else {
            localStorage.removeItem(ACTIVE_SESSION_KEY);
          }
        }
      }
    } catch {}
    return null;
  })();

  // Baca cache kelayakan satu kali secara atomik (mencegah partial state kosong -> terisi)
  const cachedKelayakan = (() => {
    try {
      const raw = localStorage.getItem(CACHE_KEY);
      if (raw) return JSON.parse(raw);
    } catch {}
    return null;
  })();

  const cacheKelayakanLengkap = Boolean(
    cachedKelayakan &&
      (cachedKelayakan.bisa_simulasi === false ||
        cachedKelayakan.target_posisi_utama ||
        (Array.isArray(cachedKelayakan.posisi_rekomendasi) && cachedKelayakan.posisi_rekomendasi.length > 0))
  );

  // State Inisialisasi, Saldo Token Reaktif & Kelayakan
  const [saldoTokenState, setSaldoTokenState] = useState<number>(() => pengguna?.saldo_token ?? 1000);
  const [targetRole, setTargetRole] = useState(() => {
    if (savedActiveSession?.targetRole) return savedActiveSession.targetRole;
    if (roleDariUrl) return roleDariUrl;
    if (cachedKelayakan?.target_posisi_utama) return cachedKelayakan.target_posisi_utama;
    if (Array.isArray(cachedKelayakan?.posisi_rekomendasi) && cachedKelayakan.posisi_rekomendasi.length > 0) {
      return cachedKelayakan.posisi_rekomendasi[0];
    }
    return '';
  });
  const [modeSimulasi, setModeSimulasi] = useState<ModeSimulasiTipe>(
    () => savedActiveSession?.modeSimulasi || modeDariUrl || 'teks'
  );
  const [konteksLowongan, setKonteksLowongan] = useState<KonteksLowonganSimulasi | null>(() => {
    if (savedActiveSession?.konteksLowongan) return savedActiveSession.konteksLowongan;
    try {
      const raw = sessionStorage.getItem(KUNCI_KONTEKS_LOWONGAN_SIMULASI);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object' && (parsed.perusahaan || parsed.ringkasan_kebutuhan)) {
          return parsed;
        }
      }
    } catch {}
    return null;
  });
  const [tampilkanEvaluasi, setTampilkanEvaluasi] = useState<boolean>(false);

  useEffect(() => {
    if (pengguna?.saldo_token !== undefined) {
      setSaldoTokenState(pengguna.saldo_token);
    }
  }, [pengguna?.saldo_token]);
  const [daftarRoleSaran, setDaftarRoleSaran] = useState<string[]>(() =>
    Array.isArray(cachedKelayakan?.posisi_rekomendasi) ? cachedKelayakan.posisi_rekomendasi : []
  );
  const [kelayakan, setKelayakan] = useState<{
    bisa_simulasi: boolean;
    alasan: string;
    alasan_en?: string;
    cv_tersedia: boolean;
    kontak_terisi: boolean;
    edukasi_terisi: boolean;
    pengalaman_atau_proyek_terisi?: boolean;
    keahlian_terisi?: boolean;
    cv_teranalisis: boolean;
  }>(() => ({
    bisa_simulasi: cachedKelayakan?.bisa_simulasi ?? true,
    alasan: cachedKelayakan?.alasan || '',
    alasan_en: cachedKelayakan?.alasan_en || '',
    cv_tersedia: cachedKelayakan?.cv_tersedia ?? true,
    kontak_terisi: cachedKelayakan?.kontak_terisi ?? true,
    edukasi_terisi: cachedKelayakan?.edukasi_terisi ?? true,
    pengalaman_atau_proyek_terisi: cachedKelayakan?.pengalaman_atau_proyek_terisi ?? true,
    keahlian_terisi: cachedKelayakan?.keahlian_terisi ?? true,
    cv_teranalisis: cachedKelayakan?.cv_teranalisis ?? false,
  }));
  const [sedangMemeriksaKelayakan, setSedangMemeriksaKelayakan] = useState(() => !cacheKelayakanLengkap);
  // Pulihkan & kunci otomatis sesi aktif yang sudah dibayar tokennya hingga diselesaikan resmi
  const [sesiAktif, setSesiAktif] = useState(() => Boolean(savedActiveSession));
  const [sesiId, setSesiId] = useState(() => savedActiveSession?.sesiId || '');

  // Sinkronkan mode, posisi target, & konteks lowongan bila datang dari Beranda (?mode=) atau Lowongan (?role=)
  useEffect(() => {
    if (!sesiAktif) {
      if (modeDariUrl) setModeSimulasi(modeDariUrl);
      if (roleDariUrl) {
        setTargetRole(roleDariUrl);
        setTabAktif('persiapan');
      }
      if (dariLowonganUrl) {
        try {
          const raw = sessionStorage.getItem(KUNCI_KONTEKS_LOWONGAN_SIMULASI);
          if (raw) {
            const parsed = JSON.parse(raw);
            if (parsed && typeof parsed === 'object') {
              setKonteksLowongan(parsed);
            }
          }
        } catch {}
      }
    }
  }, [modeDariUrl, roleDariUrl, dariLowonganUrl, sesiAktif]);

  const tanganiUbahKonteksLowongan = (konteks: KonteksLowonganSimulasi | null) => {
    const judulSebelumnya = konteksLowongan?.judul;
    setKonteksLowongan(konteks);
    try {
      if (konteks) {
        sessionStorage.setItem(KUNCI_KONTEKS_LOWONGAN_SIMULASI, JSON.stringify(konteks));
      } else {
        sessionStorage.removeItem(KUNCI_KONTEKS_LOWONGAN_SIMULASI);
      }
    } catch {}

    if (!konteks) {
      if (dariLowonganUrl || roleDariUrl) {
        const nextParams = new URLSearchParams(searchParams);
        nextParams.delete('dari_lowongan');
        nextParams.delete('role');
        setSearchParams(nextParams, { replace: true });
      }
      if (judulSebelumnya && targetRole === judulSebelumnya) {
        setTargetRole(daftarRoleSaran[0] || '');
      }
    }
  };
  const [sedangMemuatMulai, setSedangMemuatMulai] = useState(false);
  const [sedangMenyusunEvaluasi, setSedangMenyusunEvaluasi] = useState(false);
  const [tahapProgresEvaluasi, setTahapProgresEvaluasi] = useState<1 | 2 | 3>(1);
  const [evaluasiSiapMasuk, setEvaluasiSiapMasuk] = useState<HistoriSimulasiItem | null>(null);
  const [sesiSiapMasuk, setSesiSiapMasuk] = useState<{ sesiId: string; pesanAwal: PesanChat } | null>(null);
  const [konfirmasiAkhiriTerbuka, setKonfirmasiAkhiriTerbuka] = useState(false);
  
  // State Percakapan Chat & Audio Engine
  const [daftarPesan, setDaftarPesan] = useState<PesanChat[]>(() => savedActiveSession?.daftarPesan || []);
  const [inputJawaban, setInputJawaban] = useState('');
  const [sedangMerespon, setSedangMerespon] = useState(false);
  const [notif, setNotif] = useState<{ teks: string; tipe: 'sukses' | 'gagal' | 'info' } | null>(null);

  // Khusus Mode Suara & Video (Default Mobile: Tap Toggle ala Gemini Live, Desktop: PTT + Spacebar)
  const [sedangMerekam, setSedangMerekam] = useState(false);
  const [sedangMemutarAudio, setSedangMemutarAudio] = useState(false);
  const [modeInteraksiSuara, setModeInteraksiSuara] = useState<'ptt' | 'handsfree'>(() =>
    typeof window !== 'undefined' && window.innerWidth < 768 ? 'handsfree' : 'ptt'
  );
  const [tampilkanTranskripSuara, setTampilkanTranskripSuara] = useState(true);
  const [audioMuted, setAudioMuted] = useState(false);
  const [liveTranscriptUser, setLiveTranscriptUser] = useState('');

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamAktifRef = useRef<MediaStream | null>(null);
  const inginMerekamRef = useRef<boolean>(false);
  const sedangMenyiapkanMicRef = useRef<boolean>(false);
  const liveTranscriptRef = useRef<string>('');
  const audioChunksRef = useRef<Blob[]>([]);
  const audioPlayerRef = useRef<HTMLAudioElement | null>(null);
  const ujungChatRef = useRef<HTMLDivElement>(null);
  const speechRecognitionRef = useRef<any>(null);
  const waktuMulaiRekamRef = useRef<number>(0);
  const waktuMulaiSesiRef = useRef<number>(savedActiveSession?.waktuMulai || Date.now());

  // Rekaman telemetri MediaPipe nyata per soal (mode video saja).
  // Kunci: indeks jawaban kandidat yang sedang dijawab (0 = soal pertama).
  // Nilai: sampel telemetri penuh (kontak mata, postur, tangan, ekspresi
  // wajah, gerakan tangan; 1 per detik, hanya saat wajah terdeteksi dan
  // kandidat sedang merekam jawaban). Tidak ada sampel berarti soal itu
  // tidak terukur, bukan 0 dan bukan estimasi.
  const sampelKontakMataRef = useRef<Map<number, TelemetriSampel[]>>(new Map());
  const daftarPesanRef = useRef<PesanChat[]>(daftarPesan);
  useEffect(() => {
    daftarPesanRef.current = daftarPesan;
  }, [daftarPesan]);

  const tanganiSampelTelemetri = useCallback((sampel: TelemetriSampel) => {
    if (modeSimulasi !== 'video') return;
    const indeksSoal = daftarPesanRef.current.filter((p) => p.pengirim === 'kandidat').length;
    const daftar = sampelKontakMataRef.current.get(indeksSoal) ?? [];
    const waktuDetik = Math.max(0, Math.round((Date.now() - waktuMulaiSesiRef.current) / 1000));
    daftar.push({ ...sampel, waktuDetik });
    sampelKontakMataRef.current.set(indeksSoal, daftar);
  }, [modeSimulasi]);

  // Putar audio otomatis dari pesan terbaru jika mode suara
  const putarAudioBina = (audioUrl?: string) => {
    if (!audioUrl || audioMuted) return;
    try {
      if (audioPlayerRef.current) {
        audioPlayerRef.current.pause();
      }
      const audio = new Audio(audioUrl);
      audioPlayerRef.current = audio;
      setSedangMemutarAudio(true);
      audio.onended = () => setSedangMemutarAudio(false);
      audio.onerror = () => setSedangMemutarAudio(false);
      audio.play().catch((e) => {
        console.warn('Autoplay audio tercegah kebijakan browser:', e);
        setSedangMemutarAudio(false);
      });
    } catch (err) {
      console.error('Gagal memutar audio Bina:', err);
      setSedangMemutarAudio(false);
    }
  };

  // Bersihkan audio saat unmount
  useEffect(() => {
    return () => {
      if (audioPlayerRef.current) {
        audioPlayerRef.current.pause();
      }
    };
  }, []);

  // Auto-scroll ke pesan terbaru
  useEffect(() => {
    if (ujungChatRef.current) {
      ujungChatRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [daftarPesan, sedangMerespon]);

  // Sinkronisasi Persistence Sesi Aktif ke localStorage (FE-07 / UX-17, tanpa audio base64)
  useEffect(() => {
    if (sesiAktif && sesiId && daftarPesan.length > 0) {
      const dataSesi = {
        sesiId,
        targetRole,
        modeSimulasi,
        konteksLowongan,
        daftarPesan: ringkasPesanUntukCache(daftarPesan),
        waktuMulai: waktuMulaiSesiRef.current || Date.now(),
      };
      simpanCacheAman(ACTIVE_SESSION_KEY, dataSesi);
    }
  }, [sesiAktif, sesiId, targetRole, modeSimulasi, konteksLowongan, daftarPesan, ACTIVE_SESSION_KEY]);

  // Peringatan Browser jika pengguna tidak sengaja merefresh tab saat sesi sedang aktif
  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (sesiAktif) {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [sesiAktif]);

  // Cek kelayakan CV & muat daftar posisi rekomendasi dinamis dari database (Zero Hardcode)
  useEffect(() => {
    if (pengguna?.pengguna_id) {
      if (!cacheKelayakanLengkap) {
        setSedangMemeriksaKelayakan(true);
      }

      api.cekKelayakanSimulasi(pengguna.pengguna_id)
        .then((res) => {
          if (res?.status === 'sukses') {
            const dataKelayakan = {
              bisa_simulasi: res.bisa_simulasi,
              alasan: res.alasan || '',
              alasan_en: res.alasan_en || '',
              cv_tersedia: res.cv_tersedia,
              kontak_terisi: res.kontak_terisi,
              edukasi_terisi: res.edukasi_terisi,
              pengalaman_atau_proyek_terisi: res.pengalaman_atau_proyek_terisi ?? false,
              keahlian_terisi: res.keahlian_terisi ?? false,
              cv_teranalisis: res.cv_teranalisis,
            };
            setKelayakan(dataKelayakan);

            // Simpan cache lokal untuk instant render berikutnya (0 ms)
            try {
              localStorage.setItem(CACHE_KEY, JSON.stringify({
                ...dataKelayakan,
                posisi_rekomendasi: res.posisi_rekomendasi || [],
                target_posisi_utama: res.target_posisi_utama || ''
              }));
            } catch {}

            // Rekomendasi posisi murni dari database & CV
            if (Array.isArray(res.posisi_rekomendasi)) {
              setDaftarRoleSaran(res.posisi_rekomendasi);
            }

            // Set posisi default dari CV jika belum dipilih
            if (res.target_posisi_utama && !targetRole) {
              setTargetRole(res.target_posisi_utama);
            }
          }
        })
        .catch(() => {
          setNotif({ teks: 'Gagal memuat kelayakan CV. Pastikan server aktif.', tipe: 'gagal' });
        })
        .finally(() => {
          setSedangMemeriksaKelayakan(false);
        });
    } else {
      setSedangMemeriksaKelayakan(false);
    }
  }, [pengguna?.pengguna_id]);

  const perbaruiSaldoLokal = (saldoBaru?: number | null) => {
    if (typeof saldoBaru !== 'number') return;
    setSaldoTokenState(saldoBaru);
    try {
      const cached = localStorage.getItem('intervu_pengguna');
      if (cached) {
        const parsed = JSON.parse(cached);
        parsed.saldo_token = saldoBaru;
        localStorage.setItem('intervu_pengguna', JSON.stringify(parsed));
        window.dispatchEvent(new Event('storage'));
      }
    } catch {}
  };

  const tanganiMulaiSesi = async () => {
    if (!targetRole.trim()) {
      setNotif({ teks: 'Silakan pilih atau ketikkan posisi pekerjaan yang Anda lamar.', tipe: 'gagal' });
      return;
    }
    setSesiSiapMasuk(null);
    setSedangMemuatMulai(true);
    try {
      const konteksKirim =
        konteksLowongan &&
        (konteksLowongan.perusahaan?.trim() || konteksLowongan.ringkasan_kebutuhan?.trim())
          ? { ...konteksLowongan, judul: targetRole.trim() }
          : null;
      const [res] = await Promise.all([
        api.mulaiSimulasi({
          pengguna_id: pengguna.pengguna_id,
          target_role: targetRole.trim(),
          mode: modeSimulasi,
          bahasa: bahasaAktif,
          konteks_lowongan: konteksKirim,
        }),
        preloadRuangSimulasi(modeSimulasi),
      ]);

      if (res.status === 'sukses' && res.pesan_awal) {
        // Perbarui saldo token reaktif di state aplikasi dan localStorage
        perbaruiSaldoLokal(res.saldo_token);

        // Beri sinyal siap ke LayarPersiapanSimulasi agar progress bar menuntaskan ke 100% sebelum masuk ruang
        setSesiSiapMasuk({
          sesiId: res.sesi_id,
          pesanAwal: res.pesan_awal,
        });
      } else {
        setSedangMemuatMulai(false);
        setSesiSiapMasuk(null);
        setNotif({ teks: res.pesan || 'Gagal memulai simulasi wawancara.', tipe: 'gagal' });
      }
    } catch (err: any) {
      setSedangMemuatMulai(false);
      setSesiSiapMasuk(null);
      setNotif({ teks: `Terjadi kendala jaringan: ${err.message || 'Gagal terhubung'}`, tipe: 'gagal' });
    }
  };

  // Dipanggil tepat setelah LayarPersiapanSimulasi menyelesaikan progres 100%
  const tanganiMasukRuangSetelahLoading = useCallback(() => {
    if (!sesiSiapMasuk) return;
    const { sesiId: idBaru, pesanAwal } = sesiSiapMasuk;
    setSesiId(idBaru);
    setDaftarPesan([pesanAwal]);
    setSesiAktif(true);
    setEvaluasiBaru(null);
    waktuMulaiSesiRef.current = Date.now();
    sampelKontakMataRef.current = new Map();
    setSedangMemuatMulai(false);
    setSesiSiapMasuk(null);

    const biaya = modeSimulasi === 'suara' ? 20 : modeSimulasi === 'video' ? 24 : 10;
    const labelModeNotif =
      modeSimulasi === 'suara'
        ? (bahasaAktif === 'en' ? 'voice' : 'suara')
        : modeSimulasi === 'video'
        ? 'video'
        : (bahasaAktif === 'en' ? 'text' : 'teks');
    setNotif({
      teks:
        bahasaAktif === 'en'
          ? `${labelModeNotif.charAt(0).toUpperCase() + labelModeNotif.slice(1)} interview session started (${biaya} Tokens). Short session (1-8 answers) refunds 50%; 0 answers refunds 100%.`
          : `Sesi wawancara mode ${labelModeNotif} dibuka (${biaya} Token). Sesi singkat (1-8 jawaban) kembali 50%; 0 jawaban kembali 100%.`,
      tipe: 'sukses',
    });

    if ((modeSimulasi === 'suara' || modeSimulasi === 'video') && pesanAwal.audio_url) {
      window.setTimeout(() => {
        putarAudioBina(pesanAwal.audio_url);
      }, 250);
    }
  }, [sesiSiapMasuk, modeSimulasi]);

  const tanganiKirimPesan = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const jawabanBersih = inputJawaban.trim();
    if (!jawabanBersih || sedangMerespon) return;

    const pesanKandidat: PesanChat = {
      id: `usr_${Date.now()}`,
      pengirim: 'kandidat',
      nama: pengguna.nama_pengguna || (bahasaAktif === 'en' ? 'You (Candidate)' : 'Anda (Kandidat)'),
      teks: jawabanBersih,
      waktu: bahasaAktif === 'en' ? 'Just now' : 'Baru saja'
    };

    const riwayatBaru = [...daftarPesan, pesanKandidat];
    setDaftarPesan(riwayatBaru);
    setInputJawaban('');
    setSedangMerespon(true);

    try {
      const res = await api.kirimJawabanSimulasi({
        sesi_id: sesiId,
        pengguna_id: pengguna.pengguna_id,
        target_role: targetRole,
        jawaban_kandidat: jawabanBersih,
        riwayat_chat: riwayatBaru,
        mode: modeSimulasi,
        bahasa: bahasaAktif,
        konteks_lowongan: konteksLowongan,
      });

      if (res.status === 'sukses' && res.pesan_pewawancara) {
        setDaftarPesan([...riwayatBaru, res.pesan_pewawancara]);
      } else {
        setNotif({ teks: res.pesan || 'Gagal menerima tanggapan pewawancara.', tipe: 'gagal' });
      }
    } catch (err: any) {
      setNotif({ teks: 'Koneksi terputus saat merespon.', tipe: 'gagal' });
    } finally {
      setSedangMerespon(false);
    }
  };

  // Logika Merekam Suara Kandidat (Anti Race-Condition & Selalu Bisa Dimatikan)
  const mulaiMerekamSuara = async () => {
    if (sedangMerespon || sedangMemutarAudio || sedangMenyiapkanMicRef.current) return;
    if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') return;

    inginMerekamRef.current = true;
    sedangMenyiapkanMicRef.current = true;

    try {
      setLiveTranscriptUser('');
      liveTranscriptRef.current = '';

      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });

      // Jika user sudah melepas/membatalkan tombol sebelum getUserMedia selesai, hentikan track segera
      if (!inginMerekamRef.current) {
        stream.getTracks().forEach((track) => track.stop());
        sedangMenyiapkanMicRef.current = false;
        setSedangMerekam(false);
        return;
      }

      streamAktifRef.current = stream;
      audioChunksRef.current = [];
      const opsiRecorder =
        typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported('audio/webm')
          ? { mimeType: 'audio/webm' }
          : undefined;
      const mediaRecorder = opsiRecorder ? new MediaRecorder(stream, opsiRecorder) : new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;

      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      mediaRecorder.onstop = async () => {
        const durasiRekamMs = Date.now() - waktuMulaiRekamRef.current;
        const mimeAktual = mediaRecorder.mimeType || 'audio/webm';
        const audioBlob = new Blob(audioChunksRef.current, { type: mimeAktual });
        stream.getTracks().forEach((track) => track.stop());
        if (streamAktifRef.current === stream) {
          streamAktifRef.current = null;
        }
        mediaRecorderRef.current = null;
        setSedangMerekam(false);

        if (durasiRekamMs < 750 && audioBlob.size < 3000 && !liveTranscriptRef.current.trim()) {
          setNotif({ teks: 'Rekaman terlalu singkat (< 1 detik). Coba bicara lebih lama sebelum mengirim.', tipe: 'info' });
          return;
        }
        await prosesAudioKandidat(audioBlob);
      };

      waktuMulaiRekamRef.current = Date.now();
      mediaRecorder.start();
      sedangMenyiapkanMicRef.current = false;
      setSedangMerekam(true);

      // Inisialisasi Web Speech API untuk Live Real-Time Transcription saat kandidat bicara
      const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      if (SpeechRecognition) {
        try {
          const recognizer = new SpeechRecognition();
          recognizer.lang = bahasaAktif === 'en' ? 'en-US' : 'id-ID';
          recognizer.continuous = true;
          recognizer.interimResults = true;

          let akumulasiTeksFinal = '';

          recognizer.onresult = (event: any) => {
            let interimTranscript = '';
            for (let i = event.resultIndex; i < event.results.length; ++i) {
              const item = event.results[i];
              if (item.isFinal) {
                akumulasiTeksFinal += item[0].transcript + ' ';
              } else {
                interimTranscript += item[0].transcript;
              }
            }
            const totalTeks = (akumulasiTeksFinal + interimTranscript).trim();
            if (totalTeks) {
              liveTranscriptRef.current = totalTeks;
              setLiveTranscriptUser(totalTeks);
            }
          };

          recognizer.onerror = (e: any) => {
            console.warn('SpeechRecognition interim error:', e);
          };

          recognizer.start();
          speechRecognitionRef.current = recognizer;
        } catch (e) {
          console.warn('SpeechRecognition tidak dapat dimulai:', e);
        }
      }
    } catch (err) {
      inginMerekamRef.current = false;
      sedangMenyiapkanMicRef.current = false;
      setSedangMerekam(false);
      console.error('Akses mikrofon gagal:', err);
      setNotif({ teks: t.simulasiWawancara.mikrofonTidakAktif, tipe: 'gagal' });
    }
  };

  const hentikanMerekamSuara = () => {
    inginMerekamRef.current = false;
    sedangMenyiapkanMicRef.current = false;

    if (speechRecognitionRef.current) {
      try {
        speechRecognitionRef.current.stop();
      } catch {}
      speechRecognitionRef.current = null;
    }

    const mr = mediaRecorderRef.current;
    if (mr && mr.state !== 'inactive') {
      try {
        mr.stop();
      } catch {
        if (streamAktifRef.current) {
          streamAktifRef.current.getTracks().forEach((track) => track.stop());
          streamAktifRef.current = null;
        }
        mediaRecorderRef.current = null;
      }
    } else if (streamAktifRef.current) {
      streamAktifRef.current.getTracks().forEach((track) => track.stop());
      streamAktifRef.current = null;
    }

    setSedangMerekam(false);
  };

  const prosesAudioKandidat = async (blob: Blob) => {
    const transkripTerkini = liveTranscriptRef.current.trim() || liveTranscriptUser.trim();
    const teksAwalKandidat =
      transkripTerkini.length > 0 ? transkripTerkini : 'Menganalisis audio ucapan Anda...';

    const tempKandidatId = `usr_${Date.now()}`;
    const placeholderKandidat: PesanChat = {
      id: tempKandidatId,
      pengirim: 'kandidat',
      nama: pengguna.nama_pengguna || 'Anda (Kandidat)',
      teks: teksAwalKandidat,
      waktu: 'Baru saja'
    };
    setDaftarPesan((prev) => [...prev, placeholderKandidat]);
    setSedangMerespon(true);

    try {
      // Sanitasi riwayat pesan: buang audio_url base64 besar sebelum dikirim ke backend
      // Mencegah error 'Part exceeded maximum size of 1024KB'
      const riwayatSanitasi = daftarPesan.map(({ id, pengirim, nama, peran, teks, waktu }) => ({
        id,
        pengirim,
        nama,
        peran,
        teks,
        waktu
      }));

      const formData = new FormData();
      formData.append('audio_file', blob, 'rekaman_kandidat.webm');
      formData.append('sesi_id', sesiId);
      formData.append('pengguna_id', pengguna.pengguna_id);
      formData.append('target_role', targetRole);
      formData.append('live_transcript', transkripTerkini);
      formData.append('riwayat_chat_json', JSON.stringify(riwayatSanitasi));
      formData.append('mode', modeSimulasi);
      formData.append('bahasa', bahasaAktif);
      if (konteksLowongan && (konteksLowongan.perusahaan?.trim() || konteksLowongan.ringkasan_kebutuhan?.trim())) {
        formData.append('konteks_lowongan_json', JSON.stringify(konteksLowongan));
      }

      const res = await api.prosesInteraksiSuara(formData);
      if (res.status === 'sukses' && res.pesan_pewawancara) {
        const transkripTeks = res.transkripsi_kandidat && res.transkripsi_kandidat.trim().length > 0
          ? res.transkripsi_kandidat
          : liveTranscriptUser.trim().length > 0
          ? liveTranscriptUser
          : '(Suara kandidat terekam)';
        
        const pesanBina = res.pesan_pewawancara;
        
        // Perbarui pesan kandidat dengan teks transkripsi riil dan tambahkan respons Bina
        setDaftarPesan((prev) => {
          const updated = prev.map((p) => 
            p.id === tempKandidatId ? { ...p, teks: transkripTeks } : p
          );
          return [...updated, pesanBina];
        });

        setLiveTranscriptUser('');

        // Putar langsung audio suara Bina
        if (pesanBina.audio_url) {
          putarAudioBina(pesanBina.audio_url);
        }
      } else {
        // Hapus placeholder jika gagal
        setDaftarPesan((prev) => prev.filter((p) => p.id !== tempKandidatId));
        setNotif({ teks: res.pesan || 'Gagal memproses suara kandidat.', tipe: 'gagal' });
      }
    } catch (err: any) {
      setDaftarPesan((prev) => prev.filter((p) => p.id !== tempKandidatId));
      setNotif({ teks: `Gangguan audio: ${err.message || 'Koneksi gagal'}`, tipe: 'gagal' });
    } finally {
      setSedangMerespon(false);
      setLiveTranscriptUser('');
    }
  };

  // Muat histori simulasi dari backend (dengan cache lokal fallback: FE-07 / UX-17)
  const muatHistori = async () => {
    if (!pengguna?.pengguna_id) {
      setSedangMemuatHistori(false);
      return;
    }
    const sudahAdaCache = localStorage.getItem(HISTORI_KEY) !== null;
    try {
      if (!sudahAdaCache) {
        setSedangMemuatHistori(true);
      }
      const res = await api.ambilHistoriSimulasi(pengguna.pengguna_id);
      if (res.status === 'sukses' && Array.isArray(res.histori)) {
        if (res.histori.length > 0 || daftarHistori.length === 0) {
          const historiRingkas = ringkasHistoriUntukCache(res.histori);
          setDaftarHistori(historiRingkas);
          simpanCacheAman(HISTORI_KEY, historiRingkas);
        }
      }
    } catch (err) {
      console.warn('Gagal memuat histori dari server, memakai cache lokal:', err);
    } finally {
      setSedangMemuatHistori(false);
    }
  };

  useEffect(() => {
    muatHistori();
  }, [pengguna?.pengguna_id]);

  const tanganiAkhiriSesi = async () => {
    setKonfirmasiAkhiriTerbuka(false);
    // Pastikan audio, SpeechRecognition, dan track mikrofon berhenti bersih tanpa mengirim rekaman tersisa
    inginMerekamRef.current = false;
    sedangMenyiapkanMicRef.current = false;
    if (speechRecognitionRef.current) {
      try {
        speechRecognitionRef.current.stop();
      } catch {}
      speechRecognitionRef.current = null;
    }
    if (mediaRecorderRef.current) {
      try {
        mediaRecorderRef.current.onstop = null;
        if (mediaRecorderRef.current.state !== 'inactive') {
          mediaRecorderRef.current.stop();
        }
      } catch {}
      mediaRecorderRef.current = null;
    }
    if (streamAktifRef.current) {
      streamAktifRef.current.getTracks().forEach((track) => track.stop());
      streamAktifRef.current = null;
    }
    setSedangMerekam(false);
    setSedangMemutarAudio(false);

    if (audioPlayerRef.current) {
      audioPlayerRef.current.pause();
    }
    // Hapus sesi aktif dari localStorage dan langsung masuk panggung loading evaluasi
    // secara atomik bersamaan dengan setSesiAktif(false) agar tidak berkedip ke halaman pilih mode
    localStorage.removeItem(ACTIVE_SESSION_KEY);
    setKonfirmasiAkhiriTerbuka(false);
    setTahapProgresEvaluasi(1);
    setEvaluasiSiapMasuk(null);
    setSedangMenyusunEvaluasi(true);
    setSesiAktif(false);

    // Preload chunk LaporanEvaluasiWawancara paralel agar saat bar menyentuh 100% langsung tampil 0ms
    const preloadEvalPromise = preloadLaporanEvaluasi();

    const bahasaAktif = bahasa === 'en' ? 'en' : 'id';
    const durasiDetik = Math.max(0, Math.round((Date.now() - waktuMulaiSesiRef.current) / 1000));
    const durasiMenit = Math.floor(durasiDetik / 60);
    const durasiSisa = durasiDetik % 60;
    const durasiFormatted = `${durasiMenit < 10 ? '0' : ''}${durasiMenit}:${durasiSisa < 10 ? '0' : ''}${durasiSisa}`;

    const riwayatRingkasSelesai = ringkasPesanUntukCache(daftarPesan);

    // Proses auto-refund otomatis di backend (0 jawaban -> 100%, 1-8 jawaban -> 50%, >= 9 jawaban -> 0%)
    if (pengguna?.pengguna_id && sesiId) {
      try {
        const resSelesai = await api.selesaikanSimulasi({
          sesi_id: sesiId,
          pengguna_id: pengguna.pengguna_id,
          mode: modeSimulasi,
          target_role: targetRole,
          riwayat_chat: riwayatRingkasSelesai,
        });
        if (resSelesai?.status === 'sukses' && resSelesai.refund_token > 0) {
          perbaruiSaldoLokal(resSelesai.saldo_token);
          const pesanRefundLokal = bahasaAktif === 'en'
            ? (resSelesai.persen_refund === 100
              ? `Session ended with 0 answers. Full refund +${resSelesai.refund_token} Tokens returned to your balance.`
              : `Short session ended (${resSelesai.jumlah_jawaban ?? 0} answers). +${resSelesai.refund_token} Tokens (50%) returned to your balance.`)
            : (resSelesai.pesan || `Pengembalian +${resSelesai.refund_token} Token telah masuk ke saldo Anda.`);
          setNotif({
            teks: pesanRefundLokal,
            tipe: 'sukses',
          });
        }
      } catch (eRef) {
        console.warn('Info pengembalian token sesi tertunda:', eRef);
      }
    }

    const jumlahPesanKandidat = daftarPesan.filter((p) => p.pengirim === 'kandidat').length;
    const jumlahJawaban = daftarPesan.filter(
      (p) => p.pengirim === 'kandidat' && !apakahJawabanPlaceholder(p.teks)
    ).length;

    // Kebijakan 0 jawaban valid: selesaikan bar halus ke 100% lalu langsung buka laporan skor 0
    if (jumlahJawaban === 0) {
      await preloadEvalPromise;
      const metrikKosong = hitungMetrikTelemetri(
        [],
        { durasiSesiFormatted: durasiFormatted },
        modeSimulasi,
        bahasaAktif,
        daftarPesan
      );
      const itemKosong: HistoriSimulasiItem = {
        id: `eval_kosong_${Date.now()}`,
        sesi_id: sesiId || `sesi_${Date.now()}`,
        target_role: targetRole || 'Candidate',
        mode_simulasi: modeSimulasi,
        skor_keseluruhan: 0,
        persentil: 100,
        skor_car: 0,
        skor_komunikasi: 0,
        skor_teknis: 0,
        skor_bahasa_tubuh: 0,
        kontak_mata_rata_rata: 0,
        catatan_postur: metrikKosong.catatanPosturDominan,
        kutipan_bina: metrikKosong.kutipanEvaluasiBina,
        durasi_formatted: durasiFormatted,
        riwayat_pertanyaan: [],
        riwayat_chat: daftarPesan.map(({ id, pengirim, nama, peran, teks, waktu }) => ({
          id, pengirim, nama, peran, teks, waktu
        })),
        tanggal: new Date().toLocaleDateString('id-ID', {
          day: 'numeric',
          month: 'short',
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        }),
      };
      setTahapProgresEvaluasi(3);
      setEvaluasiSiapMasuk(itemKosong);
      sampelKontakMataRef.current = new Map();
      return;
    }

    setTahapProgresEvaluasi(2);

    const kontakMataPerSoal: KontakMataPerSoal = Array.from({ length: jumlahPesanKandidat }, (_, i) => {
      const sampel = sampelKontakMataRef.current.get(i) ?? [];
      const nilaiKontakMata = sampel
        .map((s) => s.kontakMataPersen)
        .filter((v): v is number => typeof v === 'number');
      return {
        kontakMataPersen: nilaiKontakMata.length > 0
          ? Math.round(nilaiKontakMata.reduce((acc, v) => acc + v, 0) / nilaiKontakMata.length)
          : null,
        jumlahSampel: nilaiKontakMata.length,
        keseriusan: hitungRingkasanKeseriusan(sampel),
        koreksiPosturNyata: bangunKoreksiPosturNyata(sampel, bahasaAktif),
      };
    });

    const daftarSoalDasar = adaptasiRiwayatChatKeEvaluasi(daftarPesan, bahasaAktif, modeSimulasi, kontakMataPerSoal);
    const riwayatSanitasi = daftarPesan.map(({ id, pengirim, nama, peran, teks, waktu }) => ({
      id,
      pengirim,
      nama,
      peran,
      teks,
      waktu,
    }));

    // Agregat telemetri MediaPipe nyata (khusus mode video) untuk dikirim ke AI Evaluator backend
    let telemetriAgregat: Record<string, any> | null = null;
    if (modeSimulasi === 'video') {
      const soalTerukur = kontakMataPerSoal.filter((k) => k.jumlahSampel > 0 || k.keseriusan);
      if (soalTerukur.length > 0) {
        const nilaiMata = soalTerukur
          .map((k) => k.kontakMataPersen)
          .filter((v): v is number => typeof v === 'number');
        const soalSerius = soalTerukur.filter((k) => k.keseriusan);
        const avgField = (fn: (k: typeof soalSerius[number]) => number) =>
          soalSerius.length > 0
            ? Math.round(soalSerius.reduce((a, k) => a + fn(k), 0) / soalSerius.length)
            : 0;
        telemetriAgregat = {
          kontak_mata_rata_rata: nilaiMata.length > 0
            ? Math.round(nilaiMata.reduce((a, v) => a + v, 0) / nilaiMata.length)
            : 0,
          persen_mengejek: avgField((k) => k.keseriusan?.persenMengejek ?? 0),
          persen_marah: avgField((k) => k.keseriusan?.persenMarah ?? 0),
          persen_konyol: avgField((k) => k.keseriusan?.persenKonyol ?? 0),
          persen_senyum: avgField((k) => k.keseriusan?.persenSenyum ?? 0),
          persen_gestur_tidak_sopan: avgField((k) => k.keseriusan?.persenGesturTidakSopan ?? 0),
          persen_gerakan_tangan_besar: avgField((k) => k.keseriusan?.persenGerakanTanganBesar ?? 0),
          persen_menyentuh_wajah: avgField((k) => k.keseriusan?.persenMenyentuhWajah ?? 0),
          persen_menatap_sekitar: avgField((k) => k.keseriusan?.persenMenatapSekitar ?? 0),
          persen_wajah_tidak_terdeteksi: avgField((k) => k.keseriusan?.persenWajahTidakTerdeteksi ?? 0),
          detik_terlama_pergi: Math.max(0, ...soalSerius.map((k) => k.keseriusan?.detikTerlamaPergi ?? 0)),
        };
      }
    }

    // Panggil AI Evaluator Hybrid backend (panggung loading evaluasi sudah aktif sejak sesi diakhiri)
    let daftarSoalFinal = daftarSoalDasar;
    let overrideBackend: {
      skorKeseluruhan?: number;
      metodeCar?: number;
      komunikasi?: number;
      penguasaanTeknis?: number;
      bahasaTubuh?: number;
      kutipanEvaluasiBina?: string;
      durasiSesiFormatted: string;
    } = { durasiSesiFormatted: durasiFormatted };

    try {
      const [resEval] = await Promise.all([
        api.hitungEvaluasiSimulasi({
          target_role: targetRole || 'Candidate',
          mode_simulasi: modeSimulasi,
          riwayat_chat: riwayatSanitasi,
          pengguna_id: pengguna?.pengguna_id,
          telemetri: telemetriAgregat,
          bahasa: bahasaAktif,
          gunakan_ai: true,
          konteks_lowongan: konteksLowongan,
        }),
        preloadEvalPromise,
      ]);

      if (resEval?.status === 'sukses' && resEval.evaluasi) {
        const ev = resEval.evaluasi;
        overrideBackend = {
          skorKeseluruhan: typeof ev.skor_keseluruhan === 'number' ? ev.skor_keseluruhan : undefined,
          metodeCar: typeof ev.skor_dampak_car === 'number' ? ev.skor_dampak_car : undefined,
          komunikasi: typeof ev.skor_keaslian_taktis === 'number' ? ev.skor_keaslian_taktis : undefined,
          penguasaanTeknis: typeof ev.skor_validitas_teknis === 'number' ? ev.skor_validitas_teknis : undefined,
          bahasaTubuh: typeof ev.skor_dimensi_mode === 'number' ? ev.skor_dimensi_mode : (modeSimulasi === 'video' ? 0 : undefined),
          kutipanEvaluasiBina: typeof ev.kutipan_bina === 'string' && ev.kutipan_bina.trim() ? ev.kutipan_bina : undefined,
          durasiSesiFormatted: durasiFormatted,
        };

        if (Array.isArray(ev.daftar_pertanyaan) && ev.daftar_pertanyaan.length > 0) {
          daftarSoalFinal = daftarSoalDasar.map((itemDasar, idx) => {
            const aiItem = ev.daftar_pertanyaan[idx];
            if (!aiItem) return itemDasar;
            const areaAi = Array.isArray(aiItem.area_peningkatan) && aiItem.area_peningkatan.length > 0
              ? aiItem.area_peningkatan
              : itemDasar.areaPeningkatan;
            const temuanVideo = itemDasar.temuanKeseriusan ?? [];
            return {
              ...itemDasar,
              skor: typeof aiItem.skor === 'number' ? aiItem.skor : itemDasar.skor,
              kekuatanCAR: Array.isArray(aiItem.kekuatan_car) && aiItem.kekuatan_car.length > 0
                ? aiItem.kekuatan_car
                : itemDasar.kekuatanCAR,
              areaPeningkatan: [...areaAi, ...temuanVideo.filter((tv) => !areaAi.includes(tv))],
              rekomendasiJawabanBina: aiItem.rekomendasi_bina || itemDasar.rekomendasiJawabanBina,
              poinKunciBina: Array.isArray(aiItem.poin_kunci_bina) && aiItem.poin_kunci_bina.length > 0
                ? aiItem.poin_kunci_bina
                : itemDasar.poinKunciBina,
              contohJawabanKonkret: aiItem.contoh_jawaban_konkret || itemDasar.contohJawabanKonkret,
            };
          });
        }
      }
    } catch (err) {
      console.warn('Evaluasi AI backend tertunda, memakai kalkulasi deterministik ketat:', err);
    }

    setTahapProgresEvaluasi(3);

    const metrikEvaluasi = hitungMetrikTelemetri(
      daftarSoalFinal,
      overrideBackend,
      modeSimulasi,
      bahasaAktif,
      daftarPesan
    );

    const itemHistoriBaru: HistoriSimulasiItem = {
      id: `eval_${Date.now()}`,
      sesi_id: sesiId || `sesi_${Date.now()}`,
      target_role: targetRole || 'Candidate',
      mode_simulasi: modeSimulasi,
      skor_keseluruhan: metrikEvaluasi.skorKeseluruhan,
      persentil: metrikEvaluasi.persentilKandidat,
      skor_car: metrikEvaluasi.metodeCar,
      skor_komunikasi: metrikEvaluasi.komunikasi,
      skor_teknis: metrikEvaluasi.penguasaanTeknis,
      skor_bahasa_tubuh: metrikEvaluasi.bahasaTubuh,
      kontak_mata_rata_rata: metrikEvaluasi.kontakMataRataRata,
      catatan_postur: metrikEvaluasi.catatanPosturDominan,
      kutipan_bina: metrikEvaluasi.kutipanEvaluasiBina,
      durasi_formatted: durasiFormatted,
      riwayat_pertanyaan: daftarSoalFinal,
      riwayat_chat: riwayatSanitasi,
      tanggal: new Date().toLocaleDateString('id-ID', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      }),
    };

    // Simpan ke local cache segera (hanya sesi yang memiliki >= 1 jawaban, bebas audio base64)
    const updateHistori = ringkasHistoriUntukCache([itemHistoriBaru, ...daftarHistori]);
    setDaftarHistori(updateHistori);
    simpanCacheAman(HISTORI_KEY, updateHistori);

    // Simpan ke backend secara asinkron
    if (pengguna?.pengguna_id) {
      api.simpanEvaluasiSimulasi({
        pengguna_id: pengguna.pengguna_id,
        target_role: itemHistoriBaru.target_role,
        mode_simulasi: itemHistoriBaru.mode_simulasi,
        skor_keseluruhan: itemHistoriBaru.skor_keseluruhan,
        persentil: itemHistoriBaru.persentil ?? 100,
        skor_car: itemHistoriBaru.skor_car ?? 0,
        skor_komunikasi: itemHistoriBaru.skor_komunikasi ?? 0,
        skor_teknis: itemHistoriBaru.skor_teknis ?? 0,
        skor_bahasa_tubuh: itemHistoriBaru.skor_bahasa_tubuh ?? 0,
        kontak_mata_rata_rata: itemHistoriBaru.kontak_mata_rata_rata ?? 0,
        catatan_postur: itemHistoriBaru.catatan_postur ?? '',
        kutipan_bina: itemHistoriBaru.kutipan_bina ?? '',
        durasi_formatted: durasiFormatted,
        riwayat_pertanyaan: itemHistoriBaru.riwayat_pertanyaan ?? [],
        riwayat_chat: riwayatSanitasi,
      }).catch((e) => console.warn('Penyimpanan evaluasi backend tertunda:', e));
    }

    // Tandai evaluasi siap agar panggung loading berakselerasi halus ke 100% sebelum membuka laporan
    setEvaluasiSiapMasuk(itemHistoriBaru);
    sampelKontakMataRef.current = new Map();
  };

  // Panggung Loading Khusus Proses Evaluasi (ilustrasi bergantian + progres 100% sinkron)
  if (sedangMenyusunEvaluasi) {
    return (
      <div className="flex-1 flex flex-col w-full bg-[#F5F1EB] font-sans">
        <div className="flex-1 flex flex-col max-w-[1440px] w-full mx-auto px-4 sm:px-6 lg:px-8 pt-3 sm:pt-6 pb-20 md:pb-10 safe-padding-x">
          <LayarPersiapanSimulasi
            varian="evaluasi"
            targetRole={targetRole || 'Candidate'}
            modeSimulasi={modeSimulasi}
            tahapProgres={tahapProgresEvaluasi}
            siapMasuk={Boolean(evaluasiSiapMasuk)}
            onSelesaiMasuk={() => {
              if (evaluasiSiapMasuk) {
                setEvaluasiBaru(evaluasiSiapMasuk);
                setTampilkanEvaluasi(true);
              }
              setEvaluasiSiapMasuk(null);
              setSedangMenyusunEvaluasi(false);
            }}
          />
        </div>
      </div>
    );
  }

  if (evaluasiTerpilih) {
    return (
      <Suspense fallback={<SkeletonRuangSimulasi />}>
        <LaporanEvaluasiWawancara
          targetRole={evaluasiTerpilih.target_role}
          modeSimulasi={evaluasiTerpilih.mode_simulasi}
          riwayatChat={evaluasiTerpilih.riwayat_chat || []}
          daftarPertanyaanTersimpan={(evaluasiTerpilih.riwayat_pertanyaan as EvaluasiPertanyaanItem[] | undefined) ?? undefined}
          skorTelemetri={{
            skorKeseluruhan: evaluasiTerpilih.skor_keseluruhan,
            persentilKandidat: evaluasiTerpilih.persentil,
            metodeCar: evaluasiTerpilih.skor_car,
            komunikasi: evaluasiTerpilih.skor_komunikasi,
            penguasaanTeknis: evaluasiTerpilih.skor_teknis,
            bahasaTubuh: evaluasiTerpilih.skor_bahasa_tubuh,
            kontakMataRataRata: evaluasiTerpilih.kontak_mata_rata_rata,
            catatanPosturDominan: evaluasiTerpilih.catatan_postur,
            kutipanEvaluasiBina: evaluasiTerpilih.kutipan_bina,
            durasiSesiFormatted: evaluasiTerpilih.durasi_formatted,
          }}
          onKembaliKeStudio={() => {
            setEvaluasiTerpilih(null);
          }}
        />
      </Suspense>
    );
  }

  if (tampilkanEvaluasi) {
    return (
      <>
        {notif && (
          <NotifikasiToast
            pesan={notif.teks}
            tipe={notif.tipe}
            onTutup={() => setNotif(null)}
          />
        )}
        <Suspense fallback={<SkeletonRuangSimulasi />}>
          <LaporanEvaluasiWawancara
            targetRole={targetRole}
            modeSimulasi={modeSimulasi}
            riwayatChat={daftarPesan}
            daftarPertanyaanTersimpan={(evaluasiBaru?.riwayat_pertanyaan as EvaluasiPertanyaanItem[] | undefined) ?? undefined}
            skorTelemetri={evaluasiBaru ? {
              skorKeseluruhan: evaluasiBaru.skor_keseluruhan,
              persentilKandidat: evaluasiBaru.persentil,
              metodeCar: evaluasiBaru.skor_car,
              komunikasi: evaluasiBaru.skor_komunikasi,
              penguasaanTeknis: evaluasiBaru.skor_teknis,
              bahasaTubuh: evaluasiBaru.skor_bahasa_tubuh,
              kontakMataRataRata: evaluasiBaru.kontak_mata_rata_rata,
              catatanPosturDominan: evaluasiBaru.catatan_postur,
              kutipanEvaluasiBina: evaluasiBaru.kutipan_bina,
              durasiSesiFormatted: evaluasiBaru.durasi_formatted,
            } : undefined}
            onKembaliKeStudio={() => {
              localStorage.removeItem(ACTIVE_SESSION_KEY);
              setTampilkanEvaluasi(false);
              setEvaluasiBaru(null);
              setSesiAktif(false);
              setDaftarPesan([]);
            }}
          />
        </Suspense>
      </>
    );
  }

  const labelModeAktif =
    modeSimulasi === 'video'
      ? t.simulasiWawancara.modeVideoJudul
      : modeSimulasi === 'suara'
      ? t.simulasiWawancara.modeAudioJudul
      : t.simulasiWawancara.modeTeksJudul;

  const isMobileFocusLive = sesiAktif && (modeSimulasi === 'suara' || modeSimulasi === 'video');
  const isMobileFocusTeks = sesiAktif && modeSimulasi === 'teks';
  const isLayarLoadingPersiapan = !sesiAktif && sedangMemuatMulai;

  return (
    <div className={isMobileFocusLive ? 'flex-1 w-full bg-[#111113] md:bg-[#F5F1EB]' : 'flex-1 flex flex-col w-full bg-[#F5F1EB]'}>
    <div
      className={`font-sans ${
        isMobileFocusLive
          ? 'fixed inset-0 top-14 z-[60] flex flex-col bg-[#111113] overflow-hidden md:static md:inset-auto md:z-auto md:bg-transparent md:overflow-visible md:max-w-[1440px] md:w-full md:mx-auto md:px-6 lg:px-8 md:py-5 md:space-y-4 md:safe-padding-x'
          : isMobileFocusTeks
          ? 'fixed inset-0 z-[60] h-[100dvh] flex flex-col bg-[#F5F1EB] overflow-hidden md:static md:inset-auto md:z-auto md:h-auto md:bg-transparent md:overflow-visible md:max-w-[1440px] md:w-full md:mx-auto md:px-6 lg:px-8 md:py-5 md:space-y-4 md:safe-padding-x'
          : isLayarLoadingPersiapan
          ? 'flex-1 flex flex-col max-w-[1440px] w-full mx-auto px-4 sm:px-6 lg:px-8 pt-3 sm:pt-6 pb-20 md:pb-10 safe-padding-x'
          : 'max-w-[1440px] w-full mx-auto px-4 sm:px-6 lg:px-8 pt-4 sm:pt-6 space-y-6 pb-28 md:pb-10 safe-padding-x'
      }`}
    >
      {/* Notifikasi Toast Mengambang Standar */}
      {notif && (
        <NotifikasiToast
          pesan={notif.teks}
          tipe={notif.tipe}
          onTutup={() => setNotif(null)}
        />
      )}

      {/* Bar Kontrol Sesi Aktif (Menampilkan Mode Aktif Jelas dengan Ikon Satu Warna) */}
      {sesiAktif && (
        <div
          className={`items-center justify-between gap-3 pb-3 border-b border-stone-200 shrink-0 ${
            isMobileFocusLive || isMobileFocusTeks ? 'hidden md:flex' : 'flex'
          }`}
        >
          <div className="min-w-0 flex-1 space-y-0.5">
            <div className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold text-orange-800">
              {modeSimulasi === 'video' ? (
                <Video className="w-3.5 h-3.5 shrink-0" />
              ) : modeSimulasi === 'suara' ? (
                <Mic className="w-3.5 h-3.5 shrink-0" />
              ) : (
                <MessageSquareText className="w-3.5 h-3.5 shrink-0" />
              )}
              <span>{labelModeAktif}</span>
            </div>
            <h1 className="text-lg sm:text-xl font-extrabold text-stone-900 tracking-tight leading-snug truncate">
              {konteksLowongan?.perusahaan
                ? `${t.simulasiWawancara.statusSesiAktif}: ${targetRole} · ${konteksLowongan.perusahaan}`
                : `${t.simulasiWawancara.statusSesiAktif}: ${targetRole}`}
            </h1>
          </div>
          <button
            type="button"
            onClick={() => setKonfirmasiAkhiriTerbuka(true)}
            className="px-3.5 py-2 rounded-xl border border-rose-300 bg-white hover:border-rose-400 text-rose-700 text-xs sm:text-sm font-extrabold transition-colors min-h-[44px] flex items-center justify-center cursor-pointer shrink-0"
          >
            <span>{t.simulasiWawancara.akhiriSesi}</span>
          </button>
        </div>
      )}

      {/* TAMPILAN BERDASARKAN STATUS SESI & FORMAT */}
      {!sesiAktif ? (
        sedangMemuatMulai ? (
          <LayarPersiapanSimulasi
            targetRole={targetRole}
            modeSimulasi={modeSimulasi}
            siapMasuk={Boolean(sesiSiapMasuk)}
            onSelesaiMasuk={tanganiMasukRuangSetelahLoading}
          />
        ) : tabAktif === 'histori' ? (
          <div className="space-y-6">
            {/* Switcher Tab Navigasi */}
            <div className="flex items-center gap-6 border-b border-stone-200">
              <button
                type="button"
                onClick={() => setTabAktif('persiapan')}
                className="pb-3 text-sm font-semibold transition-colors min-h-[44px] cursor-pointer text-stone-600 hover:text-stone-900 border-b-2 border-transparent"
              >
                {t.simulasiWawancara.tabPersiapan}
              </button>
              <button
                type="button"
                onClick={() => setTabAktif('histori')}
                className="pb-3 text-sm font-bold transition-colors min-h-[44px] cursor-pointer text-orange-800 border-b-2 border-orange-700"
              >
                {t.simulasiWawancara.tabHistori}
              </button>
            </div>

            <HistoriSimulasiList
              daftarHistori={daftarHistori}
              sedangMemuat={sedangMemuatHistori}
              onPilihItem={(item) => setEvaluasiTerpilih(item)}
              onMulaiBaru={() => setTabAktif('persiapan')}
            />
          </div>
        ) : (
          <FormPersiapanSimulasi
            penggunaId={pengguna?.pengguna_id}
            targetRole={targetRole}
            setTargetRole={setTargetRole}
            konteksLowongan={konteksLowongan}
            setKonteksLowongan={tanganiUbahKonteksLowongan}
            modeSimulasi={modeSimulasi}
            setModeSimulasi={setModeSimulasi}
            daftarRoleSaran={daftarRoleSaran}
            kelayakan={kelayakan}
            sedangMemeriksaKelayakan={sedangMemeriksaKelayakan}
            sedangMemuatMulai={sedangMemuatMulai}
            saldoTokenPengguna={saldoTokenState}
            onMulaiSesi={tanganiMulaiSesi}
            tabAktif={tabAktif}
            setTabAktif={setTabAktif}
          />
        )
      ) : modeSimulasi === 'video' ? (
        <Suspense fallback={<SkeletonRuangSimulasi />}>
          <VideoRoomDedicated
            targetRole={targetRole}
            daftarPesan={daftarPesan}
            sedangMemutarAudio={sedangMemutarAudio}
            sedangMerekam={sedangMerekam}
            sedangMerespon={sedangMerespon}
            liveTranscriptUser={liveTranscriptUser}
            modeInteraksiSuara={modeInteraksiSuara}
            setModeInteraksiSuara={setModeInteraksiSuara}
            audioMuted={audioMuted}
            onToggleMute={() => {
              if (!audioMuted && audioPlayerRef.current) {
                audioPlayerRef.current.pause();
                setSedangMemutarAudio(false);
              }
              setAudioMuted(!audioMuted);
            }}
            onMulaiMerekam={mulaiMerekamSuara}
            onHentikanMerekam={hentikanMerekamSuara}
            onPutarAudio={putarAudioBina}
            onAkhiriSesi={() => setKonfirmasiAkhiriTerbuka(true)}
            ujungChatRef={ujungChatRef}
            onSampelTelemetri={tanganiSampelTelemetri}
            onTambahPesan={(pesan) => setDaftarPesan((prev) => [...prev, pesan])}
          />
        </Suspense>
      ) : modeSimulasi === 'suara' ? (
        <Suspense fallback={<SkeletonRuangSimulasi />}>
          <VoiceRoomDedicated
            targetRole={targetRole}
            daftarPesan={daftarPesan}
            sedangMemutarAudio={sedangMemutarAudio}
            sedangMerekam={sedangMerekam}
            sedangMerespon={sedangMerespon}
            liveTranscriptUser={liveTranscriptUser}
            modeInteraksiSuara={modeInteraksiSuara}
            setModeInteraksiSuara={setModeInteraksiSuara}
            tampilkanTranskripSuara={tampilkanTranskripSuara}
            setTampilkanTranskripSuara={setTampilkanTranskripSuara}
            audioMuted={audioMuted}
            onToggleMute={() => {
              if (!audioMuted && audioPlayerRef.current) {
                audioPlayerRef.current.pause();
                setSedangMemutarAudio(false);
              }
              setAudioMuted(!audioMuted);
            }}
            onMulaiMerekam={mulaiMerekamSuara}
            onHentikanMerekam={hentikanMerekamSuara}
            onPutarAudio={putarAudioBina}
            onAkhiriSesi={() => setKonfirmasiAkhiriTerbuka(true)}
            ujungChatRef={ujungChatRef}
          />
        </Suspense>
      ) : (
        <Suspense fallback={<SkeletonRuangSimulasi />}>
          <TextRoomChat
            targetRole={targetRole}
            daftarPesan={daftarPesan}
            inputJawaban={inputJawaban}
            setInputJawaban={setInputJawaban}
            sedangMerespon={sedangMerespon}
            onKirimPesan={tanganiKirimPesan}
            onAkhiriSesi={() => setKonfirmasiAkhiriTerbuka(true)}
            ujungChatRef={ujungChatRef}
          />
        </Suspense>
      )}

      {/* Dialog / Bottom Sheet Konfirmasi Keluar (Anti Salah Pencet di Mobile & Desktop) */}
      {konfirmasiAkhiriTerbuka && (
        <div
          className="fixed inset-0 z-[80] bg-black/65 backdrop-blur-xs flex items-end md:items-center justify-center p-0 md:p-4 animate-fadeIn"
          onClick={() => setKonfirmasiAkhiriTerbuka(false)}
        >
          <div
            className="w-full md:max-w-md bg-white rounded-t-3xl md:rounded-2xl border border-stone-200 shadow-2xl p-5 sm:p-6 pb-[max(20px,env(safe-area-inset-bottom))] md:pb-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex justify-center md:hidden -mt-2 mb-1">
              <div className="w-10 h-1 rounded-full bg-stone-300" />
            </div>

            <div className="flex items-start gap-3">
              <LogOut className="w-5 h-5 text-rose-700 shrink-0 mt-0.5" />
              <div className="space-y-1 min-w-0">
                <h2 className="text-base sm:text-lg font-extrabold text-stone-900 tracking-tight">
                  {t.simulasiWawancara.konfirmasiKeluarJudul}
                </h2>
                <p className="text-sm text-stone-600 leading-relaxed">
                  {t.simulasiWawancara.konfirmasiKeluar}
                </p>
              </div>
            </div>

            <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setKonfirmasiAkhiriTerbuka(false)}
                className="w-full sm:w-auto px-4 py-2.5 rounded-xl border border-stone-300 bg-white hover:bg-stone-50 text-stone-800 text-sm font-bold min-h-[44px] cursor-pointer transition-colors"
              >
                {t.simulasiWawancara.lanjutkanSesiCta}
              </button>
              <button
                type="button"
                onClick={tanganiAkhiriSesi}
                className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-sm font-bold min-h-[44px] cursor-pointer transition-colors"
              >
                {t.simulasiWawancara.yaAkhiriSesiCta}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
    </div>
  );
};
