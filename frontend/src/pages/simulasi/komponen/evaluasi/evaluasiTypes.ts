// evaluasiTypes.ts - Definisi tipe data untuk Laporan Evaluasi Wawancara
import { PesanChat } from '../types';

// Klasifikasi ekspresi wajah dari blendshapes FaceLandmarker.
// senyum dan serius adalah ekspresi wajar saat wawancara dan tidak
// dihukum; mengejek, marah, dan konyol adalah penanda ketidaksopanan
// atau ketidakseriusan yang dikoreksi Bina dalam penilaian.
export type EkspresiWajah = 'senyum' | 'serius' | 'netral' | 'mengejek' | 'marah' | 'konyol';

// Satu sampel telemetri MediaPipe yang terekam saat kandidat menjawab.
// Hanya sampel nyata yang masuk ke laporan; tidak ada angka estimasi.
export interface TelemetriSampel {
  kontakMataPersen: number; // 0 - 100, dari FaceLandmarker (EMA)
  postur: 'tegak' | 'miring' | 'bungkuk';
  tangan: 'normal' | 'menyentuh_wajah' | 'menghalangi_kamera' | 'gestur_tidak_sopan';
  ekspresi: EkspresiWajah; // ekspresi dominan pada detik sampel itu
  gerakanTanganBesar: boolean; // tangan bergerak besar/terus-menerus pada detik itu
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
