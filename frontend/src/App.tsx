// Komponen App utama: mengelola sesi Supabase Auth asli, pemisahan CSM Publik vs Suite Navigasi (Home, CV, Job, Simulasi, Pengaturan).
import React, { useState, useEffect, useRef } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { Navbar } from './components/tata_letak/Navbar';
import { Beranda } from './pages/beranda/Beranda';
import { CSMPublik } from './pages/CSMPublik';
import { Pengaturan } from './pages/Pengaturan';
import { HalamanGalat } from './pages/HalamanGalat';
import { CVBuilder } from './pages/cv/CVBuilder';
import { SimulasiWawancara } from './pages/simulasi/SimulasiWawancara';
import { BinaLab } from './pages/bina-lab/BinaLab';
import { LowonganKerja } from './pages/lowongan/LowonganKerja';
import { Masuk } from './pages/auth/Masuk';
import { Daftar } from './pages/auth/Daftar';
import { OTP } from './pages/auth/OTP';
import { LupaSandi } from './pages/auth/LupaSandi';
import { AturUlangSandi } from './pages/auth/AturUlangSandi';
import { authSupabase, supabase } from './services/supabase';

const TIGA_PULUH_HARI_MS = 30 * 24 * 60 * 60 * 1000;

const KerangkaAplikasi: React.FC<{
  pengguna: any;
  onKeluar: () => void;
  children: React.ReactNode;
}> = ({ pengguna, onKeluar, children }) => {
  const location = useLocation();
  const isHalamanMandiri =
    ['/csm', '/bantuan', '/masuk', '/daftar', '/otp', '/lupa-sandi', '/reset-sandi', '/bina-lab'].includes(location.pathname) ||
    (!pengguna && location.pathname === '/');

  if (isHalamanMandiri) {
    return <main className="min-h-screen bg-[#fdfbf7]">{children}</main>;
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#fdfbf7] text-stone-900 font-sans">
      <Navbar pengguna={pengguna} onKeluar={onKeluar} />
      <main className="flex-1">{children}</main>
      {/* Footer hanya untuk desktop (≥ 768px). Di mobile dihilangkan agar tidak bertabrakan dengan Bottom Navigation Bar */}
      <footer className="hidden md:block bg-[#fffbf7] border-t border-orange-200/80 py-8 px-6 text-center text-xs text-stone-600">
        <div className="max-w-xl mx-auto px-4">
          <p className="leading-relaxed max-w-[70ch] mx-auto">
            © 2026 MeIntervUAI. Platform Simulasi Wawancara Adaptif & CV ATS. Seluruh hak cipta dilindungi.
          </p>
        </div>
      </footer>
    </div>
  );
};

export const App: React.FC = () => {
  const [pengguna, setPengguna] = useState<any>(() => {
    const tersimpan = localStorage.getItem('intervu_pengguna');
    const waktuLogin = localStorage.getItem('intervu_waktu_login');
    if (tersimpan && waktuLogin) {
      const selisih = Date.now() - parseInt(waktuLogin, 10);
      if (selisih > TIGA_PULUH_HARI_MS) {
        localStorage.removeItem('intervu_pengguna');
        localStorage.removeItem('intervu_waktu_login');
        localStorage.removeItem('intervu_ingatkan_saya');
        return null;
      }
      try {
        const parsed = JSON.parse(tersimpan);
        if (!parsed.email_terverifikasi) {
          localStorage.removeItem('intervu_pengguna');
          return null;
        }
        return parsed;
      } catch (_) {
        return null;
      }
    }
    return null;
  });
  const sedangKeluarRef = useRef(false);

  const bersihkanSesiLokal = () => {
    setPengguna(null);
    localStorage.removeItem('intervu_pengguna');
    localStorage.removeItem('intervu_waktu_login');
    localStorage.removeItem('intervu_ingatkan_saya');
    try {
      Object.keys(localStorage).forEach((k) => {
        if (k.startsWith('sb-') && k.endsWith('-auth-token')) {
          localStorage.removeItem(k);
        }
      });
    } catch {
      // Abaikan error storage
    }
  };

  useEffect(() => {
    const validasiSesiDatabase = async () => {
      try {
        const session = await authSupabase.dapatkanSesi();
        if (!session?.user?.email) {
          // Tidak ada sesi auth aktif
          setPengguna(null);
          localStorage.removeItem('intervu_pengguna');
          localStorage.removeItem('intervu_waktu_login');
          localStorage.removeItem('intervu_ingatkan_saya');
          return;
        }

        // Cek secara ketat ke tabel database 'pengguna'
        const { data: dbUser, error } = await supabase
          .from('pengguna')
          .select('*')
          .eq('email', session.user.email)
          .limit(1)
          .maybeSingle();

        if (error || !dbUser) {
          // Akun sudah dihapus dari database atau tidak ditemukan
          // Tendang dan bersihkan sesi seketika!
          console.warn('Akun tidak terdaftar di database. Membersihkan sesi...');
          await authSupabase.keluar().catch(() => {});
          setPengguna(null);
          localStorage.removeItem('intervu_pengguna');
          localStorage.removeItem('intervu_waktu_login');
          localStorage.removeItem('intervu_ingatkan_saya');
          return;
        }

        // Akun ada, tapi belum verifikasi email
        if (!dbUser.email_terverifikasi) {
          console.warn('Akun belum verifikasi email. Menolak akses beranda...');
          await authSupabase.keluar().catch(() => {});
          setPengguna(null);
          localStorage.removeItem('intervu_pengguna');
          localStorage.removeItem('intervu_waktu_login');
          localStorage.removeItem('intervu_ingatkan_saya');
          return;
        }

        // Ambil saldo token aktual dari database
        const { data: saldoData } = await supabase
          .from('saldo_token')
          .select('jumlah_saldo')
          .eq('pengguna_id', dbUser.pengguna_id)
          .limit(1)
          .maybeSingle();

        const userLengkap = {
          ...dbUser,
          saldo_token: saldoData?.jumlah_saldo !== undefined ? saldoData.jumlah_saldo : (dbUser.saldo_token || 100)
        };

        // Akun sah & terverifikasi
        if (sedangKeluarRef.current) return;
        setPengguna(userLengkap);
        localStorage.setItem('intervu_pengguna', JSON.stringify(userLengkap));
        if (!localStorage.getItem('intervu_waktu_login')) {
          localStorage.setItem('intervu_waktu_login', Date.now().toString());
        }
      } catch (err) {
        console.error('Gagal validasi sesi pengguna:', err);
        setPengguna(null);
        localStorage.removeItem('intervu_pengguna');
      }
    };

    validasiSesiDatabase();

    const { data: authListener } = supabase.auth.onAuthStateChange(async (event, session) => {
      if (event === 'SIGNED_IN' && session?.user?.email) {
        const { data: dbUser } = await supabase
          .from('pengguna')
          .select('*')
          .eq('email', session.user.email)
          .limit(1)
          .maybeSingle();

        if (dbUser && dbUser.email_terverifikasi) {
          const { data: saldoData } = await supabase
            .from('saldo_token')
            .select('jumlah_saldo')
            .eq('pengguna_id', dbUser.pengguna_id)
            .limit(1)
            .maybeSingle();

          if (sedangKeluarRef.current) return;
          const userLengkap = {
            ...dbUser,
            saldo_token: saldoData?.jumlah_saldo !== undefined ? saldoData.jumlah_saldo : (dbUser.saldo_token || 100)
          };
          setPengguna(userLengkap);
          localStorage.setItem('intervu_pengguna', JSON.stringify(userLengkap));
          localStorage.setItem('intervu_waktu_login', Date.now().toString());
        } else {
          // Akun tidak ada di DB atau belum verifikasi
          await authSupabase.keluar().catch(() => {});
          setPengguna(null);
          localStorage.removeItem('intervu_pengguna');
          localStorage.removeItem('intervu_waktu_login');
        }
      } else if (event === 'SIGNED_OUT') {
        setPengguna(null);
        localStorage.removeItem('intervu_pengguna');
        localStorage.removeItem('intervu_waktu_login');
        localStorage.removeItem('intervu_ingatkan_saya');
      }
    });

    return () => {
      authListener.subscription.unsubscribe();
    };
  }, []);

  const tanganiLoginSukses = (dataPengguna: any, ingatkanSaya: boolean = true) => {
    sedangKeluarRef.current = false;
    setPengguna(dataPengguna);
    localStorage.setItem('intervu_pengguna', JSON.stringify(dataPengguna));
    localStorage.setItem('intervu_waktu_login', Date.now().toString());
    localStorage.setItem('intervu_ingatkan_saya', ingatkanSaya ? 'true' : 'false');
  };

  const tanganiKeluar = async () => {
    sedangKeluarRef.current = true;
    bersihkanSesiLokal();
    try {
      await authSupabase.keluar();
    } catch {
      // Abaikan jika sudah keluar
    }
  };

  const perbaruiPengguna = (dataPengguna: any) => {
    setPengguna(dataPengguna);
    localStorage.setItem('intervu_pengguna', JSON.stringify(dataPengguna));
  };

  return (
    <Router future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <KerangkaAplikasi pengguna={pengguna} onKeluar={tanganiKeluar}>
        <Routes>
          {/* Rute Beranda: Halaman Mandiri jika belum login, Studio Kesiapan jika sudah login */}
          <Route
            path="/"
            element={
              pengguna ? (
                <Beranda
                  pengguna={pengguna}
                  onPerbaruiPengguna={perbaruiPengguna}
                />
              ) : (
                <CSMPublik />
              )
            }
          />

          {/* Rute CV ATS */}
          <Route
            path="/cv"
            element={
              pengguna ? (
                <CVBuilder pengguna={pengguna} />
              ) : (
                <Navigate to="/masuk" replace />
              )
            }
          />

          {/* Rute Lowongan Kerja (Job Board Aggregator) - Mendukung alias /job, /lowongan, /jobs */}
          <Route
            path="/job"
            element={
              pengguna ? (
                <LowonganKerja pengguna={pengguna} />
              ) : (
                <Navigate to="/masuk" replace />
              )
            }
          />
          <Route path="/lowongan" element={<Navigate to="/job" replace />} />
          <Route path="/jobs" element={<Navigate to="/job" replace />} />

          {/* Rute Simulasi Wawancara Adaptif */}
          <Route
            path="/simulasi"
            element={
              pengguna ? (
                <SimulasiWawancara pengguna={pengguna} />
              ) : (
                <Navigate to="/masuk" replace />
              )
            }
          />

          {/* Rute Pengaturan Akun */}
          <Route
            path="/pengaturan"
            element={
              pengguna ? (
                <Pengaturan
                  pengguna={pengguna}
                  onPerbaruiPengguna={perbaruiPengguna}
                  onKeluar={tanganiKeluar}
                />
              ) : (
                <Navigate to="/masuk" replace />
              )
            }
          />

          {/* Rute Lab Pengetesan AI Bina (Khusus Dev, Tanpa Login/Kuota) */}
          <Route path="/bina-lab" element={<BinaLab />} />

          {/* Rute Pusat Bantuan Mandiri MeIntervUAI */}
          <Route path="/csm" element={<CSMPublik />} />
          <Route path="/bantuan" element={<CSMPublik />} />

          {/* Rute Autentikasi Modular (pages/auth) */}
          <Route
            path="/masuk"
            element={
              pengguna ? (
                <Navigate to="/" replace />
              ) : (
                <Masuk onLoginSukses={tanganiLoginSukses} />
              )
            }
          />
          <Route
            path="/daftar"
            element={
              pengguna ? (
                <Navigate to="/" replace />
              ) : (
                <Daftar />
              )
            }
          />
          <Route
            path="/otp"
            element={
              pengguna ? (
                <Navigate to="/" replace />
              ) : (
                <OTP />
              )
            }
          />
          <Route
            path="/lupa-sandi"
            element={
              pengguna ? (
                <Navigate to="/" replace />
              ) : (
                <LupaSandi />
              )
            }
          />

          {/* Rute Reset Kata Sandi Baru */}
          <Route path="/reset-sandi" element={<AturUlangSandi />} />

          <Route path="*" element={<HalamanGalat />} />
        </Routes>
      </KerangkaAplikasi>
    </Router>
  );
};

export default App;
