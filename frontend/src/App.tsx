// Komponen App utama: mengelola sesi Supabase Auth asli, pemisahan CSM Publik vs Suite Navigasi (Home, CV, Job, Simulasi, Pengaturan).
import React, { useState, useEffect, useRef, lazy, Suspense } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { Navbar } from './components/tata_letak/Navbar';
import { authSupabase, supabase, OAUTH_GOOGLE_PENDING_KEY } from './services/supabase';
import { api } from './services/api';
import { useBahasa } from './i18n';

const Beranda = lazy(() => import('./pages/beranda/Beranda').then((m) => ({ default: m.Beranda })));
const CSMPublik = lazy(() => import('./pages/CSMPublik').then((m) => ({ default: m.CSMPublik })));
const Pengaturan = lazy(() => import('./pages/Pengaturan').then((m) => ({ default: m.Pengaturan })));
const HalamanGalat = lazy(() => import('./pages/HalamanGalat').then((m) => ({ default: m.HalamanGalat })));
const CVBuilder = lazy(() => import('./pages/cv/CVBuilder').then((m) => ({ default: m.CVBuilder })));
const SimulasiWawancara = lazy(() => import('./pages/simulasi/SimulasiWawancara').then((m) => ({ default: m.SimulasiWawancara })));
const LowonganKerja = lazy(() => import('./pages/lowongan/LowonganKerja').then((m) => ({ default: m.LowonganKerja })));
const Masuk = lazy(() => import('./pages/auth/Masuk').then((m) => ({ default: m.Masuk })));
const Daftar = lazy(() => import('./pages/auth/Daftar').then((m) => ({ default: m.Daftar })));
const OTP = lazy(() => import('./pages/auth/OTP').then((m) => ({ default: m.OTP })));
const LupaSandi = lazy(() => import('./pages/auth/LupaSandi').then((m) => ({ default: m.LupaSandi })));
const AturUlangSandi = lazy(() => import('./pages/auth/AturUlangSandi').then((m) => ({ default: m.AturUlangSandi })));

const SkeletonTransisiRute: React.FC = () => (
  <div aria-busy="true" className="bg-[#F5F1EB] flex-1 w-full">
    <div className="max-w-[1440px] w-full mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-20 space-y-5 animate-pulse">
      <div className="h-8 w-56 rounded-lg bg-stone-200/80" />
      <div className="bg-white rounded-2xl border border-[#E5DDD5] p-6 sm:p-8 space-y-4 min-h-[320px]">
        <div className="h-5 w-48 rounded bg-stone-200/80" />
        <div className="h-4 w-3/4 rounded bg-stone-100" />
        <div className="h-32 w-full rounded-xl bg-stone-100/80" />
      </div>
    </div>
  </div>
);

const TIGA_PULUH_HARI_MS = 30 * 24 * 60 * 60 * 1000;

const KerangkaAplikasi: React.FC<{
  pengguna: any;
  onKeluar: () => void;
  children: React.ReactNode;
}> = ({ pengguna, onKeluar, children }) => {
  const location = useLocation();
  const { bahasa } = useBahasa();
  const isHalamanMandiri =
    ['/csm', '/bantuan', '/masuk', '/daftar', '/otp', '/lupa-sandi', '/reset-sandi'].includes(location.pathname) ||
    (!pengguna && location.pathname === '/');

  if (isHalamanMandiri) {
    return <main className="min-h-screen bg-[#fdfbf7]">{children}</main>;
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#fdfbf7] text-stone-900 font-sans">
      <Navbar pengguna={pengguna} onKeluar={onKeluar} />
      <main className="flex-1 flex flex-col">{children}</main>
      {/* Footer hanya untuk desktop (>= 768px), ramping 1 baris agar tidak memakan ruang vertikal */}
      <footer className="hidden md:block bg-[#fffbf7] border-t border-orange-200/80 py-3 px-6 text-center text-xs sm:text-[13px] text-stone-600">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8">
          <p className="leading-normal">
            {bahasa === 'en'
              ? '© 2026 MeIntervUAI. Adaptive Interview Simulation & ATS Resume Platform. All rights reserved.'
              : '© 2026 MeIntervUAI. Platform Simulasi Wawancara Adaptif & CV ATS. Seluruh hak cipta dilindungi.'}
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
  const [sedangMemprosesOAuth, setSedangMemprosesOAuth] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    if (localStorage.getItem('intervu_pengguna')) return false;
    const hash = window.location.hash || '';
    const search = window.location.search || '';
    const adaParamCallback =
      hash.includes('access_token=') ||
      hash.includes('refresh_token=') ||
      search.includes('code=');
    const pendingTs = Number(localStorage.getItem(OAUTH_GOOGLE_PENDING_KEY) || 0);
    const adaFlagPending = pendingTs > 0 && Date.now() - pendingTs < 5 * 60 * 1000;
    return adaParamCallback || adaFlagPending;
  });
  const sedangKeluarRef = useRef(false);
  const sedangSinkronAuthRef = useRef(false);

  const bersihkanSesiLokal = (hapusTokenSupabase: boolean = false) => {
    setPengguna(null);
    localStorage.removeItem('intervu_pengguna');
    localStorage.removeItem('intervu_waktu_login');
    localStorage.removeItem('intervu_ingatkan_saya');
    localStorage.removeItem(OAUTH_GOOGLE_PENDING_KEY);
    if (hapusTokenSupabase) {
      try {
        Object.keys(localStorage).forEach((k) => {
          if (k.startsWith('sb-') && k.endsWith('-auth-token')) {
            localStorage.removeItem(k);
          }
        });
      } catch {
        // Abaikan error storage
      }
    }
  };

  useEffect(() => {
    const sinkronkanSesiSupabase = async (session: any) => {
      if (sedangSinkronAuthRef.current || sedangKeluarRef.current) return;
      sedangSinkronAuthRef.current = true;
      try {
        if (!session?.user?.email) {
          bersihkanSesiLokal();
          return;
        }

        const provider = session.user.app_metadata?.provider;
        const providers: string[] = Array.isArray(session.user.app_metadata?.providers)
          ? session.user.app_metadata.providers
          : [];
        const isGoogle = provider === 'google' || providers.includes('google');
        const pendingTs = Number(localStorage.getItem(OAUTH_GOOGLE_PENDING_KEY) || 0);
        const adaFlagGoogleBaru = pendingTs > 0 && Date.now() - pendingTs < 15 * 60 * 1000;
        const adaSesiLama = Boolean(localStorage.getItem('intervu_pengguna'));

        const { data: dbUser, error } = await supabase
          .from('pengguna')
          .select('*')
          .eq('email', session.user.email)
          .limit(1)
          .maybeSingle();

        if (error || !dbUser) {
          // Jika login baru / daftar ulang via Google OAuth, lakukan JIT provisioning di backend
          if (isGoogle && session.access_token && (adaFlagGoogleBaru || !adaSesiLama)) {
            try {
              const resGoogle = await api.masuk(session.user.email, undefined, session.access_token);
              localStorage.removeItem(OAUTH_GOOGLE_PENDING_KEY);
              if (resGoogle.status === 'sukses' && resGoogle.pengguna) {
                if (sedangKeluarRef.current) return;
                const userBaru = {
                  ...resGoogle.pengguna,
                  email_terverifikasi: true,
                };
                setPengguna(userBaru);
                localStorage.setItem('intervu_pengguna', JSON.stringify(userBaru));
                localStorage.setItem('intervu_waktu_login', Date.now().toString());
                return;
              }
            } catch (errProv) {
              console.error('Gagal mendaftarkan ulang sesi Google OAuth:', errProv);
            }
          }

          // Akun tidak terdaftar (non-Google atau dihapus admin saat sesi aktif)
          console.warn('Akun tidak terdaftar di database. Membersihkan sesi...');
          bersihkanSesiLokal();
          await authSupabase.keluar().catch(() => {});
          return;
        }

        localStorage.removeItem(OAUTH_GOOGLE_PENDING_KEY);

        if (!dbUser.email_terverifikasi) {
          if (isGoogle && session.access_token) {
            try {
              const resVerif = await api.masuk(session.user.email, undefined, session.access_token);
              if (resVerif.status === 'sukses' && resVerif.pengguna) {
                if (sedangKeluarRef.current) return;
                const userVerif = {
                  ...resVerif.pengguna,
                  email_terverifikasi: true,
                };
                setPengguna(userVerif);
                localStorage.setItem('intervu_pengguna', JSON.stringify(userVerif));
                localStorage.setItem('intervu_waktu_login', Date.now().toString());
                return;
              }
            } catch (errVerif) {
              console.error('Gagal verifikasi akun Google:', errVerif);
            }
          }
          console.warn('Akun belum verifikasi email. Menolak akses beranda...');
          bersihkanSesiLokal();
          await authSupabase.keluar().catch(() => {});
          return;
        }

        // Ambil saldo token aktual melalui backend (sekaligus catch-up isi ulang harian 00:01 WIB)
        let saldoAktual: number | undefined;
        try {
          const resProfil = await api.getProfil(dbUser.pengguna_id);
          if (resProfil?.status === 'sukses' && resProfil?.saldo_token?.jumlah_saldo !== undefined) {
            saldoAktual = resProfil.saldo_token.jumlah_saldo;
          }
        } catch {
          // Fallback baca langsung tabel saldo_token
        }

        if (saldoAktual === undefined) {
          const { data: saldoData } = await supabase
            .from('saldo_token')
            .select('jumlah_saldo')
            .eq('pengguna_id', dbUser.pengguna_id)
            .limit(1)
            .maybeSingle();
          saldoAktual = saldoData?.jumlah_saldo !== undefined ? saldoData.jumlah_saldo : (dbUser.saldo_token || 100);
        }

        if (sedangKeluarRef.current) return;
        const userLengkap = {
          ...dbUser,
          email_terverifikasi: true,
          saldo_token: saldoAktual,
        };
        setPengguna(userLengkap);
        localStorage.setItem('intervu_pengguna', JSON.stringify(userLengkap));
        if (!localStorage.getItem('intervu_waktu_login')) {
          localStorage.setItem('intervu_waktu_login', Date.now().toString());
        }
      } catch (err) {
        console.error('Gagal validasi sesi pengguna:', err);
        bersihkanSesiLokal();
      } finally {
        sedangSinkronAuthRef.current = false;
        setSedangMemprosesOAuth(false);
      }
    };

    const validasiSesiDatabase = async () => {
      try {
        const session = await authSupabase.dapatkanSesi();
        if (session?.user?.email) {
          await sinkronkanSesiSupabase(session);
        } else {
          // Jika tidak ada sesi & tidak ada parameter callback di URL, langsung tutup layar tunggu OAuth
          const hash = window.location.hash || '';
          const search = window.location.search || '';
          const adaCallback =
            hash.includes('access_token=') ||
            hash.includes('refresh_token=') ||
            search.includes('code=');
          if (!adaCallback) {
            localStorage.removeItem(OAUTH_GOOGLE_PENDING_KEY);
            setSedangMemprosesOAuth(false);
          }
        }
      } catch (err) {
        console.error('Gagal membaca sesi Supabase:', err);
        setSedangMemprosesOAuth(false);
      }
    };

    validasiSesiDatabase();

    // Pengaman timeout 8 detik agar layar transisi OAuth tidak pernah tersangkut
    const timerPengamanOAuth = window.setTimeout(() => {
      setSedangMemprosesOAuth(false);
    }, 8000);

    const { data: authListener } = supabase.auth.onAuthStateChange(async (event, session) => {
      if (event === 'SIGNED_IN' && session?.user?.email) {
        if (sedangKeluarRef.current) return;
        await sinkronkanSesiSupabase(session);
      } else if (event === 'SIGNED_OUT') {
        bersihkanSesiLokal(false);
        setSedangMemprosesOAuth(false);
      }
    });

    return () => {
      window.clearTimeout(timerPengamanOAuth);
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
    // Hapus state aplikasi dulu, biarkan authSupabase.keluar() mengeksekusi signOut SDK sebelum sapu bersih sb-*
    bersihkanSesiLokal(false);
    try {
      await authSupabase.keluar();
    } catch {
      // Abaikan jika sudah keluar
    } finally {
      bersihkanSesiLokal(true);
    }
  };

  const perbaruiPengguna = (dataPengguna: any) => {
    if (sedangKeluarRef.current || !dataPengguna) return;
    setPengguna((prev: any) => {
      if (!prev || sedangKeluarRef.current) return null;
      localStorage.setItem('intervu_pengguna', JSON.stringify(dataPengguna));
      return dataPengguna;
    });
  };

  return (
    <Router future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <KerangkaAplikasi pengguna={pengguna} onKeluar={tanganiKeluar}>
        <Suspense fallback={<SkeletonTransisiRute />}>
          <Routes>
          {/* Rute Beranda: Halaman Mandiri jika belum login, Skeleton saat transisi OAuth, Beranda jika sudah login */}
          <Route
            path="/"
            element={
              pengguna ? (
                <Beranda
                  pengguna={pengguna}
                  onPerbaruiPengguna={perbaruiPengguna}
                />
              ) : sedangMemprosesOAuth ? (
                <SkeletonTransisiRute />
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
        </Suspense>
      </KerangkaAplikasi>
    </Router>
  );
};

export default App;
