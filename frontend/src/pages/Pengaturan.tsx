// Halaman Pengaturan Akun & Karir: Single Unified Responsive Component (pages/Pengaturan.tsx)
// Mematuhi FE-04 (Dwibahasa i18n), FE-06 (Mobile 320px s.d Desktop 1920px), UX-11, UX-16.
// Perilaku Adaptif:
// 1. Mobile (< 1024px): Mobile Hub (daftar menu) & Drill-Down sub-view dengan tombol "<- Kembali ke Pengaturan".
// 2. Desktop (>= 1024px): Two-Column Master-Detail Layout (max-w-6xl)
//    - Page Header desktop: "Pengaturan Akun & Karir"
//    - Sidebar Kiri (lg:col-span-4): Kartu profil ringkas + Menu navigasi dengan active state terracotta (#C84B31)
//    - Panel Kanan (lg:col-span-8): Panel putih bersih dengan header menu, form grid 2-kolom, tombol simpan di kanan bawah.

import React, { useState, useEffect } from 'react';
import { Tombol } from '../components/ui/Tombol';
import { NotifikasiToast } from '../components/ui/NotifikasiToast';
import { GambarSkeleton } from '../components/ui/GambarSkeleton';
import { PanelHapusAkun } from './pengaturan/PanelHapusAkun';
import { api } from '../services/api';
import { supabase } from '../services/supabase';
import { useBahasa, KodeBahasa } from '../i18n';
import { 
  User,
  Target,
  Briefcase,
  ShieldCheck, 
  Globe, 
  Star, 
  Save, 
  Lock, 
  Camera, 
  Trash2, 
  ChevronRight,
  ArrowLeft,
  LogOut,
  Edit3,
  CheckCircle2,
  AlertTriangle,
  X
} from 'lucide-react';

interface PropertiPengaturan {
  pengguna: any;
  onPerbaruiPengguna: (pengguna: any) => void;
  onKeluar?: () => void;
}

export type SubPagePengaturan = 'personal' | 'career' | 'security' | 'language' | 'delete' | 'review';

export const Pengaturan: React.FC<PropertiPengaturan> = ({ pengguna, onPerbaruiPengguna, onKeluar }) => {
  const { bahasa, setBahasa, t } = useBahasa();

  // State Sub-Page aktif:
  // Di mobile: null berarti tampilan daftar menu Hub.
  // Di desktop: default langsung 'personal' agar panel kanan tidak pernah kosong.
  const [activeMobileSubPage, setActiveMobileSubPage] = useState<SubPagePengaturan | null>(null);
  const [activeDesktopMenu, setActiveDesktopMenu] = useState<SubPagePengaturan>('personal');

  // Tab Profil State
  const [namaLengkap, setNamaLengkap] = useState('');
  const [nomorTelepon, setNomorTelepon] = useState('');
  const [urlFoto, setUrlFoto] = useState('');
  const [umur, setUmur] = useState<number | ''>('');
  const [jenisKelamin, setJenisKelamin] = useState('pria');
  const [statusPekerjaan, setStatusPekerjaan] = useState('mahasiswa');
  const [roleImpian, setRoleImpian] = useState('');
  const [sedangUnggahFoto, setSedangUnggahFoto] = useState(false);
  const inputBerkasRef = React.useRef<HTMLInputElement | null>(null);

  // Tab Keamanan State
  const [emailBaru, setEmailBaru] = useState('');

  // Tab Bahasa State
  const [bahasaDipilih, setBahasaDipilih] = useState<KodeBahasa>(bahasa);

  // Tab Ulasan State
  const [ratingBintang, setRatingBintang] = useState(5);
  const [isiUlasan, setIsiUlasan] = useState('');

  // Snapshot nilai tersimpan terakhir untuk mendeteksi perubahan form (dirty-state tombol abu-abu)
  const [snapshotProfil, setSnapshotProfil] = useState({
    namaLengkap: '',
    nomorTelepon: '',
    umur: '' as number | '',
    jenisKelamin: 'pria',
    statusPekerjaan: 'mahasiswa',
    roleImpian: '',
  });
  const [snapshotUlasan, setSnapshotUlasan] = useState({
    bintangRating: 5,
    isiUlasan: '',
  });

  const bersihkanPrefixTelepon = (raw?: string | null): string => {
    let hasil = (raw || '').replace(/[^\d+]/g, '');
    while (hasil.startsWith('+62') || hasil.startsWith('62') || hasil.startsWith('0')) {
      if (hasil.startsWith('+62')) hasil = hasil.slice(3);
      else if (hasil.startsWith('62')) hasil = hasil.slice(2);
      else if (hasil.startsWith('0')) hasil = hasil.slice(1);
    }
    return hasil.replace(/\+/g, '');
  };

  // Notification & Loading
  const [sedangMemuatData, setSedangMemuatData] = useState(true);
  const [sedangMenyimpan, setSedangMenyimpan] = useState(false);
  const [sedangResetPassword, setSedangResetPassword] = useState(false);
  const [sedangHapusAkun, setSedangHapusAkun] = useState(false);
  const [dialogKonfirmasiKeamanan, setDialogKonfirmasiKeamanan] = useState<'email' | 'reset' | 'delete' | null>(null);

  useEffect(() => {
    if (!dialogKonfirmasiKeamanan) return;
    const tanganiEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !sedangHapusAkun) {
        setDialogKonfirmasiKeamanan(null);
      }
    };
    document.addEventListener('keydown', tanganiEsc);
    return () => document.removeEventListener('keydown', tanganiEsc);
  }, [dialogKonfirmasiKeamanan, sedangHapusAkun]);
  const [pahamHapusAkun, setPahamHapusAkun] = useState(false);
  const [konfirmasiHapusTeks, setKonfirmasiHapusTeks] = useState('');
  const [notifikasi, setNotifikasi] = useState<{ tipe: 'sukses' | 'gagal'; teks: string } | null>(null);

  const kunciCacheProfil = pengguna?.pengguna_id ? `profil_cache_${pengguna.pengguna_id}` : null;
  const kunciCacheUlasan = pengguna?.pengguna_id ? `ulasan_cache_${pengguna.pengguna_id}` : null;
  const kunciLimitEmail = pengguna?.pengguna_id ? `limit_ubah_email_${pengguna.pengguna_id}` : null;
  const kunciLimitReset = pengguna?.pengguna_id ? `limit_reset_sandi_${pengguna.pengguna_id}` : null;
  const tanggalHariIni = new Date().toISOString().slice(0, 10);

  const [sudahGantiEmailHariIni, setSudahGantiEmailHariIni] = useState<boolean>(() => {
    try {
      return kunciLimitEmail ? localStorage.getItem(kunciLimitEmail) === tanggalHariIni : false;
    } catch {
      return false;
    }
  });
  const [sudahResetSandiHariIni, setSudahResetSandiHariIni] = useState<boolean>(() => {
    try {
      return kunciLimitReset ? localStorage.getItem(kunciLimitReset) === tanggalHariIni : false;
    } catch {
      return false;
    }
  });

  useEffect(() => {
    setBahasaDipilih(bahasa);
  }, [bahasa]);

  // 1. Caching Instan: Baca profil dari localStorage seketika (0 ms)
  useEffect(() => {
    if (!kunciCacheProfil) return;
    try {
      const cached = localStorage.getItem(kunciCacheProfil);
      if (cached) {
        const p = JSON.parse(cached);
        if (p) {
          const namaCache = p.nama_lengkap || '';
          const telpCache = bersihkanPrefixTelepon(p.nomor_telepon);
          const umurCache = p.umur || '';
          const genderCache = p.jenis_kelamin || 'pria';
          const statusCache = p.status_pekerjaan || 'mahasiswa';
          const roleCache = p.role_impian || '';

          if (p.nama_lengkap) setNamaLengkap(namaCache);
          if (p.nomor_telepon) setNomorTelepon(telpCache);
          if (p.url_foto_profil) setUrlFoto(p.url_foto_profil);
          if (p.umur) setUmur(umurCache);
          if (p.jenis_kelamin) setJenisKelamin(genderCache);
          if (p.status_pekerjaan) setStatusPekerjaan(statusCache);
          if (p.role_impian) setRoleImpian(roleCache);
          setSnapshotProfil({
            namaLengkap: namaCache.trim(),
            nomorTelepon: telpCache,
            umur: umurCache,
            jenisKelamin: genderCache,
            statusPekerjaan: statusCache,
            roleImpian: roleCache.trim(),
          });
          // Langsung buka layar form tanpa skeleton
          setSedangMemuatData(false);
        }
      }
    } catch {
      // Abaikan jika parsing gagal
    }

    if (kunciCacheUlasan) {
      try {
        const cachedUlasan = localStorage.getItem(kunciCacheUlasan);
        if (cachedUlasan) {
          const u = JSON.parse(cachedUlasan);
          if (typeof u.bintang_rating === 'number') setRatingBintang(u.bintang_rating);
          if (typeof u.isi_ulasan === 'string') setIsiUlasan(u.isi_ulasan);
          setSnapshotUlasan({
            bintangRating: typeof u.bintang_rating === 'number' ? u.bintang_rating : 5,
            isiUlasan: typeof u.isi_ulasan === 'string' ? u.isi_ulasan.trim() : '',
          });
        }
      } catch {
        // Abaikan jika parsing gagal
      }
    }
  }, [kunciCacheProfil, kunciCacheUlasan]);

  // 2. Background Revalidation ke Server Supabase
  useEffect(() => {
    if (pengguna && pengguna.pengguna_id) {
      api.getProfil(pengguna.pengguna_id).then((res) => {
        if (res.status === 'sukses' && res.profil) {
          const p = res.profil;
          const namaAwal = p.nama_lengkap || (pengguna.nama_pengguna && !pengguna.nama_pengguna.includes('@') ? pengguna.nama_pengguna : '');
          const telpAwal = bersihkanPrefixTelepon(p.nomor_telepon);
          const umurAwal = p.umur || '';
          const genderAwal = p.jenis_kelamin || 'pria';
          const statusAwal = p.status_pekerjaan || 'mahasiswa';
          const roleAwal = p.role_impian || '';

          setNamaLengkap(namaAwal);
          setNomorTelepon(telpAwal);
          setUrlFoto(p.url_foto_profil || '');
          const localeLokal = localStorage.getItem('intervu_locale');
          if (!localeLokal && (p.preferensi_bahasa === 'id' || p.preferensi_bahasa === 'en')) {
            setBahasaDipilih(p.preferensi_bahasa);
            setBahasa(p.preferensi_bahasa);
          }
          if (p.umur) setUmur(umurAwal);
          if (p.jenis_kelamin) setJenisKelamin(genderAwal);
          if (p.status_pekerjaan) setStatusPekerjaan(statusAwal);
          if (p.role_impian) setRoleImpian(roleAwal);
          setSnapshotProfil({
            namaLengkap: namaAwal.trim(),
            nomorTelepon: telpAwal,
            umur: umurAwal,
            jenisKelamin: genderAwal,
            statusPekerjaan: statusAwal,
            roleImpian: roleAwal.trim(),
          });

          // Simpan ke cache lokal
          if (kunciCacheProfil) {
            try {
              localStorage.setItem(kunciCacheProfil, JSON.stringify(p));
            } catch {}
          }
        }
      }).catch(() => {
        const namaFallback = pengguna.nama_pengguna && !pengguna.nama_pengguna.includes('@') ? pengguna.nama_pengguna : '';
        setNamaLengkap(namaFallback);
      }).finally(() => {
        setSedangMemuatData(false);
      });

      api.ambilUlasanPengguna(pengguna.pengguna_id).then((res) => {
        if (res.status === 'sukses' && res.ulasan) {
          const ratingBaru = typeof res.ulasan.bintang_rating === 'number' ? res.ulasan.bintang_rating : 5;
          const teksBaru = typeof res.ulasan.isi_ulasan === 'string' ? res.ulasan.isi_ulasan : '';
          if (typeof res.ulasan.bintang_rating === 'number') {
            setRatingBintang(ratingBaru);
          }
          if (typeof res.ulasan.isi_ulasan === 'string') {
            setIsiUlasan(teksBaru);
          }
          setSnapshotUlasan({
            bintangRating: ratingBaru,
            isiUlasan: teksBaru.trim(),
          });
          if (kunciCacheUlasan) {
            try {
              localStorage.setItem(
                kunciCacheUlasan,
                JSON.stringify({
                  bintang_rating: res.ulasan.bintang_rating,
                  isi_ulasan: res.ulasan.isi_ulasan,
                })
              );
            } catch {}
          }
        }
      }).catch(() => {});
    }
  }, [pengguna?.pengguna_id, kunciCacheProfil, kunciCacheUlasan]);

  // Utilitas kompresi gambar client-side
  const kompresGambar = (file: File): Promise<Blob> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = (event) => {
        const img = new Image();
        img.src = event.target?.result as string;
        img.onload = () => {
          const canvas = document.createElement('canvas');
          let width = img.width;
          let height = img.height;
          const maxDim = 800;
          if (width > height && width > maxDim) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else if (height > maxDim) {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            resolve(file);
            return;
          }
          ctx.drawImage(img, 0, 0, width, height);
          canvas.toBlob(
            (blob) => {
              if (blob) resolve(blob);
              else resolve(file);
            },
            'image/webp',
            0.8
          );
        };
        img.onerror = () => resolve(file);
      };
      reader.onerror = (err) => reject(err);
    });
  };

  const tanganiPilihBerkasFoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setNotifikasi({ tipe: 'gagal', teks: 'Format berkas harus berupa JPG, PNG, atau WebP.' });
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setNotifikasi({ tipe: 'gagal', teks: 'Ukuran foto maksimal adalah 5MB.' });
      return;
    }

    setSedangUnggahFoto(true);
    setNotifikasi(null);

    try {
      const blobKompresi = await kompresGambar(file);
      const ekstensi = 'webp';
      const namaBerkas = `${pengguna.pengguna_id}_${Date.now()}.${ekstensi}`;
      const pathStorage = `foto-profil/${namaBerkas}`;

      const { error: uploadError } = await supabase.storage
        .from('avatars')
        .upload(pathStorage, blobKompresi, {
          contentType: 'image/webp',
          upsert: true,
        });

      let publicUrlFinal = '';

      if (uploadError) {
        const resBackend = await api.unggahFotoProfil(pengguna.pengguna_id, blobKompresi, namaBerkas);
        if (resBackend.status === 'sukses' && resBackend.url_foto) {
          publicUrlFinal = resBackend.url_foto;
        } else {
          throw new Error(uploadError.message || 'Gagal mengunggah foto profil.');
        }
      } else {
        const { data: urlData } = supabase.storage.from('avatars').getPublicUrl(pathStorage);
        publicUrlFinal = urlData.publicUrl;
      }

      const resUpdate = await api.updateIdentitas({
        pengguna_id: pengguna.pengguna_id,
        url_foto_profil: publicUrlFinal,
      });

      if (resUpdate.status === 'sukses') {
        setUrlFoto(publicUrlFinal);
        onPerbaruiPengguna({ ...pengguna, url_foto_profil: publicUrlFinal });
        setNotifikasi({ tipe: 'sukses', teks: 'Foto profil berhasil diperbarui!' });
      } else {
        throw new Error(resUpdate.detail || 'Gagal menyimpan URL foto profil.');
      }
    } catch (err: any) {
      setNotifikasi({ tipe: 'gagal', teks: err.message || 'Terjadi kesalahan saat mengunggah foto.' });
    } finally {
      setSedangUnggahFoto(false);
      if (inputBerkasRef.current) inputBerkasRef.current.value = '';
    }
  };

  const tanganiHapusFoto = async () => {
    if (!urlFoto) return;
    setSedangUnggahFoto(true);
    setNotifikasi(null);

    try {
      const res = await api.hapusFotoProfil(pengguna.pengguna_id);
      if (res.status === 'sukses') {
        setUrlFoto('');
        onPerbaruiPengguna({ ...pengguna, url_foto_profil: '' });
        setNotifikasi({ tipe: 'sukses', teks: 'Foto profil berhasil dihapus.' });
      } else {
        throw new Error(res.detail || 'Gagal menghapus foto profil.');
      }
    } catch (err: any) {
      setNotifikasi({ tipe: 'gagal', teks: err.message || 'Terjadi kesalahan saat menghapus foto.' });
    } finally {
      setSedangUnggahFoto(false);
    }
  };

  const simpanProfil = async (e: React.FormEvent) => {
    e.preventDefault();
    setSedangMenyimpan(true);
    setNotifikasi(null);

    const nomorLokal = bersihkanPrefixTelepon(nomorTelepon);
    const telpFormatted = nomorLokal ? `+62${nomorLokal}` : '';

    try {
      const res = await api.updateIdentitas({
        pengguna_id: pengguna.pengguna_id,
        nama_lengkap: namaLengkap.trim(),
        nomor_telepon: telpFormatted || undefined,
        preferensi_bahasa: bahasaDipilih,
        umur: umur ? Number(umur) : undefined,
        jenis_kelamin: jenisKelamin,
        status_pekerjaan: statusPekerjaan,
        role_impian: roleImpian.trim() || undefined,
      });

      if (res.status === 'sukses') {
        setSnapshotProfil({
          namaLengkap: namaLengkap.trim(),
          nomorTelepon: nomorLokal,
          umur: umur ? Number(umur) : '',
          jenisKelamin,
          statusPekerjaan,
          roleImpian: roleImpian.trim(),
        });
        if (kunciCacheProfil) {
          try {
            localStorage.setItem(
              kunciCacheProfil,
              JSON.stringify({
                nama_lengkap: namaLengkap.trim(),
                nomor_telepon: telpFormatted,
                url_foto_profil: urlFoto,
                preferensi_bahasa: bahasaDipilih,
                umur: umur ? Number(umur) : undefined,
                jenis_kelamin: jenisKelamin,
                status_pekerjaan: statusPekerjaan,
                role_impian: roleImpian.trim(),
              })
            );
          } catch {}
        }
        setNotifikasi({
          tipe: 'sukses',
          teks: bahasa === 'en' ? 'Profile updated successfully!' : 'Profil berhasil diperbarui!',
        });
        onPerbaruiPengguna({
          ...pengguna,
          nama_pengguna: namaLengkap.trim() || pengguna.nama_pengguna,
          profil: {
            ...pengguna.profil,
            nama_lengkap: namaLengkap.trim(),
            nomor_telepon: telpFormatted,
            preferensi_bahasa: bahasaDipilih,
            umur: umur ? Number(umur) : undefined,
            jenis_kelamin: jenisKelamin,
            status_pekerjaan: statusPekerjaan,
            role_impian: roleImpian.trim(),
          },
        });
      } else {
        setNotifikasi({
          tipe: 'gagal',
          teks: res.detail || (bahasa === 'en' ? 'Failed to update profile.' : 'Gagal memperbarui profil.'),
        });
      }
    } catch (err: any) {
      setNotifikasi({
        tipe: 'gagal',
        teks: err.message || (bahasa === 'en' ? 'Failed to update profile.' : 'Gagal memperbarui profil.'),
      });
    } finally {
      setSedangMenyimpan(false);
    }
  };

  const simpanBahasa = async () => {
    if (!adaPerubahanBahasa || !pengguna?.pengguna_id) return;
    const bahasaTarget = bahasaDipilih;
    setBahasa(bahasaTarget);
    setSedangMenyimpan(true);
    setNotifikasi(null);
    try {
      const res = await api.updateIdentitas({
        pengguna_id: pengguna.pengguna_id,
        preferensi_bahasa: bahasaTarget,
      });
      if (kunciCacheProfil) {
        try {
          const cached = localStorage.getItem(kunciCacheProfil);
          const parsed = cached ? JSON.parse(cached) : {};
          localStorage.setItem(
            kunciCacheProfil,
            JSON.stringify({ ...parsed, preferensi_bahasa: bahasaTarget })
          );
        } catch {}
      }
      if (res.status === 'sukses') {
        onPerbaruiPengguna({
          ...pengguna,
          profil: {
            ...pengguna.profil,
            preferensi_bahasa: bahasaTarget,
          },
        });
      }
      setNotifikasi({
        tipe: 'sukses',
        teks:
          bahasaTarget === 'en'
            ? 'Interface language switched to English.'
            : 'Bahasa antarmuka berhasil diubah ke Bahasa Indonesia.',
      });
    } catch {
      setNotifikasi({
        tipe: 'sukses',
        teks:
          bahasaTarget === 'en'
            ? 'Interface language switched to English.'
            : 'Bahasa antarmuka berhasil diubah ke Bahasa Indonesia.',
      });
    } finally {
      setSedangMenyimpan(false);
    }
  };

  const tanganiSubmitGantiEmail = (e: React.FormEvent) => {
    e.preventDefault();
    if (sudahGantiEmailHariIni) {
      setNotifikasi({ tipe: 'gagal', teks: 'Perubahan email hanya dapat diajukan 1 kali per hari.' });
      return;
    }
    if (!emailBaru || emailBaru === pengguna.email) {
      setNotifikasi({ tipe: 'gagal', teks: 'Silakan masukkan alamat email baru yang berbeda.' });
      return;
    }
    setDialogKonfirmasiKeamanan('email');
  };

  const eksekusiGantiEmail = async () => {
    setDialogKonfirmasiKeamanan(null);
    setSedangMenyimpan(true);
    setNotifikasi(null);

    try {
      const res = await api.ajukanUbahEmail({
        pengguna_id: pengguna.pengguna_id,
        email_baru: emailBaru,
      });

      if (res.status === 'sukses') {
        if (kunciLimitEmail) {
          try {
            localStorage.setItem(kunciLimitEmail, tanggalHariIni);
          } catch {}
        }
        setSudahGantiEmailHariIni(true);
        setNotifikasi({
          tipe: 'sukses',
          teks: 'Permohonan berhasil. Silakan periksa tautan verifikasi pada email baru Anda.',
        });
        setEmailBaru('');
      } else {
        setNotifikasi({ tipe: 'gagal', teks: res.detail || 'Gagal mengajukan perubahan email.' });
      }
    } catch (err: any) {
      setNotifikasi({ tipe: 'gagal', teks: err.message || 'Gagal mengajukan perubahan email.' });
    } finally {
      setSedangMenyimpan(false);
    }
  };

  const tanganiKlikResetPassword = () => {
    if (!pengguna.email) return;
    if (sudahResetSandiHariIni) {
      setNotifikasi({ tipe: 'gagal', teks: 'Reset kata sandi hanya dapat diajukan 1 kali per hari.' });
      return;
    }
    setDialogKonfirmasiKeamanan('reset');
  };

  const eksekusiResetPassword = async () => {
    if (!pengguna.email) return;
    setDialogKonfirmasiKeamanan(null);
    setSedangResetPassword(true);
    setNotifikasi(null);

    try {
      const { error } = await supabase.auth.resetPasswordForEmail(pengguna.email, {
        redirectTo: `${window.location.origin}/reset-sandi`,
      });

      if (error) throw error;
      if (kunciLimitReset) {
        try {
          localStorage.setItem(kunciLimitReset, tanggalHariIni);
        } catch {}
      }
      setSudahResetSandiHariIni(true);
      setNotifikasi({
        tipe: 'sukses',
        teks: 'Tautan pemulihan kata sandi telah dikirimkan ke email terdaftar Anda.',
      });
    } catch (err: any) {
      const pesanAsli = String(err?.message || '');
      const pesanRamah = pesanAsli.toLowerCase().includes('error sending recovery email')
        ? 'Layanan email Supabase gagal mengirim tautan pemulihan (kuota SMTP gratis habis atau SMTP kustom belum dikonfigurasi di Supabase).'
        : pesanAsli || 'Gagal mengirimkan email pemulihan kata sandi.';
      setNotifikasi({
        tipe: 'gagal',
        teks: pesanRamah,
      });
    } finally {
      setSedangResetPassword(false);
    }
  };

  const targetKonfirmasiHapus = (pengguna?.email || namaLengkap || pengguna?.nama_pengguna || '').trim();

  const eksekusiHapusAkun = async () => {
    if (!pengguna?.pengguna_id) return;
    setSedangHapusAkun(true);
    setNotifikasi(null);
    try {
      const res = await api.hapusAkun({
        pengguna_id: pengguna.pengguna_id,
        konfirmasi: konfirmasiHapusTeks.trim(),
      });
      if (res.status === 'sukses') {
        const pid = pengguna.pengguna_id;
        setDialogKonfirmasiKeamanan(null);
        if (kunciCacheProfil) localStorage.removeItem(kunciCacheProfil);
        if (kunciCacheUlasan) localStorage.removeItem(kunciCacheUlasan);
        [
          `intervu_histori_simulasi_${pid}`,
          `intervu_simulasi_sesi_aktif_${pid}`,
          `cv_draft_cache_${pid}`,
          `beranda_status_cache_${pid}`,
          `beranda_lowongan_cache_${pid}`,
          `intervu_lowongan_cache_${pid}`,
          `intervu_lowongan_bookmarks_${pid}`,
        ].forEach((k) => localStorage.removeItem(k));
        if (onKeluar) {
          onKeluar();
        }
      } else {
        setNotifikasi({ tipe: 'gagal', teks: res.pesan || 'Gagal menghapus akun.' });
      }
    } catch (err: any) {
      setNotifikasi({ tipe: 'gagal', teks: err.message || 'Gagal menghapus akun.' });
    } finally {
      setSedangHapusAkun(false);
    }
  };

  const kirimUlasan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isiUlasan.trim()) return;
    setSedangMenyimpan(true);
    setNotifikasi(null);

    try {
      const res = await api.kirimUlasan({
        pengguna_id: pengguna.pengguna_id,
        bintang_rating: ratingBintang,
        isi_ulasan: isiUlasan,
      });
      if (res.status === 'sukses') {
        setSnapshotUlasan({
          bintangRating: ratingBintang,
          isiUlasan: isiUlasan.trim(),
        });
        setNotifikasi({ tipe: 'sukses', teks: 'Terima kasih atas ulasan dan masukan Anda!' });
        if (kunciCacheUlasan) {
          try {
            localStorage.setItem(
              kunciCacheUlasan,
              JSON.stringify({
                bintang_rating: ratingBintang,
                isi_ulasan: isiUlasan,
              })
            );
          } catch {}
        }
      } else {
        setNotifikasi({ tipe: 'gagal', teks: res.detail || 'Gagal mengirimkan ulasan.' });
      }
    } catch (err: any) {
      setNotifikasi({ tipe: 'gagal', teks: err.message || 'Gagal mengirimkan ulasan.' });
    } finally {
      setSedangMenyimpan(false);
    }
  };

  const statusLabelMap: Record<string, string> = {
    mahasiswa: t.pengaturan.profil.statusMahasiswa,
    fresh_grad: t.pengaturan.profil.statusFreshGrad,
    bekerja: t.pengaturan.profil.statusBekerja,
    pencari_kerja: t.pengaturan.profil.statusPencariKerja,
  };

  const namaTampilanHeader = namaLengkap || (pengguna.nama_pengguna && !pengguna.nama_pengguna.includes('@') ? pengguna.nama_pengguna : 'Kandidat MeIntervUAI');

  const adaPerubahanPersonal =
    namaLengkap.trim() !== snapshotProfil.namaLengkap ||
    bersihkanPrefixTelepon(nomorTelepon) !== snapshotProfil.nomorTelepon;

  const adaPerubahanKarir =
    roleImpian.trim() !== snapshotProfil.roleImpian ||
    statusPekerjaan !== snapshotProfil.statusPekerjaan ||
    String(umur) !== String(snapshotProfil.umur) ||
    jenisKelamin !== snapshotProfil.jenisKelamin;

  const adaPerubahanEmail =
    !sudahGantiEmailHariIni &&
    emailBaru.trim().length > 0 &&
    emailBaru.trim().toLowerCase() !== (pengguna?.email || '').trim().toLowerCase();

  const adaPerubahanBahasa = bahasaDipilih !== bahasa;

  const adaPerubahanUlasan =
    isiUlasan.trim().length > 0 &&
    (ratingBintang !== snapshotUlasan.bintangRating || isiUlasan.trim() !== snapshotUlasan.isiUlasan);

  // Helper untuk memilih item menu (sinkron mobile & desktop, reset draft bahasa yang belum diterapkan)
  const pilihMenu = (menu: SubPagePengaturan) => {
    if (menu !== 'language') {
      setBahasaDipilih(bahasa);
    }
    if (menu !== 'delete') {
      setPahamHapusAkun(false);
      setKonfirmasiHapusTeks('');
    }
    setActiveMobileSubPage(menu);
    setActiveDesktopMenu(menu);
  };

  // Render Form Detail Content (Dapat digunakan baik di Sub-view Mobile maupun Panel Kanan Desktop)
  const renderDetailContent = (menu: SubPagePengaturan, isDesktop: boolean = false) => {
    switch (menu) {
      case 'personal':
        return (
          <form onSubmit={simpanProfil} className="space-y-5 animate-fadeIn">
            {/* Area Foto Profil (Langsung di atas permukaan putih tanpa nested card) */}
            <div className={`pb-5 border-b border-stone-200 flex ${isDesktop ? 'flex-row items-center gap-6 text-left' : 'flex-col items-center justify-center text-center gap-3.5'}`}>
              <div className="relative shrink-0">
                <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-full bg-white border border-stone-300 overflow-hidden flex items-center justify-center text-stone-700 font-bold text-2xl relative">
                  {sedangUnggahFoto ? (
                    <div aria-busy="true" className="w-full h-full rounded-full skeleton-shimmer" />
                  ) : urlFoto ? (
                    <GambarSkeleton
                      src={urlFoto}
                      alt="Foto Profil"
                      wrapperClassName="w-full h-full rounded-full"
                      skeletonClassName="rounded-full"
                      className="w-full h-full object-cover"
                      fallback={<span>{namaTampilanHeader.slice(0, 2).toUpperCase()}</span>}
                    />
                  ) : (
                    namaTampilanHeader.slice(0, 2).toUpperCase()
                  )}
                </div>
              </div>

              <div className="space-y-2">
                <div>
                  <h4 className="text-base sm:text-lg font-bold text-stone-900">{namaTampilanHeader}</h4>
                  <p className="text-xs sm:text-sm text-stone-600 mt-0.5">{t.pengaturan.profil.infoFormatFoto}</p>
                </div>

                <div className="flex items-center gap-2 pt-0.5 justify-center sm:justify-start">
                  <button
                    type="button"
                    disabled={sedangUnggahFoto}
                    onClick={() => inputBerkasRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-stone-300 bg-white hover:border-stone-400 text-stone-800 text-xs sm:text-sm font-semibold transition-colors min-h-[44px] active:scale-95"
                  >
                    <Camera className="w-4 h-4 text-stone-600" />
                    <span>{t.pengaturan.profil.tombolUbahFoto}</span>
                  </button>

                  {urlFoto && (
                    <button
                      type="button"
                      disabled={sedangUnggahFoto}
                      onClick={tanganiHapusFoto}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-rose-700 hover:text-rose-900 text-xs sm:text-sm font-semibold transition-colors min-h-[44px] active:scale-95"
                    >
                      <Trash2 className="w-4 h-4 text-rose-600" />
                      <span>{t.pengaturan.profil.tombolHapusFoto}</span>
                    </button>
                  )}
                </div>

                <input
                  type="file"
                  ref={inputBerkasRef}
                  accept="image/png, image/jpeg, image/webp"
                  className="hidden"
                  onChange={tanganiPilihBerkasFoto}
                />
              </div>
            </div>

            {/* Input Fields */}
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-5">
                <div>
                  <label className="block text-xs sm:text-sm font-semibold text-stone-700 mb-1.5">
                    {t.pengaturan.profil.labelNama} <span className="text-rose-600">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    autoComplete="name"
                    placeholder={t.pengaturan.profil.placeholderNama}
                    value={namaLengkap}
                    onChange={(e) => setNamaLengkap(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-base sm:text-[15px] font-normal text-stone-900 bg-white border border-stone-300 rounded-xl min-h-[46px] focus:outline-none focus:ring-2 focus:ring-orange-600 placeholder:text-stone-400"
                  />
                </div>

                <div>
                  <label className="block text-xs sm:text-sm font-semibold text-stone-700 mb-1.5">
                    {t.pengaturan.profil.labelNomorHp}
                  </label>
                  <div className="flex rounded-xl border border-stone-300 bg-white overflow-hidden focus-within:ring-2 focus-within:ring-orange-600">
                    <span className="inline-flex items-center px-3.5 bg-white text-stone-700 text-xs font-semibold border-r border-stone-200">
                      +62
                    </span>
                    <input
                      type="tel"
                      autoComplete="tel-national"
                      placeholder="81234567890"
                      value={nomorTelepon}
                      onChange={(e) => setNomorTelepon(bersihkanPrefixTelepon(e.target.value))}
                      className="w-full px-3.5 py-2.5 text-base sm:text-sm font-normal text-stone-900 bg-white border-0 min-h-[46px] focus:outline-none placeholder:text-stone-400"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs sm:text-sm font-semibold text-stone-700 mb-1.5">
                  {t.pengaturan.profil.labelEmailTerkunci}
                </label>
                <input
                  type="email"
                  disabled
                  value={pengguna?.email || ''}
                  className="w-full px-3.5 py-2.5 text-base sm:text-[15px] bg-white text-stone-500 border border-stone-200 rounded-xl min-h-[46px] cursor-not-allowed"
                />
              </div>
            </div>

            {/* Tombol Simpan */}
            <div className={`pt-4 border-t border-stone-100 ${isDesktop ? 'flex justify-end' : 'sticky bottom-20 z-30'}`}>
              <Tombol
                type="submit"
                varian={adaPerubahanPersonal ? 'primer' : 'sekunder'}
                disabled={!adaPerubahanPersonal || sedangMenyimpan}
                sedangMemuat={sedangMenyimpan}
                className={`${isDesktop ? 'px-6' : 'w-full'} font-bold min-h-[46px] rounded-xl text-sm transition-colors ${
                  adaPerubahanPersonal
                    ? 'bg-orange-700 hover:bg-orange-800 text-white shadow-md active:scale-98'
                    : 'bg-stone-200 text-stone-500 shadow-none'
                }`}
              >
                <Save className="w-4 h-4 mr-2" />
                <span>{t.pengaturan.profil.tombolSimpan}</span>
              </Tombol>
            </div>
          </form>
        );

      case 'career':
        return (
          <form onSubmit={simpanProfil} className="space-y-5 animate-fadeIn">
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-5">
                <div>
                  <label className="block text-xs sm:text-sm font-semibold text-stone-700 mb-1.5">
                    {t.pengaturan.profil.labelRoleImpian}
                  </label>
                  <input
                    type="text"
                    placeholder={t.pengaturan.profil.placeholderRoleImpian}
                    value={roleImpian}
                    onChange={(e) => setRoleImpian(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-base sm:text-[15px] font-normal text-stone-900 bg-white border border-stone-300 rounded-xl min-h-[46px] focus:outline-none focus:ring-2 focus:ring-orange-600 placeholder:text-stone-400"
                  />
                </div>

                <div>
                  <label className="block text-xs sm:text-sm font-semibold text-stone-700 mb-1.5">
                    {t.pengaturan.profil.labelStatus}
                  </label>
                  <select
                    value={statusPekerjaan}
                    onChange={(e) => setStatusPekerjaan(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm font-normal text-stone-900 bg-white border border-stone-300 rounded-xl min-h-[46px] focus:outline-none focus:ring-2 focus:ring-orange-600"
                  >
                    <option value="mahasiswa">{t.pengaturan.profil.statusMahasiswa}</option>
                    <option value="fresh_grad">{t.pengaturan.profil.statusFreshGrad}</option>
                    <option value="bekerja">{t.pengaturan.profil.statusBekerja}</option>
                    <option value="pencari_kerja">{t.pengaturan.profil.statusPencariKerja}</option>
                  </select>
                </div>
              </div>

              {/* Umur & Gender 2 Kolom Berdampingan */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-5">
                <div>
                  <label className="block text-xs sm:text-sm font-semibold text-stone-700 mb-1.5">
                    {t.pengaturan.profil.labelUmur}
                  </label>
                  <input
                    type="number"
                    min="15"
                    max="80"
                    placeholder="22"
                    value={umur}
                    onChange={(e) => setUmur(e.target.value ? Number(e.target.value) : '')}
                    className="w-full px-3.5 py-2.5 text-sm font-normal text-stone-900 bg-white border border-stone-300 rounded-xl min-h-[46px] focus:outline-none focus:ring-2 focus:ring-orange-600"
                  />
                </div>

                <div>
                  <label className="block text-xs sm:text-sm font-semibold text-stone-700 mb-1.5">
                    {t.pengaturan.profil.labelGender}
                  </label>
                  <select
                    value={jenisKelamin}
                    onChange={(e) => setJenisKelamin(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm font-normal text-stone-900 bg-white border border-stone-300 rounded-xl min-h-[46px] focus:outline-none focus:ring-2 focus:ring-orange-600"
                  >
                    <option value="pria">{t.pengaturan.profil.genderPria}</option>
                    <option value="wanita">{t.pengaturan.profil.genderWanita}</option>
                    <option value="rahasia">{t.pengaturan.profil.genderRahasia}</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Tombol Simpan */}
            <div className={`pt-4 border-t border-stone-100 ${isDesktop ? 'flex justify-end' : 'sticky bottom-20 z-30'}`}>
              <Tombol
                type="submit"
                varian={adaPerubahanKarir ? 'primer' : 'sekunder'}
                disabled={!adaPerubahanKarir || sedangMenyimpan}
                sedangMemuat={sedangMenyimpan}
                className={`${isDesktop ? 'px-6' : 'w-full'} font-bold min-h-[46px] rounded-xl text-sm transition-colors ${
                  adaPerubahanKarir
                    ? 'bg-orange-700 hover:bg-orange-800 text-white shadow-md active:scale-98'
                    : 'bg-stone-200 text-stone-500 shadow-none'
                }`}
              >
                <Save className="w-4 h-4 mr-2" />
                <span>{t.pengaturan.profil.tombolSimpan}</span>
              </Tombol>
            </div>
          </form>
        );

      case 'security':
        return (
          <div className="space-y-5 animate-fadeIn">
            {/* Ubah Email (2 Kolom Sejajar di Desktop agar ringkas) */}
            <form onSubmit={tanganiSubmitGantiEmail} className="space-y-3.5">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-stone-500 block">
                  {t.pengaturan.keamanan.judulEmail}
                </span>
                <p className="text-xs sm:text-sm text-stone-600 leading-relaxed mt-1">{t.pengaturan.keamanan.subjudulEmail}</p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs sm:text-sm font-semibold text-stone-700 mb-1.5">{t.pengaturan.keamanan.labelEmailSaatIni}</label>
                  <input
                    type="email"
                    disabled
                    value={pengguna?.email || ''}
                    className="w-full px-3.5 py-2.5 text-base sm:text-[15px] bg-stone-50 text-stone-500 border border-stone-200 rounded-xl min-h-[44px] cursor-not-allowed"
                  />
                </div>

                <div>
                  <label className="block text-xs sm:text-sm font-semibold text-stone-700 mb-1.5">
                    {t.pengaturan.keamanan.labelEmailBaru}
                  </label>
                  <input
                    type="email"
                    required
                    disabled={sudahGantiEmailHariIni}
                    autoComplete="email"
                    placeholder={t.pengaturan.keamanan.placeholderEmailBaru}
                    value={emailBaru}
                    onChange={(e) => setEmailBaru(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-base sm:text-[15px] font-normal text-stone-900 bg-white border border-stone-300 rounded-xl min-h-[44px] focus:outline-none focus:ring-2 focus:ring-orange-600 disabled:opacity-60"
                  />
                </div>
              </div>

              <div className={isDesktop ? 'flex justify-end' : ''}>
                <Tombol
                  type="submit"
                  varian={adaPerubahanEmail ? 'primer' : 'sekunder'}
                  disabled={!adaPerubahanEmail || sedangMenyimpan}
                  sedangMemuat={sedangMenyimpan}
                  className={`${isDesktop ? 'px-5' : 'w-full'} font-bold min-h-[44px] rounded-xl text-xs sm:text-sm transition-colors ${
                    adaPerubahanEmail
                      ? 'bg-orange-700 hover:bg-orange-800 text-white'
                      : 'bg-stone-200 text-stone-500 shadow-none'
                  }`}
                >
                  {sudahGantiEmailHariIni ? 'Sudah Diajukan Hari Ini (Maks. 1x/Hari)' : t.pengaturan.keamanan.tombolGantiEmail}
                </Tombol>
              </div>
            </form>

            <hr className="border-stone-200" />

            {/* Reset Password (Ringkas 1 Baris di Desktop) */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3.5">
              <div className="space-y-1 max-w-xl">
                <span className="text-xs font-bold uppercase tracking-wider text-stone-500 block">
                  {t.pengaturan.keamanan.judulReset}
                </span>
                <p className="text-xs text-stone-600 leading-relaxed">{t.pengaturan.keamanan.subjudulReset}</p>
              </div>

              <div className="shrink-0">
                <Tombol
                  type="button"
                  varian="primer"
                  disabled={sudahResetSandiHariIni}
                  onClick={tanganiKlikResetPassword}
                  sedangMemuat={sedangResetPassword}
                  className={`${isDesktop ? 'px-5' : 'w-full'} bg-orange-700 hover:bg-orange-800 text-white font-bold min-h-[44px] rounded-xl text-xs sm:text-sm`}
                >
                  <Lock className="w-4 h-4 mr-2 text-white" />
                  <span>{sudahResetSandiHariIni ? 'Sudah Dikirim Hari Ini (Maks. 1x/Hari)' : t.pengaturan.keamanan.tombolKirimReset}</span>
                </Tombol>
              </div>
            </div>
          </div>
        );

      case 'delete':
        return (
          <PanelHapusAkun
            targetKonfirmasi={targetKonfirmasiHapus}
            saldoToken={typeof pengguna?.saldo_token === 'number' ? pengguna.saldo_token : null}
            pahamKonsekuensi={pahamHapusAkun}
            onUbahPaham={setPahamHapusAkun}
            teksKonfirmasi={konfirmasiHapusTeks}
            onUbahTeksKonfirmasi={setKonfirmasiHapusTeks}
            sedangMenghapus={sedangHapusAkun}
            isDesktop={isDesktop}
            onEksekusiHapus={() => setDialogKonfirmasiKeamanan('delete')}
          />
        );

      case 'language':
        return (
          <div className="space-y-5 animate-fadeIn">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-stone-500 block">
                {t.pengaturan.bahasa.judul}
              </span>
              <p className="text-xs sm:text-sm text-stone-600 mt-1">{t.pengaturan.bahasa.subjudul}</p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {/* Bahasa Indonesia */}
              <button
                type="button"
                onClick={() => setBahasaDipilih('id')}
                className={`flex items-center justify-between p-4 rounded-xl bg-white text-left transition-all min-h-[56px] active:scale-98 cursor-pointer focus-visible:outline-2 focus-visible:outline-orange-700 ${
                  bahasaDipilih === 'id'
                    ? 'border-2 border-orange-700'
                    : 'border border-stone-200 hover:border-stone-300'
                }`}
              >
                <div className="flex items-center gap-3">
                  <Globe className={`w-5 h-5 shrink-0 ${bahasaDipilih === 'id' ? 'text-orange-700' : 'text-stone-400'}`} />
                  <div>
                    <div className={`text-sm ${bahasaDipilih === 'id' ? 'font-bold text-orange-800' : 'font-semibold text-stone-900'}`}>
                      {t.pengaturan.bahasa.labelId}
                    </div>
                    <div className="text-xs text-stone-600">{t.pengaturan.bahasa.descId}</div>
                  </div>
                </div>
                <span className={`inline-flex items-center gap-1.5 text-xs ${
                  bahasaDipilih === 'id' ? 'font-bold text-orange-800' : 'font-semibold text-stone-500'
                }`}>
                  <span>ID</span>
                  {bahasaDipilih === 'id' && <CheckCircle2 className="w-4 h-4 text-orange-700 shrink-0" />}
                </span>
              </button>

              {/* English */}
              <button
                type="button"
                onClick={() => setBahasaDipilih('en')}
                className={`flex items-center justify-between p-4 rounded-xl bg-white text-left transition-all min-h-[56px] active:scale-98 cursor-pointer focus-visible:outline-2 focus-visible:outline-orange-700 ${
                  bahasaDipilih === 'en'
                    ? 'border-2 border-orange-700'
                    : 'border border-stone-200 hover:border-stone-300'
                }`}
              >
                <div className="flex items-center gap-3">
                  <Globe className={`w-5 h-5 shrink-0 ${bahasaDipilih === 'en' ? 'text-orange-700' : 'text-stone-400'}`} />
                  <div>
                    <div className={`text-sm ${bahasaDipilih === 'en' ? 'font-bold text-orange-800' : 'font-semibold text-stone-900'}`}>
                      {t.pengaturan.bahasa.labelEn}
                    </div>
                    <div className="text-xs text-stone-600">{t.pengaturan.bahasa.descEn}</div>
                  </div>
                </div>
                <span className={`inline-flex items-center gap-1.5 text-xs ${
                  bahasaDipilih === 'en' ? 'font-bold text-orange-800' : 'font-semibold text-stone-500'
                }`}>
                  <span>EN</span>
                  {bahasaDipilih === 'en' && <CheckCircle2 className="w-4 h-4 text-orange-700 shrink-0" />}
                </span>
              </button>
            </div>

            <div className={`pt-4 border-t border-stone-100 ${isDesktop ? 'flex justify-end' : ''}`}>
              <Tombol
                type="button"
                varian={adaPerubahanBahasa ? 'primer' : 'sekunder'}
                disabled={!adaPerubahanBahasa || sedangMenyimpan}
                onClick={simpanBahasa}
                sedangMemuat={sedangMenyimpan}
                className={`${isDesktop ? 'px-6' : 'w-full'} font-bold min-h-[46px] rounded-xl text-sm transition-colors ${
                  adaPerubahanBahasa
                    ? 'bg-orange-700 hover:bg-orange-800 text-white active:scale-98'
                    : 'bg-stone-200 text-stone-500 shadow-none'
                }`}
              >
                {t.pengaturan.bahasa.tombolTerapkan}
              </Tombol>
            </div>
          </div>
        );

      case 'review':
        return (
          <div className="space-y-5 animate-fadeIn">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-stone-500 block">
                {t.pengaturan.ulasan.judul}
              </span>
              <p className="text-xs sm:text-sm text-stone-600 mt-1">{t.pengaturan.ulasan.subjudul}</p>
            </div>

            <form onSubmit={kirimUlasan} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-2">
                  {t.pengaturan.ulasan.labelRating}
                </label>
                <div className="flex items-center gap-1.5 sm:gap-2">
                  {[1, 2, 3, 4, 5].map((bintang) => (
                    <button
                      key={bintang}
                      type="button"
                      onClick={() => setRatingBintang(bintang)}
                      className="p-1.5 -m-1 hover:scale-110 active:scale-95 transition-transform focus:outline-none min-h-[44px] min-w-[44px] flex items-center justify-center"
                      aria-label={`${bintang} Bintang`}
                    >
                      <Star
                        className={`w-7 h-7 ${
                          bintang <= ratingBintang
                            ? 'text-amber-500 fill-amber-500'
                            : 'text-stone-300'
                        }`}
                      />
                    </button>
                  ))}
                  <span className="ml-2 text-xs sm:text-sm font-semibold text-stone-700">
                    {ratingBintang} / 5
                  </span>
                </div>
              </div>

              <div>
                <label className="block text-xs sm:text-sm font-semibold text-stone-700 mb-1.5">
                  {t.pengaturan.ulasan.labelIsi} <span className="text-rose-500">*</span>
                </label>
                <textarea
                  rows={4}
                  required
                  placeholder={t.pengaturan.ulasan.placeholderIsi}
                  value={isiUlasan}
                  onChange={(e) => setIsiUlasan(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm font-normal text-stone-900 bg-white border border-stone-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-600 placeholder:text-stone-400"
                />
              </div>

              <div className={isDesktop ? 'flex justify-end pt-2' : 'pt-2'}>
                <Tombol
                  type="submit"
                  varian={adaPerubahanUlasan ? 'primer' : 'sekunder'}
                  disabled={!adaPerubahanUlasan || sedangMenyimpan}
                  sedangMemuat={sedangMenyimpan}
                  className={`${isDesktop ? 'px-6' : 'w-full'} font-bold min-h-[46px] rounded-xl text-sm transition-colors ${
                    adaPerubahanUlasan
                      ? 'bg-orange-700 hover:bg-orange-800 text-white active:scale-98'
                      : 'bg-stone-200 text-stone-500 shadow-none'
                  }`}
                >
                  {t.pengaturan.ulasan.tombolKirim}
                </Tombol>
              </div>
            </form>
          </div>
        );

      default:
        return null;
    }
  };

  // Metadata Panel Kanan Desktop
  const headerPanelMap: Record<SubPagePengaturan, { judul: string; desc: string; icon: React.ReactNode }> = {
    personal: {
      judul: t.pengaturan.menuPersonalJudul,
      desc: t.pengaturan.menuPersonalDescDesktop,
      icon: <User className="w-5 h-5 text-orange-700 shrink-0" />,
    },
    career: {
      judul: t.pengaturan.menuKarirJudul,
      desc: t.pengaturan.menuKarirDescDesktop,
      icon: <Target className="w-5 h-5 text-orange-700 shrink-0" />,
    },
    security: {
      judul: t.pengaturan.menuKeamananJudul,
      desc: t.pengaturan.menuKeamananDescDesktop,
      icon: <ShieldCheck className="w-5 h-5 text-orange-700 shrink-0" />,
    },
    language: {
      judul: t.pengaturan.menuBahasaJudul,
      desc: t.pengaturan.menuBahasaDescDesktop,
      icon: <Globe className="w-5 h-5 text-orange-700 shrink-0" />,
    },
    delete: {
      judul: t.pengaturan.menuHapusAkunJudul,
      desc: t.pengaturan.menuHapusAkunDescDesktop,
      icon: <Trash2 className="w-5 h-5 text-rose-700 shrink-0" />,
    },
    review: {
      judul: t.pengaturan.menuUlasanJudul,
      desc: t.pengaturan.menuUlasanDescDesktop,
      icon: <Star className="w-5 h-5 text-orange-700 shrink-0" />,
    },
  };

  if (sedangMemuatData) {
    return (
      <div className="bg-[#F5F1EB] flex-1">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 pt-4 sm:pt-6 space-y-0 lg:space-y-6 pb-28 md:pb-10 safe-padding-x font-sans animate-pulse">
        {/* Skeleton Header */}
        <div className="hidden lg:block pb-4 border-b border-stone-200">
          <div className="w-56 h-7 bg-stone-200 rounded-lg" />
          <div className="w-96 h-4 bg-stone-100 rounded-md mt-2" />
        </div>

        {/* Skeleton Two-Column Grid */}
        <div className="lg:grid lg:grid-cols-12 lg:gap-8 items-start">
          {/* Sidebar Kiri */}
          <div className="lg:col-span-4 space-y-4">
            <div className="bg-white rounded-2xl border border-stone-200/90 p-5 space-y-4 shadow-2xs">
              <div className="flex items-center gap-3">
                <div className="w-14 h-14 rounded-full bg-stone-200" />
                <div className="space-y-1.5 flex-1">
                  <div className="w-32 h-4 bg-stone-200 rounded" />
                  <div className="w-24 h-3 bg-stone-100 rounded" />
                </div>
              </div>
              <div className="space-y-2 pt-2">
                {[1, 2, 3, 4, 5].map((i) => (
                  <div key={i} className="w-full h-10 bg-stone-100 rounded-xl" />
                ))}
              </div>
            </div>
          </div>

          {/* Panel Kanan */}
          <div className="hidden lg:block lg:col-span-8">
            <div className="bg-white rounded-2xl border border-stone-200/90 p-6 sm:p-8 space-y-6 shadow-2xs">
              <div className="w-48 h-6 bg-stone-200 rounded" />
              <div className="w-full h-24 bg-stone-100 rounded-xl" />
              <div className="grid grid-cols-2 gap-4">
                <div className="w-full h-12 bg-stone-100 rounded-xl" />
                <div className="w-full h-12 bg-stone-100 rounded-xl" />
              </div>
              <div className="w-32 h-10 bg-stone-300 rounded-xl ml-auto" />
            </div>
          </div>
        </div>
      </div>
      </div>
    );
  }

  return (
    <div className="bg-[#F5F1EB] flex-1">
    <div className="max-w-[1440px] w-full mx-auto px-4 sm:px-6 lg:px-8 pt-4 sm:pt-6 pb-28 md:pb-10 safe-padding-x font-sans">
      {/* Toast Notification (Melayang Anti Layout Shift) */}
      {notifikasi && (
        <NotifikasiToast
          tipe={notifikasi.tipe}
          pesan={notifikasi.teks}
          onTutup={() => setNotifikasi(null)}
          durasiMs={4000}
        />
      )}

      {/* ========================================================= */}
      {/* MODAL KONFIRMASI KEAMANAN & HAPUS AKUN (YA / TIDAK)       */}
      {/* ========================================================= */}
      {dialogKonfirmasiKeamanan && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => {
            if (!sedangHapusAkun) setDialogKonfirmasiKeamanan(null);
          }}
        >
          <div
            className="bg-white rounded-2xl border border-stone-200 max-w-md w-full p-5 sm:p-6 shadow-xl space-y-4 relative"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                {dialogKonfirmasiKeamanan === 'delete' && (
                  <AlertTriangle className="w-5 h-5 text-rose-700 shrink-0 mt-0.5" />
                )}
                <div className="space-y-1.5">
                  <h3 className="text-base font-bold text-stone-900">
                    {dialogKonfirmasiKeamanan === 'email'
                      ? 'Ajukan Perubahan Email?'
                      : dialogKonfirmasiKeamanan === 'reset'
                      ? 'Kirim Tautan Reset Kata Sandi?'
                      : t.pengaturan.hapusAkun.konfirmasiPopupJudul}
                  </h3>
                  <p className="text-xs sm:text-sm text-stone-600 leading-relaxed">
                    {dialogKonfirmasiKeamanan === 'email'
                      ? `Tautan konfirmasi perubahan akan dikirim ke ${emailBaru}. Pengajuan dibatasi 1 kali per hari.`
                      : dialogKonfirmasiKeamanan === 'reset'
                      ? `Tautan pemulihan kata sandi akan dikirim ke ${pengguna?.email}. Pengajuan dibatasi 1 kali per hari.`
                      : t.pengaturan.hapusAkun.konfirmasiPopupDesc}
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={sedangHapusAkun}
                onClick={() => setDialogKonfirmasiKeamanan(null)}
                aria-label="Tutup dialog"
                className="p-1.5 rounded-lg text-stone-400 hover:text-stone-700 hover:bg-stone-100 transition-colors cursor-pointer shrink-0 -mt-1 -mr-1 disabled:opacity-40"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                disabled={sedangHapusAkun}
                onClick={() => setDialogKonfirmasiKeamanan(null)}
                className="w-full sm:w-auto px-4 py-2.5 rounded-xl border border-stone-300 bg-white hover:bg-stone-50 text-stone-700 text-xs sm:text-sm font-bold min-h-[42px] cursor-pointer transition disabled:opacity-40"
              >
                {dialogKonfirmasiKeamanan === 'delete'
                  ? t.pengaturan.hapusAkun.konfirmasiPopupBatal
                  : bahasa === 'en'
                  ? 'No, Cancel'
                  : 'Tidak, Batal'}
              </button>
              <button
                type="button"
                disabled={sedangHapusAkun}
                onClick={() =>
                  dialogKonfirmasiKeamanan === 'email'
                    ? eksekusiGantiEmail()
                    : dialogKonfirmasiKeamanan === 'reset'
                    ? eksekusiResetPassword()
                    : eksekusiHapusAkun()
                }
                className={`w-full sm:w-auto px-5 py-2.5 rounded-xl text-white text-xs sm:text-sm font-bold min-h-[42px] cursor-pointer transition disabled:opacity-50 ${
                  dialogKonfirmasiKeamanan === 'delete'
                    ? 'bg-rose-700 hover:bg-rose-800'
                    : 'bg-orange-700 hover:bg-orange-800'
                }`}
              >
                {dialogKonfirmasiKeamanan === 'delete'
                  ? sedangHapusAkun
                    ? t.pengaturan.hapusAkun.sedangMenghapus
                    : t.pengaturan.hapusAkun.konfirmasiPopupYa
                  : bahasa === 'en'
                  ? 'Yes, Continue'
                  : 'Ya, Lanjutkan'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* RESPONSIVE LAYOUT CONTAINER (Seragam max-w-[1440px])     */}
      {/* Mobile (< lg): 1 Kolom Hub/Detail + Kartu Profil Oranye  */}
      {/* Desktop (>= lg): Tinggi identik (lg:min-h-[560px]) di    */}
      {/*                  kartu kiri & seluruh 6 tab kartu kanan  */}
      {/* ========================================================= */}
      <div className="lg:grid lg:grid-cols-12 lg:gap-6 lg:items-stretch">
        
        {/* ========================================================= */}
        {/* KOLOM KIRI: Menu Hub di Mobile / Kartu Sidebar Oranye lg: */}
        {/* ========================================================= */}
        <aside
          className={`lg:col-span-3 lg:min-h-[560px] lg:rounded-2xl lg:bg-gradient-to-br lg:from-orange-700 lg:via-[#b43a0c] lg:to-orange-800 lg:p-5 lg:text-white lg:shadow-[0_10px_24px_-12px_rgba(154,52,18,0.4)] lg:flex lg:flex-col ${
            activeMobileSubPage !== null ? 'hidden lg:flex' : 'block'
          }`}
        >
          <div className="space-y-5 lg:flex lg:flex-col lg:flex-1">
          {/* A. Kartu Profil Oranye Mobile: HANYA TAMPIL DI MOBILE (< lg) */}
          <div className="lg:hidden rounded-2xl bg-gradient-to-br from-orange-700 via-[#b43a0c] to-orange-800 p-4 text-white shadow-[0_10px_24px_-12px_rgba(154,52,18,0.45)] space-y-3 relative overflow-hidden">
            <svg
              aria-hidden="true"
              className="absolute -right-10 -top-10 w-36 h-36 opacity-15 pointer-events-none"
              viewBox="0 0 200 200"
            >
              <circle cx="100" cy="100" r="85" fill="none" stroke="#FFFFFF" strokeWidth="1.5" />
              <circle cx="100" cy="100" r="56" fill="none" stroke="#FFFFFF" strokeWidth="1.5" />
            </svg>

            <div className="flex items-center justify-between gap-3 relative z-10">
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="relative shrink-0">
                  <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-full bg-white border-2 border-orange-200 overflow-hidden flex items-center justify-center text-orange-800 font-bold text-lg relative">
                    {sedangUnggahFoto ? (
                      <div aria-busy="true" className="w-full h-full rounded-full skeleton-shimmer" />
                    ) : urlFoto ? (
                      <GambarSkeleton
                        src={urlFoto}
                        alt="Foto Profil"
                        wrapperClassName="w-full h-full rounded-full"
                        skeletonClassName="rounded-full"
                        className="w-full h-full object-cover"
                        fallback={<span>{namaTampilanHeader.slice(0, 2).toUpperCase()}</span>}
                      />
                    ) : (
                      namaTampilanHeader.slice(0, 2).toUpperCase()
                    )}
                  </div>

                  <button
                    type="button"
                    disabled={sedangUnggahFoto}
                    onClick={() => inputBerkasRef.current?.click()}
                    aria-label={t.pengaturan.profil.tombolUbahFoto}
                    title={t.pengaturan.profil.tombolUbahFoto}
                    className="absolute -bottom-1 -right-1 w-7 h-7 rounded-full bg-white hover:bg-orange-50 text-orange-700 flex items-center justify-center shadow-sm active:scale-95 transition-transform"
                  >
                    <Camera className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="min-w-0 flex-1">
                  <h2 className="text-base font-extrabold text-white leading-snug break-words">
                    {namaTampilanHeader}
                  </h2>
                  <p className="text-xs text-orange-100 leading-snug break-all">{pengguna.email}</p>
                  <div className="mt-1 flex items-start gap-1.5 text-xs font-semibold text-white leading-snug">
                    <Briefcase className="w-3.5 h-3.5 text-orange-100 shrink-0 mt-0.5" />
                    <span className="truncate">{statusLabelMap[statusPekerjaan] || t.pengaturan.kandidatDefault}</span>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => pilihMenu('personal')}
                className="shrink-0 p-2.5 bg-white/15 hover:bg-white/25 text-white rounded-xl transition-colors active:scale-95 inline-flex items-center justify-center gap-1.5 text-xs font-bold min-h-[44px] min-w-[44px]"
                title={t.pengaturan.tombolEdit}
              >
                <Edit3 className="w-4 h-4 text-white" />
                <span className="hidden sm:inline">{t.pengaturan.tombolEdit}</span>
              </button>
            </div>

            {roleImpian.trim() && (
              <div className="pt-2.5 border-t border-white/20 flex items-center justify-between gap-2 text-xs relative z-10">
                <span className="text-orange-100 shrink-0">{t.beranda.posisiImpian}</span>
                <span className="font-bold text-white truncate">{roleImpian}</span>
              </div>
            )}
          </div>

          {/* B. Grup Menu 1: PROFIL & KARIR */}
          <div className="space-y-1.5">
            <span className="px-1 lg:px-3 text-xs font-bold uppercase tracking-wider text-stone-500 lg:text-orange-100 block">
              {t.pengaturan.grupProfilKarir}
            </span>
            <div className="bg-white lg:bg-transparent rounded-2xl lg:rounded-none border lg:border-0 border-stone-200/90 overflow-hidden shadow-sm lg:shadow-none divide-y lg:divide-y-0 divide-stone-100 lg:space-y-1">
              {/* Item 1: Informasi Pribadi & Kontak */}
              <button
                type="button"
                onClick={() => pilihMenu('personal')}
                className={`w-full p-3.5 sm:p-4 lg:py-2.5 lg:px-3 flex items-center justify-between text-left transition-colors min-h-[52px] lg:min-h-[44px] lg:rounded-xl focus-visible:outline-2 focus-visible:outline-orange-700 lg:focus-visible:outline-white ${
                  activeDesktopMenu === 'personal'
                    ? 'lg:bg-white lg:text-orange-800 lg:shadow-sm font-bold text-stone-900'
                    : 'text-stone-600 hover:text-stone-900 lg:text-white/90 lg:hover:text-white lg:hover:bg-white/10 font-medium'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <User className={`w-5 h-5 lg:w-4 lg:h-4 shrink-0 ${
                    activeDesktopMenu === 'personal' ? 'text-orange-700 stroke-[2.2px]' : 'text-stone-500 lg:text-orange-100'
                  }`} />
                  <div className="min-w-0">
                    <div className={`text-sm leading-snug ${activeDesktopMenu === 'personal' ? 'lg:font-bold font-semibold' : 'font-semibold lg:font-medium'}`}>
                      {t.pengaturan.menuPersonalJudul}
                    </div>
                    <div className="text-xs text-stone-500 leading-snug lg:hidden">
                      {t.pengaturan.menuPersonalDescMobile}
                    </div>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-stone-400 shrink-0 ml-2 lg:hidden" />
              </button>

              {/* Item 2: Profil Karir & Target Wawancara */}
              <button
                type="button"
                onClick={() => pilihMenu('career')}
                className={`w-full p-3.5 sm:p-4 lg:py-2.5 lg:px-3 flex items-center justify-between text-left transition-colors min-h-[52px] lg:min-h-[44px] lg:rounded-xl focus-visible:outline-2 focus-visible:outline-orange-700 lg:focus-visible:outline-white ${
                  activeDesktopMenu === 'career'
                    ? 'lg:bg-white lg:text-orange-800 lg:shadow-sm font-bold text-stone-900'
                    : 'text-stone-600 hover:text-stone-900 lg:text-white/90 lg:hover:text-white lg:hover:bg-white/10 font-medium'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <Target className={`w-5 h-5 lg:w-4 lg:h-4 shrink-0 ${
                    activeDesktopMenu === 'career' ? 'text-orange-700 stroke-[2.2px]' : 'text-stone-500 lg:text-orange-100'
                  }`} />
                  <div className="min-w-0">
                    <div className={`text-sm leading-snug ${activeDesktopMenu === 'career' ? 'lg:font-bold font-semibold' : 'font-semibold lg:font-medium'}`}>
                      {t.pengaturan.menuKarirJudul}
                    </div>
                    <div className="text-xs text-stone-500 leading-snug lg:hidden">
                      {roleImpian || t.pengaturan.menuKarirPosisiDefault} • {statusLabelMap[statusPekerjaan]}
                    </div>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-stone-400 shrink-0 ml-2 lg:hidden" />
              </button>
            </div>
          </div>

          {/* C. Grup Menu 2: PENGATURAN AKUN */}
          <div className="space-y-1.5">
            <span className="px-1 lg:px-3 text-xs font-bold uppercase tracking-wider text-stone-500 lg:text-orange-100 block">
              {t.pengaturan.grupPengaturanAkun}
            </span>
            <div className="bg-white lg:bg-transparent rounded-2xl lg:rounded-none border lg:border-0 border-stone-200/90 overflow-hidden shadow-sm lg:shadow-none divide-y lg:divide-y-0 divide-stone-100 lg:space-y-1">
              {/* Item 3: Keamanan & Kata Sandi */}
              <button
                type="button"
                onClick={() => pilihMenu('security')}
                className={`w-full p-3.5 sm:p-4 lg:py-2.5 lg:px-3 flex items-center justify-between text-left transition-colors min-h-[52px] lg:min-h-[44px] lg:rounded-xl focus-visible:outline-2 focus-visible:outline-orange-700 lg:focus-visible:outline-white ${
                  activeDesktopMenu === 'security'
                    ? 'lg:bg-white lg:text-orange-800 lg:shadow-sm font-bold text-stone-900'
                    : 'text-stone-600 hover:text-stone-900 lg:text-white/90 lg:hover:text-white lg:hover:bg-white/10 font-medium'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <ShieldCheck className={`w-5 h-5 lg:w-4 lg:h-4 shrink-0 ${
                    activeDesktopMenu === 'security' ? 'text-orange-700 stroke-[2.2px]' : 'text-stone-500 lg:text-orange-100'
                  }`} />
                  <div className="min-w-0">
                    <div className={`text-sm leading-snug ${activeDesktopMenu === 'security' ? 'lg:font-bold font-semibold' : 'font-semibold lg:font-medium'}`}>
                      {t.pengaturan.menuKeamananJudul}
                    </div>
                    <div className="text-xs text-stone-500 leading-snug lg:hidden">
                      {t.pengaturan.menuKeamananDescMobile}
                    </div>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-stone-400 shrink-0 ml-2 lg:hidden" />
              </button>

              {/* Item 4: Bahasa Aplikasi */}
              <button
                type="button"
                onClick={() => pilihMenu('language')}
                className={`w-full p-3.5 sm:p-4 lg:py-2.5 lg:px-3 flex items-center justify-between text-left transition-colors min-h-[52px] lg:min-h-[44px] lg:rounded-xl focus-visible:outline-2 focus-visible:outline-orange-700 lg:focus-visible:outline-white ${
                  activeDesktopMenu === 'language'
                    ? 'lg:bg-white lg:text-orange-800 lg:shadow-sm font-bold text-stone-900'
                    : 'text-stone-600 hover:text-stone-900 lg:text-white/90 lg:hover:text-white lg:hover:bg-white/10 font-medium'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <Globe className={`w-5 h-5 lg:w-4 lg:h-4 shrink-0 ${
                    activeDesktopMenu === 'language' ? 'text-orange-700 stroke-[2.2px]' : 'text-stone-500 lg:text-orange-100'
                  }`} />
                  <div className="min-w-0">
                    <div className={`text-sm leading-snug ${activeDesktopMenu === 'language' ? 'lg:font-bold font-semibold' : 'font-semibold lg:font-medium'}`}>
                      {t.pengaturan.menuBahasaJudul}
                    </div>
                    <div className="text-xs text-stone-500 leading-snug lg:hidden">
                      {t.pengaturan.menuBahasaDescMobile}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0 ml-2">
                  <span className={`text-xs font-mono font-bold tracking-wide ${
                    activeDesktopMenu === 'language' ? 'text-orange-800' : 'text-orange-800 lg:text-orange-100'
                  }`}>
                    {bahasa === 'id' ? 'ID' : 'EN'}
                  </span>
                  <ChevronRight className="w-4 h-4 text-stone-400 lg:hidden" />
                </div>
              </button>

              {/* Item 4b: Hapus Akun (Tab Mandiri dengan Daftar Konsekuensi) */}
              <button
                type="button"
                onClick={() => pilihMenu('delete')}
                className={`w-full p-3.5 sm:p-4 lg:py-2.5 lg:px-3 flex items-center justify-between text-left transition-colors min-h-[52px] lg:min-h-[44px] lg:rounded-xl focus-visible:outline-2 focus-visible:outline-rose-700 lg:focus-visible:outline-white ${
                  activeDesktopMenu === 'delete'
                    ? 'lg:bg-white lg:text-rose-700 lg:shadow-sm font-bold text-rose-700'
                    : 'text-rose-700 hover:text-rose-900 lg:text-white/90 lg:hover:text-white lg:hover:bg-white/10 font-medium'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <Trash2 className={`w-5 h-5 lg:w-4 lg:h-4 shrink-0 ${
                    activeDesktopMenu === 'delete' ? 'text-rose-700 stroke-[2.2px]' : 'text-rose-600 lg:text-orange-100'
                  }`} />
                  <div className="min-w-0">
                    <div className={`text-sm leading-snug ${activeDesktopMenu === 'delete' ? 'lg:font-bold font-semibold' : 'font-semibold lg:font-medium'}`}>
                      {t.pengaturan.menuHapusAkunJudul}
                    </div>
                    <div className="text-xs text-stone-500 leading-snug lg:hidden">
                      {t.pengaturan.menuHapusAkunDescMobile}
                    </div>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-rose-400 shrink-0 ml-2 lg:hidden" />
              </button>
            </div>
          </div>

          {/* D. Grup Menu 3: LAINNYA (Di Desktop menempel rapi di bawah agar ruang kartu oranye seimbang) */}
          <div className="space-y-1.5 lg:mt-auto lg:pt-4 lg:border-t lg:border-white/15">
            <span className="px-1 lg:px-3 text-xs font-bold uppercase tracking-wider text-stone-500 lg:text-orange-100 block">
              {t.pengaturan.grupLainnya}
            </span>
            <div className="bg-white lg:bg-transparent rounded-2xl lg:rounded-none border lg:border-0 border-stone-200/90 overflow-hidden shadow-sm lg:shadow-none divide-y lg:divide-y-0 divide-stone-100 lg:space-y-1">
              {/* Item 5: Beri Ulasan Aplikasi */}
              <button
                type="button"
                onClick={() => pilihMenu('review')}
                className={`w-full p-3.5 sm:p-4 lg:py-2.5 lg:px-3 flex items-center justify-between text-left transition-colors min-h-[52px] lg:min-h-[44px] lg:rounded-xl focus-visible:outline-2 focus-visible:outline-orange-700 lg:focus-visible:outline-white ${
                  activeDesktopMenu === 'review'
                    ? 'lg:bg-white lg:text-orange-800 lg:shadow-sm font-bold text-stone-900'
                    : 'text-stone-600 hover:text-stone-900 lg:text-white/90 lg:hover:text-white lg:hover:bg-white/10 font-medium'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <Star className={`w-5 h-5 lg:w-4 lg:h-4 shrink-0 ${
                    activeDesktopMenu === 'review' ? 'text-orange-700 stroke-[2.2px]' : 'text-stone-500 lg:text-orange-100'
                  }`} />
                  <div className="min-w-0">
                    <div className={`text-sm leading-snug ${activeDesktopMenu === 'review' ? 'lg:font-bold font-semibold' : 'font-semibold lg:font-medium'}`}>
                      {t.pengaturan.menuUlasanJudul}
                    </div>
                    <div className="text-xs text-stone-500 leading-snug lg:hidden">
                      {t.pengaturan.menuUlasanDescMobile}
                    </div>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-stone-400 shrink-0 ml-2 lg:hidden" />
              </button>

              {/* Item 6: Keluar Akun */}
              {onKeluar && (
                <button
                  type="button"
                  onClick={onKeluar}
                  className="w-full p-3.5 sm:p-4 lg:py-2.5 lg:px-3 flex items-center justify-between text-left text-rose-700 hover:text-rose-900 lg:text-orange-50 lg:hover:text-white lg:hover:bg-black/15 transition-colors min-h-[52px] lg:min-h-[44px] lg:rounded-xl focus-visible:outline-2 focus-visible:outline-rose-700 lg:focus-visible:outline-white"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <LogOut className="w-5 h-5 lg:w-4 lg:h-4 text-rose-600 lg:text-orange-100 shrink-0" />
                    <div className="min-w-0">
                      <div className="text-sm font-semibold lg:font-medium leading-snug">
                        {t.pengaturan.menuKeluarJudul}
                      </div>
                      <div className="text-xs text-rose-600 leading-snug lg:hidden">
                        {t.pengaturan.menuKeluarDescMobile}
                      </div>
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-rose-400 shrink-0 ml-2 lg:hidden" />
                </button>
              )}
            </div>
          </div>
          </div>
        </aside>

        {/* ========================================================= */}
        {/* KOLOM KANAN: Detail Panel di Desktop / Sub-View di Mobile */}
        {/* ========================================================= */}
        <div className="lg:col-span-9 min-w-0">
          {/* TAMPILAN MOBILE (Hanya saat ada sub-page aktif di mobile) */}
          {activeMobileSubPage !== null && (
            <div className="lg:hidden space-y-3">
                {/* Mobile Sub-view Header with Back Button */}
                <div className="flex items-center justify-between pb-1.5 border-b border-stone-200">
                  <button
                    type="button"
                    onClick={() => setActiveMobileSubPage(null)}
                    className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-stone-700 hover:text-stone-900 min-h-[44px] px-2 py-1 -ml-1 rounded-xl active:scale-95 transition-all"
                  >
                    <ArrowLeft className="w-4 h-4 text-orange-700" />
                    <span>{t.pengaturan.kembaliKePengaturan}</span>
                  </button>
                  <span className="text-xs font-bold text-orange-800 tracking-wide uppercase">
                    {headerPanelMap[activeMobileSubPage]?.judul.split('&')[0]}
                  </span>
                </div>

                {/* Sub-view Form */}
                <div className="bg-white rounded-2xl border border-stone-200/90 p-4 shadow-sm">
                  {renderDetailContent(activeMobileSubPage, false)}
                </div>
            </div>
          )}

          {/* TAMPILAN DESKTOP (Tinggi konsisten min-h-[560px] mengikuti tab Hapus Akun & sejajar penuh dengan kartu sidebar oranye) */}
          <div className="hidden lg:block h-full">
            <div className="bg-white rounded-2xl border border-[#E5DDD5] p-6 lg:p-8 shadow-sm h-full lg:min-h-[560px] flex flex-col space-y-6">
              {/* Header Panel Desktop (Tanpa kotak ikon berwarna) */}
              <div className="flex items-start gap-3 pb-4 border-b border-stone-200">
                <div className="pt-1 shrink-0">
                  {headerPanelMap[activeDesktopMenu]?.icon}
                </div>
                <div>
                  <h2 className="text-lg lg:text-xl font-bold text-stone-900 tracking-tight">
                    {headerPanelMap[activeDesktopMenu]?.judul}
                  </h2>
                  <p className="text-xs sm:text-sm text-stone-600 mt-0.5">
                    {headerPanelMap[activeDesktopMenu]?.desc}
                  </p>
                </div>
              </div>

              {/* Form Content Panel */}
              <div>
                {renderDetailContent(activeDesktopMenu, true)}
              </div>
            </div>
          </div>
        </div>

      </div>
    </div>
    </div>
  );
};
