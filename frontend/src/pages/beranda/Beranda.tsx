// Halaman Beranda & Studio Simulasi: Asymmetric Bento Grid (pages/beranda/Beranda.tsx)
// Mematuhi FE-01..FE-07, UX-11 (320px-1920px), Zero Colored Text Box, Zero Em-Dash,
// dan terintegrasi langsung dengan DataAwal, NotifikasiToast, serta AuditKualitasCVCard.

import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { DataAwal } from './DataAwal';
import { AuditKualitasCVCard } from './AuditKualitasCVCard';
import { NotifikasiToast, TipeToast } from '../../components/ui/NotifikasiToast';
import { api } from '../../services/api';
import { useBahasa } from '../../i18n';
import {
  Video,
  Mic,
  MessageSquareText,
  Search,
  CheckCircle2,
  Circle,
  AlertCircle,
  ArrowRight,
  Lock,
} from 'lucide-react';

interface PropertiBeranda {
  pengguna: any;
  onPerbaruiPengguna?: (pengguna: any) => void;
}

export const Beranda: React.FC<PropertiBeranda> = ({ pengguna, onPerbaruiPengguna }) => {
  const { t } = useBahasa();
  const navigate = useNavigate();
  const carouselRef = useRef<HTMLDivElement>(null);
  const jedaSlideshowHinggaRef = useRef<number>(0);

  useEffect(() => {
    let slideIndex = 0;
    const timer = setInterval(() => {
      const el = carouselRef.current;
      if (!el || window.innerWidth >= 1024) return;
      if (Date.now() < jedaSlideshowHinggaRef.current) return;
      const slides = el.children;
      if (slides.length < 2) return;
      slideIndex = (slideIndex + 1) % slides.length;
      const targetSlide = slides[slideIndex] as HTMLElement;
      el.scrollTo({
        left: Math.max(0, targetSlide.offsetLeft - 16),
        behavior: 'smooth',
      });
    }, 4500);
    return () => clearInterval(timer);
  }, []);

  // State Onboarding Modal
  const [modalOnboarding, setModalOnboarding] = useState(false);
  const [umur, setUmur] = useState<number | ''>('');
  const [statusPekerjaan, setStatusPekerjaan] = useState('mahasiswa');
  const [jenisKelamin, setJenisKelamin] = useState('pria');
  const [roleImpian, setRoleImpian] = useState('');

  // Status CV & Hasil Audit
  const [cvTersedia, setCvTersedia] = useState(false);
  const [dataCvPengguna, setDataCvPengguna] = useState<any>(null);
  const [skorAts, setSkorAts] = useState<number | null>(null);
  const [rekomendasiAi, setRekomendasiAi] = useState<any>(null);
  const [sedangAnalisis, setSedangAnalisis] = useState(false);

  // Mode Simulasi & Notifikasi
  const [modeSimulasi, setModeSimulasi] = useState<'teks' | 'suara' | 'video'>('video');
  const [sedangMemuatBeranda, setSedangMemuatBeranda] = useState(true);
  const [notif, setNotif] = useState<{ tipe: TipeToast; pesan: string } | null>(null);

  const kunciCacheBeranda = pengguna?.pengguna_id ? `beranda_status_cache_${pengguna.pengguna_id}` : null;

  // 1. Caching Instan (0 ms)
  useEffect(() => {
    if (!kunciCacheBeranda) return;
    try {
      const cached = localStorage.getItem(kunciCacheBeranda);
      if (cached) {
        const d = JSON.parse(cached);
        if (d) {
          if (d.cv_tersedia !== undefined) setCvTersedia(d.cv_tersedia);
          if (d.skor_ats !== undefined) setSkorAts(d.skor_ats);
          if (d.rekomendasi_ai) setRekomendasiAi(d.rekomendasi_ai);
          if (d.data_cv) setDataCvPengguna(d.data_cv);
          if (d.umur) setUmur(d.umur);
          if (d.status_pekerjaan) setStatusPekerjaan(d.status_pekerjaan);
          if (d.jenis_kelamin) setJenisKelamin(d.jenis_kelamin);
          if (d.role_impian) setRoleImpian(d.role_impian);
          setSedangMemuatBeranda(false);
        }
      }
    } catch {}
  }, [kunciCacheBeranda]);

  const muatDataStatus = () => {
    if (!pengguna?.pengguna_id) return;
    Promise.all([
      api.getProfil(pengguna.pengguna_id).catch(() => null),
      api.ambilStatusCV(pengguna.pengguna_id).catch(() => null),
    ])
      .then(([resProfil, resCv]) => {
        const updateCache: Record<string, any> = {};

        if (resProfil && resProfil.status === 'sukses') {
          const cvAda = resProfil.cv_tersedia || false;
          setCvTersedia(cvAda);
          updateCache.cv_tersedia = cvAda;

          if (resProfil.saldo_token && onPerbaruiPengguna) {
            updateCache.saldo_token = resProfil.saldo_token.jumlah_saldo;
            onPerbaruiPengguna({
              ...pengguna,
              saldo_token: resProfil.saldo_token.jumlah_saldo,
            });
          }

          const p = resProfil.profil || {};
          if (!p.umur || !p.status_pekerjaan) {
            setModalOnboarding(true);
          } else {
            setUmur(p.umur);
            setStatusPekerjaan(p.status_pekerjaan);
            setJenisKelamin(p.jenis_kelamin || 'pria');
            setRoleImpian(p.role_impian || '');
            updateCache.umur = p.umur;
            updateCache.status_pekerjaan = p.status_pekerjaan;
            updateCache.jenis_kelamin = p.jenis_kelamin || 'pria';
            updateCache.role_impian = p.role_impian || '';
          }
        }

        if (resCv && resCv.status === 'sukses' && resCv.cv_tersedia && resCv.cv) {
          setDataCvPengguna(resCv.cv);
          const ats = resCv.cv.skor_ats !== undefined ? resCv.cv.skor_ats : null;
          setSkorAts(ats);
          setRekomendasiAi(resCv.cv.rekomendasi_ai || null);
          updateCache.data_cv = resCv.cv;
          updateCache.skor_ats = ats;
          updateCache.rekomendasi_ai = resCv.cv.rekomendasi_ai;
          if (resCv.cv.status_terverifikasi) {
            setCvTersedia(true);
            updateCache.cv_tersedia = true;
          }
        }

        if (kunciCacheBeranda && Object.keys(updateCache).length > 0) {
          try {
            localStorage.setItem(kunciCacheBeranda, JSON.stringify(updateCache));
          } catch {}
        }
      })
      .finally(() => {
        setSedangMemuatBeranda(false);
      });
  };

  useEffect(() => {
    muatDataStatus();
  }, [pengguna?.pengguna_id, kunciCacheBeranda]);

  const tanganiSelesaiDataAwal = (dataProfil: {
    umur?: number;
    jenis_kelamin: string;
    status_pekerjaan: string;
    role_impian?: string;
  }) => {
    if (dataProfil.umur) setUmur(dataProfil.umur);
    setJenisKelamin(dataProfil.jenis_kelamin);
    setStatusPekerjaan(dataProfil.status_pekerjaan);
    if (dataProfil.role_impian) setRoleImpian(dataProfil.role_impian);
    setModalOnboarding(false);
  };

  const tanganiJalankanAnalisisAts = async () => {
    if (!pengguna?.pengguna_id) return;
    setSedangAnalisis(true);
    try {
      const res = await api.analisisSkorCV({ pengguna_id: pengguna.pengguna_id });
      if (res.status === 'sukses') {
        setSkorAts(res.skor_ats);
        setRekomendasiAi(res.rekomendasi_ai);
        setCvTersedia(true);
        if (res.sisa_saldo_token !== undefined && onPerbaruiPengguna) {
          onPerbaruiPengguna({ ...pengguna, saldo_token: res.sisa_saldo_token });
        }
        setNotif({ tipe: 'sukses', pesan: 'Audit kualitas CV ATS selesai diperbarui.' });
      } else {
        setNotif({ tipe: 'gagal', pesan: res.pesan || 'Gagal memproses analisis CV.' });
      }
    } catch (err: any) {
      setNotif({ tipe: 'gagal', pesan: `Terjadi kesalahan sistem: ${err.message || 'Koneksi terputus'}` });
    } finally {
      setSedangAnalisis(false);
    }
  };

  const biayaMode = {
    teks: 10,
    suara: 15,
    video: 25,
  };

  const modeDeskripsiMap = {
    teks: `${t.beranda.modeTeksJudul}: ${t.beranda.modeTeksDesc}`,
    suara: `${t.beranda.modeSuaraJudul}: ${t.beranda.modeSuaraDesc}`,
    video: `${t.beranda.modeVideoJudul}: ${t.beranda.modeVideoDesc}`,
  };

  if (sedangMemuatBeranda) {
    return (
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10 pb-28 md:pb-12 safe-padding-x font-sans animate-pulse">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-5">
          <div className="lg:col-span-7 h-56 rounded-3xl bg-stone-200" />
          <div className="lg:col-span-5 h-56 rounded-3xl bg-stone-100 border border-stone-200" />
          <div className="lg:col-span-5 h-44 rounded-3xl bg-stone-100 border border-stone-200" />
          <div className="lg:col-span-7 h-44 rounded-3xl bg-stone-100 border border-stone-200" />
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10 pb-28 md:pb-12 safe-padding-x font-sans">
      {notif && (
        <NotifikasiToast
          tipe={notif.tipe}
          pesan={notif.pesan}
          onTutup={() => setNotif(null)}
        />
      )}

      {/* Dialog Profil Awal */}
      <DataAwal
        terbuka={modalOnboarding}
        pengguna={pengguna}
        profilAwal={{
          umur,
          jenis_kelamin: jenisKelamin,
          status_pekerjaan: statusPekerjaan,
          role_impian: roleImpian,
        }}
        onSelesai={tanganiSelesaiDataAwal}
      />

      {/* ASYMMETRIC BENTO GRID 12 KOLOM (Desktop) & 1 CAROUSEL 3-SLIDE (Mobile) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-5">
        {/* 1 CAROUSEL MOBILE (Slide 1: Selamat Datang, Slide 2: Target Karir, Slide 3: Alur Progres) -> lg:contents di Desktop */}
        <div
          ref={carouselRef}
          onTouchStart={() => {
            jedaSlideshowHinggaRef.current = Date.now() + 8000;
          }}
          onPointerDown={() => {
            jedaSlideshowHinggaRef.current = Date.now() + 8000;
          }}
          className="flex lg:contents gap-3 overflow-x-auto snap-x snap-mandatory pb-2 -mx-4 px-4 no-scrollbar"
        >
          {/* SLIDE 1: HERO CARD ORANYE (Desktop: Baris 1 Kiri, 7 Kolom) */}
          <section className="min-w-[85%] sm:min-w-[75%] lg:min-w-0 lg:col-span-7 lg:order-1 snap-center rounded-2xl lg:rounded-3xl bg-gradient-to-br from-[#DF531E] to-[#C23F11] p-4 lg:p-8 text-white shadow-md shadow-orange-900/10 flex flex-col justify-between">
            <div>
              <div className="flex items-start justify-between gap-2 lg:gap-3 flex-wrap">
                <div>
                  <p className="text-[11px] lg:text-sm font-bold tracking-wider uppercase text-orange-100">
                    {t.beranda.sambutan}
                  </p>
                  <h1 className="text-xl lg:text-4xl font-extrabold tracking-tight mt-0.5 leading-tight">
                    {pengguna?.nama_pengguna || 'Kandidat'}
                  </h1>
                </div>

                {/* Status CV Bersih tanpa pill berwarna */}
                <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-white shrink-0 pt-0.5">
                  {cvTersedia ? (
                    <>
                      <CheckCircle2 className="w-4 h-4 text-orange-100 shrink-0" />
                      <span>
                        {skorAts !== null ? `${t.beranda.cvTerverifikasi} (${skorAts}/100)` : t.beranda.cvTerverifikasi}
                      </span>
                    </>
                  ) : (
                    <>
                      <AlertCircle className="w-4 h-4 text-orange-100 shrink-0" />
                      <span>{t.beranda.cvBelumLengkap}</span>
                    </>
                  )}
                </div>
              </div>

              <p className="text-xs lg:text-base text-orange-50 mt-2 lg:mt-4 max-w-lg leading-relaxed line-clamp-2 lg:line-clamp-none">
                {cvTersedia
                  ? 'CV ATS Anda sudah siap. Perbarui data atau jalankan audit AI kapan saja untuk menjaga skor tetap optimal.'
                  : 'Lengkapi 5 bagian CV standar ATS terlebih dahulu untuk membuka seluruh mode simulasi wawancara.'}
              </p>
            </div>

            <div className="mt-4 lg:mt-8">
              <button
                type="button"
                onClick={() => navigate('/cv')}
                className="w-full sm:w-auto px-5 py-2.5 lg:px-6 lg:py-3 rounded-xl bg-white hover:bg-orange-50 active:scale-[0.99] transition text-[#C84B1D] font-bold text-xs lg:text-sm shadow-sm min-h-[40px] lg:min-h-[44px] inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <span>{cvTersedia ? t.beranda.tombolPerbaruiCV : t.beranda.tombolBuatCV}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </section>

          {/* SLIDE 2: TARGET KARIR ANDA (Desktop: Baris 2 Kiri, 5 Kolom) */}
          <section className="min-w-[85%] sm:min-w-[75%] lg:min-w-0 lg:col-span-5 lg:order-3 snap-center rounded-2xl lg:rounded-3xl bg-[#F4EFEA] border border-[#E5DDD5] p-4 lg:p-6 flex items-center justify-between gap-3 lg:gap-4">
            <div className="space-y-2.5 lg:space-y-3.5 flex-1 min-w-0">
              <div>
                <h2 className="text-sm lg:text-lg font-bold text-stone-900">
                  {t.beranda.targetKarirJudul}
                </h2>
                <p className="text-xs lg:text-sm text-stone-700 mt-1 lg:mt-1.5 leading-snug line-clamp-2">
                  {t.beranda.posisiImpian}{' '}
                  <span className="font-semibold text-stone-900">
                    {roleImpian || t.beranda.posisiBelum}
                  </span>
                </p>
              </div>

              <div className="flex items-center flex-wrap gap-1.5 lg:gap-2">
                <button
                  type="button"
                  onClick={() => navigate('/pengaturan')}
                  className="px-3 py-1.5 lg:px-3.5 lg:py-2 rounded-lg bg-[#FAF8F5] border border-[#DDD4CA] hover:bg-white text-xs font-semibold text-stone-800 transition min-h-[38px] lg:min-h-[44px] cursor-pointer"
                >
                  {t.beranda.ubahProfil}
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/job')}
                  className="px-3 py-1.5 lg:px-3.5 lg:py-2 rounded-lg bg-[#FAF8F5] border border-[#DDD4CA] hover:bg-white text-xs font-semibold text-stone-800 transition min-h-[38px] lg:min-h-[44px] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Search className="w-3.5 h-3.5 shrink-0" />
                  <span>{t.beranda.cariLowongan}</span>
                </button>
              </div>
            </div>

            {/* Ilustrasi Karir SVG Resmi */}
            <div className="w-16 h-16 lg:w-28 lg:h-28 shrink-0 flex items-center justify-center">
              <img
                src="/illustrations/interview.svg"
                alt="Ilustrasi Target Karir"
                className="w-full h-full object-contain"
              />
            </div>
          </section>

          {/* SLIDE 3: ALUR PROGRES KESIAPAN KARIR (Desktop: Baris 2 Kanan, 7 Kolom) */}
          <section className="min-w-[85%] sm:min-w-[75%] lg:min-w-0 lg:col-span-7 lg:order-4 snap-center rounded-2xl lg:rounded-3xl bg-[#F4EFEA] border border-[#E5DDD5] p-4 lg:p-6 flex flex-col justify-between gap-3 lg:gap-4">
            <h2 className="text-sm lg:text-lg font-bold text-stone-900">
              {t.beranda.roadmapJudul}
            </h2>

            <div className="grid grid-cols-2 gap-x-3 lg:gap-x-8 gap-y-2.5 lg:gap-y-4">
              {[
                { step: '01', title: 'Penyusunan CV ATS', desc: '5 bagian profil resume', done: cvTersedia, active: !cvTersedia },
                { step: '02', title: 'Evaluasi STAR AI', desc: 'Analisis relevansi keahlian', done: skorAts !== null, active: cvTersedia && skorAts === null },
                { step: '03', title: 'Simulasi Wawancara', desc: '3 mode interaktif', done: false, active: cvTersedia },
                { step: '04', title: 'Pencocokan Lowongan', desc: 'Lowongan yang relevan', done: false, active: false },
              ].map((item) => (
                <div key={item.step} className="flex items-start gap-2.5">
                  <span className="pt-0.5 shrink-0">
                    {item.done ? (
                      <CheckCircle2 className="w-5 h-5 text-emerald-700" />
                    ) : (
                      <Circle className={`w-5 h-5 ${item.active ? 'text-[#DC501B]' : 'text-stone-300'}`} />
                    )}
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs lg:text-sm font-semibold text-stone-900 leading-snug">
                      {item.title}
                    </p>
                    <p className="text-xs text-stone-600 mt-0.5 leading-snug">
                      {item.desc}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>

        {/* PELUNCUR SESI SIMULASI WAWANCARA (Mobile: bawah Carousel | Desktop: Baris 1 Kanan, 5 Kolom) */}
        <section className="lg:col-span-5 lg:order-2 rounded-2xl lg:rounded-3xl bg-[#F4EFEA] border border-[#E5DDD5] p-5 lg:p-6 flex flex-col justify-between gap-4">
          <div className="flex items-start justify-between gap-3">
            <h2 className="text-base lg:text-xl font-bold leading-snug text-stone-900">
              {t.beranda.peluncurJudul}
            </h2>
            <span className="text-xs font-mono font-bold text-[#C84B1D] shrink-0 pt-1">
              {biayaMode[modeSimulasi]} {t.beranda.tokenPerSesi}
            </span>
          </div>

          {/* Segmented Tabs Mode */}
          <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-[#FAF8F5] border border-[#E5DDD5]">
            <button
              type="button"
              onClick={() => setModeSimulasi('teks')}
              className={`flex flex-col items-center justify-center gap-1 py-2.5 px-2 rounded-lg text-xs font-semibold transition min-h-[54px] cursor-pointer ${
                modeSimulasi === 'teks'
                  ? 'bg-[#DC501B] text-white shadow-xs'
                  : 'text-stone-700 hover:bg-white'
              }`}
            >
              <span>Teks STAR</span>
              <MessageSquareText className="w-4 h-4 shrink-0" />
            </button>

            <button
              type="button"
              onClick={() => setModeSimulasi('suara')}
              className={`flex flex-col items-center justify-center gap-1 py-2.5 px-2 rounded-lg text-xs font-semibold transition min-h-[54px] cursor-pointer ${
                modeSimulasi === 'suara'
                  ? 'bg-[#DC501B] text-white shadow-xs'
                  : 'text-stone-700 hover:bg-white'
              }`}
            >
              <span>Suara Alami</span>
              <Mic className="w-4 h-4 shrink-0" />
            </button>

            <button
              type="button"
              onClick={() => setModeSimulasi('video')}
              className={`flex flex-col items-center justify-center gap-1 py-2.5 px-2 rounded-lg text-xs font-semibold transition min-h-[54px] cursor-pointer ${
                modeSimulasi === 'video'
                  ? 'bg-[#DC501B] text-white shadow-xs'
                  : 'text-stone-700 hover:bg-white'
              }`}
            >
              <span>Avatar 3D</span>
              <Video className="w-4 h-4 shrink-0" />
            </button>
          </div>

          <p className="text-xs lg:text-sm text-stone-700 leading-relaxed">
            {modeDeskripsiMap[modeSimulasi]}
          </p>

          {cvTersedia ? (
            <button
              type="button"
              onClick={() => navigate('/simulasi')}
              className="w-full py-3 px-4 rounded-xl bg-[#DC501B] hover:bg-[#C24112] text-white font-bold text-sm min-h-[46px] inline-flex items-center justify-center gap-2 transition cursor-pointer shadow-xs"
            >
              <span>
                Mulai Simulasi{' '}
                {modeSimulasi === 'teks'
                  ? 'Teks STAR'
                  : modeSimulasi === 'suara'
                  ? 'Suara Alami'
                  : 'Avatar 3D'}{' '}
                ({biayaMode[modeSimulasi]} Token)
              </span>
              <ArrowRight className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              disabled
              className="w-full py-3 px-4 rounded-xl bg-[#FAF8F5] border border-[#DDD4CA] text-stone-500 font-bold text-sm min-h-[46px] inline-flex items-center justify-center gap-2 cursor-not-allowed"
            >
              <Lock className="w-4 h-4" />
              <span>{t.beranda.simulasiTerkunci}</span>
            </button>
          )}
        </section>

        {/* 4. BARIS 3: EXPANDABLE AUDIT KUALITAS CV ATS */}
        {cvTersedia && (
          <div className="lg:col-span-12 lg:order-5">
            <AuditKualitasCVCard
              dataCvPengguna={dataCvPengguna}
              skorAts={skorAts}
              rekomendasiAi={rekomendasiAi}
              sedangAnalisis={sedangAnalisis}
              onJalankanAnalisis={tanganiJalankanAnalisisAts}
              onMulaiSimulasi={() => navigate('/simulasi')}
              onSalinTeks={(teks) => {
                navigator.clipboard?.writeText(teks);
                setNotif({ tipe: 'sukses', pesan: 'Kata kunci berhasil disalin ke clipboard.' });
              }}
            />
          </div>
        )}
      </div>
    </div>
  );
};

export default Beranda;
