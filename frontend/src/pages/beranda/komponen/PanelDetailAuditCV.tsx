// Komponen PanelDetailAuditCV: Panel 3 tab inline (Ulasan Rekruter, 5 Kriteria Atomik Bina, Catatan HR) yang mengembang langsung di dalam kartu Audit CV saat diklik.
import React, { useState } from 'react';
import {
  CheckCircle2,
  AlertCircle,
  Zap,
  BookOpen,
  Copy,
  Check,
  Tag,
  Target,
  ArrowRight,
} from 'lucide-react';
import { Tombol } from '../../../components/ui/Tombol';
import { useBahasa } from '../../../i18n';

interface PanelDetailAuditCVProps {
  terbuka: boolean;
  rekomendasiAi: any;
  onMulaiSimulasi: () => void;
  onSalinTeks: (teks: string) => void;
}

export const PanelDetailAuditCV: React.FC<PanelDetailAuditCVProps> = ({
  terbuka,
  rekomendasiAi,
  onMulaiSimulasi,
  onSalinTeks,
}) => {
  const { t, bahasa } = useBahasa();
  const [activeTab, setActiveTab] = useState<'ulasan' | 'jev' | 'hr'>('ulasan');
  const [kataKunciTersalin, setKataKunciTersalin] = useState<string | null>(null);

  if (!terbuka || !rekomendasiAi) return null;

  const dataAktif =
    rekomendasiAi?.dwibahasa?.[bahasa]
      ? { ...rekomendasiAi, ...rekomendasiAi.dwibahasa[bahasa] }
      : rekomendasiAi;

  const daftarKelebihan: string[] = Array.isArray(dataAktif?.poin_positif)
    ? dataAktif.poin_positif
    : [];
  const daftarPerbaikan: string[] = Array.isArray(dataAktif?.poin_perbaikan)
    ? dataAktif.poin_perbaikan
    : [];

  const jevItems = [
    { key: 'skimmability', label: t.beranda.radarKriteria.skimmability, data: dataAktif?.kriteria_jev?.skimmability },
    { key: 'formula_xyz', label: t.beranda.radarKriteria.formulaXYZ, data: dataAktif?.kriteria_jev?.formula_xyz },
    { key: 'anti_slop', label: t.beranda.radarKriteria.antiSlop, data: dataAktif?.kriteria_jev?.anti_slop },
    { key: 'relevansi_role', label: t.beranda.radarKriteria.relevansiRole, data: dataAktif?.kriteria_jev?.relevansi_role },
    { key: 'validasi_interview', label: t.beranda.radarKriteria.validasiInterview, data: dataAktif?.kriteria_jev?.validasi_interview },
  ];

  const handleSalinKw = (kw: string) => {
    onSalinTeks(kw);
    setKataKunciTersalin(kw);
    setTimeout(() => setKataKunciTersalin(null), 2000);
  };

  return (
    <div className="pt-3 border-t border-stone-200 space-y-4 animate-fadeIn">
      {/* Tab Bar Inline */}
      <div role="tablist" className="border-b border-stone-200 flex items-center gap-6 overflow-x-auto no-scrollbar">
        {[
          { id: 'ulasan' as const, label: t.beranda.auditTabDual.tabRingkasan, icon: CheckCircle2 },
          { id: 'jev' as const, label: t.beranda.auditTabDual.tabDetailJev, icon: Zap },
          { id: 'hr' as const, label: t.beranda.auditTabDual.tabTipsPraktisi, icon: BookOpen },
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-1.5 pb-2.5 text-sm whitespace-nowrap transition-colors min-h-[44px] cursor-pointer border-b-2 ${
                isActive
                  ? 'font-bold text-orange-800 border-orange-700'
                  : 'font-semibold text-stone-600 hover:text-stone-900 border-transparent'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Konten Tab Aktif */}
      <div className="space-y-4">
        {activeTab === 'ulasan' && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="rounded-xl bg-white border border-stone-200 p-4 space-y-2.5">
                <h3 className="text-sm sm:text-base font-bold text-emerald-800 flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                  <span>{t.beranda.poinKelebihan}</span>
                </h3>
                <ul className="space-y-1.5 text-xs sm:text-sm text-stone-700 list-disc pl-4 leading-relaxed">
                  {daftarKelebihan.map((point, idx) => (
                    <li key={idx}>{point}</li>
                  ))}
                </ul>
              </div>

              <div className="rounded-xl bg-white border border-stone-200 p-4 space-y-2.5">
                <h3 className="text-sm sm:text-base font-bold text-orange-800 flex items-center gap-1.5">
                  <AlertCircle className="w-4 h-4 text-orange-700 shrink-0" />
                  <span>{t.beranda.areaPerbaikanLabel}</span>
                </h3>
                {daftarPerbaikan.length > 0 ? (
                  <ul className="space-y-1.5 text-xs sm:text-sm text-stone-700 list-disc pl-4 leading-relaxed">
                    {daftarPerbaikan.map((point, idx) => (
                      <li key={idx}>{point}</li>
                    ))}
                  </ul>
                ) : (
                  <div className="flex items-start gap-2 text-emerald-800 text-xs sm:text-sm">
                    <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-700 mt-0.5" />
                    <span>{t.beranda.statusOptimal}</span>
                  </div>
                )}
              </div>
            </div>

            {rekomendasiAi?.analisis_kata_kunci && (
              <div className="rounded-xl bg-white border border-stone-200 p-4 space-y-3">
                <h3 className="text-sm font-bold text-stone-900 flex items-center gap-1.5">
                  <Tag className="w-4 h-4 text-orange-700 shrink-0" />
                  <span>{t.beranda.analisisKataKunciJudul}</span>
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <span className="text-xs sm:text-sm text-stone-600 font-semibold block mb-1.5">
                      {t.beranda.kataKunciTerdeteksiLabel}
                    </span>
                    <div className="flex flex-wrap gap-2">
                      {(rekomendasiAi.analisis_kata_kunci?.terdeteksi || []).map((kw: string, idx: number) => (
                        <span key={idx} className="text-emerald-800 text-xs sm:text-sm font-medium inline-flex items-center gap-1">
                          <Check className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                          <span>{kw}</span>
                        </span>
                      ))}
                    </div>
                  </div>
                  <div>
                    <span className="text-xs sm:text-sm text-stone-600 font-semibold block mb-1.5">
                      {t.beranda.kataKunciHilangLabel}
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {(rekomendasiAi.analisis_kata_kunci?.hilang || []).map((kw: string, idx: number) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => handleSalinKw(kw)}
                          className="px-2.5 py-1 rounded-lg bg-white hover:border-orange-700 border border-dashed border-stone-300 text-stone-800 text-xs sm:text-sm font-medium inline-flex items-center gap-1 cursor-pointer"
                        >
                          {kataKunciTersalin === kw ? (
                            <>
                              <Check className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                              <span className="text-emerald-800 font-bold">{t.beranda.tersalinKataKunci}</span>
                            </>
                          ) : (
                            <>
                              <span>+ {kw}</span>
                              <Copy className="w-3.5 h-3.5 text-stone-400 shrink-0" />
                            </>
                          )}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {activeTab === 'jev' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {jevItems.map((item) => (
              <div
                key={item.key}
                className="rounded-xl bg-white border border-stone-200 p-4 flex flex-col justify-between gap-2.5"
              >
                <div className="space-y-1">
                  <span className="text-sm font-bold text-stone-900 leading-snug block">
                    {item.label}
                  </span>
                  {item.data?.keterangan && (
                    <p className="text-xs sm:text-sm text-stone-600 leading-relaxed">{item.data.keterangan}</p>
                  )}
                </div>
                <div className="flex items-center justify-between pt-2 border-t border-stone-100">
                  <span className="text-base font-mono font-extrabold text-orange-700 tabular-nums">
                    {item.data?.skor ?? 85}%
                  </span>
                  <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                </div>
              </div>
            ))}
          </div>
        )}

        {activeTab === 'hr' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {[
              { label: t.beranda.tipsVinaLabel, note: dataAktif?.audit_persona?.vina_muliana?.catatan },
              { label: t.beranda.tipsEzaLabel, note: dataAktif?.audit_persona?.eza_hazami?.catatan },
              { label: t.beranda.tipsYovaRidhaLabel, note: dataAktif?.audit_persona?.yova_ridha?.catatan },
              { label: t.beranda.tipsApriLabel, note: dataAktif?.audit_persona?.apri_rokhyadi?.catatan },
            ].map((hr) => (
              <div key={hr.label} className="rounded-xl bg-white border border-stone-200 p-4 space-y-1.5">
                <p className="text-sm font-bold text-orange-800">{hr.label}</p>
                <p className="text-xs sm:text-sm text-stone-700 leading-relaxed">{hr.note || '-'}</p>
              </div>
            ))}
          </div>
        )}

        {dataAktif?.pertanyaan_jebakan && (
          <div className="pt-3 border-t border-stone-200 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <div className="space-y-1">
              <span className="text-sm font-bold text-orange-800 flex items-center gap-1.5">
                <Target className="w-4 h-4 text-orange-700 shrink-0" />
                <span>{t.beranda.prediksiPertanyaanJudul}</span>
              </span>
              <p className="text-xs sm:text-sm text-stone-700 italic leading-relaxed">
                &ldquo;{dataAktif.pertanyaan_jebakan}&rdquo;
              </p>
            </div>
            <Tombol
              varian="primer"
              ukuran="sm"
              onClick={onMulaiSimulasi}
              className="bg-orange-700 hover:bg-orange-800 text-white font-bold text-xs sm:text-sm shrink-0 min-h-[42px]"
            >
              <span>{t.beranda.tombolLatihDiSimulasi}</span>
              <ArrowRight className="w-4 h-4 ml-1" />
            </Tombol>
          </div>
        )}
      </div>
    </div>
  );
};
