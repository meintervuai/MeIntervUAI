// Komponen Tab: Daftar Keahlian Dinamis Berbasis Template (pages/cv/komponen/FormKeahlianCV.tsx)
import React, { useState } from 'react';
import { Kartu } from '../../../components/ui/Kartu';
import { Tombol } from '../../../components/ui/Tombol';
import { useBahasa } from '../../../i18n';
import { Wrench, Plus, X, Pencil, Check } from 'lucide-react';

interface PropertiFormKeahlianCV {
  daftarKeahlian: string[];
  setDaftarKeahlian: (items: string[]) => void;
  templateId?: string;
}

export const FormKeahlianCV: React.FC<PropertiFormKeahlianCV> = ({
  daftarKeahlian,
  setDaftarKeahlian,
  templateId = 'ivy_classic',
}) => {
  const { t } = useBahasa();

  // Menentukan grup kategori keahlian berdasarkan template terpilih
  const dapatkanGrupKategori = (): Array<{ id: string; label: string; placeholder: string }> => {
    if (templateId === 'tech_silicon') {
      return [
        { id: 'languages', label: t.cvBuilder.kategoriTechLanguages, placeholder: 'Python, TypeScript, Go, Java, SQL' },
        { id: 'frameworks', label: t.cvBuilder.kategoriTechFrameworks, placeholder: 'React, Node.js, FastAPI, Next.js, Django' },
        { id: 'tools', label: t.cvBuilder.kategoriTechDevTools, placeholder: 'Git, Docker, Kubernetes, GitHub Actions, Linux' },
        { id: 'cloud_db', label: t.cvBuilder.kategoriTechCloudDb, placeholder: 'PostgreSQL, Redis, AWS, Google Cloud, Supabase' },
      ];
    }
    if (templateId === 'europass_slate') {
      return [
        { id: 'bahasa', label: t.cvBuilder.kategoriEuropassBahasa, placeholder: 'Bahasa Indonesia (Native), English (C1), Deutsch (B1)' },
        { id: 'digital', label: t.cvBuilder.kategoriEuropassDigital, placeholder: 'Data Analysis, Cloud Infrastructure, Agile Scrum' },
      ];
    }
    if (templateId === 'bumn_nasional') {
      return [
        { id: 'hard_skills', label: t.cvBuilder.kategoriBumnHardSkills, placeholder: 'Analisis Keuangan, Manajemen Proyek, Riset Pasar' },
        { id: 'soft_skills', label: t.cvBuilder.kategoriBumnSoftSkills, placeholder: 'Kepemimpinan Tim, Komunikasi Publik, Negosiasi Bisnis' },
        { id: 'bahasa', label: t.cvBuilder.kategoriBumnBahasa, placeholder: 'Bahasa Indonesia (Fasih), Bahasa Inggris (Aktif)' },
      ];
    }
    // Default untuk ivy_classic, modern_ats, executive_din
    return [
      { id: 'technical', label: t.cvBuilder.kategoriGeneralTechnical, placeholder: 'Data Analysis, Strategic Planning, Financial Modeling' },
      { id: 'languages', label: t.cvBuilder.kategoriGeneralLanguages, placeholder: 'English (Fluent), Indonesian (Native), Mandarin (Basic)' },
      { id: 'tools', label: t.cvBuilder.kategoriGeneralTools, placeholder: 'Microsoft Excel / PowerBI, Python, Figma, SAP' },
    ];
  };

  const grupKategori = dapatkanGrupKategori();

  // State input per kategori & inline edit / konfirmasi hapus
  const [inputState, setInputState] = useState<Record<string, string>>({});
  const [itemSedangEdit, setItemSedangEdit] = useState<{ grupId: string; indeks: number; nilai: string } | null>(null);
  const [itemAkanDihapus, setItemAkanDihapus] = useState<{ grupId: string; nilai: string } | null>(null);

  // Helper parsing item keahlian: apakah format 'Kategori: Nilai' atau teks polos
  const parsingKeahlian = () => {
    const hasil: Record<string, string[]> = {};
    grupKategori.forEach((g) => {
      hasil[g.id] = [];
    });
    const tanpaKategori: string[] = [];

    daftarKeahlian.forEach((item) => {
      const idxTitikDua = item.indexOf(':');
      if (idxTitikDua !== -1) {
        const katNama = item.slice(0, idxTitikDua).trim();
        const nilai = item.slice(idxTitikDua + 1).trim();
        // Cocokkan nama kategori dengan id atau label
        const targetGrup = grupKategori.find(
          (g) => g.id.toLowerCase() === katNama.toLowerCase() || g.label.toLowerCase() === katNama.toLowerCase()
        );
        if (targetGrup) {
          if (!hasil[targetGrup.id].includes(nilai)) {
            hasil[targetGrup.id].push(nilai);
          }
        } else {
          // Jika tidak cocok dengan grup template saat ini, masukkan ke grup pertama atau tanpa kategori
          hasil[grupKategori[0].id]?.push(item);
        }
      } else {
        tanpaKategori.push(item);
      }
    });

    // Jika ada skill lama tanpa prefix kategori, kelompokkan ke kategori pertama
    if (tanpaKategori.length > 0 && grupKategori[0]) {
      tanpaKategori.forEach((item) => {
        if (!hasil[grupKategori[0].id].includes(item)) {
          hasil[grupKategori[0].id].push(item);
        }
      });
    }

    return hasil;
  };

  const keahlianTerkelompok = parsingKeahlian();

  // Serialisasi kembali ke daftarKeahlian string[] (format: 'Kategori: Nilai')
  const simpanPerubahan = (baru: Record<string, string[]>) => {
    const hasilString: string[] = [];
    grupKategori.forEach((g) => {
      const items = baru[g.id] || [];
      items.forEach((it) => {
        hasilString.push(`${g.label}: ${it}`);
      });
    });
    setDaftarKeahlian(hasilString);
  };

  const tambahItemKategori = (grupId: string) => {
    const teks = (inputState[grupId] || '').trim();
    if (!teks) return;

    const split = teks
      .split(',')
      .map((s) => s.trim())
      .filter((s) => s.length > 0);

    const salinan = { ...keahlianTerkelompok };
    if (!salinan[grupId]) salinan[grupId] = [];

    split.forEach((it) => {
      if (!salinan[grupId].includes(it)) {
        salinan[grupId].push(it);
      }
    });

    simpanPerubahan(salinan);
    setInputState((prev) => ({ ...prev, [grupId]: '' }));
  };

  const hapusItemKategori = (grupId: string, itemDihapus: string) => {
    const salinan = { ...keahlianTerkelompok };
    if (salinan[grupId]) {
      salinan[grupId] = salinan[grupId].filter((it) => it !== itemDihapus);
    }
    simpanPerubahan(salinan);
  };

  const simpanEditItem = () => {
    if (!itemSedangEdit) return;
    const nilaiBaru = itemSedangEdit.nilai.trim();
    if (!nilaiBaru) {
      setItemSedangEdit(null);
      return;
    }
    const salinan = { ...keahlianTerkelompok };
    const listGrup = [...(salinan[itemSedangEdit.grupId] || [])];
    if (itemSedangEdit.indeks >= 0 && itemSedangEdit.indeks < listGrup.length) {
      listGrup[itemSedangEdit.indeks] = nilaiBaru;
      salinan[itemSedangEdit.grupId] = listGrup;
      simpanPerubahan(salinan);
    }
    setItemSedangEdit(null);
  };

  const teksTip =
    templateId === 'tech_silicon'
      ? t.cvBuilder.tipTechSilicon
      : templateId === 'bumn_nasional'
      ? t.cvBuilder.tipBumnNasional
      : templateId === 'europass_slate'
      ? t.cvBuilder.tipEuropassSlate
      : templateId === 'executive_din'
      ? t.cvBuilder.tipExecutiveDin
      : t.cvBuilder.keahlianTip;

  return (
    <div className="space-y-4 animate-fadeIn">
      <Kartu className="p-4 sm:p-6 space-y-5">
        <div className="flex items-center justify-between pb-3 border-b border-stone-200">
          <h3 className="text-base sm:text-lg font-bold text-stone-900 flex items-center gap-1.5">
            <Wrench className="w-4 h-4 text-orange-700 shrink-0" />
            <span>{t.cvBuilder.bagianKeahlian}</span>
          </h3>
        </div>

        {/* Daftar Grup Input Dinamis Sesuai Template Resmi */}
        <div className="space-y-4">
          {grupKategori.map((grup) => {
            const daftar = keahlianTerkelompok[grup.id] || [];
            return (
              <div
                key={grup.id}
                className="p-3.5 sm:p-4 rounded-xl border border-stone-200 bg-white space-y-3"
              >
                <div className="flex items-center justify-between">
                  <label className="block text-xs sm:text-sm font-semibold text-stone-700">
                    {grup.label}
                  </label>
                  <span className="text-xs font-mono text-stone-500">
                    {daftar.length} items
                  </span>
                </div>

                <div className="flex gap-2">
                  <input
                    type="text"
                    value={inputState[grup.id] || ''}
                    onChange={(e) =>
                      setInputState((prev) => ({ ...prev, [grup.id]: e.target.value }))
                    }
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        tambahItemKategori(grup.id);
                      }
                    }}
                    placeholder={grup.placeholder}
                    className="flex-1 px-3.5 py-2.5 text-base sm:text-[15px] text-stone-900 rounded-xl border border-stone-300 min-h-[44px] focus:outline-none focus:ring-2 focus:ring-orange-600 bg-white"
                  />
                  <Tombol
                    varian="sekunder"
                    ukuran="sm"
                    onClick={() => tambahItemKategori(grup.id)}
                    className="text-xs sm:text-sm font-bold min-h-[44px] px-3.5 rounded-xl border-stone-300 flex items-center gap-1 shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>{t.cvBuilder.tambahKeahlian}</span>
                  </Tombol>
                </div>

                {/* Tag Pills Terdaftar (Klik untuk edit, X untuk konfirmasi hapus) */}
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {daftar.length === 0 ? (
                    <span className="text-xs sm:text-sm text-stone-400 italic">
                      {t.cvBuilder.keahlianKosong}
                    </span>
                  ) : (
                    daftar.map((item, idx) => {
                      const sedangDiedit =
                        itemSedangEdit?.grupId === grup.id && itemSedangEdit?.indeks === idx;
                      if (sedangDiedit) {
                        return (
                          <div key={idx} className="inline-flex items-center gap-1 w-full sm:w-auto">
                            <input
                              type="text"
                              autoFocus
                              value={itemSedangEdit.nilai}
                              onChange={(e) =>
                                setItemSedangEdit((prev) => (prev ? { ...prev, nilai: e.target.value } : null))
                              }
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.preventDefault();
                                  simpanEditItem();
                                } else if (e.key === 'Escape') {
                                  setItemSedangEdit(null);
                                }
                              }}
                              className="flex-1 sm:w-72 px-2.5 py-1 text-base sm:text-[15px] text-stone-900 bg-white border border-orange-600 rounded-lg focus:outline-none"
                            />
                            <button
                              type="button"
                              onClick={simpanEditItem}
                              className="p-1.5 rounded-lg bg-orange-700 text-white hover:bg-orange-800 cursor-pointer"
                              title="Simpan"
                            >
                              <Check className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setItemSedangEdit(null)}
                              className="p-1.5 rounded-lg border border-stone-300 bg-white text-stone-600 hover:text-stone-900 cursor-pointer"
                              title="Batal"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        );
                      }
                      return (
                        <span
                          key={idx}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-white text-stone-800 text-xs sm:text-sm font-medium border border-stone-200 hover:border-stone-400 transition-colors"
                        >
                          <button
                            type="button"
                            onClick={() => setItemSedangEdit({ grupId: grup.id, indeks: idx, nilai: item })}
                            className="inline-flex items-center gap-1 text-left cursor-pointer hover:text-orange-700 transition-colors"
                            title="Klik untuk mengedit"
                          >
                            <span>{item}</span>
                            <Pencil className="w-3 h-3 text-stone-400 shrink-0" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setItemAkanDihapus({ grupId: grup.id, nilai: item })}
                            className="text-stone-400 hover:text-red-600 transition-colors ml-0.5 cursor-pointer"
                            title={t.cvBuilder.hapusItem}
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </span>
                      );
                    })
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Tips selalu di bagian bawah */}
        <p className="text-xs sm:text-sm text-stone-500 pt-2 border-t border-stone-100 leading-relaxed">
          {teksTip}
        </p>
      </Kartu>

      {/* Dialog Konfirmasi Hapus Keahlian */}
      {itemAkanDihapus && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setItemAkanDihapus(null)}
        >
          <div
            className="bg-white rounded-2xl border border-stone-200 max-w-sm w-full p-5 shadow-xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="space-y-1">
              <h3 className="text-base font-bold text-stone-900">Hapus Keahlian?</h3>
              <p className="text-xs sm:text-sm text-stone-600">
                Yakin ingin menghapus <strong className="text-stone-900">{itemAkanDihapus.nilai}</strong> dari daftar keahlian?
              </p>
            </div>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setItemAkanDihapus(null)}
                className="px-4 py-2 rounded-xl border border-stone-300 bg-white hover:bg-stone-50 text-stone-700 text-sm font-bold min-h-[40px] cursor-pointer"
              >
                Tidak
              </button>
              <button
                type="button"
                onClick={() => {
                  hapusItemKategori(itemAkanDihapus.grupId, itemAkanDihapus.nilai);
                  setItemAkanDihapus(null);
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
