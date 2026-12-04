// Komponen Tab: Riwayat Pengalaman Kerja (pages/cv/komponen/FormPengalamanCV.tsx)
import React, { useState } from 'react';
import { Kartu } from '../../../components/ui/Kartu';
import { Tombol } from '../../../components/ui/Tombol';
import { useBahasa } from '../../../i18n';
import { Briefcase, Trash2, Plus } from 'lucide-react';

export interface ItemPengalaman {
  perusahaan: string;
  posisi: string;
  periode: string;
  deskripsi: string;
}

interface PropertiFormPengalamanCV {
  daftarPengalaman: ItemPengalaman[];
  setDaftarPengalaman: (items: ItemPengalaman[]) => void;
}

export const FormPengalamanCV: React.FC<PropertiFormPengalamanCV> = ({
  daftarPengalaman,
  setDaftarPengalaman,
}) => {
  const { t } = useBahasa();
  const [indeksAkanDihapus, setIndeksAkanDihapus] = useState<number | null>(null);

  const tambahPengalaman = () => {
    setDaftarPengalaman([
      { perusahaan: '', posisi: '', periode: '', deskripsi: '' },
      ...daftarPengalaman,
    ]);
  };

  const hapusPengalaman = (idx: number) => {
    setDaftarPengalaman(daftarPengalaman.filter((_, i) => i !== idx));
  };

  const updatePengalaman = (idx: number, field: keyof ItemPengalaman, val: string) => {
    const baru = [...daftarPengalaman];
    baru[idx][field] = val;
    setDaftarPengalaman(baru);
  };

  const inputCls =
    'w-full px-3.5 py-2.5 text-sm text-stone-900 bg-white border border-stone-300 rounded-xl min-h-[42px] focus:outline-none focus:ring-2 focus:ring-orange-600';
  const labelCls = 'block text-xs font-semibold text-stone-700 mb-1.5';

  return (
    <div className="space-y-4 animate-fadeIn">
      <Kartu className="p-4 sm:p-6 space-y-4">
        <div className="flex items-center justify-between border-b border-stone-200 pb-2">
          <h3 className="text-sm font-bold text-stone-900 flex items-center gap-1.5">
            <Briefcase className="w-4 h-4 text-orange-700" />
            <span>{t.cvBuilder.bagianPengalaman}</span>
          </h3>
          <Tombol
            varian="sekunder"
            ukuran="sm"
            onClick={tambahPengalaman}
            className="text-xs font-bold text-orange-900 border-orange-200 hover:bg-orange-50 min-h-[38px] px-3 rounded-lg"
          >
            <Plus className="w-3.5 h-3.5 mr-1 text-orange-700" />
            <span>{t.cvBuilder.tambahPengalaman}</span>
          </Tombol>
        </div>

        {daftarPengalaman.length === 0 ? (
          <div className="text-center py-8 text-stone-500 text-xs">
            {t.cvBuilder.pengalamanKosong}
          </div>
        ) : (
          daftarPengalaman.map((exp, idx) => (
            <div key={idx} className="p-3.5 sm:p-4 rounded-xl bg-white border border-stone-200 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-stone-500 font-mono">#{idx + 1}</span>
                <button
                  type="button"
                  onClick={() => setIndeksAkanDihapus(idx)}
                  className="p-1.5 rounded-lg text-stone-400 hover:text-red-600 transition-colors min-h-[36px] min-w-[36px] flex items-center justify-center cursor-pointer"
                  title={t.cvBuilder.hapusItem}
                  aria-label={t.cvBuilder.hapusItem}
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className={labelCls}>{t.cvBuilder.namaPerusahaan}</label>
                  <input
                    type="text"
                    value={exp.perusahaan}
                    onChange={(e) => updatePengalaman(idx, 'perusahaan', e.target.value)}
                    placeholder="Contoh: PT Teknologi Bangsa"
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className={labelCls}>{t.cvBuilder.posisiJabatan}</label>
                  <input
                    type="text"
                    value={exp.posisi}
                    onChange={(e) => updatePengalaman(idx, 'posisi', e.target.value)}
                    placeholder="Contoh: Frontend Engineer"
                    className={inputCls}
                  />
                </div>
              </div>
              <div>
                <label className={labelCls}>{t.cvBuilder.periodeWaktu}</label>
                <input
                  type="text"
                  value={exp.periode}
                  onChange={(e) => updatePengalaman(idx, 'periode', e.target.value)}
                  placeholder="Januari 2024 - Sekarang"
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>{t.cvBuilder.deskripsiPekerjaan}</label>
                <textarea
                  rows={3}
                  value={exp.deskripsi}
                  onChange={(e) => updatePengalaman(idx, 'deskripsi', e.target.value)}
                  placeholder={t.cvBuilder.deskripsiPlaceholder}
                  className="w-full px-3.5 py-2.5 text-sm text-stone-900 rounded-xl border border-stone-300 bg-white leading-relaxed focus:outline-none focus:ring-2 focus:ring-orange-600"
                />
              </div>
            </div>
          ))
        )}
      </Kartu>

      {indeksAkanDihapus !== null && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setIndeksAkanDihapus(null)}
        >
          <div
            className="bg-white rounded-2xl border border-stone-200 max-w-sm w-full p-5 shadow-xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="space-y-1">
              <h3 className="text-base font-bold text-stone-900">Hapus Pengalaman Ini?</h3>
              <p className="text-xs sm:text-sm text-stone-600">
                Data pengalaman kerja yang dihapus tidak dapat dikembalikan.
              </p>
            </div>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setIndeksAkanDihapus(null)}
                className="px-4 py-2 rounded-xl border border-stone-300 bg-white hover:bg-stone-50 text-stone-700 text-xs font-bold min-h-[40px] cursor-pointer"
              >
                Tidak
              </button>
              <button
                type="button"
                onClick={() => {
                  hapusPengalaman(indeksAkanDihapus);
                  setIndeksAkanDihapus(null);
                }}
                className="px-4 py-2 rounded-xl bg-rose-700 hover:bg-rose-800 text-white text-xs font-bold min-h-[40px] cursor-pointer"
              >
                Ya, Hapus
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
