import React, { useState } from 'react';
import { BookOpen, Plus, Trash2, Download } from 'lucide-react';
import { useBahasa } from '../../i18n';

export interface GoldenExampleItem {
  id: string;
  tanggal: string;
  target_role: string;
  kategori: string;
  pertanyaan_bina: string;
  input_kandidat: string;
  respon_salah_bina: string;
  respon_ideal_bina: string;
  catatan?: string;
}

interface PropsBinaLabLatihan {
  targetRoleDefault: string;
  daftarGolden: GoldenExampleItem[];
  sedangMemuat: boolean;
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

export const BinaLabLatihan: React.FC<PropsBinaLabLatihan> = ({
  targetRoleDefault,
  daftarGolden,
  sedangMemuat,
  onSimpanGolden,
  onHapusGolden,
}) => {
  const { t } = useBahasa();
  const [inputKandidat, setInputKandidat] = useState('');
  const [responIdeal, setResponIdeal] = useState('');
  const [kategori, setKategori] = useState('probing');
  const [sedangSimpan, setSedangSimpan] = useState(false);

  const tanganiSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputKandidat.trim() || !responIdeal.trim()) return;
    setSedangSimpan(true);
    const ok = await onSimpanGolden({
      target_role: targetRoleDefault || 'Umum',
      kategori,
      pertanyaan_bina: '',
      input_kandidat: inputKandidat.trim(),
      respon_salah_bina: '',
      respon_ideal_bina: responIdeal.trim(),
    });
    setSedangSimpan(false);
    if (ok) {
      setInputKandidat('');
      setResponIdeal('');
    }
  };

  return (
    <div className="space-y-5">
      <form
        onSubmit={tanganiSubmit}
        className="bg-white rounded-xl border border-stone-200 p-5 shadow-xs space-y-4"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-stone-100">
          <div>
            <h2 className="text-sm font-bold text-stone-900 flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-orange-600" />
              <span>{t.binaLab.bankLatihanJudul}</span>
            </h2>
            <p className="text-xs text-stone-500 mt-0.5">{t.binaLab.bankLatihanSubjudul}</p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <a
              href="/api/bina-lab/golden/export?format=sft"
              download="bina_dataset_sft.jsonl"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-stone-300 bg-white hover:bg-stone-50 text-xs font-bold text-stone-800 min-h-[44px]"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{t.binaLab.tombolEksporJsonl} (SFT)</span>
            </a>
            <a
              href="/api/bina-lab/golden/export?format=dpo"
              download="bina_dataset_dpo.jsonl"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-stone-300 bg-white hover:bg-stone-50 text-xs font-bold text-stone-800 min-h-[44px]"
            >
              <Download className="w-3.5 h-3.5" />
              <span>DPO</span>
            </a>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-stone-700">
              {t.binaLab.labelInputKandidat}
            </label>
            <textarea
              rows={3}
              value={inputKandidat}
              onChange={(e) => setInputKandidat(e.target.value)}
              placeholder="Contoh: Saya orangnya perfeksionis dan pekerja keras..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 bg-white text-base sm:text-sm text-stone-900 focus:outline-none focus:border-orange-500"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-stone-700">
              {t.binaLab.labelResponSeharusnya}
            </label>
            <textarea
              rows={3}
              value={responIdeal}
              onChange={(e) => setResponIdeal(e.target.value)}
              placeholder={t.binaLab.placeholderResponSeharusnya}
              className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 bg-white text-base sm:text-sm text-stone-900 focus:outline-none focus:border-orange-500"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <select
            value={kategori}
            onChange={(e) => setKategori(e.target.value)}
            className="px-3 py-2 rounded-xl border border-stone-300 bg-white text-xs font-semibold text-stone-800 min-h-[44px]"
          >
            <option value="probing">Probing / Pendalaman CAR</option>
            <option value="klise">Anti-Klise / Perfeksionis</option>
            <option value="blaming">Anti-Blaming / Akuntabilitas</option>
            <option value="klarifikasi">Klarifikasi / Ulang Pertanyaan</option>
            <option value="oot">Melenceng / OOT / Trolling</option>
            <option value="umum">Gaya Bicara HR Umum</option>
          </select>

          <button
            type="submit"
            disabled={sedangSimpan || !inputKandidat.trim() || !responIdeal.trim()}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-orange-600 hover:bg-orange-700 disabled:opacity-50 text-white text-xs font-bold min-h-[44px] cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>{t.binaLab.tombolSimpanKeOtak}</span>
          </button>
        </div>
      </form>

      <div className="bg-white rounded-xl border border-stone-200 p-5 shadow-xs space-y-3">
        {sedangMemuat ? (
          <div className="space-y-2.5">
            {[1, 2].map((i) => (
              <div key={i} className="h-20 rounded-xl bg-stone-200/70 animate-pulse" />
            ))}
          </div>
        ) : daftarGolden.length === 0 ? (
          <p className="text-sm text-stone-500 py-6 text-center">{t.binaLab.bankLatihanKosong}</p>
        ) : (
          <div className="divide-y divide-stone-100">
            {daftarGolden.map((item) => (
              <div key={item.id} className="py-3.5 flex items-start justify-between gap-3">
                <div className="min-w-0 space-y-1.5 text-xs">
                  <p className="font-mono text-stone-500">
                    [{item.kategori}] {item.target_role} | {item.tanggal}
                  </p>
                  <p className="text-stone-700">
                    <strong className="text-stone-900">{t.binaLab.labelInputKandidat}:</strong> {item.input_kandidat}
                  </p>
                  {item.respon_salah_bina && (
                    <p className="text-rose-700">
                      <strong>Respon Sebelumnya:</strong> {item.respon_salah_bina}
                    </p>
                  )}
                  <p className="text-emerald-800">
                    <strong>{t.binaLab.labelResponSeharusnya}:</strong> {item.respon_ideal_bina}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => onHapusGolden(item.id)}
                  className="p-2.5 rounded-xl border border-stone-300 bg-white hover:bg-rose-50 text-rose-700 min-h-[44px] min-w-[44px] flex items-center justify-center cursor-pointer shrink-0"
                  title={t.binaLab.tombolHapusLog}
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
