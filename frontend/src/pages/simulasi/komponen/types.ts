// Tipe data sesi dan pesan simulasi wawancara
export interface PesanChat {
  id: string;
  pengirim: 'pewawancara' | 'kandidat';
  nama: string;
  peran?: string;
  teks: string;
  waktu: string;
  audio_url?: string;
  kondisi_terdeteksi?: string;
}

export type ModeSimulasiTipe = 'teks' | 'suara' | 'video';

export interface KonteksLowonganSimulasi {
  judul: string;
  perusahaan: string;
  lokasi?: string;
  tipe_kerja?: string;
  sumber?: string;
  url_asli?: string;
  industri?: string;
  level_senioritas?: string;
  tipe_kontrak?: string;
  ringkasan_kebutuhan?: string;
  deskripsi_lengkap?: string;
  sumber_detail?: 'portal_asli' | 'katalog' | 'manual';
}

export const KUNCI_KONTEKS_LOWONGAN_SIMULASI = 'intervu_konteks_lowongan_simulasi';

