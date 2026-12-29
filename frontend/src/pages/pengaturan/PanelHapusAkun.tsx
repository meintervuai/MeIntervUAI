// Komponen PanelHapusAkun: Tab mandiri Hapus Akun dengan daftar konsekuensi faktual, saldo token aktual, dan pengaman 2 lapis.
import React from 'react';
import { AlertTriangle, User, FileText, Coins, Video, Trash2 } from 'lucide-react';
import { useBahasa } from '../../i18n';

interface PanelHapusAkunProps {
  targetKonfirmasi: string;
  saldoToken: number | null;
  pahamKonsekuensi: boolean;
  onUbahPaham: (val: boolean) => void;
  teksKonfirmasi: string;
  onUbahTeksKonfirmasi: (val: string) => void;
  sedangMenghapus: boolean;
  isDesktop: boolean;
  onEksekusiHapus: () => void;
}

export const PanelHapusAkun: React.FC<PanelHapusAkunProps> = ({
  targetKonfirmasi,
  saldoToken,
  pahamKonsekuensi,
  onUbahPaham,
  teksKonfirmasi,
  onUbahTeksKonfirmasi,
  sedangMenghapus,
  isDesktop,
  onEksekusiHapus,
}) => {
  const { t } = useBahasa();
  const h = t.pengaturan.hapusAkun;

  const teksCocok =
    Boolean(targetKonfirmasi) &&
    teksKonfirmasi.trim().toLowerCase() === targetKonfirmasi.toLowerCase();
  const siapHapus = pahamKonsekuensi && teksCocok && !sedangMenghapus;

  const daftarDampak = [
    { icon: User, judul: h.itemProfilJudul, desc: h.itemProfilDesc },
    { icon: FileText, judul: h.itemCvJudul, desc: h.itemCvDesc },
    {
      icon: Coins,
      judul:
        typeof saldoToken === 'number'
          ? `${h.itemTokenJudul} (${saldoToken} Token)`
          : h.itemTokenJudul,
      desc: h.itemTokenDesc,
    },
    { icon: Video, judul: h.itemRiwayatJudul, desc: h.itemRiwayatDesc },
  ];

  return (
    <div className="space-y-4 animate-fadeIn">
      {/* Peringatan Ringkas 1 Baris (Anti Redundansi & Bebas Kotak Berwarna) */}
      <div className="flex items-center gap-2 text-rose-700">
        <AlertTriangle className="w-4 h-4 shrink-0" />
        <p className="text-sm font-bold">{h.peringatanJudul}</p>
      </div>

      {/* Daftar 4 Kategori Data yang Hilang (2x2 Polos Tanpa Box Bersarang) */}
      <div className="border-y border-stone-200/80 py-4 space-y-2.5">
        <span className="text-xs font-bold uppercase tracking-wider text-stone-500 block">
          {h.daftarJudul}
        </span>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3">
          {daftarDampak.map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.judul} className="flex items-start gap-2.5">
                <Icon className="w-4 h-4 text-rose-700 shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <p className="text-sm font-bold text-stone-900 leading-snug">{item.judul}</p>
                  <p className="text-xs sm:text-[13px] text-stone-600 mt-0.5 leading-snug">{item.desc}</p>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Pengaman 2 Lapis Inline -> Pop-up Konfirmasi Akhir Ya/Tidak */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (siapHapus) onEksekusiHapus();
        }}
        className="space-y-3"
      >
        <label className="flex items-start gap-2.5 cursor-pointer select-none min-h-[44px] py-1">
          <input
            type="checkbox"
            checked={pahamKonsekuensi}
            onChange={(e) => onUbahPaham(e.target.checked)}
            className="mt-1 w-4 h-4 rounded border-stone-300 text-rose-700 focus:ring-rose-600 cursor-pointer shrink-0"
          />
          <span className="text-xs sm:text-sm font-semibold text-stone-800 leading-relaxed">
            {h.checkboxSetuju}
          </span>
        </label>

        <div className="space-y-1.5">
          <label className="block text-xs sm:text-sm font-semibold text-stone-700">
            {h.labelKetikKonfirmasi}{' '}
            <span className="font-mono font-bold text-rose-700 select-all">
              {targetKonfirmasi}
            </span>
          </label>
          <input
            type="text"
            value={teksKonfirmasi}
            onChange={(e) => onUbahTeksKonfirmasi(e.target.value)}
            placeholder={h.placeholderKonfirmasi}
            className="w-full px-3.5 py-2.5 text-base sm:text-[15px] text-stone-900 bg-white border border-stone-300 rounded-xl min-h-[44px] focus:outline-none focus:ring-2 focus:ring-rose-600 placeholder:text-stone-400"
          />
        </div>

        <div className={isDesktop ? 'flex justify-end pt-1' : 'pt-1'}>
          <button
            type="submit"
            disabled={!siapHapus}
            className={`${isDesktop ? 'px-5' : 'w-full'} font-bold min-h-[46px] rounded-xl text-sm inline-flex items-center justify-center gap-2 transition-colors ${
              siapHapus
                ? 'bg-rose-700 hover:bg-rose-800 text-white cursor-pointer shadow-sm'
                : 'bg-stone-200 text-stone-500 cursor-not-allowed'
            }`}
          >
            <Trash2 className="w-4 h-4 shrink-0" />
            <span>{sedangMenghapus ? h.sedangMenghapus : h.tombolHapus}</span>
          </button>
        </div>
      </form>
    </div>
  );
};
