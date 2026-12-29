// Komponen GrafikTrenWawancara: Grafik area SVG responsif perkembangan skor wawancara nyata antar sesi.
import React from 'react';
import { useBahasa } from '../../../i18n';

interface TitikSesi {
  skor_keseluruhan?: number;
}

interface GrafikTrenWawancaraProps {
  sesiKronologis: TitikSesi[];
  ariaLabel: string;
}

export const GrafikTrenWawancara: React.FC<GrafikTrenWawancaraProps> = ({
  sesiKronologis,
  ariaLabel,
}) => {
  const { t, bahasa } = useBahasa();
  const isEn = bahasa === 'en';
  const jumlah = sesiKronologis.length;
  if (jumlah === 0) return null;

  // Baseline 1 sesi: grafik penuh selebar kartu dengan titik nyata S1 + slot kosong putus-putus S2
  if (jumlah === 1) {
    const skor = Math.max(0, Math.min(100, sesiKronologis[0].skor_keseluruhan || 0));
    const y1 = 108 - (skor / 100) * 88;
    return (
      <div className="w-full">
        <div className="flex items-center justify-between gap-2 text-xs sm:text-sm mb-2">
          <span className="text-stone-600 font-semibold shrink-0">
            1 {isEn ? 'session' : 'sesi'}
          </span>
          <span className="text-stone-500 text-xs text-right leading-snug">
            {t.beranda.trenSatuSesiHint}
          </span>
        </div>
        <svg viewBox="0 0 480 138" className="w-full h-auto block" role="img" aria-label={ariaLabel}>
          <text x="0" y="24" fontSize="11" fill="#A8A29E">100</text>
          <text x="0" y="68" fontSize="11" fill="#A8A29E">50</text>
          <text x="0" y="112" fontSize="11" fill="#A8A29E">0</text>

          <line x1="28" y1="20" x2="478" y2="20" stroke="#E7E5E4" strokeDasharray="3 3" />
          <line x1="28" y1="64" x2="478" y2="64" stroke="#E7E5E4" strokeDasharray="3 3" />
          <line x1="28" y1="108" x2="478" y2="108" stroke="#D6D3D1" />

          <line
            x1="82"
            y1={y1.toFixed(1)}
            x2="424"
            y2={y1.toFixed(1)}
            stroke="#D6D3D1"
            strokeWidth="2"
            strokeDasharray="5 5"
          />

          <circle cx="82" cy={y1} r="5.5" fill="#FFFFFF" stroke="#c2410c" strokeWidth="2.6" />
          <text
            x="82"
            y={Math.max(14, y1 - 11)}
            textAnchor="middle"
            fontSize="12"
            fontWeight="700"
            fill="#1C1917"
          >
            {skor}
          </text>
          <text x="82" y="130" textAnchor="middle" fontSize="12" fontWeight="600" fill="#57534E">
            S1
          </text>

          <circle
            cx="424"
            cy={y1}
            r="5.5"
            fill="#FFFFFF"
            stroke="#A8A29E"
            strokeWidth="1.8"
            strokeDasharray="3 2.5"
          />
          <text
            x="424"
            y={Math.max(14, y1 - 11)}
            textAnchor="middle"
            fontSize="12"
            fontWeight="600"
            fill="#A8A29E"
          >
            ?
          </text>
          <text x="424" y="130" textAnchor="middle" fontSize="12" fill="#A8A29E">
            S2
          </text>
        </svg>
      </div>
    );
  }

  const deltaSkor =
    (sesiKronologis[jumlah - 1].skor_keseluruhan || 0) -
    (sesiKronologis[0].skor_keseluruhan || 0);

  const pts = sesiKronologis.map((s, idx) => {
    const x = 48 + (idx * 412) / (jumlah - 1);
    const skor = Math.max(0, Math.min(100, s.skor_keseluruhan || 0));
    const y = 108 - (skor / 100) * 88;
    return { x, y, skor, label: `S${idx + 1}` };
  });

  const lineD = pts
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(' ');
  const areaD = `${lineD} L ${pts[pts.length - 1].x.toFixed(1)} 108 L ${pts[0].x.toFixed(1)} 108 Z`;

  return (
    <div className="w-full">
      <div className="flex items-center justify-between text-xs sm:text-sm mb-2">
        <span className="text-stone-600 font-semibold">{jumlah} {isEn ? 'sessions' : 'sesi'}</span>
        <span
          className={`font-mono font-bold tabular-nums ${
            deltaSkor >= 0 ? 'text-orange-700' : 'text-stone-600'
          }`}
        >
          {deltaSkor >= 0 ? `+${deltaSkor}` : deltaSkor} {isEn ? 'pts' : 'poin'}
        </span>
      </div>
      <svg viewBox="0 0 480 138" className="w-full h-auto block" role="img" aria-label={ariaLabel}>
        <defs>
          <linearGradient id="berandaTrenGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#c2410c" stopOpacity="0.2" />
            <stop offset="100%" stopColor="#c2410c" stopOpacity="0.01" />
          </linearGradient>
        </defs>
        <text x="0" y="24" fontSize="11" fill="#A8A29E">100</text>
        <text x="0" y="68" fontSize="11" fill="#A8A29E">50</text>
        <text x="0" y="112" fontSize="11" fill="#A8A29E">0</text>
        <line x1="28" y1="20" x2="478" y2="20" stroke="#E7E5E4" strokeDasharray="3 3" />
        <line x1="28" y1="64" x2="478" y2="64" stroke="#E7E5E4" strokeDasharray="3 3" />
        <line x1="28" y1="108" x2="478" y2="108" stroke="#D6D3D1" />
        <path d={areaD} fill="url(#berandaTrenGrad)" />
        <path
          d={lineD}
          fill="none"
          stroke="#c2410c"
          strokeWidth="2.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {pts.map((p, idx) => (
          <g key={idx}>
            <circle cx={p.x} cy={p.y} r="5" fill="#FFFFFF" stroke="#c2410c" strokeWidth="2.5" />
            <text
              x={p.x}
              y={Math.max(14, p.y - 11)}
              textAnchor="middle"
              fontSize="12"
              fontWeight="700"
              fill="#1C1917"
            >
              {p.skor}
            </text>
            <text x={p.x} y="130" textAnchor="middle" fontSize="12" fontWeight="600" fill="#57534E">
              {p.label}
            </text>
          </g>
        ))}
      </svg>
    </div>
  );
};
