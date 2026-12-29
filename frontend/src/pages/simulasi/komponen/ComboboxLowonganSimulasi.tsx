// ComboboxLowonganSimulasi.tsx - Pemilih Lowongan dari Katalog Jobs + Editor Konteks Perusahaan
// Memungkinkan kandidat memilih langsung lowongan dari katalog MeIntervUAI (0 ms dari cache lokal
// + tarik deskripsi & kebutuhan asli via POST /api/lowongan/detail) atau mengisi manual.
// Patuh UX-21 (Zero Colored Text Box), FE-04 (Dwibahasa ID/EN), dan FE-07 (Skeleton Shimmer).

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Building2,
  Check,
  ChevronDown,
  ChevronUp,
  Plus,
  Search,
  X,
} from 'lucide-react';
import { api } from '../../../services/api';
import { useBahasa } from '../../../i18n';
import type { KonteksLowonganSimulasi } from './types';

interface ItemKatalogRingkas {
  id: string;
  judul: string;
  perusahaan: string;
  lokasi: string;
  tipe_kerja: string;
  sumber: string;
  url_asli: string;
  pendidikan_min?: string;
  pengalaman_min_tahun?: number;
  kata_kunci?: string[];
  deskripsi_singkat?: string;
}

interface PropertiComboboxLowongan {
  penggunaId?: string;
  targetRole: string;
  onUbahTargetRole: (role: string) => void;
  konteksLowongan: KonteksLowonganSimulasi | null;
  onUbahKonteksLowongan: (konteks: KonteksLowonganSimulasi | null) => void;
}

export const ComboboxLowonganSimulasi: React.FC<PropertiComboboxLowongan> = ({
  penggunaId,
  targetRole,
  onUbahTargetRole,
  konteksLowongan,
  onUbahKonteksLowongan,
}) => {
  const { t, bahasa } = useBahasa();
  const bahasaAktif: 'id' | 'en' = bahasa === 'en' ? 'en' : 'id';
  const [panelTerbuka, setPanelTerbuka] = useState(false);
  const [editorTerbuka, setEditorTerbuka] = useState(false);
  const [dropdownTerbuka, setDropdownTerbuka] = useState(false);
  const [bukaKeAtas, setBukaKeAtas] = useState(false);
  const [kataCari, setKataCari] = useState('');
  const [katalog, setKatalog] = useState<ItemKatalogRingkas[]>(() => {
    try {
      const raw = localStorage.getItem(`intervu_lowongan_cache_${penggunaId || 'guest'}`);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {}
    return [];
  });
  const [sedangMuatKatalog, setSedangMuatKatalog] = useState(false);
  const [sedangMuatDetail, setSedangMuatDetail] = useState(false);

  const wrapperDropdownRef = useRef<HTMLDivElement>(null);
  const permintaanDetailRef = useRef(0);

  const tampilPanel = Boolean(konteksLowongan) || panelTerbuka;

  // Tutup dropdown saat klik di luar atau tekan Escape + deteksi auto-flip ke atas bila ruang bawah sempit
  useEffect(() => {
    if (!dropdownTerbuka) return;
    const hitungArahDropdown = () => {
      const el = wrapperDropdownRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const ruangBawah = window.innerHeight - rect.bottom;
      const ruangAtas = rect.top;
      setBukaKeAtas(ruangBawah < 260 && ruangAtas > ruangBawah);
    };
    hitungArahDropdown();
    const tanganiKlikLuar = (e: MouseEvent) => {
      if (wrapperDropdownRef.current && !wrapperDropdownRef.current.contains(e.target as Node)) {
        setDropdownTerbuka(false);
      }
    };
    const tanganiEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDropdownTerbuka(false);
    };
    document.addEventListener('mousedown', tanganiKlikLuar);
    window.addEventListener('keydown', tanganiEsc);
    window.addEventListener('resize', hitungArahDropdown);
    window.addEventListener('scroll', hitungArahDropdown, true);
    return () => {
      document.removeEventListener('mousedown', tanganiKlikLuar);
      window.removeEventListener('keydown', tanganiEsc);
      window.removeEventListener('resize', hitungArahDropdown);
      window.removeEventListener('scroll', hitungArahDropdown, true);
    };
  }, [dropdownTerbuka]);

  // Sinkronkan katalog lowongan saat panel dibuka dan cache lokal masih kosong
  useEffect(() => {
    if (!tampilPanel || katalog.length > 0 || sedangMuatKatalog) return;
    let aktif = true;
    setSedangMuatKatalog(true);
    api
      .cariLowongan()
      .then((res) => {
        if (!aktif) return;
        if (res?.status === 'sukses' && Array.isArray(res.data)) {
          setKatalog(res.data);
          try {
            localStorage.setItem(
              `intervu_lowongan_cache_${penggunaId || 'guest'}`,
              JSON.stringify(res.data)
            );
          } catch {}
        }
      })
      .catch(() => {})
      .finally(() => {
        if (aktif) setSedangMuatKatalog(false);
      });
    return () => {
      aktif = false;
    };
  }, [tampilPanel, katalog.length, sedangMuatKatalog, penggunaId]);

  const hasilFilter = useMemo(() => {
    const q = kataCari.trim().toLowerCase();
    const daftar = q
      ? katalog.filter((item) => {
          const teks = [
            item.judul,
            item.perusahaan,
            item.lokasi,
            item.sumber,
            ...(item.kata_kunci || []),
          ]
            .join(' ')
            .toLowerCase();
          return teks.includes(q);
        })
      : katalog;
    return daftar.slice(0, 25);
  }, [katalog, kataCari]);

  const tanganiPilihLowongan = (item: ItemKatalogRingkas) => {
    setDropdownTerbuka(false);
    setKataCari('');
    setPanelTerbuka(true);
    onUbahTargetRole(item.judul);

    const konteksAwal: KonteksLowonganSimulasi = {
      judul: item.judul,
      perusahaan: item.perusahaan,
      lokasi: item.lokasi,
      tipe_kerja: item.tipe_kerja,
      sumber: item.sumber,
      url_asli: item.url_asli,
      ringkasan_kebutuhan: '',
      deskripsi_lengkap: '',
      sumber_detail: 'katalog',
    };
    onUbahKonteksLowongan(konteksAwal);

    const idRequest = ++permintaanDetailRef.current;
    setSedangMuatDetail(true);

    api
      .ambilDetailLowongan({
        url_asli: item.url_asli,
        sumber: item.sumber,
        judul: item.judul,
        perusahaan: item.perusahaan,
        lokasi: item.lokasi,
        tipe_kerja: item.tipe_kerja,
        pendidikan_min: item.pendidikan_min,
        pengalaman_min_tahun: item.pengalaman_min_tahun,
        kata_kunci: item.kata_kunci,
        bahasa: bahasaAktif,
      })
      .then((res) => {
        if (permintaanDetailRef.current !== idRequest) return;
        if (res?.status === 'sukses') {
          onUbahKonteksLowongan({
            ...konteksAwal,
            industri: res.industri || '',
            level_senioritas: res.level_senioritas || '',
            tipe_kontrak: res.tipe_kontrak || '',
            ringkasan_kebutuhan: res.ringkasan_kebutuhan || res.deskripsi_lengkap || konteksAwal.ringkasan_kebutuhan,
            deskripsi_lengkap: res.deskripsi_lengkap || konteksAwal.deskripsi_lengkap,
            sumber_detail: res.sumber_detail === 'portal_asli' ? 'portal_asli' : 'katalog',
          });
        }
      })
      .catch(() => {})
      .finally(() => {
        if (permintaanDetailRef.current === idRequest) {
          setSedangMuatDetail(false);
        }
      });
  };

  const tanganiLepasKonteks = () => {
    permintaanDetailRef.current += 1;
    setSedangMuatDetail(false);
    setDropdownTerbuka(false);
    setEditorTerbuka(false);
    setPanelTerbuka(false);
    setKataCari('');
    onUbahKonteksLowongan(null);
  };

  const perbaruiManual = (patch: Partial<KonteksLowonganSimulasi>) => {
    const dasar: KonteksLowonganSimulasi = konteksLowongan || {
      judul: targetRole,
      perusahaan: '',
      ringkasan_kebutuhan: '',
      sumber_detail: 'manual',
    };
    onUbahKonteksLowongan({
      ...dasar,
      ...patch,
    });
  };

  if (!tampilPanel) {
    return (
      <button
        type="button"
        onClick={() => setPanelTerbuka(true)}
        className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-stone-600 hover:text-orange-700 transition-colors min-h-[40px] cursor-pointer"
      >
        <Plus className="w-4 h-4 shrink-0" />
        <span>{t.simulasiWawancara.konteksLowonganTambahManual}</span>
      </button>
    );
  }

  return (
    <div className="rounded-xl border border-stone-200 bg-white p-3.5 space-y-3">
      {/* Header Panel */}
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 space-y-0.5">
          <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-orange-700">
            <Building2 className="w-3.5 h-3.5 shrink-0" />
            <span>{t.simulasiWawancara.konteksLowonganKicker}</span>
          </div>
          {konteksLowongan?.perusahaan && (
            <p className="text-sm font-bold text-stone-900 leading-snug break-words">
              {konteksLowongan.perusahaan}
            </p>
          )}
          {konteksLowongan && (konteksLowongan.tipe_kerja || konteksLowongan.lokasi || konteksLowongan.industri) && (
            <p className="text-xs text-stone-500 leading-snug">
              {[konteksLowongan.tipe_kerja, konteksLowongan.lokasi, konteksLowongan.industri]
                .filter(Boolean)
                .join(' · ')}
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={tanganiLepasKonteks}
          className="inline-flex items-center gap-1 text-xs font-semibold text-stone-500 hover:text-stone-900 min-h-[36px] px-2 rounded-lg cursor-pointer shrink-0"
        >
          <X className="w-3.5 h-3.5" />
          <span>{t.simulasiWawancara.konteksLowonganLepas}</span>
        </button>
      </div>

      {/* Combobox Pencarian Lowongan dari Katalog Jobs */}
      <div className="relative" ref={wrapperDropdownRef}>
        <div className="relative">
          <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            role="combobox"
            aria-expanded={dropdownTerbuka}
            aria-autocomplete="list"
            value={kataCari}
            onFocus={() => setDropdownTerbuka(true)}
            onChange={(e) => {
              setKataCari(e.target.value);
              setDropdownTerbuka(true);
            }}
            placeholder={t.simulasiWawancara.konteksLowonganComboboxPlaceholder}
            className="w-full pl-9 pr-9 py-2 rounded-lg border border-stone-200 text-base sm:text-sm text-stone-900 bg-white placeholder-stone-400 focus:ring-2 focus:ring-orange-500/20 focus:border-orange-600 outline-none min-h-[44px]"
          />
          <button
            type="button"
            tabIndex={-1}
            aria-label={t.simulasiWawancara.konteksLowonganComboboxPlaceholder}
            onClick={() => setDropdownTerbuka((prev) => !prev)}
            className="absolute right-1.5 top-1/2 -translate-y-1/2 w-8 h-8 flex items-center justify-center text-stone-400 hover:text-stone-700 cursor-pointer"
          >
            <ChevronDown className={`w-4 h-4 transition-transform ${dropdownTerbuka ? 'rotate-180' : ''}`} />
          </button>
        </div>

        {dropdownTerbuka && (
          <div
            role="listbox"
            className={`absolute left-0 right-0 bg-white border border-stone-200 rounded-xl shadow-lg max-h-56 overflow-y-auto z-40 divide-y divide-stone-100 ${
              bukaKeAtas ? 'bottom-full mb-1.5' : 'top-full mt-1.5'
            }`}
          >
            {sedangMuatKatalog ? (
              <div className="p-3 space-y-2 animate-pulse">
                <div className="h-4 bg-stone-200/80 rounded w-3/4" />
                <div className="h-3 bg-stone-100 rounded w-1/2" />
                <div className="h-4 bg-stone-200/80 rounded w-2/3 mt-2" />
              </div>
            ) : hasilFilter.length === 0 ? (
              <p className="px-3.5 py-3 text-xs text-stone-500">
                {t.simulasiWawancara.konteksLowonganComboboxKosong}
              </p>
            ) : (
              hasilFilter.map((item) => {
                const terpilih = Boolean(
                  konteksLowongan &&
                    ((konteksLowongan.url_asli && konteksLowongan.url_asli === item.url_asli) ||
                      (konteksLowongan.judul === item.judul && konteksLowongan.perusahaan === item.perusahaan))
                );
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="option"
                    aria-selected={terpilih}
                    onClick={() => tanganiPilihLowongan(item)}
                    className="w-full px-3.5 py-2.5 text-left hover:bg-stone-50 transition-colors flex items-start justify-between gap-2 min-h-[44px] cursor-pointer"
                  >
                    <div className="min-w-0">
                      <p className="text-xs sm:text-sm font-bold text-stone-900 leading-snug break-words">
                        {item.judul}
                      </p>
                      <p className="text-xs text-stone-500 leading-snug mt-0.5">
                        {item.perusahaan} · {item.sumber} · {item.lokasi}
                      </p>
                    </div>
                    {terpilih && <Check className="w-4 h-4 text-orange-700 shrink-0 mt-0.5" />}
                  </button>
                );
              })
            )}
          </div>
        )}
      </div>

      {/* Status Loading Detail Portal atau Ringkasan Siap Bina */}
      {sedangMuatDetail ? (
        <div aria-busy="true" className="space-y-1.5 animate-pulse pt-0.5">
          <div className="h-3 bg-stone-200/80 rounded w-2/3" />
          <div className="h-3 bg-stone-100 rounded w-full" />
        </div>
      ) : konteksLowongan?.perusahaan ? (
        <p className="text-xs text-stone-600 leading-relaxed">
          {t.simulasiWawancara.konteksLowonganSiapBina}
        </p>
      ) : null}

      {/* Toggle Lihat / Ubah Manual */}
      <button
        type="button"
        onClick={() => setEditorTerbuka((prev) => !prev)}
        className="inline-flex items-center gap-1 text-xs font-bold text-orange-700 hover:text-orange-800 cursor-pointer min-h-[32px]"
      >
        {editorTerbuka ? (
          <>
            <ChevronUp className="w-3.5 h-3.5" />
            <span>{t.simulasiWawancara.konteksLowonganTutupKebutuhan}</span>
          </>
        ) : (
          <>
            <ChevronDown className="w-3.5 h-3.5" />
            <span>{t.simulasiWawancara.konteksLowonganLihatKebutuhan}</span>
          </>
        )}
      </button>

      {editorTerbuka && (
        <div className="space-y-2 pt-2 border-t border-stone-100">
          <input
            type="text"
            value={konteksLowongan?.perusahaan || ''}
            onChange={(e) => perbaruiManual({ perusahaan: e.target.value })}
            placeholder={t.simulasiWawancara.konteksLowonganPerusahaanPlaceholder}
            className="w-full px-3 py-2 rounded-lg border border-stone-200 text-base sm:text-sm text-stone-900 bg-white placeholder-stone-400 focus:ring-2 focus:ring-orange-500/20 focus:border-orange-600 outline-none min-h-[44px]"
          />
          <textarea
            rows={4}
            value={konteksLowongan?.ringkasan_kebutuhan || ''}
            onChange={(e) =>
              perbaruiManual({
                ringkasan_kebutuhan: e.target.value,
                deskripsi_lengkap: e.target.value,
              })
            }
            placeholder={t.simulasiWawancara.konteksLowonganKebutuhanPlaceholder}
            className="w-full px-3 py-2 rounded-lg border border-stone-200 text-base sm:text-sm text-stone-800 bg-white placeholder-stone-400 focus:ring-2 focus:ring-orange-500/20 focus:border-orange-600 outline-none leading-relaxed resize-y"
          />
        </div>
      )}
    </div>
  );
};
