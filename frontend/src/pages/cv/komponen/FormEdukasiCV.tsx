// Komponen Tab: Riwayat Pendidikan Formal (pages/cv/komponen/FormEdukasiCV.tsx)
import React, { useState } from 'react';
import { Kartu } from '../../../components/ui/Kartu';
import { Tombol } from '../../../components/ui/Tombol';
import { useBahasa } from '../../../i18n';
import { GraduationCap, Trash2, Plus } from 'lucide-react';

export interface ItemEdukasi {
  institusi: string;
  jurusan: string;
  gelar: string;
  tahun: string;
  ipk: string;
}

interface PropertiFormEdukasiCV {
  daftarEdukasi: ItemEdukasi[];
  setDaftarEdukasi: (items: ItemEdukasi[]) => void;
}

export const FormEdukasiCV: React.FC<PropertiFormEdukasiCV> = ({
  daftarEdukasi,
  setDaftarEdukasi,
}) => {
  const { t } = useBahasa();
  const [indeksAkanDihapus, setIndeksAkanDihapus] = useState<number | null>(null);
  const [indeksDraftBaru, setIndeksDraftBaru] = useState<number | null>(null);

  const apakahEdukasiLengkap = (edu: ItemEdukasi): boolean =>
    Boolean(edu.institusi.trim() && edu.jurusan.trim() && edu.gelar.trim() && edu.tahun.trim());

  const adaItemBelumLengkap = daftarEdukasi.some((edu) => !apakahEdukasiLengkap(edu));

  const tambahEdukasi = () => {
    if (adaItemBelumLengkap) return;
    const indeksBaru = daftarEdukasi.length;
    setDaftarEdukasi([
      ...daftarEdukasi,
      { institusi: '', jurusan: '', gelar: '', tahun: '', ipk: '' },
    ]);
    setIndeksDraftBaru(indeksBaru);
  };

  const hapusEdukasi = (idx: number) => {
    setDaftarEdukasi(daftarEdukasi.filter((_, i) => i !== idx));
    if (indeksDraftBaru === idx) {
      setIndeksDraftBaru(null);
    } else if (indeksDraftBaru !== null && idx < indeksDraftBaru) {
      setIndeksDraftBaru(indeksDraftBaru - 1);
    }
  };

  const updateEdukasi = (idx: number, field: keyof ItemEdukasi, val: string) => {
    const baru = [...daftarEdukasi];
    baru[idx] = { ...baru[idx], [field]: val };
    setDaftarEdukasi(baru);
  };

  // Item baru ditampilkan sementara di atas untuk kemudahan isi, tapi nomor & urutan data tetap di akhir
  const daftarIndeksTampil = daftarEdukasi.map((_, i) => i);
  if (indeksDraftBaru !== null && indeksDraftBaru >= 0 && indeksDraftBaru < daftarEdukasi.length) {
    const pos = daftarIndeksTampil.indexOf(indeksDraftBaru);
    if (pos > 0) {
      daftarIndeksTampil.splice(pos, 1);
      daftarIndeksTampil.unshift(indeksDraftBaru);
    }
  }

  const inputCls =
    'w-full px-3.5 py-2.5 text-base sm:text-[15px] text-stone-900 bg-white border border-stone-300 rounded-xl min-h-[44px] focus:outline-none focus:ring-2 focus:ring-orange-600';
  const labelCls = 'block text-xs sm:text-sm font-semibold text-stone-700 mb-1.5';

  return (
    <div className="space-y-4 animate-fadeIn">
      <Kartu className="p-4 sm:p-6 space-y-4">
        <div className="flex items-center justify-between border-b border-stone-200 pb-2">
          <h3 className="text-base sm:text-lg font-bold text-stone-900 flex items-center gap-1.5">
            <GraduationCap className="w-4 h-4 text-orange-700" />
            <span>{t.cvBuilder.bagianEdukasi}</span>
          </h3>
          <Tombol
            varian="sekunder"
            ukuran="sm"
            onClick={tambahEdukasi}
            disabled={adaItemBelumLengkap}
            title={adaItemBelumLengkap ? t.cvBuilder.lengkapiItemSebelumTambah : undefined}
            className="text-xs sm:text-sm font-bold text-orange-900 border-orange-200 hover:bg-orange-50 min-h-[40px] px-3.5 rounded-lg disabled:opacity-45 disabled:cursor-not-allowed"
          >
            <Plus className="w-3.5 h-3.5 mr-1 text-orange-700" />
            <span>{t.cvBuilder.tambahEdukasi}</span>
          </Tombol>
        </div>

        {daftarEdukasi.length === 0 ? (
          <div className="text-center py-8 text-stone-500 text-xs sm:text-sm">
            {t.cvBuilder.edukasiKosong}
          </div>
        ) : (
          daftarIndeksTampil.map((idx) => {
            const edu = daftarEdukasi[idx];
            const sedangDraft = idx === indeksDraftBaru;
            return (
            <div
              key={idx}
              onBlur={(e) => {
                if (sedangDraft && !e.currentTarget.contains(e.relatedTarget as Node | null) && apakahEdukasiLengkap(edu)) {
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
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className={labelCls}>{t.cvBuilder.namaKampus}</label>
                  <input
                    type="text"
                    value={edu.institusi}
                    onChange={(e) => updateEdukasi(idx, 'institusi', e.target.value)}
                    placeholder="Contoh: Universitas Indonesia"
                    autoComplete="organization"
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className={labelCls}>{t.cvBuilder.jurusan}</label>
                  <input
                    type="text"
                    value={edu.jurusan}
                    onChange={(e) => updateEdukasi(idx, 'jurusan', e.target.value)}
                    placeholder="Contoh: Ilmu Komputer / Teknik Informatika"
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className={labelCls}>{t.cvBuilder.gelar}</label>
                  <input
                    type="text"
                    value={edu.gelar}
                    onChange={(e) => updateEdukasi(idx, 'gelar', e.target.value)}
                    placeholder="Contoh: Sarjana Komputer (S.Kom)"
                    className={inputCls}
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className={labelCls}>{t.cvBuilder.tahunLulus}</label>
                    <input
                      type="text"
                      value={edu.tahun}
                      onChange={(e) => updateEdukasi(idx, 'tahun', e.target.value)}
                      placeholder="2021 - 2025"
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className={labelCls}>{t.cvBuilder.nilaiIpk}</label>
                    <input
                      type="text"
                      value={edu.ipk}
                      onChange={(e) => updateEdukasi(idx, 'ipk', e.target.value)}
                      placeholder="3.85 / 4.00"
                      className={inputCls}
                    />
                  </div>
                </div>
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
              <h3 className="text-base font-bold text-stone-900">Hapus Riwayat Pendidikan?</h3>
              <p className="text-xs sm:text-sm text-stone-600">
                Data pendidikan yang dihapus tidak dapat dikembalikan.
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
                  hapusEdukasi(indeksAkanDihapus);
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
