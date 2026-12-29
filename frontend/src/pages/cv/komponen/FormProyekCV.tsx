// Komponen Tab: Proyek Portofolio (pages/cv/komponen/FormProyekCV.tsx)
import React, { useState } from 'react';
import { Kartu } from '../../../components/ui/Kartu';
import { Tombol } from '../../../components/ui/Tombol';
import { useBahasa } from '../../../i18n';
import { FolderGit2, Trash2, Plus } from 'lucide-react';

export type KategoriProyek = 'portofolio' | 'akademik' | 'kompetisi' | 'publikasi' | 'kustom';

export const URUTAN_KATEGORI_PROYEK: Exclude<KategoriProyek, 'kustom'>[] = [
  'portofolio',
  'akademik',
  'kompetisi',
  'publikasi',
];

export interface ItemProyek {
  kategori?: KategoriProyek;
  kategoriKustom?: string;
  nama: string;
  teknologi: string;
  deskripsi: string;
}

interface PropertiFormProyekCV {
  daftarProyek: ItemProyek[];
  setDaftarProyek: (items: ItemProyek[]) => void;
}

export const FormProyekCV: React.FC<PropertiFormProyekCV> = ({
  daftarProyek,
  setDaftarProyek,
}) => {
  const { t } = useBahasa();
  const [indeksAkanDihapus, setIndeksAkanDihapus] = useState<number | null>(null);
  const [indeksDraftBaru, setIndeksDraftBaru] = useState<number | null>(null);

  const apakahProyekLengkap = (proj: ItemProyek): boolean => {
    const kategoriValid = proj.kategori !== 'kustom' || Boolean(proj.kategoriKustom?.trim());
    return Boolean(kategoriValid && proj.nama.trim() && proj.teknologi.trim() && proj.deskripsi.trim());
  };

  const adaItemBelumLengkap = daftarProyek.some((proj) => !apakahProyekLengkap(proj));

  const tambahProyek = () => {
    if (adaItemBelumLengkap) return;
    const indeksBaru = daftarProyek.length;
    setDaftarProyek([
      ...daftarProyek,
      { kategori: 'portofolio', nama: '', teknologi: '', deskripsi: '' },
    ]);
    setIndeksDraftBaru(indeksBaru);
  };

  const hapusProyek = (idx: number) => {
    setDaftarProyek(daftarProyek.filter((_, i) => i !== idx));
    if (indeksDraftBaru === idx) {
      setIndeksDraftBaru(null);
    } else if (indeksDraftBaru !== null && idx < indeksDraftBaru) {
      setIndeksDraftBaru(indeksDraftBaru - 1);
    }
  };

  const updateProyek = (idx: number, field: keyof ItemProyek, val: string) => {
    const baru = [...daftarProyek];
    baru[idx] = { ...baru[idx], [field]: val };
    setDaftarProyek(baru);
  };

  // Item baru ditampilkan sementara di atas untuk kemudahan isi, tapi nomor & urutan data tetap di akhir
  const daftarIndeksTampil = daftarProyek.map((_, i) => i);
  if (indeksDraftBaru !== null && indeksDraftBaru >= 0 && indeksDraftBaru < daftarProyek.length) {
    const pos = daftarIndeksTampil.indexOf(indeksDraftBaru);
    if (pos > 0) {
      daftarIndeksTampil.splice(pos, 1);
      daftarIndeksTampil.unshift(indeksDraftBaru);
    }
  }

  const opsiKategori: { id: KategoriProyek; label: string }[] = [
    { id: 'portofolio', label: t.cvBuilder.katProyekPortofolio },
    { id: 'akademik', label: t.cvBuilder.katProyekAkademik },
    { id: 'kompetisi', label: t.cvBuilder.katProyekKompetisi },
    { id: 'publikasi', label: t.cvBuilder.katProyekPublikasi },
    { id: 'kustom', label: t.cvBuilder.katLainnyaKustom },
  ];

  const inputCls =
    'w-full px-3.5 py-2.5 text-base sm:text-[15px] text-stone-900 bg-white border border-stone-300 rounded-xl min-h-[44px] focus:outline-none focus:ring-2 focus:ring-orange-600';
  const labelCls = 'block text-xs sm:text-sm font-semibold text-stone-700 mb-1.5';

  return (
    <div className="space-y-4 animate-fadeIn">
      <Kartu className="p-4 sm:p-6 space-y-4">
        <div className="flex items-center justify-between border-b border-stone-200 pb-2">
          <h3 className="text-base sm:text-lg font-bold text-stone-900 flex items-center gap-1.5">
            <FolderGit2 className="w-4 h-4 text-orange-700" />
            <span>{t.cvBuilder.bagianProyek}</span>
          </h3>
          <Tombol
            varian="sekunder"
            ukuran="sm"
            onClick={tambahProyek}
            disabled={adaItemBelumLengkap}
            title={adaItemBelumLengkap ? t.cvBuilder.lengkapiItemSebelumTambah : undefined}
            className="text-xs sm:text-sm font-bold text-orange-900 border-orange-200 hover:bg-orange-50 min-h-[40px] px-3.5 rounded-lg disabled:opacity-45 disabled:cursor-not-allowed"
          >
            <Plus className="w-3.5 h-3.5 mr-1 text-orange-700" />
            <span>{t.cvBuilder.tambahProyek}</span>
          </Tombol>
        </div>

        {daftarProyek.length === 0 ? (
          <div className="text-center py-8 text-stone-500 text-xs sm:text-sm">
            {t.cvBuilder.proyekKosong}
          </div>
        ) : (
          daftarIndeksTampil.map((idx) => {
            const proj = daftarProyek[idx];
            const sedangDraft = idx === indeksDraftBaru;
            return (
            <div
              key={idx}
              onBlur={(e) => {
                if (sedangDraft && !e.currentTarget.contains(e.relatedTarget as Node | null) && apakahProyekLengkap(proj)) {
                  setIndeksDraftBaru(null);
                }
              }}
              className={`p-3.5 sm:p-4 rounded-xl bg-white border space-y-3 ${
                sedangDraft ? 'border-orange-300' : 'border-stone-200'
              }`}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <span className="text-xs sm:text-sm font-bold text-stone-500 font-mono">#{idx + 1}</span>
                  {sedangDraft && (
                    <span className="text-xs font-semibold text-orange-700">
                      · {t.cvBuilder.sedangDiisiLabel}
                    </span>
                  )}
                </div>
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
              <div className="space-y-2">
                <label className={labelCls}>{t.cvBuilder.kategoriProyekLabel}</label>
                <select
                  value={proj.kategori || 'portofolio'}
                  onChange={(e) => updateProyek(idx, 'kategori', e.target.value)}
                  className={inputCls}
                >
                  {opsiKategori.map((opsi) => (
                    <option key={opsi.id} value={opsi.id}>
                      {opsi.label}
                    </option>
                  ))}
                </select>
                {(proj.kategori || 'portofolio') === 'kustom' && (
                  <input
                    type="text"
                    maxLength={60}
                    value={proj.kategoriKustom || ''}
                    onChange={(e) => updateProyek(idx, 'kategoriKustom', e.target.value)}
                    placeholder={t.cvBuilder.katKustomProyekPlaceholder}
                    className={inputCls}
                  />
                )}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className={labelCls}>{t.cvBuilder.namaProyek}</label>
                  <input
                    type="text"
                    value={proj.nama}
                    onChange={(e) => updateProyek(idx, 'nama', e.target.value)}
                    placeholder="Contoh: E-Commerce Web App"
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className={labelCls}>{t.cvBuilder.teknologiDigunakan}</label>
                  <input
                    type="text"
                    value={proj.teknologi}
                    onChange={(e) => updateProyek(idx, 'teknologi', e.target.value)}
                    placeholder="React, TypeScript, Tailwind, Node.js"
                    className={inputCls}
                  />
                </div>
              </div>
              <div>
                <label className={labelCls}>{t.cvBuilder.deskripsiProyek}</label>
                <textarea
                  rows={3}
                  value={proj.deskripsi}
                  onChange={(e) => updateProyek(idx, 'deskripsi', e.target.value)}
                  placeholder={t.cvBuilder.proyekDeskripsiPlaceholder}
                  className="w-full px-3.5 py-2.5 text-base sm:text-[15px] text-stone-900 rounded-xl border border-stone-300 bg-white leading-relaxed focus:outline-none focus:ring-2 focus:ring-orange-600"
                />
                <p className="mt-1.5 text-xs sm:text-sm text-stone-500">
                  {t.cvBuilder.petunjukPoinDeskripsi}
                </p>
              </div>
            </div>
            );
          })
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
              <h3 className="text-base font-bold text-stone-900">Hapus Proyek Ini?</h3>
              <p className="text-xs sm:text-sm text-stone-600">
                Data proyek yang dihapus tidak dapat dikembalikan.
              </p>
            </div>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setIndeksAkanDihapus(null)}
                className="px-4 py-2 rounded-xl border border-stone-300 bg-white hover:bg-stone-50 text-stone-700 text-sm font-bold min-h-[40px] cursor-pointer"
              >
                Tidak
              </button>
              <button
                type="button"
                onClick={() => {
                  hapusProyek(indeksAkanDihapus);
                  setIndeksAkanDihapus(null);
                }}
                className="px-4 py-2 rounded-xl bg-rose-700 hover:bg-rose-800 text-white text-sm font-bold min-h-[40px] cursor-pointer"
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
