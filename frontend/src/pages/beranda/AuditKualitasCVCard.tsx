// Komponen Baris 3 Beranda: Expandable Audit Kualitas CV ATS (Metode Jev & 4 Praktisi HR)
// Mendukung State 1 (CV Siap, Belum Diaudit) dan State 2 (Sudah Diaudit dengan 2 Radial Gauge & 3 Tab Detail)
// Bebas kotak teks berwarna pastel (Zero Colored Text Box) dan bebas karakter em-dash.

import React, { useState } from 'react';
import {
  CheckCircle2,
  AlertCircle,
  ChevronDown,
  ChevronUp,
  Zap,
  BookOpen,
  UserCheck,
  RefreshCw,
  ArrowRight,
  Copy,
  Check,
  Tag,
  Target,
} from 'lucide-react';
import { Tombol } from '../../components/ui/Tombol';
import { useBahasa } from '../../i18n';

interface RadialGaugeProps {
  score: number;
  label: string;
}

const RadialGauge: React.FC<RadialGaugeProps> = ({ score, label }) => {
  const radius = 26;
  const circumference = 2 * Math.PI * radius;
  const safeScore = Math.max(0, Math.min(100, score));
  const offset = circumference - (safeScore / 100) * circumference;
  const strokeColor = safeScore >= 85 ? '#16A34A' : safeScore >= 65 ? '#D97706' : '#DC2626';

  return (
    <div className="flex items-center gap-3">
      <div className="relative w-14 h-14 sm:w-16 sm:h-16 shrink-0">
        <svg className="w-full h-full -rotate-90" viewBox="0 0 64 64">
          <circle cx="32" cy="32" r={radius} fill="none" stroke="#E7E5E4" strokeWidth="6" />
          <circle
            cx="32"
            cy="32"
            r={radius}
            fill="none"
            stroke={strokeColor}
            strokeWidth="6"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={offset}
          />
        </svg>
        <span className="absolute inset-0 flex items-center justify-center text-sm font-extrabold font-mono text-stone-900">
          {safeScore}
        </span>
      </div>
      <div>
        <p className="text-xs font-bold text-stone-900 leading-tight">{label}</p>
        <p className="text-xs font-mono font-medium text-stone-500 mt-0.5">{safeScore}/100</p>
      </div>
    </div>
  );
};

interface AuditKualitasCVCardProps {
  dataCvPengguna: any;
  skorAts: number | null;
  rekomendasiAi: any;
  sedangAnalisis: boolean;
  onJalankanAnalisis: () => void;
  onMulaiSimulasi: () => void;
  onSalinTeks: (teks: string) => void;
}

export const AuditKualitasCVCard: React.FC<AuditKualitasCVCardProps> = ({
  dataCvPengguna,
  skorAts,
  rekomendasiAi,
  sedangAnalisis,
  onJalankanAnalisis,
  onMulaiSimulasi,
  onSalinTeks,
}) => {
  const { t } = useBahasa();
  const [isAuditExpanded, setIsAuditExpanded] = useState(false);
  const [activeAuditTab, setActiveAuditTab] = useState<'ulasan' | 'jev' | 'hr'>('ulasan');
  const [konfirmasiAnalisisTerbuka, setKonfirmasiAnalisisTerbuka] = useState(false);
  const [kataKunciTersalin, setKataKunciTersalin] = useState<string | null>(null);

  const handleSalinKw = (kw: string) => {
    onSalinTeks(kw);
    setKataKunciTersalin(kw);
    setTimeout(() => setKataKunciTersalin(null), 2000);
  };

  // State 1: CV Lengkap, Belum Diaudit
  if (!rekomendasiAi || skorAts === null) {
    return (
      <section className="lg:col-span-12 rounded-2xl lg:rounded-3xl bg-[#F4EFEA] border border-[#E5DDD5] p-5 lg:p-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <UserCheck className="w-6 h-6 text-[#DC501B] shrink-0 mt-0.5" />
            <div className="space-y-1">
              <div className="flex items-center gap-2.5 flex-wrap">
                <h2 className="text-base lg:text-lg font-bold text-stone-900 tracking-tight">
                  {t.beranda.analisisCardJudul}
                </h2>
                <span className="text-xs font-mono font-bold text-orange-800">
                  {t.beranda.analisisBiayaBadge}
                </span>
              </div>
              <p className="text-xs lg:text-sm text-stone-600 leading-relaxed max-w-2xl">
                {dataCvPengguna ? t.beranda.statusBelumDianalisis : t.beranda.analisisCardDesc}
              </p>
            </div>
          </div>

          <Tombol
            varian="primer"
            ukuran="md"
            disabled={!dataCvPengguna || sedangAnalisis}
            sedangMemuat={sedangAnalisis}
            onClick={onJalankanAnalisis}
            className="bg-[#DC501B] hover:bg-[#C24112] text-white font-bold text-xs min-h-[44px] px-5 rounded-xl shrink-0"
          >
            <span>{sedangAnalisis ? t.beranda.analisisSedangMemproses : t.beranda.analisisUlangTombol}</span>
            <ArrowRight className="w-4 h-4 ml-1.5" />
          </Tombol>
        </div>
      </section>
    );
  }

  const skorHuman = rekomendasiAi?.skor_human ?? skorAts;
  const daftarKelebihan: string[] = Array.isArray(rekomendasiAi?.poin_positif) ? rekomendasiAi.poin_positif : [];
  const daftarPerbaikan: string[] = Array.isArray(rekomendasiAi?.poin_perbaikan) ? rekomendasiAi.poin_perbaikan : [];

  const jevItems = [
    { key: 'skimmability', label: t.beranda.radarKriteria.skimmability, data: rekomendasiAi?.kriteria_jev?.skimmability },
    { key: 'formula_xyz', label: t.beranda.radarKriteria.formulaXYZ, data: rekomendasiAi?.kriteria_jev?.formula_xyz },
    { key: 'anti_slop', label: t.beranda.radarKriteria.antiSlop, data: rekomendasiAi?.kriteria_jev?.anti_slop },
    { key: 'relevansi_role', label: t.beranda.radarKriteria.relevansiRole, data: rekomendasiAi?.kriteria_jev?.relevansi_role },
    { key: 'validasi_interview', label: t.beranda.radarKriteria.validasiInterview, data: rekomendasiAi?.kriteria_jev?.validasi_interview },
  ];

  // State 2: Sudah Diaudit (Ringkas + Expandable 3 Tab)
  return (
    <section className="lg:col-span-12 rounded-2xl lg:rounded-3xl bg-[#F4EFEA] border border-[#E5DDD5] p-5 lg:p-6 transition-all">
      {/* Header Ringkas */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2.5 flex-wrap">
            <UserCheck className="w-5 h-5 text-[#DC501B] shrink-0" />
            <h2 className="text-base lg:text-lg font-bold text-stone-900">
              {t.beranda.analisisCardJudul}
            </h2>
            <span className="text-xs font-mono font-bold text-orange-800">
              {t.beranda.analisisBiayaBadge}
            </span>
          </div>
          <p className="text-xs lg:text-sm text-stone-600 max-w-xl leading-relaxed">
            {rekomendasiAi?.ringkasan_status || t.beranda.analisisCardDesc}
          </p>
        </div>

        {/* 2 Radial Gauge + Tombol Aksi (Tinggi sejajar) */}
        <div className="flex flex-col sm:flex-row sm:items-stretch justify-between lg:justify-end gap-3">
          <div className="flex items-center justify-around sm:justify-start gap-5 px-4 py-2 rounded-2xl border border-[#E5DDD5] bg-white sm:h-[60px]">
            <RadialGauge score={skorAts} label={t.beranda.skorAtsLabel} />
            <div className="w-px h-9 bg-[#E5DDD5]" />
            <RadialGauge score={skorHuman} label={t.beranda.skorHumanAppealLabel} />
          </div>

          <div className="flex items-center gap-2 sm:h-[60px]">
            <button
              type="button"
              disabled={sedangAnalisis}
              onClick={() => setKonfirmasiAnalisisTerbuka(true)}
              title={t.beranda.analisisUlangTombol}
              className="flex-1 sm:flex-none h-[44px] sm:h-full inline-flex items-center justify-center gap-1.5 px-4 rounded-2xl bg-white border border-[#DDD4CA] hover:border-stone-400 text-stone-800 text-xs font-bold transition cursor-pointer disabled:opacity-40"
            >
              <RefreshCw className={`w-3.5 h-3.5 shrink-0 ${sedangAnalisis ? 'animate-spin' : ''}`} />
              <span>{sedangAnalisis ? t.beranda.analisisSedangMemproses : 'Analisis Ulang'}</span>
            </button>
            <button
              type="button"
              onClick={() => setIsAuditExpanded(!isAuditExpanded)}
              aria-label={isAuditExpanded ? 'Tutup Detail Audit' : 'Lihat Detail Audit'}
              title={isAuditExpanded ? 'Tutup Detail Audit' : 'Lihat Detail Audit'}
              className="h-[44px] sm:h-full px-2.5 text-stone-600 hover:text-stone-900 transition flex items-center justify-center cursor-pointer shrink-0"
            >
              {isAuditExpanded ? <ChevronUp className="w-5 h-5" /> : <ChevronDown className="w-5 h-5" />}
            </button>
          </div>
        </div>
      </div>

      {/* Modal Konfirmasi Analisis Ulang (Ya / Tidak) */}
      {konfirmasiAnalisisTerbuka && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setKonfirmasiAnalisisTerbuka(false)}
        >
          <div
            className="bg-white rounded-2xl border border-stone-200 max-w-sm w-full p-5 sm:p-6 shadow-xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-[#DC501B] shrink-0 mt-0.5" />
              <div className="space-y-1">
                <h3 className="text-base font-bold text-stone-900">
                  Analisis Ulang CV ATS?
                </h3>
                <p className="text-xs sm:text-sm text-stone-600 leading-relaxed">
                  Proses ini akan mengevaluasi ulang CV Anda dan memotong <strong>10 Token</strong> dari saldo Anda.
                </p>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setKonfirmasiAnalisisTerbuka(false)}
                className="px-4 py-2 rounded-xl border border-stone-300 bg-white hover:bg-stone-50 text-stone-700 text-xs font-bold min-h-[40px] cursor-pointer transition"
              >
                Tidak
              </button>
              <button
                type="button"
                onClick={() => {
                  setKonfirmasiAnalisisTerbuka(false);
                  onJalankanAnalisis();
                }}
                className="px-4 py-2 rounded-xl bg-[#DC501B] hover:bg-[#C24112] text-white text-xs font-bold min-h-[40px] cursor-pointer transition"
              >
                Ya, Analisis Ulang
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Konten Detail (Expandable 3 Tab) */}
      {isAuditExpanded && (
        <div className="mt-6 pt-5 border-t border-[#E5DDD5] space-y-5">
          {/* Tab Navigasi Audit */}
          <div className="flex items-center gap-6 border-b border-stone-200 overflow-x-auto no-scrollbar">
            {[
              { id: 'ulasan' as const, label: t.beranda.auditTabDual.tabRingkasan, icon: CheckCircle2 },
              { id: 'jev' as const, label: t.beranda.auditTabDual.tabDetailJev, icon: Zap },
              { id: 'hr' as const, label: t.beranda.auditTabDual.tabTipsPraktisi, icon: BookOpen },
            ].map((tab) => {
              const Icon = tab.icon;
              const isActive = activeAuditTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveAuditTab(tab.id)}
                  className={`flex items-center gap-1.5 pb-3 text-xs sm:text-sm whitespace-nowrap transition-colors min-h-[44px] cursor-pointer border-b-2 ${
                    isActive
                      ? 'font-bold text-orange-800 border-[#DC501B]'
                      : 'font-semibold text-stone-600 hover:text-stone-900 border-transparent'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          {/* Tab 1: Ulasan Rekruter & Gap Kata Kunci */}
          {activeAuditTab === 'ulasan' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="rounded-2xl bg-white border border-stone-200 p-4 space-y-3">
                  <h3 className="text-xs sm:text-sm font-bold text-emerald-800 flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                    <span>{t.beranda.poinKelebihan}</span>
                  </h3>
                  <ul className="space-y-2 text-xs sm:text-sm text-stone-700 list-disc pl-4 leading-relaxed">
                    {daftarKelebihan.map((point, idx) => (
                      <li key={idx}>{point}</li>
                    ))}
                  </ul>
                </div>

                <div className="rounded-2xl bg-white border border-stone-200 p-4 space-y-3">
                  <h3 className="text-xs sm:text-sm font-bold text-orange-800 flex items-center gap-1.5">
                    <AlertCircle className="w-4 h-4 text-orange-700 shrink-0" />
                    <span>{t.beranda.areaPerbaikanLabel}</span>
                  </h3>
                  {daftarPerbaikan.length > 0 ? (
                    <ul className="space-y-2 text-xs sm:text-sm text-stone-700 list-disc pl-4 leading-relaxed">
                      {daftarPerbaikan.map((point, idx) => (
                        <li key={idx}>{point}</li>
                      ))}
                    </ul>
                  ) : (
                    <div className="flex items-start gap-2.5 text-emerald-800 text-xs sm:text-sm">
                      <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-700 mt-0.5" />
                      <span>
                        Tidak ada revisi mendesak: struktur CV Anda sudah optimal untuk sistem ATS maupun rekruter.
                      </span>
                    </div>
                  )}
                </div>
              </div>

              {/* Analisis Gap Kata Kunci */}
              {rekomendasiAi?.analisis_kata_kunci && (
                <div className="rounded-2xl bg-white border border-stone-200 p-4 space-y-3">
                  <h3 className="text-xs font-bold text-stone-900 flex items-center gap-1.5">
                    <Tag className="w-3.5 h-3.5 text-orange-700" />
                    <span>{t.beranda.analisisKataKunciJudul}</span>
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <span className="text-xs text-stone-600 font-semibold block mb-1.5">
                        {t.beranda.kataKunciTerdeteksiLabel}
                      </span>
                      <div className="flex flex-wrap gap-2">
                        {(rekomendasiAi.analisis_kata_kunci?.terdeteksi || []).map((kw: string, idx: number) => (
                          <span key={idx} className="text-emerald-800 text-xs font-medium inline-flex items-center gap-1">
                            <Check className="w-3.5 h-3.5 text-emerald-700" />
                            <span>{kw}</span>
                          </span>
                        ))}
                      </div>
                    </div>
                    <div>
                      <span className="text-xs text-stone-600 font-semibold block mb-1.5">
                        {t.beranda.kataKunciHilangLabel}
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {(rekomendasiAi.analisis_kata_kunci?.hilang || []).map((kw: string, idx: number) => (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => handleSalinKw(kw)}
                            className="px-2.5 py-1 rounded-lg bg-white hover:border-orange-700 border border-dashed border-stone-300 text-stone-800 text-xs font-medium inline-flex items-center gap-1 cursor-pointer"
                          >
                            {kataKunciTersalin === kw ? (
                              <>
                                <Check className="w-3 h-3 text-emerald-700" />
                                <span className="text-emerald-800 font-bold">{t.beranda.tersalinKataKunci}</span>
                              </>
                            ) : (
                              <>
                                <span>+ {kw}</span>
                                <Copy className="w-3 h-3 text-stone-400" />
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

          {/* Tab 2: 5 Kriteria Atomik (Jev) */}
          {activeAuditTab === 'jev' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              {jevItems.map((item) => {
                const skorItem = item.data?.skor ?? 85;
                return (
                  <div
                    key={item.key}
                    className="rounded-2xl bg-white border border-stone-200 p-3.5 flex flex-col justify-between gap-2"
                  >
                    <div className="space-y-1">
                      <span className="text-xs font-semibold text-stone-900 leading-snug block">
                        {item.label}
                      </span>
                      {item.data?.keterangan && (
                        <p className="text-xs text-stone-600 leading-relaxed">{item.data.keterangan}</p>
                      )}
                    </div>
                    <div className="flex items-center justify-between pt-2 border-t border-stone-100">
                      <span className="text-sm font-mono font-extrabold text-[#DC501B]">{skorItem}%</span>
                      <CheckCircle2 className="w-4 h-4 text-emerald-700" />
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Tab 3: Catatan 4 Praktisi HR */}
          {activeAuditTab === 'hr' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {[
                { label: t.beranda.tipsVinaLabel, note: rekomendasiAi?.audit_persona?.vina_muliana?.catatan },
                { label: t.beranda.tipsEzaLabel, note: rekomendasiAi?.audit_persona?.eza_hazami?.catatan },
                { label: t.beranda.tipsYovaRidhaLabel, note: rekomendasiAi?.audit_persona?.yova_ridha?.catatan },
                { label: t.beranda.tipsApriLabel, note: rekomendasiAi?.audit_persona?.apri_rokhyadi?.catatan },
              ].map((hr) => (
                <div key={hr.label} className="rounded-2xl bg-white border border-stone-200 p-4 space-y-1.5">
                  <p className="text-xs font-bold text-orange-800">{hr.label}</p>
                  <p className="text-xs sm:text-sm text-stone-700 leading-relaxed">{hr.note || '-'}</p>
                </div>
              ))}
            </div>
          )}

          {/* Prediksi Pertanyaan Jebakan */}
          {rekomendasiAi?.pertanyaan_jebakan && (
            <div className="pt-3 border-t border-stone-200 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
              <div className="space-y-1">
                <span className="text-xs font-bold text-orange-800 flex items-center gap-1.5">
                  <Target className="w-3.5 h-3.5 text-orange-700 shrink-0" />
                  <span>{t.beranda.prediksiPertanyaanJudul}</span>
                </span>
                <p className="text-xs text-stone-700 italic leading-relaxed">
                  "{rekomendasiAi.pertanyaan_jebakan}"
                </p>
              </div>
              <Tombol
                varian="primer"
                ukuran="sm"
                onClick={onMulaiSimulasi}
                className="bg-[#DC501B] hover:bg-[#C24112] text-white font-bold text-xs shrink-0 min-h-[40px]"
              >
                <span>{t.beranda.tombolLatihDiSimulasi}</span>
                <ArrowRight className="w-3.5 h-3.5 ml-1" />
              </Tombol>
            </div>
          )}
        </div>
      )}
    </section>
  );
};
