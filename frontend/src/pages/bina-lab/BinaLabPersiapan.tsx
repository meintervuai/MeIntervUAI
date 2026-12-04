import React from 'react';
import {
  Video,
  FolderOpen,
  Trash2,
  RefreshCw,
  FileText,
  Sliders,
  Volume2,
} from 'lucide-react';
import { useBahasa } from '../../i18n';
import { BinaLabLatihan, GoldenExampleItem } from './BinaLabLatihan';

export interface LogFolderItem {
  nama_file: string;
  id: string;
  tanggal: string;
  target_role: string;
  mode_simulasi: string;
  skor_keseluruhan: number;
  jumlah_pesan: number;
  instruksi_tambahan?: string;
}

export const PRESET_CV_DUMMY: Record<string, { label: string; roleDefault: string; data: Record<string, any> }> = {
  finance: {
    label: 'Senior Accounting & Finance (SAP S/4HANA)',
    roleDefault: 'Senior Accounting & Financial Controller',
    data: {
      data_kontak: { nama_lengkap: 'Raka Pratama', domisili: 'Jakarta Selatan' },
      ringkasan_eksekutif: 'Akuntan senior dengan pengalaman 5 tahun mengelola monthly closing dan rekonsiliasi fiskal.',
      pengalaman_kerja: [
        {
          posisi: 'Senior Accounting Specialist',
          perusahaan: 'PT Nusantara Logistik Tbk',
          durasi: '2022 - Sekarang',
          deskripsi: 'Mempercepat proses monthly closing dari 10 hari menjadi 5 hari kerja melalui otomasi SAP.',
        },
      ],
      keahlian: ['SAP S/4HANA', 'PSAK', 'Rekonsiliasi Fiskal', 'Audit Internal'],
    },
  },
  backend: {
    label: 'Backend Engineer (FastAPI & PostgreSQL)',
    roleDefault: 'Backend Software Engineer',
    data: {
      data_kontak: { nama_lengkap: 'Dimas Nugroho', domisili: 'Bandung' },
      ringkasan_eksekutif: 'Backend Engineer fokus pada arsitektur API berlatensi rendah dan skalabilitas database.',
      pengalaman_kerja: [
        {
          posisi: 'Backend Developer',
          perusahaan: 'PT Karya Digital Indonesia',
          durasi: '2023 - Sekarang',
          deskripsi: 'Mengoptimalkan query PostgreSQL sehingga menurunkan latensi endpoint checkout sebesar 42%.',
        },
      ],
      keahlian: ['Python', 'FastAPI', 'PostgreSQL', 'Redis', 'Docker'],
    },
  },
  freshgrad: {
    label: 'Fresh Graduate (Manajemen / Organisasi)',
    roleDefault: 'Management Trainee',
    data: {
      data_kontak: { nama_lengkap: 'Salsa Amanda', domisili: 'Yogyakarta' },
      ringkasan_eksekutif: 'Lulusan baru Manajemen dengan pengalaman memimpin proyek kemahasiswaan dan magang operasional.',
      riwayat_edukasi: [
        { institusi: 'Universitas Gadjah Mada', gelar: 'S1', jurusan: 'Manajemen', tahun_selesai: '2025', ipk: '3.78' },
      ],
      pengalaman_kerja: [
        {
          posisi: 'Operations Intern',
          perusahaan: 'PT Retail Sejahtera',
          durasi: '2024',
          deskripsi: 'Membantu audit stok gudang mingguan dan mengurangi selisih pencatatan sebesar 15%.',
        },
      ],
      keahlian: ['Microsoft Excel', 'Analisis Operasional', 'Manajemen Proyek'],
    },
  },
  kosong: {
    label: 'Kosong (Tanpa Konteks CV)',
    roleDefault: 'Product Manager',
    data: {},
  },
};

interface PropsBinaLabPersiapan {
  tabAktif: 'pengujian' | 'logs' | 'latihan';
  setTabAktif: (t: 'pengujian' | 'logs' | 'latihan') => void;
  targetRole: string;
  setTargetRole: (v: string) => void;
  presetCvKey: string;
  onPilihPresetCv: (k: string) => void;
  instruksiTambahan: string;
  setInstruksiTambahan: (v: string) => void;
  ttsAktif: boolean;
  setTtsAktif: (v: boolean) => void;
  sedangMemulai: boolean;
  onMulaiTesVideo: () => void;
  daftarLog: LogFolderItem[];
  sedangMemuatLog: boolean;
  onMuatUlangLog: () => void;
  onBukaLog: (namaFile: string) => void;
  onHapusLog: (namaFile: string) => void;
  daftarGolden: GoldenExampleItem[];
  sedangMemuatGolden: boolean;
  onSimpanGolden: (data: {
    target_role: string;
    kategori: string;
    pertanyaan_bina: string;
    input_kandidat: string;
    respon_salah_bina: string;
    respon_ideal_bina: string;
  }) => Promise<boolean>;
  onHapusGolden: (id: string) => void;
}

export const BinaLabPersiapan: React.FC<PropsBinaLabPersiapan> = ({
  tabAktif,
  setTabAktif,
  targetRole,
  setTargetRole,
  presetCvKey,
  onPilihPresetCv,
  instruksiTambahan,
  setInstruksiTambahan,
  ttsAktif,
  setTtsAktif,
  sedangMemulai,
  onMulaiTesVideo,
  daftarLog,
  sedangMemuatLog,
  onMuatUlangLog,
  onBukaLog,
  onHapusLog,
  daftarGolden,
  sedangMemuatGolden,
  onSimpanGolden,
  onHapusGolden,
}) => {
  const { t } = useBahasa();

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-2 p-1 bg-stone-100 rounded-xl w-fit border border-stone-200">
        <button
          type="button"
          onClick={() => setTabAktif('pengujian')}
          className={`px-4 py-2 rounded-lg text-xs font-bold min-h-[44px] cursor-pointer transition-colors ${
            tabAktif === 'pengujian'
              ? 'bg-white text-stone-900 border border-stone-200 shadow-2xs'
              : 'text-stone-600 hover:text-stone-900'
          }`}
        >
          {t.binaLab.tabPengujian}
        </button>
        <button
          type="button"
          onClick={() => setTabAktif('latihan')}
          className={`px-4 py-2 rounded-lg text-xs font-bold min-h-[44px] cursor-pointer transition-colors ${
            tabAktif === 'latihan'
              ? 'bg-white text-stone-900 border border-stone-200 shadow-2xs'
              : 'text-stone-600 hover:text-stone-900'
          }`}
        >
          {t.binaLab.tabBankLatihan} ({daftarGolden.length})
        </button>
        <button
          type="button"
          onClick={() => setTabAktif('logs')}
          className={`px-4 py-2 rounded-lg text-xs font-bold min-h-[44px] cursor-pointer transition-colors ${
            tabAktif === 'logs'
              ? 'bg-white text-stone-900 border border-stone-200 shadow-2xs'
              : 'text-stone-600 hover:text-stone-900'
          }`}
        >
          {t.binaLab.tabLogFolder} ({daftarLog.length})
        </button>
      </div>

      {tabAktif === 'latihan' ? (
        <BinaLabLatihan
          targetRoleDefault={targetRole}
          daftarGolden={daftarGolden}
          sedangMemuat={sedangMemuatGolden}
          onSimpanGolden={onSimpanGolden}
          onHapusGolden={onHapusGolden}
        />
      ) : tabAktif === 'pengujian' ? (
        <div className="bg-white rounded-xl border border-stone-200 p-5 sm:p-6 shadow-xs space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="space-y-2">
              <label className="block text-sm font-semibold text-stone-800">
                {t.binaLab.labelTargetRole}
              </label>
              <input
                type="text"
                value={targetRole}
                onChange={(e) => setTargetRole(e.target.value)}
                placeholder={t.binaLab.placeholderTargetRole}
                className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 bg-white text-base sm:text-sm text-stone-900 focus:outline-none focus:border-orange-500 min-h-[44px]"
              />
            </div>

            <div className="space-y-2">
              <label className="block text-sm font-semibold text-stone-800">
                {t.binaLab.labelPresetCv}
              </label>
              <select
                value={presetCvKey}
                onChange={(e) => onPilihPresetCv(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 bg-white text-base sm:text-sm text-stone-900 focus:outline-none focus:border-orange-500 min-h-[44px]"
              >
                {Object.entries(PRESET_CV_DUMMY).map(([key, item]) => (
                  <option key={key} value={key}>
                    {item.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-2">
            <label className="flex items-center gap-2 text-sm font-semibold text-stone-800">
              <Sliders className="w-4 h-4 text-orange-600" />
              <span>{t.binaLab.labelInstruksiTambahan}</span>
            </label>
            <textarea
              rows={3}
              value={instruksiTambahan}
              onChange={(e) => setInstruksiTambahan(e.target.value)}
              placeholder={t.binaLab.placeholderInstruksiTambahan}
              className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 bg-white text-base sm:text-sm text-stone-900 focus:outline-none focus:border-orange-500"
            />
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2 border-t border-stone-100">
            <label className="inline-flex items-center gap-2.5 cursor-pointer min-h-[44px]">
              <input
                type="checkbox"
                checked={ttsAktif}
                onChange={(e) => setTtsAktif(e.target.checked)}
                className="w-4 h-4 accent-orange-600 rounded"
              />
              <Volume2 className="w-4 h-4 text-stone-600" />
              <span className="text-sm font-medium text-stone-700">
                {t.binaLab.labelAktifkanSuara}
              </span>
            </label>

            <button
              type="button"
              onClick={onMulaiTesVideo}
              disabled={sedangMemulai || !targetRole.trim()}
              className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-orange-600 hover:bg-orange-700 disabled:opacity-50 text-white text-sm font-bold transition-colors min-h-[44px] cursor-pointer"
            >
              <Video className="w-4 h-4" />
              <span>{t.binaLab.tombolMulaiTesVideo}</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="bg-white rounded-xl border border-stone-200 p-5 sm:p-6 shadow-xs space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-stone-100">
            <div>
              <h2 className="text-sm font-bold text-stone-900 flex items-center gap-2">
                <FolderOpen className="w-4 h-4 text-orange-600" />
                <span>{t.binaLab.logFolderJudul}</span>
              </h2>
              <p className="text-xs text-stone-500 mt-0.5">{t.binaLab.logFolderSubjudul}</p>
            </div>
            <button
              type="button"
              onClick={onMuatUlangLog}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl border border-stone-300 bg-white hover:bg-stone-50 text-xs font-bold text-stone-700 min-h-[44px] cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>{t.binaLab.tombolMuatUlangLog}</span>
            </button>
          </div>

          {sedangMemuatLog ? (
            <div className="space-y-3">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-16 rounded-xl bg-stone-200/70 animate-pulse" />
              ))}
            </div>
          ) : daftarLog.length === 0 ? (
            <div className="py-10 text-center text-sm text-stone-500">
              {t.binaLab.logFolderKosong}
            </div>
          ) : (
            <div className="divide-y divide-stone-100">
              {daftarLog.map((item) => (
                <div
                  key={item.nama_file}
                  className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2">
                      <FileText className="w-4 h-4 text-orange-600 shrink-0" />
                      <span className="text-sm font-bold text-stone-900 truncate">
                        {item.target_role}
                      </span>
                      <span className="text-xs font-mono font-bold text-emerald-700">
                        {item.skor_keseluruhan}/100
                      </span>
                    </div>
                    <p className="text-xs text-stone-500 font-mono truncate">
                      {item.nama_file} | {item.tanggal} | {item.jumlah_pesan} msg
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => onBukaLog(item.nama_file)}
                      className="px-3.5 py-2 rounded-xl border border-stone-300 bg-white hover:bg-stone-50 text-xs font-bold text-stone-800 min-h-[44px] cursor-pointer"
                    >
                      {t.binaLab.tombolBukaSkor}
                    </button>
                    <button
                      type="button"
                      onClick={() => onHapusLog(item.nama_file)}
                      className="p-2.5 rounded-xl border border-stone-300 bg-white hover:bg-rose-50 text-rose-700 min-h-[44px] min-w-[44px] flex items-center justify-center cursor-pointer"
                      title={t.binaLab.tombolHapusLog}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
