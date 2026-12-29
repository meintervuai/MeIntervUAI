// Halaman Beranda & Studio Karir: Opsi 1 Terracotta Career Hub (Desktop 7:5 Hero+Progres -> 6:6 Simulasi+Lowongan -> 12 Audit CV inline, Mobile 3-Tab).
// Mematuhi FE-01..FE-07, UX-11 (320px-1920px), Zero Colored Text Box, Zero Em-Dash, dan 100% data nyata dari backend.

import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { DataAwal } from './DataAwal';
import { AuditKualitasCVCard } from './AuditKualitasCVCard';
import { HeroBinaBeranda } from './komponen/HeroBinaBeranda';
import { PanelSimulasiBeranda, ModeSimulasiBeranda } from './komponen/PanelSimulasiBeranda';
import { PanelWawancaraBeranda, ItemHistoriBeranda } from './komponen/PanelWawancaraBeranda';
import { PanelLowonganBeranda, ItemLowonganRingkas } from './komponen/PanelLowonganBeranda';
import { NotifikasiToast, TipeToast } from '../../components/ui/NotifikasiToast';
import { api } from '../../services/api';
import { useBahasa } from '../../i18n';

interface PropertiBeranda {
  pengguna: any;
  onPerbaruiPengguna?: (pengguna: any) => void;
}

export const Beranda: React.FC<PropertiBeranda> = ({ pengguna, onPerbaruiPengguna }) => {
  const { t } = useBahasa();
  const navigate = useNavigate();
  const penggunaId = pengguna?.pengguna_id || '';

  // State Onboarding Modal
  const [modalOnboarding, setModalOnboarding] = useState(false);
  const [umur, setUmur] = useState<number | ''>('');
  const [statusPekerjaan, setStatusPekerjaan] = useState('mahasiswa');
  const [jenisKelamin, setJenisKelamin] = useState('pria');
  const [roleImpian, setRoleImpian] = useState('');

  // Status CV, Histori Wawancara & Rekomendasi Lowongan (100% Real Data)
  const [cvTersedia, setCvTersedia] = useState(false);
  const [dataCvPengguna, setDataCvPengguna] = useState<any>(null);
  const [skorAts, setSkorAts] = useState<number | null>(null);
  const [rekomendasiAi, setRekomendasiAi] = useState<any>(null);
  const [sedangAnalisis, setSedangAnalisis] = useState(false);

  const [daftarHistori, setDaftarHistori] = useState<ItemHistoriBeranda[]>([]);
  const [sedangMemuatHistori, setSedangMemuatHistori] = useState(true);

  const [daftarLowongan, setDaftarLowongan] = useState<ItemLowonganRingkas[]>([]);
  const [sedangMemuatLowongan, setSedangMemuatLowongan] = useState(true);
  const [galatLowongan, setGalatLowongan] = useState(false);

  // Mode Simulasi, Tab Mobile & Notifikasi
  const [modeSimulasi, setModeSimulasi] = useState<ModeSimulasiBeranda>('video');
  const [tabMobileAktif, setTabMobileAktif] = useState<'wawancara' | 'audit' | 'lowongan'>('wawancara');
  const [sedangMemuatBeranda, setSedangMemuatBeranda] = useState(true);
  const [notif, setNotif] = useState<{ tipe: TipeToast; pesan: string } | null>(null);

  const kunciCacheBeranda = penggunaId ? `beranda_status_cache_${penggunaId}` : null;
  const kunciCacheHistori = penggunaId ? `intervu_histori_simulasi_${penggunaId}` : null;
  const kunciCacheLowongan = penggunaId ? `beranda_lowongan_cache_${penggunaId}` : null;

  // 1. Hidrasi Instan dari Cache Lokal (0 ms Stale-While-Revalidate)
  useEffect(() => {
    if (!penggunaId) {
      setSedangMemuatBeranda(false);
      setSedangMemuatHistori(false);
      setSedangMemuatLowongan(false);
      return;
    }
    try {
      const cached = kunciCacheBeranda ? localStorage.getItem(kunciCacheBeranda) : null;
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
      const cachedHist = kunciCacheHistori ? localStorage.getItem(kunciCacheHistori) : null;
      if (cachedHist) {
        const parsedH = JSON.parse(cachedHist);
        if (Array.isArray(parsedH)) {
          setDaftarHistori(parsedH);
          setSedangMemuatHistori(false);
        }
      }
      const cachedJob = kunciCacheLowongan ? localStorage.getItem(kunciCacheLowongan) : null;
      if (cachedJob) {
        const parsedJ = JSON.parse(cachedJob);
        if (Array.isArray(parsedJ)) {
          setDaftarLowongan(parsedJ);
          setSedangMemuatLowongan(false);
        }
      }
    } catch {}
  }, [penggunaId, kunciCacheBeranda, kunciCacheHistori, kunciCacheLowongan]);

  const muatLowongan = useCallback(async () => {
    if (!penggunaId) return;
    setGalatLowongan(false);
    try {
      const resRekom = await api.ambilRekomendasiLowongan(penggunaId);
      const gabungan: ItemLowonganRingkas[] = [];
      const seen = new Set<string>();
      const pushUnik = (arr: any) => {
        if (!Array.isArray(arr)) return;
        for (const item of arr) {
          if (item?.id && !seen.has(item.id)) {
            seen.add(item.id);
            gabungan.push({
              id: item.id,
              judul: item.judul,
              perusahaan: item.perusahaan,
              lokasi: item.lokasi,
              tipe_kerja: item.tipe_kerja,
              skor_kecocokan: item.skor_kecocokan,
            });
          }
        }
      };
      pushUnik(resRekom?.rekomendasi_cv);
      pushUnik(resRekom?.rekomendasi_simulasi);

      if (gabungan.length === 0) {
        const resCari = await api.cariLowongan();
        pushUnik(resCari?.lowongan || resCari?.data);
      }

      const ringkas = gabungan.slice(0, 6);
      setDaftarLowongan(ringkas);
      if (kunciCacheLowongan) {
        try {
          localStorage.setItem(kunciCacheLowongan, JSON.stringify(ringkas));
        } catch {}
      }
    } catch {
      setGalatLowongan(true);
    } finally {
      setSedangMemuatLowongan(false);
    }
  }, [penggunaId, kunciCacheLowongan]);

  // 2. Sinkronisasi Latar Belakang Paralel (Profil, CV, Histori, Lowongan)
  useEffect(() => {
    if (!penggunaId) return;

    Promise.all([
      api.getProfil(penggunaId).catch(() => null),
      api.ambilStatusCV(penggunaId).catch(() => null),
      api.ambilHistoriSimulasi(penggunaId).catch(() => null),
    ])
      .then(([resProfil, resCv, resHistori]) => {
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

        if (resHistori?.status === 'sukses' && Array.isArray(resHistori.histori)) {
          setDaftarHistori(resHistori.histori);
          if (kunciCacheHistori) {
            try {
              localStorage.setItem(kunciCacheHistori, JSON.stringify(resHistori.histori.slice(0, 15)));
            } catch {}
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
        setSedangMemuatHistori(false);
      });

    muatLowongan();
  }, [penggunaId, kunciCacheBeranda, kunciCacheHistori, muatLowongan]);

  const tanganiJalankanAnalisisAts = async () => {
    if (!penggunaId) return;
    setSedangAnalisis(true);
    try {
      const res = await api.analisisSkorCV({ pengguna_id: penggunaId });
      if (res.status === 'sukses') {
        setSkorAts(res.skor_ats);
        setRekomendasiAi(res.rekomendasi_ai);
        setCvTersedia(true);
        const saldoBaru = res.saldo_token ?? res.sisa_saldo_token;
        if (typeof saldoBaru === 'number' && onPerbaruiPengguna) {
          onPerbaruiPengguna({ ...pengguna, saldo_token: saldoBaru });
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

  // Deteksi sesi simulasi aktif yang sedang terkunci (< 4 jam)
  const sesiSimulasiAktif = (() => {
    try {
      const kunci = `intervu_simulasi_sesi_aktif_${penggunaId || 'guest'}`;
      const raw = localStorage.getItem(kunci);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (
        parsed?.sesiId &&
        Array.isArray(parsed.daftarPesan) &&
        parsed.daftarPesan.length > 0 &&
        Date.now() - (parsed.waktuMulai || 0) < 4 * 60 * 60 * 1000
      ) {
        return parsed as { modeSimulasi: ModeSimulasiBeranda; targetRole?: string };
      }
    } catch {}
    return null;
  })();

  const modeAktifTampil: ModeSimulasiBeranda = sesiSimulasiAktif?.modeSimulasi || modeSimulasi;
  const sesiValidTerbaru = daftarHistori.find(
    (s) => typeof s?.skor_keseluruhan === 'number' && s.skor_keseluruhan > 0
  );
  const skorWawancaraTerakhir = sesiValidTerbaru?.skor_keseluruhan ?? null;

  const targetPeranTampil =
    roleImpian.trim() ||
    dataCvPengguna?.target_role?.trim() ||
    rekomendasiAi?.target_role?.trim() ||
    dataCvPengguna?.konten_json?.pengalaman_kerja?.[0]?.posisi?.trim() ||
    t.beranda.posisiBelum;

  const catatanBinaDinamis = !cvTersedia
    ? t.beranda.catatanBinaBelumCv
    : skorAts === null
    ? t.beranda.catatanBinaBelumAudit
    : sesiValidTerbaru?.kutipan_bina
    ? sesiValidTerbaru.kutipan_bina
    : skorWawancaraTerakhir === null
    ? t.beranda.catatanBinaBelumSesi
    : t.beranda.catatanBinaSudahSesi;

  const salinTeks = (teks: string) => {
    navigator.clipboard?.writeText(teks);
    setNotif({ tipe: 'sukses', pesan: 'Kata kunci berhasil disalin ke clipboard.' });
  };

  if (sedangMemuatBeranda) {
    return (
      <div className="bg-[#F5F1EB] min-h-full">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 pt-4 pb-24 md:pb-6 safe-padding-x space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-7 h-56 rounded-2xl skeleton-shimmer" />
            <div className="lg:col-span-5 h-56 rounded-2xl bg-white border border-[#E5DDD5] p-5 space-y-3">
              <div className="h-4 w-40 rounded skeleton-shimmer" />
              <div className="h-24 w-full rounded-xl skeleton-shimmer" />
              <div className="grid grid-cols-2 gap-2">
                <div className="h-6 rounded skeleton-shimmer" />
                <div className="h-6 rounded skeleton-shimmer" />
              </div>
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-6 h-60 rounded-2xl bg-white border border-[#E5DDD5] p-5 skeleton-shimmer" />
            <div className="lg:col-span-6 h-60 rounded-2xl bg-white border border-[#E5DDD5] p-5 skeleton-shimmer" />
          </div>
          <div className="h-36 rounded-2xl bg-white border border-[#E5DDD5] p-5 skeleton-shimmer" />
        </div>
      </div>
    );
  }

  return (
    <div className="bg-[#F5F1EB] min-h-full">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 pt-3 sm:pt-4 pb-24 md:pb-6 safe-padding-x space-y-4 font-sans">
        {notif && (
          <NotifikasiToast
            tipe={notif.tipe}
            pesan={notif.pesan}
            onTutup={() => setNotif(null)}
          />
        )}

        <DataAwal
          terbuka={modalOnboarding}
          pengguna={pengguna}
          profilAwal={{ umur, jenis_kelamin: jenisKelamin, status_pekerjaan: statusPekerjaan, role_impian: roleImpian }}
          onSelesai={(dataProfil) => {
            if (dataProfil.umur) setUmur(dataProfil.umur);
            setJenisKelamin(dataProfil.jenis_kelamin);
            setStatusPekerjaan(dataProfil.status_pekerjaan);
            if (dataProfil.role_impian) setRoleImpian(dataProfil.role_impian);
            setModalOnboarding(false);
          }}
        />

        {/* BARIS 1: Desktop/Tablet = Hero Bina (7 col) + Progres Wawancara (5 col); Mobile = Hero Bina + Simulasi (Thumb-first) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
          <div className="lg:col-span-7">
            <HeroBinaBeranda
              namaPengguna={pengguna?.nama_pengguna || 'Kandidat'}
              targetPeranTampil={targetPeranTampil}
              cvTersedia={cvTersedia}
              skorAts={skorAts}
              skorWawancaraTerakhir={skorWawancaraTerakhir}
              jumlahLowonganCocok={sedangMemuatLowongan ? null : daftarLowongan.length}
              catatanBinaDinamis={catatanBinaDinamis}
              onKeCv={() => navigate('/cv')}
              onKeProfil={() => navigate('/pengaturan')}
              onKeLowongan={() => navigate('/job')}
            />
          </div>
          <div className="hidden md:block lg:col-span-5">
            <PanelWawancaraBeranda
              daftarHistori={daftarHistori}
              sedangMemuat={sedangMemuatHistori}
              cvTersedia={cvTersedia}
              onKeSimulasi={() => navigate('/simulasi')}
            />
          </div>
          <div className="md:hidden">
            <PanelSimulasiBeranda
              modeAktif={modeAktifTampil}
              onPilihMode={setModeSimulasi}
              cvTersedia={cvTersedia}
              sesiAktif={sesiSimulasiAktif}
              onMulaiSimulasi={() => navigate(`/simulasi?mode=${modeAktifTampil}`)}
              onLanjutkanSesi={() => navigate('/simulasi')}
            />
          </div>
        </div>

        {/* BARIS 2 DESKTOP & TABLET: 2 Panel Lega Sejajar (6:6 Simulasi Wawancara + Lowongan Cocok) */}
        <div className="hidden md:grid md:grid-cols-2 lg:grid-cols-12 gap-4 items-stretch">
          <div className="lg:col-span-6">
            <PanelSimulasiBeranda
              modeAktif={modeAktifTampil}
              onPilihMode={setModeSimulasi}
              cvTersedia={cvTersedia}
              sesiAktif={sesiSimulasiAktif}
              onMulaiSimulasi={() => navigate(`/simulasi?mode=${modeAktifTampil}`)}
              onLanjutkanSesi={() => navigate('/simulasi')}
            />
          </div>
          <div className="lg:col-span-6">
            <PanelLowonganBeranda
              daftarLowongan={daftarLowongan}
              sedangMemuat={sedangMemuatLowongan}
              galatMuat={galatLowongan}
              onCobaLagi={muatLowongan}
              onKeLowongan={() => navigate('/job')}
            />
          </div>
        </div>

        {/* BARIS 3 DESKTOP & TABLET: Audit Kualitas CV ATS Selebar Penuh + Detail 3 Tab Inline Collapsible */}
        <div className="hidden md:block">
          <AuditKualitasCVCard
            dataCvPengguna={dataCvPengguna}
            skorAts={skorAts}
            rekomendasiAi={rekomendasiAi}
            sedangAnalisis={sedangAnalisis}
            onJalankanAnalisis={tanganiJalankanAnalisisAts}
            onMulaiSimulasi={() => navigate('/simulasi')}
            onSalinTeks={salinTeks}
          />
        </div>

        {/* BARIS 2 MOBILE (< 768px): 1 Kartu Terpadu 3-Tab (Anti Boros Halaman) */}
        <div className="md:hidden rounded-2xl bg-white border border-[#E5DDD5] shadow-[0_2px_10px_-4px_rgba(28,25,23,0.06)] overflow-hidden">
          <div role="tablist" className="grid grid-cols-3 border-b border-stone-200 bg-white">
            {([
              { id: 'wawancara', label: t.beranda.tabMobileWawancara },
              { id: 'audit', label: t.beranda.tabMobileAuditCv },
              { id: 'lowongan', label: t.beranda.tabMobileLowongan },
            ] as const).map((tab) => {
              const aktif = tabMobileAktif === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={aktif}
                  onClick={() => setTabMobileAktif(tab.id)}
                  className={`py-3 px-2 text-xs min-h-[44px] border-b-2 transition cursor-pointer ${
                    aktif
                      ? 'font-bold text-orange-800 border-orange-700'
                      : 'font-semibold text-stone-600 border-transparent'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div className="p-4">
            {tabMobileAktif === 'wawancara' && (
              <PanelWawancaraBeranda
                tanpaKartuLuar
                daftarHistori={daftarHistori}
                sedangMemuat={sedangMemuatHistori}
                cvTersedia={cvTersedia}
                onKeSimulasi={() => navigate('/simulasi')}
              />
            )}
            {tabMobileAktif === 'audit' && (
              <AuditKualitasCVCard
                tanpaKartuLuar
                dataCvPengguna={dataCvPengguna}
                skorAts={skorAts}
                rekomendasiAi={rekomendasiAi}
                sedangAnalisis={sedangAnalisis}
                onJalankanAnalisis={tanganiJalankanAnalisisAts}
                onMulaiSimulasi={() => navigate('/simulasi')}
                onSalinTeks={salinTeks}
              />
            )}
            {tabMobileAktif === 'lowongan' && (
              <PanelLowonganBeranda
                tanpaKartuLuar
                daftarLowongan={daftarLowongan}
                sedangMemuat={sedangMemuatLowongan}
                galatMuat={galatLowongan}
                onCobaLagi={muatLowongan}
                onKeLowongan={() => navigate('/job')}
              />
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default Beranda;
