// evaluasiTypes.ts - Definisi tipe data untuk Laporan Evaluasi Wawancara
import { PesanChat } from '../types';

// Klasifikasi ekspresi wajah dari blendshapes FaceLandmarker.
// senyum dan serius adalah ekspresi wajar saat wawancara dan tidak
// dihukum; mengejek, marah, dan konyol adalah penanda ketidaksopanan
// atau ketidakseriusan yang dikoreksi Bina dalam penilaian.
export type EkspresiWajah = 'senyum' | 'serius' | 'netral' | 'mengejek' | 'marah' | 'konyol';

// Arah pandangan kandidat relatif terhadap kamera pada satu detik
// sampel. 'tidak_terdeteksi' berarti wajah tidak tertangkap kamera sama
// sekali pada detik itu (kandidat pergi dari depan kamera atau menutup
// lensa), yang dicatat sebagai data, bukan ketiadaan data.
export type ArahPandangan = 'kamera' | 'kiri' | 'kanan' | 'atas' | 'bawah' | 'tidak_terdeteksi';

// Satu sampel telemetri MediaPipe yang terekam saat kandidat menjawab.
// Hanya sampel nyata yang masuk ke laporan; tidak ada angka estimasi.
// Sampel dikirim setiap detik selama kandidat menjawab, TERMASUK detik
// ketika wajah tidak terdeteksi, agar fokus dan kehadiran tercatat.
export interface TelemetriSampel {
  kontakMataPersen: number | null; // 0 - 100 dari FaceLandmarker (EMA); null bila wajah tidak terdeteksi
  wajahTerdeteksi: boolean;
  arahPandangan: ArahPandangan;
  postur: 'tegak' | 'miring' | 'bungkuk';
  tangan: 'normal' | 'menyentuh_wajah' | 'menghalangi_kamera' | 'gestur_tidak_sopan' | 'gestur_berlebihan';
  ekspresi: EkspresiWajah; // ekspresi dominan pada detik sampel itu
  gerakanTanganBesar: boolean; // tangan bergerak besar/terus-menerus pada detik itu
  waktuDetik?: number; // detik relatif sejak sesi dimulai untuk timestamp koreksi postur nyata
}

// Ringkasan keseriusan kandidat selama menjawab satu soal, dihitung dari
// seluruh sampel nyata soal itu. Semua nilai persen 0-100 terhadap jumlah
// sampel soal tersebut. null pada level soal berarti tidak ada sampel
// (tidak diukur), bukan perilaku sempurna.
export interface RingkasanKeseriusanPerSoal {
  persenMengejek: number;
  persenMarah: number;
  persenKonyol: number;
  persenSenyum: number;
  persenGerakanTanganBesar: number;
  persenMenyentuhWajah: number;
  persenGesturTidakSopan: number;
  persenPosturMiring: number;
  // Fokus dan kehadiran, dihitung terhadap SELURUH detik menjawab:
  persenFokusKamera: number; // pandangan tertuju ke kamera
  persenMenatapSekitar: number; // pandangan ke kiri/kanan/atas/bawah
  arahDominanSekitar: 'kiri' | 'kanan' | 'atas' | 'bawah' | null; // arah lari pandangan terbanyak
  persenWajahTidakTerdeteksi: number; // kandidat tidak tertangkap kamera
  detikTerlamaPergi: number; // rangkaian terpanjang wajah tidak terdeteksi (detik)
}

// Kontak mata per soal: nilai rata-rata sampel nyata untuk soal itu,
// atau null bila tidak ada satu pun sampel terekam (kamera mati / tidak
// ada wajah terdeteksi saat menjawab). null berarti "tidak diukur",
// bukan 0 dan bukan angka karangan. jumlahSampel mencatat berapa sampel
// MediaPipe nyata yang dirata-rata.
export type KontakMataPerSoal = {
  kontakMataPersen: number | null;
  jumlahSampel: number;
  keseriusan?: RingkasanKeseriusanPerSoal | null;
  koreksiPosturNyata?: {
    timestamp: string;
    deskripsi: string;
    derajatDeviasi?: string;
  }[];
}[];

export interface EvaluasiPertanyaanItem {
  id: string;
  nomorUrut: number;
  pertanyaan: string;
  skor: number; // 0 - 100
  kontakMataPersen: number | null; // 0 - 100%, atau null bila tidak terukur
  jumlahSampelKontakMata?: number; // berapa sampel MediaPipe nyata di balik angka di atas
  jawabanKandidat: string;
  keseriusan?: RingkasanKeseriusanPerSoal | null; // hanya mode video, dari sampel nyata
  temuanKeseriusan?: string[]; // koreksi Bina atas perilaku tidak serius pada soal ini
  durasiAudioDetik: number;
  audioSimulasiUrl?: string;
  kekuatanCAR: string[];
  areaPeningkatan: string[];
  koreksiPosturMediaPipe: {
    timestamp: string;
    deskripsi: string;
    derajatDeviasi?: string;
  }[];
  rekomendasiJawabanBina: string;
  poinKunciBina: string[];
  contohJawabanKonkret?: string;
}

export interface SkorTelemetriInput {
  skorKeseluruhan?: number;
  persentilKandidat?: number;
  metodeCar?: number;
  komunikasi?: number;
  penguasaanTeknis?: number;
  bahasaTubuh?: number;
  kontakMataRataRata?: number;
  catatanPosturDominan?: string;
  kutipanEvaluasiBina?: string;
  durasiSesiFormatted?: string;
}

export interface LaporanEvaluasiProps {
  onKembaliKeStudio: () => void;
  targetRole?: string;
  modeSimulasi?: string;
  riwayatChat?: PesanChat[];
  skorTelemetri?: SkorTelemetriInput;
  daftarPertanyaanTersimpan?: EvaluasiPertanyaanItem[];
}
