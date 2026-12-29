// Komponen NotifikasiToast (FE-02, UX-03, UX-16):
// Standar UI Toast/Snackbar Mengambang (Floating) Reusable
// Mencegah Layout Shift, posisi konsisten di pojok kanan bawah (mobile & desktop),
// auto-dismiss dengan timer, dan mendukung aksi tutup manual.

import React, { useEffect } from 'react';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';

export type TipeToast = 'sukses' | 'gagal' | 'info';

export interface PropertiToast {
  tipe: TipeToast;
  pesan: string;
  onTutup: () => void;
  durasiMs?: number;
}

export const NotifikasiToast: React.FC<PropertiToast> = ({
  tipe,
  pesan,
  onTutup,
  durasiMs = 4000,
}) => {
  useEffect(() => {
    if (durasiMs <= 0) return;
    const timer = setTimeout(() => {
      onTutup();
    }, durasiMs);
    return () => clearTimeout(timer);
  }, [durasiMs, onTutup]);

  const konfigurasiVarian = {
    sukses: {
      warnaBg: 'bg-stone-900 text-white border-stone-800',
      warnaIkon: 'text-emerald-400',
      Ikon: CheckCircle2,
    },
    gagal: {
      warnaBg: 'bg-rose-950 text-white border-rose-800',
      warnaIkon: 'text-rose-400',
      Ikon: AlertCircle,
    },
    info: {
      warnaBg: 'bg-stone-900 text-white border-stone-800',
      warnaIkon: 'text-orange-400',
      Ikon: Info,
    },
  }[tipe];

  const { warnaBg, warnaIkon, Ikon } = konfigurasiVarian;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed z-[70] pointer-events-none bottom-[max(4.75rem,calc(env(safe-area-inset-bottom)+4.5rem))] md:bottom-6 right-3 sm:right-6 left-3 sm:left-auto flex justify-end"
    >
      <div
        className={`pointer-events-auto flex items-center gap-3 py-3 px-4 rounded-xl border shadow-xl max-w-[min(22rem,calc(100vw-1.5rem))] sm:max-w-sm w-auto transition-all animate-bounce-subtle ${warnaBg}`}
      >
        <Ikon className={`w-5 h-5 shrink-0 ${warnaIkon}`} />
        <span className="text-xs sm:text-sm font-medium leading-snug flex-1">
          {pesan}
        </span>
        <button
          type="button"
          onClick={onTutup}
          aria-label="Tutup notifikasi"
          className="text-stone-400 hover:text-white p-1 -mr-1 rounded-lg transition-colors focus:outline-none"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
