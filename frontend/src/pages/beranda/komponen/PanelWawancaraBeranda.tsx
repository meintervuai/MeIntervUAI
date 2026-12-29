// Komponen PanelWawancaraBeranda: Grafik tren skor nyata, 4 pilar evaluasi, dan 3 riwayat sesi terakhir.
import React, { useState } from 'react';
import { TrendingUp, Clock, ArrowRight } from 'lucide-react';
import { GrafikTrenWawancara } from './GrafikTrenWawancara';
import { useBahasa } from '../../../i18n';

export interface ItemHistoriBeranda {
  id: string;
  target_role?: string;
  mode_simulasi?: string;
  skor_keseluruhan?: number;
  skor_car?: number;
  skor_komunikasi?: number;
  skor_teknis?: number;
  skor_bahasa_tubuh?: number;
  durasi_formatted?: string;
  tanggal?: string;
  kutipan_bina?: string;
}

interface PanelWawancaraBerandaProps {
  daftarHistori: ItemHistoriBeranda[];
  sedangMemuat: boolean;
  cvTersedia: boolean;
  tanpaKartuLuar?: boolean;
  onKeSimulasi: () => void;
}

export const PanelWawancaraBeranda: React.FC<PanelWawancaraBerandaProps> = ({
  daftarHistori,
  sedangMemuat,
  cvTersedia,
  tanpaKartuLuar = false,
  onKeSimulasi,
}) => {
  const { t, bahasa } = useBahasa();
  const isEn = bahasa === 'en';
  const [subTab, setSubTab] = useState<'tren' | 'riwayat'>('tren');

  const sesiTercatat = daftarHistori.filter(
    (s) => typeof s?.skor_keseluruhan === 'number'
  );
  const sesiPositif = sesiTercatat.filter((s) => (s.skor_keseluruhan || 0) > 0);
  const sesiUntukTren = sesiPositif.length > 0 ? sesiPositif : sesiTercatat;
  const limaTerakhirKronologis = sesiUntukTren.slice(0, 5).reverse();
  const tigaTerakhir = sesiTercatat.slice(0, 3);

  const rataPilar = (kunci: 'skor_car' | 'skor_komunikasi' | 'skor_teknis' | 'skor_bahasa_tubuh') => {
    const nilai = sesiUntukTren
      .map((s) => s[kunci])
      .filter((v): v is number => typeof v === 'number' && v >= 0);
    if (nilai.length === 0) return 0;
    return Math.round(nilai.reduce((a, b) => a + b, 0) / nilai.length);
  };

  const labelMode = (mode?: string) => {
    const m = (mode || '').toLowerCase();
    if (m === 'video') return t.beranda.modeVideoSingkat;
    if (m === 'suara' || m === 'audio') return t.beranda.modeSuaraSingkat;
    return t.beranda.modeTeksSingkat;
  };

  const labelPilarKeempatDariMode = (mode?: string) => {
    const m = (mode || '').toLowerCase();
    if (m === 'video') return t.beranda.pilarPostur;
    if (m === 'suara' || m === 'audio') return t.beranda.pilarVokalMode;
    return t.beranda.pilarKepemimpinan;
  };

  const labelPilarKeempat = () => labelPilarKeempatDariMode(sesiUntukTren[0]?.mode_simulasi);

  const warnaSkor = (skor?: number) =>
    (skor || 0) >= 75 ? 'text-orange-700' : 'text-stone-900';

  const bungkusKelas = tanpaKartuLuar
    ? 'flex flex-col justify-between gap-3 h-full'
    : 'rounded-2xl bg-white border border-[#E5DDD5] p-4 sm:p-5 shadow-[0_2px_10px_-4px_rgba(28,25,23,0.06)] flex flex-col justify-between gap-3 h-full';

  if (sedangMemuat) {
    return (
      <section className={bungkusKelas}>
        <div className="space-y-3">
          <div className="h-4 w-36 rounded skeleton-shimmer" />
          <div className="h-24 w-full rounded-xl skeleton-shimmer" />
          <div className="grid grid-cols-2 gap-2.5">
            <div className="h-6 rounded skeleton-shimmer" />
            <div className="h-6 rounded skeleton-shimmer" />
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className={bungkusKelas}>
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <TrendingUp className="w-4 h-4 text-orange-700 shrink-0" />
          <h2 className="text-base sm:text-lg font-bold text-stone-900 leading-snug">
            {t.beranda.panelWawancaraJudul}
          </h2>
        </div>

        {sesiTercatat.length > 0 && (
          <div className="flex items-center gap-3 shrink-0 text-xs sm:text-sm">
            {(['tren', 'riwayat'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setSubTab(tab)}
                className={`pb-0.5 border-b-2 transition cursor-pointer ${
                  subTab === tab
                    ? 'font-bold text-orange-800 border-orange-700'
                    : 'font-medium text-stone-600 border-transparent hover:text-stone-900'
                }`}
              >
                {tab === 'tren' ? t.beranda.tabTren : t.beranda.tabRiwayat}
              </button>
            ))}
          </div>
        )}
      </div>

      {sesiTercatat.length === 0 ? (
        <div className="flex-1 flex flex-col justify-between gap-3 py-1">
          <div className="space-y-1">
            <p className="text-sm sm:text-base font-bold text-stone-900">{t.beranda.trenKosongJudul}</p>
            <p className="text-xs sm:text-sm text-stone-600 leading-relaxed">{t.beranda.trenKosongDesc}</p>
          </div>
          <button
            type="button"
            disabled={!cvTersedia}
            onClick={onKeSimulasi}
            className="w-full py-2.5 px-3 rounded-xl border border-[#D6D3D1] bg-white hover:border-orange-700 text-stone-900 font-bold text-xs sm:text-sm min-h-[44px] sm:min-h-[42px] inline-flex items-center justify-center gap-1.5 transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <span>{t.beranda.mulaiLatihanPertama}</span>
            <ArrowRight className="w-3.5 h-3.5 shrink-0" />
          </button>
        </div>
      ) : (
        /* Grid Stack Equal-Height: kedua tab berbagi tinggi intrinsik yang sama (0px layout shift saat ganti tab) */
        <div className="flex-1 grid grid-cols-1">
          {/* PANEL 1: TREND & 4 PILAR */}
          <div
            aria-hidden={subTab !== 'tren'}
            className={`col-start-1 row-start-1 flex flex-col justify-between gap-3 ${
              subTab === 'tren' ? 'visible opacity-100' : 'invisible opacity-0 pointer-events-none select-none'
            }`}
          >
            <GrafikTrenWawancara
              sesiKronologis={limaTerakhirKronologis}
              ariaLabel={t.beranda.panelWawancaraJudul}
            />

            <div className="grid grid-cols-2 gap-x-4 gap-y-2.5 pt-2 border-t border-stone-100">
              {[
                { label: t.beranda.pilarCar, val: rataPilar('skor_car') },
                { label: t.beranda.pilarVokal, val: rataPilar('skor_komunikasi') },
                { label: t.beranda.pilarTeknis, val: rataPilar('skor_teknis') },
                { label: labelPilarKeempat(), val: rataPilar('skor_bahasa_tubuh') },
              ].map((pilar) => (
                <div key={pilar.label} className="min-w-0">
                  <div className="flex justify-between text-xs sm:text-sm mb-1 gap-2">
                    <span className="text-stone-600 leading-snug">{pilar.label}</span>
                    <span className="font-mono font-bold text-stone-900 tabular-nums shrink-0">
                      {pilar.val}%
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-stone-100 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-orange-700"
                      style={{ width: `${Math.min(100, pilar.val)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* PANEL 2: RIWAYAT LENGKAP (3 SESI TERBARU + RINCIAN PILAR & TANGGAL) */}
          <div
            aria-hidden={subTab !== 'riwayat'}
            className={`col-start-1 row-start-1 flex flex-col justify-between gap-2 ${
              subTab === 'riwayat' ? 'visible opacity-100' : 'invisible opacity-0 pointer-events-none select-none'
            }`}
          >
            <div className="divide-y divide-stone-100">
              {tigaTerakhir.map((s) => (
                <div key={s.id} className="py-2.5 first:pt-0 last:pb-0 space-y-1">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs sm:text-sm font-bold text-stone-900 leading-snug">
                        {s.target_role || '-'}
                      </p>
                      <p className="text-xs text-stone-500 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 mt-0.5">
                        <span>{labelMode(s.mode_simulasi)}</span>
                        {s.durasi_formatted && (
                          <>
                            <span>·</span>
                            <span className="inline-flex items-center gap-0.5">
                              <Clock className="w-3 h-3 shrink-0" />
                              {s.durasi_formatted}
                            </span>
                          </>
                        )}
                        {s.tanggal && (
                          <>
                            <span>·</span>
                            <span>{s.tanggal}</span>
                          </>
                        )}
                      </p>
                    </div>
                    <div className="flex items-baseline gap-2.5 shrink-0">
                      <p className={`text-sm sm:text-base font-extrabold font-mono tabular-nums ${warnaSkor(s.skor_keseluruhan)}`}>
                        {s.skor_keseluruhan}
                        <span className="text-xs font-normal text-stone-500">/100</span>
                      </p>
                      <button
                        type="button"
                        tabIndex={subTab === 'riwayat' ? 0 : -1}
                        onClick={onKeSimulasi}
                        className="text-xs sm:text-sm font-bold text-orange-700 hover:underline cursor-pointer"
                      >
                        {t.beranda.bukaLaporan}
                      </button>
                    </div>
                  </div>

                  {/* Ringkasan 4 pilar per sesi (spilled detail ringkas, bebas kotak warna) */}
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-stone-500 font-mono">
                    <span>CAR {s.skor_car ?? 0}%</span>
                    <span>·</span>
                    <span>{isEn ? 'Comm' : 'Kom'} {s.skor_komunikasi ?? 0}%</span>
                    <span>·</span>
                    <span>{isEn ? 'Tech' : 'Teknis'} {s.skor_teknis ?? 0}%</span>
                    <span>·</span>
                    <span>
                      {labelPilarKeempatDariMode(s.mode_simulasi)} {s.skor_bahasa_tubuh ?? 0}%
                    </span>
                  </div>

                  {tigaTerakhir.length === 1 && s.kutipan_bina && (
                    <p className="text-xs text-stone-600 leading-relaxed pt-1">
                      {s.kutipan_bina}
                    </p>
                  )}
                </div>
              ))}
            </div>

            <div className="pt-2 border-t border-stone-100 flex items-center justify-between gap-2 text-xs sm:text-sm">
              <span className="text-stone-500">
                {sesiTercatat.length} {isEn ? 'recorded sessions' : 'sesi tercatat'}
              </span>
              <button
                type="button"
                tabIndex={subTab === 'riwayat' ? 0 : -1}
                onClick={onKeSimulasi}
                className="inline-flex items-center gap-1 font-bold text-orange-700 hover:underline cursor-pointer"
              >
                <span>{t.beranda.lihatSemuaHistori}</span>
                <ArrowRight className="w-3.5 h-3.5 shrink-0" />
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
