// Halaman Beranda & Studio Simulasi: Asymmetric Bento Grid (pages/beranda/Beranda.tsx)
// Mematuhi FE-01..FE-07, UX-11 (320px-1920px), Zero Colored Text Box, Zero Em-Dash,
// dan terintegrasi langsung dengan DataAwal, NotifikasiToast, serta AuditKualitasCVCard.

import React, { useState, useEffect } from 'react';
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
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10 pb-28 md:pb-12 safe-padding-x font-sans animate-pulse">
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
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10 pb-28 md:pb-12 safe-padding-x font-sans">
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

      {/* ASYMMETRIC BENTO GRID 12 KOLOM */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-5">
        {/* BARIS 1 KIRI: HERO CARD ORANYE (7 Kolom) */}
        <section className="lg:col-span-7 rounded-3xl bg-gradient-to-br from-[#DF531E] to-[#C23F11] p-6 lg:p-8 text-white shadow-md shadow-orange-900/10 flex flex-col justify-between">
          <div>
            <div className="flex items-start justify-between gap-3 flex-wrap">
              <div>
                <p className="text-xs lg:text-sm font-bold tracking-wider uppercase text-orange-100">
                  {t.beranda.sambutan}
                </p>
                <h1 className="text-2xl lg:text-4xl font-extrabold tracking-tight mt-0.5 leading-tight">
                  {pengguna?.nama_pengguna || 'Kandidat'}
                </h1>
              </div>

              {/* Status CV Bersih tanpa pill berwarna */}
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-white shrink-0 pt-1">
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

            <p className="text-sm lg:text-base text-orange-50 mt-3 lg:mt-4 max-w-lg leading-relaxed">
              {cvTersedia
                ? 'CV ATS Anda sudah siap. Mulai sesi latihan wawancara adaptif sesuai target posisi Anda sekarang.'
                : t.beranda.peluncurDesc}
            </p>
          </div>

          <div className="mt-6 lg:mt-8 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            {cvTersedia ? (
              <button
                type="button"
                onClick={() => navigate('/simulasi')}
                className="w-full sm:w-auto px-6 py-3 rounded-xl bg-white hover:bg-orange-50 active:scale-[0.99] transition text-[#C84B1D] font-bold text-sm shadow-sm min-h-[44px] inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <span>{t.beranda.tombolMulai}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => navigate('/cv')}
                className="w-full sm:w-auto px-6 py-3 rounded-xl bg-white hover:bg-orange-50 active:scale-[0.99] transition text-[#C84B1D] font-bold text-sm shadow-sm min-h-[44px] inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <span>{t.beranda.tombolBuatCV}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            )}

            <span className="hidden sm:inline-flex items-center gap-1.5 text-xs text-orange-100">
              {cvTersedia ? 'Semua mode simulasi terbuka' : 'Lengkapi CV untuk membuka simulasi'}
            </span>
          </div>
        </section>

        {/* BARIS 1 KANAN: PELUNCUR SIMULASI (5 Kolom) */}
        <section className="lg:col-span-5 rounded-2xl lg:rounded-3xl bg-[#F4EFEA] border border-[#E5DDD5] p-5 lg:p-6 flex flex-col justify-between gap-4">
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
              className="w-full py-2.5 px-4 rounded-xl bg-[#DC501B] hover:bg-[#C24112] text-white font-bold text-xs min-h-[44px] inline-flex items-center justify-center gap-2 transition cursor-pointer"
            >
              <span>Mulai Simulasi Mode {modeSimulasi.toUpperCase()} ({biayaMode[modeSimulasi]} Token)</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              disabled
              className="w-full py-2.5 px-4 rounded-xl bg-[#FAF8F5] border border-[#DDD4CA] text-stone-500 font-bold text-xs min-h-[44px] inline-flex items-center justify-center gap-2 cursor-not-allowed"
            >
              <Lock className="w-4 h-4" />
              <span>{t.beranda.simulasiTerkunci}</span>
            </button>
          )}
        </section>

        {/* BARIS 2 KIRI: TARGET KARIR ANDA (5 Kolom) */}
        <section className="lg:col-span-5 rounded-2xl lg:rounded-3xl bg-[#F4EFEA] border border-[#E5DDD5] p-5 lg:p-6 flex items-center justify-between gap-4">
          <div className="space-y-3.5 flex-1 min-w-0">
            <div>
              <h2 className="text-base lg:text-lg font-bold text-stone-900">
                {t.beranda.targetKarirJudul}
              </h2>
              <p className="text-xs lg:text-sm text-stone-700 mt-1.5 leading-snug">
                {t.beranda.posisiImpian}{' '}
                <span className="font-semibold text-stone-900">
                  {roleImpian || t.beranda.posisiBelum}
                </span>
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setModalOnboarding(true)}
                className="px-3.5 py-2 rounded-lg bg-[#FAF8F5] border border-[#DDD4CA] hover:bg-white text-xs font-semibold text-stone-800 transition min-h-[44px] cursor-pointer"
              >
                {t.beranda.ubahProfil}
              </button>
              <button
                type="button"
                onClick={() => navigate('/job')}
                aria-label={t.beranda.cariLowongan}
                title={t.beranda.cariLowongan}
                className="p-2.5 rounded-lg bg-[#FAF8F5] border border-[#DDD4CA] hover:bg-white text-stone-700 transition min-h-[44px] min-w-[44px] inline-flex items-center justify-center cursor-pointer"
              >
                <Search className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Ilustrasi Karir SVG Resmi */}
          <div className="w-24 h-24 lg:w-28 lg:h-28 shrink-0 flex items-center justify-center">
            <img
              src="/illustrations/interview.svg"
              alt="Ilustrasi Target Karir"
              className="w-full h-full object-contain"
            />
          </div>
        </section>

        {/* BARIS 2 KANAN: ALUR PROGRES KESIAPAN KARIR (7 Kolom) */}
        <section className="lg:col-span-7 rounded-2xl lg:rounded-3xl bg-[#F4EFEA] border border-[#E5DDD5] p-5 lg:p-6 flex flex-col justify-between gap-4">
          <h2 className="text-base lg:text-lg font-bold text-stone-900">
            {t.beranda.roadmapJudul}
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-5 relative">
            {/* Step 1 -> Step 2 (Garis konektor vertikal putus-putus di kolom kiri) */}
            <div className="flex items-start gap-3 relative sm:after:content-[''] sm:after:hidden lg:after:block lg:after:absolute lg:after:left-2.5 lg:after:top-7 lg:after:h-5 lg:after:border-l-2 lg:after:border-dotted lg:after:border-[#C84B1D]/40">
              <span className="pt-0.5 shrink-0">
                {cvTersedia ? (
                  <CheckCircle2 className="w-5 h-5 text-emerald-700" />
                ) : (
                  <span className="text-sm font-extrabold font-mono text-[#DC501B]">01</span>
                )}
              </span>
              <div>
                <p className="text-xs lg:text-sm font-semibold text-stone-900 leading-snug">
                  Penyusunan CV Standar ATS
                </p>
                <p className="text-xs text-stone-600 mt-0.5">
                  Lengkapi 5 bagian profil resume
                </p>
              </div>
            </div>

            {/* Step 3 -> Step 4 (Garis konektor vertikal putus-putus di kolom kanan) */}
            <div className="flex items-start gap-3 relative sm:order-2 lg:after:content-[''] lg:after:absolute lg:after:left-2.5 lg:after:top-7 lg:after:h-5 lg:after:border-l-2 lg:after:border-dotted lg:after:border-stone-400/50">
              <span className={`pt-0.5 text-sm font-extrabold font-mono shrink-0 ${cvTersedia ? 'text-[#DC501B]' : 'text-stone-500'}`}>
                03
              </span>
              <div>
                <p className="text-xs lg:text-sm font-semibold text-stone-900 leading-snug">
                  Simulasi Wawancara Adaptif
                </p>
                <p className="text-xs text-stone-600 mt-0.5">
                  Latihan pada 3 mode interaktif
                </p>
              </div>
            </div>

            {/* Step 2 */}
            <div className="flex items-start gap-3 sm:order-3">
              <span className="pt-0.5 shrink-0">
                {skorAts !== null ? (
                  <CheckCircle2 className="w-5 h-5 text-emerald-700" />
                ) : (
                  <span className={`text-sm font-extrabold font-mono ${cvTersedia ? 'text-[#DC501B]' : 'text-stone-500'}`}>
                    02
                  </span>
                )}
              </span>
              <div>
                <p className="text-xs lg:text-sm font-semibold text-stone-900 leading-snug">
                  Evaluasi STAR AI
                </p>
                <p className="text-xs text-stone-600 mt-0.5">
                  Analisis relevansi keahlian
                </p>
              </div>
            </div>

            {/* Step 4 */}
            <div className="flex items-start gap-3 sm:order-4">
              <span className="pt-0.5 text-sm font-extrabold font-mono text-stone-500 shrink-0">
                04
              </span>
              <div>
                <p className="text-xs lg:text-sm font-semibold text-stone-900 leading-snug">
                  Pencocokan Lowongan
                </p>
                <p className="text-xs text-stone-600 mt-0.5">
                  Telusuri lowongan yang relevan
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* BARIS 3: EXPANDABLE AUDIT KUALITAS CV ATS (State 1 Belum Diaudit / State 2 Sudah Diaudit) */}
        {cvTersedia && (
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
        )}
      </div>
    </div>
  );
};

export default Beranda;
