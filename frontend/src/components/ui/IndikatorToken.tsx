// Komponen IndikatorToken: menampilkan saldo kredit token AI pengguna secara bersih tanpa kotak latar berwarna dan popover rincian biaya simulasi.
import React, { useState, useEffect, useRef } from 'react';
import { Coins, Info, HelpCircle } from 'lucide-react';
import { useBahasa } from '../../i18n';

interface PropertiIndikatorToken {
  saldo: number;
}

export const IndikatorToken: React.FC<PropertiIndikatorToken> = ({ saldo }) => {
  const [bukaDetail, setBukaDetail] = useState(false);
  const kontainerRef = useRef<HTMLDivElement | null>(null);
  const { bahasa } = useBahasa();
  const isEn = bahasa === 'en';

  useEffect(() => {
    if (!bukaDetail) return;

    const tanganiKlikLuar = (e: MouseEvent) => {
      if (kontainerRef.current && !kontainerRef.current.contains(e.target as Node)) {
        setBukaDetail(false);
      }
    };

    const tanganiTombolEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setBukaDetail(false);
      }
    };

    document.addEventListener('mousedown', tanganiKlikLuar);
    document.addEventListener('keydown', tanganiTombolEsc);
    return () => {
      document.removeEventListener('mousedown', tanganiKlikLuar);
      document.removeEventListener('keydown', tanganiTombolEsc);
    };
  }, [bukaDetail]);

  return (
    <div ref={kontainerRef} className="relative inline-block text-left">
      <button
        type="button"
        onClick={() => setBukaDetail(!bukaDetail)}
        aria-expanded={bukaDetail}
        className="group inline-flex items-center gap-1.5 px-2 py-1.5 min-h-[44px] text-xs font-bold text-stone-900 hover:text-orange-800 rounded-lg transition-colors focus-visible:outline-2 focus-visible:outline-orange-700"
        title={isEn ? 'Click to view simulation token rates' : 'Klik untuk melihat rincian biaya token simulasi'}
      >
        <Coins className="w-4 h-4 text-orange-700 shrink-0" />
        <span className="font-mono font-bold">{saldo}</span>
        <span>Token</span>
        <HelpCircle className="w-3.5 h-3.5 text-stone-400 group-hover:text-orange-700 transition-colors shrink-0" />
      </button>

      {bukaDetail && (
        <div
          role="dialog"
          aria-label={isEn ? 'Your Token Balance' : 'Saldo Token Anda'}
          className="absolute right-0 mt-2 w-72 p-4 bg-white rounded-xl shadow-lg border border-stone-200 z-50 animate-in fade-in slide-in-from-top-1 duration-150"
        >
          <div className="flex items-center justify-between pb-2 mb-2 border-b border-stone-100">
            <span className="text-xs font-bold text-stone-900 flex items-center gap-1.5">
              <Coins className="w-4 h-4 text-orange-700" />
              <span>{isEn ? 'Your Token Balance' : 'Saldo Token Anda'}</span>
            </span>
            <span className="text-sm font-extrabold font-mono text-orange-800">{saldo}</span>
          </div>
          <p className="text-xs text-stone-600 mb-3 leading-relaxed">
            {isEn
              ? 'Tokens are used to run CV evaluations and adaptive AI interview sessions.'
              : 'Token digunakan untuk menjalankan analisis CV dan simulasi wawancara AI.'}
          </p>
          <div className="space-y-1.5 text-xs text-stone-700">
            <div className="flex justify-between py-1 border-b border-stone-100">
              <span>{isEn ? 'CV & Role Evaluation:' : 'Analisis CV & Role:'}</span>
              <span className="font-semibold font-mono text-stone-900">5 Token</span>
            </div>
            <div className="flex justify-between py-1 border-b border-stone-100">
              <span>{isEn ? 'Text Simulation Mode:' : 'Simulasi Mode Teks:'}</span>
              <span className="font-semibold font-mono text-stone-900">10 Token</span>
            </div>
            <div className="flex justify-between py-1 border-b border-stone-100">
              <span>{isEn ? 'Voice Simulation Mode:' : 'Simulasi Mode Suara:'}</span>
              <span className="font-semibold font-mono text-stone-900">15 Token</span>
            </div>
            <div className="flex justify-between py-1">
              <span>{isEn ? 'Video & Posture Studio:' : 'Simulasi Video & Avatar:'}</span>
              <span className="font-semibold font-mono text-stone-900">25 Token</span>
            </div>
          </div>
          <div className="mt-3 pt-2 border-t border-stone-100 flex items-center gap-1.5 text-xs text-orange-800 font-medium">
            <Info className="w-3.5 h-3.5 text-orange-700 shrink-0" />
            <span>{isEn ? 'Need more tokens? Contact our CSM team.' : 'Butuh tambahan token? Hubungi tim CSM.'}</span>
          </div>
        </div>
      )}
    </div>
  );
};
