import React, { useState, useEffect, useLayoutEffect, useRef } from 'react';
import { User, ZoomIn, ZoomOut, RotateCcw, Maximize2 } from 'lucide-react';
import { useBahasa } from '../../../i18n';
import { ItemEdukasi } from './FormEdukasiCV';
import { ItemPengalaman, KategoriPengalaman, URUTAN_KATEGORI_PENGALAMAN } from './FormPengalamanCV';
import { ItemProyek, KategoriProyek, URUTAN_KATEGORI_PROYEK } from './FormProyekCV';
import { KonfigurasiVisualCV } from '../tipePengaturanCV';

interface PropertiPratinjauKertasATS {
  namaLengkap: string;
  targetRole: string;
  emailKontak: string;
  teleponKontak: string;
  domisiliKontak: string;
  linkedinKontak: string;
  tempatTanggalLahir?: string;
  githubKontak?: string;
  portofolioKontak?: string;
  ringkasan: string;
  daftarEdukasi: ItemEdukasi[];
  daftarPengalaman: ItemPengalaman[];
  daftarProyek: ItemProyek[];
  daftarKeahlian: string[];
  konfigurasiVisual?: KonfigurasiVisualCV;
}

export const PratinjauKertasATS: React.FC<PropertiPratinjauKertasATS> = ({
  namaLengkap,
  targetRole,
  emailKontak,
  teleponKontak,
  domisiliKontak,
  linkedinKontak,
  tempatTanggalLahir = '',
  githubKontak = '',
  portofolioKontak = '',
  ringkasan,
  daftarEdukasi,
  daftarPengalaman,
  daftarProyek,
  daftarKeahlian,
  konfigurasiVisual,
}) => {
  const { t } = useBahasa();
  // State skala zoom (default 0.50 / 50% dengan range 50% - 150% kenaikan 10%)
  const [zoomScale, setZoomScale] = useState<number>(0.50);
  const sheetRef = useRef<HTMLDivElement | null>(null);

  const perbesar = () => setZoomScale((prev) => Math.min(Number((prev + 0.1).toFixed(2)), 1.5));
  const perkecil = () => setZoomScale((prev) => Math.max(Number((prev - 0.1).toFixed(2)), 0.5));
  const resetNormal = () => setZoomScale(1.0);
  const resetKompak = () => setZoomScale(0.50);

  // Default values jika konfigurasiVisual belum dipassing
  const templateId = konfigurasiVisual?.templateId || 'ivy_classic';
  const ukuranKertas = konfigurasiVisual?.ukuranKertas || 'a4';
  const marginMode = konfigurasiVisual?.margin || 'standar';
  const warnaAksen = konfigurasiVisual?.warnaAksen || '#111827';
  // Dimensi fisik lembar dokumen asli (A4 ISO 216: 210mm x 297mm, US Letter: 8.5in x 11in)
  const MM_TO_PX = 96 / 25.4;
  const lebarKertasMm = ukuranKertas === 'letter' ? 215.9 : 210;
  const tinggiKertasMm = ukuranKertas === 'letter' ? 279.4 : 297;
  const lebarKertasCss = ukuranKertas === 'letter' ? '8.5in' : '210mm';
  const tinggiKertasCss = ukuranKertas === 'letter' ? '11in' : '297mm';
  const marginMm = templateId === 'modern_ats' ? 0 : marginMode === 'kompak' ? 12 : marginMode === 'lega' ? 24 : 18;
  const gapAntarKertasMm = templateId === 'modern_ats' ? 0 : 6;
  const strideHalamanMm = tinggiKertasMm + gapAntarKertasMm;

  // State dinamis tinggi dokumen & jumlah halaman (dengan margin otomatis antar-halaman di Preview)
  const [tinggiKontenMm, setTinggiKontenMm] = useState<number>(tinggiKertasMm);
  const [jumlahHalaman, setJumlahHalaman] = useState<number>(1);
  const sedangTataUlangRef = useRef<boolean>(false);

  const tataUlangHalamanPreview = () => {
    const el = sheetRef.current;
    if (!el || sedangTataUlangRef.current) return;

    sedangTataUlangRef.current = true;
    try {
      const pxPerMm = el.offsetWidth > 0 ? el.offsetWidth / lebarKertasMm : MM_TO_PX;

      // Reset seluruh dorongan margin halaman preview sebelumnya sebelum mengukur ulang
      el.querySelectorAll<HTMLElement>('[data-cv-preview-pushed="true"]').forEach((node) => {
        node.style.marginTop = '';
        node.removeAttribute('data-cv-preview-pushed');
      });

      let tinggiAktualMm = Math.max(el.scrollHeight / pxPerMm, tinggiKertasMm);

      if (templateId !== 'modern_ats') {
        const ambilOffsetTopRelatif = (node: HTMLElement): number => {
          let total = 0;
          let cur: HTMLElement | null = node;
          while (cur && cur !== el) {
            total += cur.offsetTop;
            cur = cur.offsetParent as HTMLElement | null;
          }
          return total;
        };

        const daftarBlok = Array.from(el.querySelectorAll<HTMLElement>('[data-cv-flow-item="true"]'));

        for (let i = 0; i < daftarBlok.length; i += 1) {
          const blok = daftarBlok[i];
          const topPx = ambilOffsetTopRelatif(blok);
          let tinggiCekPx = blok.offsetHeight;

          // Cegah heading section tertinggal sendirian di bagian bawah halaman
          if (blok.getAttribute('data-cv-flow-heading') === 'true' && i + 1 < daftarBlok.length) {
            const blokBerikut = daftarBlok[i + 1];
            const bottomBerikutPx = ambilOffsetTopRelatif(blokBerikut) + blokBerikut.offsetHeight;
            tinggiCekPx = Math.max(tinggiCekPx, bottomBerikutPx - topPx);
          }

          const posisiAtasMm = topPx / pxPerMm;
          const indeksHalaman = Math.max(0, Math.floor(posisiAtasMm / strideHalamanMm));
          const batasBawahIsiPx = (indeksHalaman * strideHalamanMm + tinggiKertasMm - marginMm) * pxPerMm;

          // Jika blok melewati batas bawah area isi halaman saat ini, dorong ke awal area isi halaman berikutnya
          if (topPx + tinggiCekPx > batasBawahIsiPx + 1) {
            const awalIsiHalamanBerikutnyaPx = ((indeksHalaman + 1) * strideHalamanMm + marginMm) * pxPerMm;
            const deltaPx = Math.ceil(awalIsiHalamanBerikutnyaPx - topPx);
            if (deltaPx > 0) {
              const marginSaatIni = parseFloat(window.getComputedStyle(blok).marginTop) || 0;
              blok.style.marginTop = `${marginSaatIni + deltaPx}px`;
              blok.setAttribute('data-cv-preview-pushed', 'true');
            }
          }
        }

        // Hitung tinggi isi nyata dari blok terakhir agar halaman bisa menyusut kembali saat item dihapus
        if (daftarBlok.length > 0) {
          const blokTerakhir = daftarBlok[daftarBlok.length - 1];
          const bawahTerakhirPx = ambilOffsetTopRelatif(blokTerakhir) + blokTerakhir.offsetHeight;
          tinggiAktualMm = Math.max(bawahTerakhirPx / pxPerMm + marginMm, tinggiKertasMm);
        }
      }

      const totalHalaman =
        templateId === 'modern_ats'
          ? Math.max(1, Math.ceil((tinggiAktualMm - 2) / tinggiKertasMm))
          : Math.max(1, Math.ceil((tinggiAktualMm - 2) / strideHalamanMm));
      const tinggiTotalMm =
        templateId === 'modern_ats'
          ? Math.max(tinggiAktualMm, totalHalaman * tinggiKertasMm)
          : totalHalaman * tinggiKertasMm + (totalHalaman - 1) * gapAntarKertasMm;

      setJumlahHalaman(totalHalaman);
      setTinggiKontenMm(tinggiTotalMm);
    } finally {
      sedangTataUlangRef.current = false;
    }
  };

  useLayoutEffect(() => {
    tataUlangHalamanPreview();
  }, [
    templateId,
    ukuranKertas,
    marginMode,
    marginMm,
    tinggiKertasMm,
    strideHalamanMm,
    namaLengkap,
    targetRole,
    emailKontak,
    teleponKontak,
    domisiliKontak,
    linkedinKontak,
    tempatTanggalLahir,
    githubKontak,
    portofolioKontak,
    ringkasan,
    daftarEdukasi,
    daftarPengalaman,
    daftarProyek,
    daftarKeahlian,
    konfigurasiVisual,
  ]);

  useEffect(() => {
    const el = sheetRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;

    let frameId: number | null = null;
    const observer = new ResizeObserver(() => {
      if (sedangTataUlangRef.current) return;
      if (frameId !== null) window.cancelAnimationFrame(frameId);
      frameId = window.requestAnimationFrame(() => {
        tataUlangHalamanPreview();
      });
    });
    observer.observe(el);

    return () => {
      if (frameId !== null) window.cancelAnimationFrame(frameId);
      observer.disconnect();
    };
  }, [templateId, ukuranKertas, marginMode, marginMm, tinggiKertasMm, strideHalamanMm]);
  // Clamping ukuran font sesuai standar resmi ATS (mencegah teks meledak / font size 0 atau 100)
  const sizeTitle = Math.min(Math.max(Number(konfigurasiVisual?.ukuranTitle) || 24, 20), 28);
  const sizeSubtitle = Math.min(Math.max(Number(konfigurasiVisual?.ukuranSubtitle) || 14, 12), 16);
  const sizeH1 = Math.min(Math.max(Number(konfigurasiVisual?.ukuranH1) || 14, 13), 18);
  const sizeH2H3 = Math.min(Math.max(Number(konfigurasiVisual?.ukuranH2H3) || 12, 11), 14);
  const sizeBody = Math.min(Math.max(Number(konfigurasiVisual?.ukuranBody) || 11, 10), 12);

  // Margin padding mapping 1:1 dengan pilihan Pengaturan CV & @page PDF (12mm, 18mm, 24mm)
  const paddingStyle = templateId === 'modern_ats' ? undefined : `${marginMm}mm`;

  // Warna elemen terperinci (fallback ke warnaAksen jika belum diatur)
  const warnaHeading = konfigurasiVisual?.warnaHeading || warnaAksen;
  const warnaGaris = konfigurasiVisual?.warnaGaris || (warnaAksen !== '#111827' ? warnaAksen : '#e5e7eb');
  const warnaTeks = konfigurasiVisual?.warnaTeks || '#1f2937';

  // Font family mapping
  const jenisFont = konfigurasiVisual?.jenisFont || (templateId === 'ivy_classic' ? 'times' : 'inter');
  const fontClass = 
    jenisFont === 'times' ? 'font-serif' :
    jenisFont === 'georgia' ? 'font-serif' :
    jenisFont === 'garamond' ? 'font-serif' :
    'font-sans';

  const fontFamilyStyle = 
    jenisFont === 'times' ? '"Times New Roman", Times, serif' :
    jenisFont === 'georgia' ? 'Georgia, serif' :
    jenisFont === 'garamond' ? 'Garamond, "Hoefler Text", Times, serif' :
    jenisFont === 'roboto' ? 'Roboto, sans-serif' :
    'Inter, system-ui, sans-serif';

  // Filter item yang sepenuhnya kosong agar draf baru yang belum diisi tidak memunculkan placeholder mentah di kertas CV
  const edukasiTerisi = daftarEdukasi.filter(
    (e) => e.institusi.trim() || e.jurusan.trim() || e.gelar.trim() || e.tahun.trim() || e.ipk.trim()
  );
  const pengalamanTerisi = daftarPengalaman.filter(
    (p) => p.perusahaan.trim() || p.posisi.trim() || p.periode.trim() || p.deskripsi.trim()
  );
  const proyekTerisi = daftarProyek.filter(
    (p) => p.nama.trim() || p.teknologi.trim() || p.deskripsi.trim()
  );

  // Peta judul heading dinamis per kategori Pengalaman & Proyek (bawaan + kustom tulis sendiri)
  const labelKategoriPengalaman: Record<Exclude<KategoriPengalaman, 'kustom'>, string> = {
    kerja: t.cvBuilder.katPengalamanKerja,
    magang: t.cvBuilder.katPengalamanMagang,
    freelance: t.cvBuilder.katPengalamanFreelance,
    organisasi: t.cvBuilder.katPengalamanOrganisasi,
    kepanitiaan: t.cvBuilder.katPengalamanKepanitiaan,
  };

  const labelKategoriProyek: Record<Exclude<KategoriProyek, 'kustom'>, string> = {
    portofolio: t.cvBuilder.katProyekPortofolio,
    akademik: t.cvBuilder.katProyekAkademik,
    kompetisi: t.cvBuilder.katProyekKompetisi,
    publikasi: t.cvBuilder.katProyekPublikasi,
  };

  const grupPengalamanBawaan = URUTAN_KATEGORI_PENGALAMAN.map((kat) => ({
    kategori: kat as string,
    judul: labelKategoriPengalaman[kat],
    items: pengalamanTerisi.filter((exp) => (exp.kategori || 'kerja') === kat),
  })).filter((g) => g.items.length > 0);

  const petaPengalamanKustom = new Map<string, { judul: string; items: ItemPengalaman[] }>();
  pengalamanTerisi
    .filter((exp) => exp.kategori === 'kustom')
    .forEach((exp) => {
      const judulBersih = exp.kategoriKustom?.trim() || t.cvBuilder.katPengalamanKerja;
      const kunci = `kustom_${judulBersih.toLowerCase()}`;
      const grupAda = petaPengalamanKustom.get(kunci);
      if (grupAda) {
        grupAda.items.push(exp);
      } else {
        petaPengalamanKustom.set(kunci, { judul: judulBersih, items: [exp] });
      }
    });

  const grupPengalaman = [
    ...grupPengalamanBawaan,
    ...Array.from(petaPengalamanKustom.entries()).map(([kunci, val]) => ({
      kategori: kunci,
      judul: val.judul,
      items: val.items,
    })),
  ];

  const grupProyekBawaan = URUTAN_KATEGORI_PROYEK.map((kat) => ({
    kategori: kat as string,
    judul: labelKategoriProyek[kat],
    items: proyekTerisi.filter((proj) => (proj.kategori || 'portofolio') === kat),
  })).filter((g) => g.items.length > 0);

  const petaProyekKustom = new Map<string, { judul: string; items: ItemProyek[] }>();
  proyekTerisi
    .filter((proj) => proj.kategori === 'kustom')
    .forEach((proj) => {
      const judulBersih = proj.kategoriKustom?.trim() || t.cvBuilder.katProyekPortofolio;
      const kunci = `kustom_${judulBersih.toLowerCase()}`;
      const grupAda = petaProyekKustom.get(kunci);
      if (grupAda) {
        grupAda.items.push(proj);
      } else {
        petaProyekKustom.set(kunci, { judul: judulBersih, items: [proj] });
      }
    });

  const grupProyek = [
    ...grupProyekBawaan,
    ...Array.from(petaProyekKustom.entries()).map(([kunci, val]) => ({
      kategori: kunci,
      judul: val.judul,
      items: val.items,
    })),
  ];

  // Header alignment
  const isCenteredHeader = templateId === 'ivy_classic';

  // Pecah deskripsi multi-baris menjadi daftar poin ATS bersih (cegah bullet ganda)
  const pecahPoinDeskripsi = (teks: string): string[] =>
    teks
      .split(/\r?\n/)
      .map((baris) => baris.trim().replace(/^([•\-*]\s*)+/, '').trim())
      .filter((baris) => baris.length > 0);

  const renderDaftarPoin = (teks: string, kelasTeks: string) => {
    const daftarPoin = pecahPoinDeskripsi(teks);
    if (daftarPoin.length === 0) return null;
    return (
      <ul
        className={`list-disc pl-4 space-y-0.5 leading-relaxed pt-0.5 ${kelasTeks}`}
        style={{ fontSize: `${sizeBody}px` }}
      >
        {daftarPoin.map((poin, idxPoin) => (
          <li key={idxPoin} className="pl-0.5">
            {poin}
          </li>
        ))}
      </ul>
    );
  };

  // Toolbar Kontrol Zoom Ringkas & Ergonomis (Menampilkan persentase dinamis yang aktif)
  const bilahKontrolZoom = (
    <div className="flex items-center justify-between gap-2 p-2 mb-3 bg-stone-100/90 rounded-xl border border-stone-200/90 print:hidden select-none">
      <div className="flex items-center gap-2">
        <span className="text-xs text-stone-700 font-bold px-1">{t.cvBuilder.tabPratinjau}</span>
        <span className="text-xs font-mono font-bold text-orange-800">
          {Math.round(zoomScale * 100)}%
        </span>
        <span className="text-stone-300" aria-hidden="true">·</span>
        <span className="text-xs font-mono font-semibold text-stone-600">
          {jumlahHalaman} {jumlahHalaman > 1 ? t.cvBuilder.halamanJamak : t.cvBuilder.halamanTunggal}
        </span>
      </div>

      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={perkecil}
          disabled={zoomScale <= 0.5}
          title={t.cvBuilder.zoomOutLabel}
          className="p-1.5 rounded-lg border border-stone-200 bg-white hover:bg-stone-50 text-stone-700 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors shadow-2xs"
        >
          <ZoomOut className="w-3.5 h-3.5" />
        </button>

        <button
          type="button"
          onClick={perbesar}
          disabled={zoomScale >= 1.5}
          title={t.cvBuilder.zoomInLabel}
          className="p-1.5 rounded-lg border border-stone-200 bg-white hover:bg-stone-50 text-stone-700 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors shadow-2xs"
        >
          <ZoomIn className="w-3.5 h-3.5" />
        </button>

        <button
          type="button"
          onClick={resetKompak}
          title={t.cvBuilder.zoomFitLabel}
          className={`px-2 py-1 text-xs font-bold rounded-lg border transition-colors cursor-pointer flex items-center gap-1 ${
            zoomScale === 0.50
              ? 'bg-white border-orange-700 text-orange-800'
              : 'border-stone-200 bg-white hover:border-stone-400 text-stone-700'
          }`}
        >
          <Maximize2 className="w-3 h-3" />
          <span>50%</span>
        </button>

        <button
          type="button"
          onClick={resetNormal}
          title={t.cvBuilder.zoomResetLabel}
          className={`px-2 py-1 text-xs font-bold rounded-lg border transition-colors cursor-pointer flex items-center gap-1 ${
            zoomScale === 1.0
              ? 'bg-white border-orange-700 text-orange-800'
              : 'border-stone-200 bg-white hover:border-stone-400 text-stone-700'
          }`}
        >
          <RotateCcw className="w-3 h-3" />
          <span>100%</span>
        </button>
      </div>
    </div>
  );

  // Pemisah lembar kertas visual antar halaman (hanya di layar, otomatis tersembunyi saat ekspor PDF)
  const renderGarisPemisahHalaman = () => {
    if (jumlahHalaman <= 1) return null;
    return Array.from({ length: jumlahHalaman - 1 }, (_, idx) => {
      const nomorHalamanBerikutnya = idx + 2;
      if (templateId === 'modern_ats') {
        return (
          <div
            key={nomorHalamanBerikutnya}
            data-cv-page-guide="true"
            className="pointer-events-none absolute left-0 right-0 z-20 border-t-2 border-dashed border-orange-500/50 print:hidden"
            style={{ top: `${(idx + 1) * tinggiKertasMm}mm` }}
          >
            <span className="absolute right-3 -top-3 bg-white px-2 py-0.5 text-[11px] font-mono font-bold text-orange-800">
              {t.cvBuilder.labelHalamanKe} {nomorHalamanBerikutnya}
            </span>
          </div>
        );
      }

      const posisiPemisahMm = (idx + 1) * tinggiKertasMm + idx * gapAntarKertasMm;
      return (
        <div
          key={nomorHalamanBerikutnya}
          data-cv-page-guide="true"
          className="pointer-events-none absolute -left-px -right-px z-20 bg-stone-100 border-y border-stone-300/90 flex items-center justify-end px-4 print:hidden"
          style={{
            top: `${posisiPemisahMm}mm`,
            height: `${gapAntarKertasMm}mm`,
          }}
        >
          <span className="text-[11px] font-mono font-bold text-stone-600">
            {t.cvBuilder.labelHalamanKe} {nomorHalamanBerikutnya}
          </span>
        </div>
      );
    });
  };

  // Khusus template modern_ats: Two-Column Split Layout (Sidebar Gelap Kiri + Konten Kanan Bersih)
  if (templateId === 'modern_ats') {
    return (
      <div className="w-full">
        {bilahKontrolZoom}
        {/* Kontainer Scrollable/Geser Otomatis saat Dizoom tanpa scrollbar visual */}
        <div className="w-full overflow-auto no-scrollbar max-h-[calc(100vh-140px)] p-2 bg-stone-50/50 rounded-2xl border border-stone-200/80 print:border-none print:bg-transparent print:p-0 print:overflow-visible print:max-h-none">
          <div 
            style={{
              width: `${(lebarKertasMm * zoomScale).toFixed(2)}mm`,
              height: `${(Math.max(tinggiKontenMm, tinggiKertasMm) * zoomScale).toFixed(2)}mm`,
              minWidth: `${(lebarKertasMm * zoomScale).toFixed(2)}mm`,
            }}
            className="mx-auto block relative print:!w-full print:!min-w-0 print:!h-auto print:!m-0"
          >
            <div
              className="relative origin-top-left transition-transform print:!transform-none print:!w-full"
              style={{
                transform: `scale(${zoomScale})`,
                width: lebarKertasCss,
                minWidth: lebarKertasCss,
              }}
            >
            <div 
              ref={sheetRef}
              id="lembar-cv-target"
              data-cv-sheet="true"
              className={`bg-white rounded-none border border-stone-200/90 shadow-md print:border-none print:shadow-none print:rounded-none print:p-0 ${fontClass} flex flex-row items-stretch shrink-0 print:!transform-none print:!w-full print:!min-w-0 print:!min-h-0 print:!h-auto`}
              style={{
                fontFamily: fontFamilyStyle,
                color: warnaTeks,
                width: lebarKertasCss,
                minWidth: lebarKertasCss,
                height: 'auto',
                minHeight: tinggiKertasCss,
              }}
            >
            {/* KOLOM KIRI: Dark Sidebar (~35% lebar kertas fisik) */}
        <aside 
          className="w-[35%] bg-slate-800 text-stone-100 p-6 sm:p-7 space-y-6 shrink-0 print:bg-slate-800"
          style={{ backgroundColor: warnaAksen !== '#111827' ? warnaAksen : '#1e293b' }}
        >
          {/* Circular Headshot / Avatar */}
          {konfigurasiVisual?.tampilkanFoto && (
            <div className="flex justify-center pb-2">
              <div className="w-28 h-28 sm:w-32 sm:h-32 rounded-full border-4 border-white/20 shadow-md overflow-hidden bg-slate-700/60 flex items-center justify-center">
                {konfigurasiVisual.urlFoto ? (
                  <img
                    src={konfigurasiVisual.urlFoto}
                    alt="Foto Profil"
                    data-cv-photo="true"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="flex flex-col items-center justify-center text-slate-300 p-2 text-center select-none">
                    <User className="w-10 h-10 stroke-[1.5] text-slate-400" />
                    <span className="text-[10px] mt-1 text-slate-300">
                      {t.cvBuilder.pasfotoPlaceholder}
                    </span>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Contact Section */}
          <div className="space-y-3">
            <h4 className="text-xs uppercase tracking-widest font-extrabold text-white pb-1 border-b border-white/20">
              {t.cvBuilder.bagianKontak}
            </h4>
            <div className="space-y-2 text-slate-200" style={{ fontSize: `${sizeBody}px` }}>
              {teleponKontak && (
                <div>
                  <span className="block text-[10px] uppercase tracking-wider text-slate-400 font-semibold">{t.cvBuilder.telepon}</span>
                  <span className="font-medium">{teleponKontak}</span>
                </div>
              )}
              {emailKontak && (
                <div>
                  <span className="block text-[10px] uppercase tracking-wider text-slate-400 font-semibold">{t.cvBuilder.email}</span>
                  <span className="break-all font-medium">{emailKontak}</span>
                </div>
              )}
              {domisiliKontak && (
                <div>
                  <span className="block text-[10px] uppercase tracking-wider text-slate-400 font-semibold">{t.cvBuilder.domisili}</span>
                  <span className="font-medium">{domisiliKontak}</span>
                </div>
              )}
              {linkedinKontak && (
                <div>
                  <span className="block text-[10px] uppercase tracking-wider text-slate-400 font-semibold">{t.cvBuilder.linkedin}</span>
                  <span className="break-all text-[10px] text-slate-300">{linkedinKontak.replace(/^https?:\/\//, '')}</span>
                </div>
              )}
            </div>
          </div>

          {/* Education Section in Sidebar */}
          {edukasiTerisi.length > 0 && (
            <div className="space-y-3">
              <h4 className="text-xs uppercase tracking-widest font-extrabold text-white pb-1 border-b border-white/20">
                {t.cvBuilder.atsHeadingPendidikanFormal}
              </h4>
              <div className="space-y-3">
                {edukasiTerisi.map((edu, idx) => (
                  <div key={idx} className="space-y-0.5">
                    <span className="block text-[10px] font-mono text-slate-300">{edu.tahun}</span>
                    <h5 className="font-bold text-white text-xs leading-snug">{edu.gelar || edu.jurusan}</h5>
                    <span className="block text-slate-300 text-[11px]">{edu.institusi}</span>
                    {edu.ipk && (
                      <span className="block text-[10px] text-slate-400">IPK: {edu.ipk}</span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Expertise / Skills Section in Sidebar */}
          {daftarKeahlian.length > 0 && (
            <div className="space-y-3">
              <h4 className="text-xs uppercase tracking-widest font-extrabold text-white pb-1 border-b border-white/20">
                {t.cvBuilder.atsHeadingKeahlianKompetensi}
              </h4>
              <div className="space-y-2 text-slate-200" style={{ fontSize: `${sizeBody}px` }}>
                {(() => {
                  const grupKategori: Record<string, string[]> = {};
                  const tanpaKategori: string[] = [];
                  daftarKeahlian.forEach((item) => {
                    const idx = item.indexOf(':');
                    if (idx !== -1) {
                      const kat = item.slice(0, idx).trim();
                      const val = item.slice(idx + 1).trim();
                      if (!grupKategori[kat]) grupKategori[kat] = [];
                      if (!grupKategori[kat].includes(val)) grupKategori[kat].push(val);
                    } else {
                      tanpaKategori.push(item);
                    }
                  });

                  const adaKategori = Object.keys(grupKategori).length > 0;
                  if (adaKategori) {
                    return Object.entries(grupKategori).map(([kat, items], kIdx) => (
                      <div key={kIdx} className="space-y-1">
                        <span className="block text-[11px] font-bold text-orange-400 uppercase tracking-wider">
                          {kat}
                        </span>
                        <p className="text-slate-300 text-xs leading-relaxed">
                          {items.join(' • ')}
                        </p>
                      </div>
                    ));
                  }

                  return (
                    <ul className="space-y-1">
                      {tanpaKategori.map((k, idx) => (
                        <li key={idx} className="flex items-start gap-1.5 leading-snug">
                          <span className="text-orange-400 font-bold">•</span>
                          <span>{k}</span>
                        </li>
                      ))}
                    </ul>
                  );
                })()}
              </div>
            </div>
          )}
        </aside>

        {/* KOLOM KANAN: Main Canvas (~65% lebar) */}
        <main className="flex-1 p-6 sm:p-8 space-y-6 text-stone-900 bg-white">
          {/* Header Title & Subtitle */}
          <div className="space-y-1.5 pb-4 border-b border-stone-200">
            <h1 
              className="font-extrabold tracking-tight uppercase leading-none text-stone-950"
              style={{ fontSize: `${Math.max(sizeTitle, 26)}px` }}
            >
              {namaLengkap || t.cvBuilder.atsNamaLengkapPlaceholder}
            </h1>
            <h2 
              className="font-medium text-stone-600 tracking-wider uppercase text-sm sm:text-base"
              style={{ fontSize: `${sizeSubtitle}px` }}
            >
              {targetRole || 'Professional Role'}
            </h2>
            {ringkasan && (
              <p 
                className="text-stone-600 leading-relaxed text-justify pt-2 text-xs"
                style={{ fontSize: `${sizeBody}px` }}
              >
                {ringkasan}
              </p>
            )}
          </div>

          {/* Timeline Experience (Dikelompokkan Dinamis per Kategori) */}
          {grupPengalaman.map((grup) => (
            <div key={grup.kategori} className="space-y-3">
              <h3 
                className="font-bold uppercase tracking-wider text-stone-950 pb-1 border-b border-stone-200 cv-heading-keep"
                style={{ fontSize: `${sizeH1}px` }}
              >
                {grup.judul}
              </h3>
              <div className="relative pl-5 border-l-2 border-stone-300 space-y-5 my-2">
                {grup.items.map((exp, idx) => (
                  <div key={idx} className="relative space-y-1 cv-avoid-break">
                    {/* Timeline Dot Marker */}
                    <div className="absolute -left-[27px] top-1 w-3.5 h-3.5 rounded-full border-2 border-stone-800 bg-white shadow-xs" />
                    
                    <div className="flex flex-wrap justify-between items-baseline gap-1">
                      <span className="text-xs font-mono font-bold text-stone-500">
                        {exp.periode}
                      </span>
                    </div>
                    <div className="text-stone-700 text-xs font-medium">
                      {exp.perusahaan}
                    </div>
                    <h4 
                      className="font-bold text-stone-950"
                      style={{ fontSize: `${sizeH2H3}px` }}
                    >
                      {exp.posisi || t.cvBuilder.atsPosisiPlaceholder}
                    </h4>
                    {exp.deskripsi && renderDaftarPoin(exp.deskripsi, 'text-stone-600')}
                  </div>
                ))}
              </div>
            </div>
          ))}

          {/* Featured Projects & Works (Dikelompokkan Dinamis per Kategori) */}
          {grupProyek.map((grup) => (
            <div key={grup.kategori} className="space-y-3">
              <h3 
                className="font-bold uppercase tracking-wider text-stone-950 pb-1 border-b border-stone-200 cv-heading-keep"
                style={{ fontSize: `${sizeH1}px` }}
              >
                {grup.judul}
              </h3>
              <div className="space-y-3">
                {grup.items.map((proj, idx) => (
                  <div key={idx} className="space-y-0.5 cv-avoid-break">
                    <div className="flex justify-between items-baseline font-bold" style={{ fontSize: `${sizeH2H3}px` }}>
                      <span className="text-stone-900">{proj.nama || t.cvBuilder.atsNamaProyekPlaceholder}</span>
                      {proj.teknologi && (
                        <span className="text-stone-500 font-mono text-[11px] font-normal">
                          [{proj.teknologi}]
                        </span>
                      )}
                    </div>
                    {proj.deskripsi && renderDaftarPoin(proj.deskripsi, 'text-stone-600')}
                  </div>
                ))}
              </div>
            </div>
          ))}
        </main>
            </div>
            {renderGarisPemisahHalaman()}
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full">
      {bilahKontrolZoom}
      {/* Kontainer Scrollable/Geser Bebas Otomatis saat Dizoom tanpa scrollbar visual */}
      <div className="w-full overflow-auto no-scrollbar max-h-[calc(100vh-140px)] p-2 bg-stone-50/50 rounded-2xl border border-stone-200/80 print:border-none print:bg-transparent print:p-0 print:overflow-visible print:max-h-none">
        <div 
          className="mx-auto block relative print:!w-full print:!min-w-0 print:!h-auto print:!m-0"
          style={{
            width: `${(lebarKertasMm * zoomScale).toFixed(2)}mm`,
            height: `${(Math.max(tinggiKontenMm, tinggiKertasMm) * zoomScale).toFixed(2)}mm`,
            minWidth: `${(lebarKertasMm * zoomScale).toFixed(2)}mm`,
          }}
        >
        <div
          className="relative origin-top-left transition-transform print:!transform-none print:!w-full"
          style={{
            transform: `scale(${zoomScale})`,
            width: lebarKertasCss,
            minWidth: lebarKertasCss,
          }}
        >
        <div 
          ref={sheetRef}
          id="lembar-cv-target"
          data-cv-sheet="true"
          className={`relative bg-white rounded-none border border-stone-200/90 shadow-md space-y-5 ${fontClass} print:border-none print:shadow-none print:rounded-none shrink-0 print:!transform-none print:!w-full print:!min-w-0 print:!min-h-0 print:!h-auto`}
          style={{
            fontFamily: fontFamilyStyle,
            color: warnaTeks,
            padding: paddingStyle,
            width: lebarKertasCss,
            minWidth: lebarKertasCss,
            height: 'auto',
            minHeight: `${Math.max(tinggiKontenMm, tinggiKertasMm)}mm`,
          }}
        >
          {/* ATS Header */}
      <div 
        className={`pb-3 space-y-1 ${
          isCenteredHeader && !konfigurasiVisual?.tampilkanFoto ? 'text-center border-b' : 'text-left border-b-2'
        }`}
        style={{ borderColor: warnaGaris }}
      >
        {(() => {
          // Posisi baku resmi: BUMN di Kiri Atas (Z-pattern administrasi), lainnya di Kanan Atas (DIN 5008 & Europass)
          const posisi = (konfigurasiVisual?.templateId === 'bumn_nasional') ? 'kiri' : 'kanan';
          const blokFoto = konfigurasiVisual?.tampilkanFoto && (
            <div className="shrink-0">
              {konfigurasiVisual.urlFoto ? (
                <img
                  src={konfigurasiVisual.urlFoto}
                  alt="Pasfoto CV"
                  data-cv-photo="true"
                  className="w-20 h-24 object-cover rounded border border-stone-300 shadow-sm print:border-stone-400"
                />
              ) : (
                <div className="w-20 h-24 rounded border border-dashed border-stone-300 bg-stone-50 flex flex-col items-center justify-center text-stone-400 p-1 text-center select-none print:border-stone-400">
                  <User className="w-6 h-6 stroke-[1.5] text-stone-300" />
                  <span className="text-[9px] font-medium leading-tight mt-1 text-stone-400">
                    {t.cvBuilder.pasfotoPlaceholder}
                  </span>
                </div>
              )}
            </div>
          );

          const blokIdentitas = (
            <div
              data-cv-header-text="true"
              className={`space-y-1 flex-1 ${isCenteredHeader && !konfigurasiVisual?.tampilkanFoto ? 'text-center' : 'text-left'}`}
            >
              <h2 
                className="font-bold tracking-tight uppercase leading-tight"
                style={{ fontSize: `${sizeTitle}px`, color: warnaHeading }}
              >
                {namaLengkap || t.cvBuilder.atsNamaLengkapPlaceholder}
              </h2>
              {targetRole && (
                <div 
                  className="font-semibold text-stone-700 tracking-wide"
                  style={{ fontSize: `${sizeSubtitle}px` }}
                >
                  {targetRole}
                </div>
              )}
              <div 
                className={`flex flex-wrap items-center gap-x-3 gap-y-1 pt-1 text-stone-600 ${
                  isCenteredHeader && !konfigurasiVisual?.tampilkanFoto ? 'justify-center' : 'justify-start'
                }`}
                style={{ fontSize: `${sizeBody}px` }}
              >
                {emailKontak && <span>{emailKontak}</span>}
                {teleponKontak && <span>• {teleponKontak}</span>}
                {domisiliKontak && <span>• {domisiliKontak}</span>}
                {linkedinKontak && <span>• {linkedinKontak}</span>}
                {templateId === 'bumn_nasional' && tempatTanggalLahir && (
                  <span>• {tempatTanggalLahir}</span>
                )}
                {templateId === 'tech_silicon' && githubKontak && (
                  <span>• GitHub: {githubKontak.replace(/^https?:\/\//, '')}</span>
                )}
                {templateId === 'tech_silicon' && portofolioKontak && (
                  <span>• Portfolio: {portofolioKontak.replace(/^https?:\/\//, '')}</span>
                )}
              </div>
            </div>
          );

          return (
            <div className="flex items-start justify-between gap-4">
              {posisi === 'kiri' && blokFoto}
              {blokIdentitas}
              {posisi === 'kanan' && blokFoto}
            </div>
          );
        })()}
      </div>

      {/* ATS Keahlian Teknis (Muncul di atas khusus template tech_silicon) */}
      {templateId === 'tech_silicon' && daftarKeahlian.length > 0 && (
        <div data-cv-flow-item="true" className="space-y-1.5 cv-avoid-break">
          <h3 
            className="font-bold uppercase tracking-wider border-b pb-1.5"
            style={{ 
              fontSize: `${sizeH1}px`, 
              color: warnaHeading,
              borderColor: warnaGaris
            }}
          >
            {t.cvBuilder.atsHeadingKeahlianTeknis}
          </h3>
          <div className="space-y-1 text-stone-800 leading-relaxed font-mono" style={{ fontSize: `${sizeBody}px` }}>
            {(() => {
              const grupKategori: Record<string, string[]> = {};
              const tanpaKategori: string[] = [];
              daftarKeahlian.forEach((item) => {
                const idx = item.indexOf(':');
                if (idx !== -1) {
                  const kat = item.slice(0, idx).trim();
                  const val = item.slice(idx + 1).trim();
                  if (!grupKategori[kat]) grupKategori[kat] = [];
                  if (!grupKategori[kat].includes(val)) grupKategori[kat].push(val);
                } else {
                  tanpaKategori.push(item);
                }
              });

              const adaKategori = Object.keys(grupKategori).length > 0;
              if (adaKategori) {
                return Object.entries(grupKategori).map(([kat, items], kIdx) => (
                  <div key={kIdx} className="leading-snug">
                    <span className="font-bold text-stone-900">{kat}: </span>
                    <span className="text-stone-700">{items.join(', ')}</span>
                  </div>
                ));
              }

              return <p>{daftarKeahlian.join(' • ')}</p>;
            })()}
          </div>
        </div>
      )}

      {/* ATS Ringkasan Profesional / Profil */}
      {ringkasan && (
        <div data-cv-flow-item="true" className="space-y-1 cv-avoid-break">
          <h3 
            className={`font-bold uppercase tracking-wider pb-1.5 cv-heading-keep ${
              templateId === 'europass_slate' 
                ? 'border-l-4 pl-2' 
                : 'border-b'
            }`}
            style={{ 
              fontSize: `${sizeH1}px`, 
              color: warnaHeading,
              borderColor: warnaGaris
            }}
          >
            {templateId === 'executive_din' 
              ? t.cvBuilder.atsHeadingRingkasanEksekutif 
              : t.cvBuilder.atsHeadingRingkasanProfesional}
          </h3>
          <p 
            className="text-stone-700 leading-relaxed text-justify"
            style={{ fontSize: `${sizeBody}px` }}
          >
            {ringkasan}
          </p>
        </div>
      )}

      {/* ATS Pengalaman (Dikelompokkan Dinamis per Kategori) */}
      {grupPengalaman.map((grup) => (
        <div key={grup.kategori} className="space-y-2.5">
          <h3 
            data-cv-flow-item="true"
            data-cv-flow-heading="true"
            className={`font-bold uppercase tracking-wider pb-1.5 cv-heading-keep ${
              templateId === 'europass_slate' 
                ? 'border-l-4 pl-2' 
                : 'border-b'
            }`}
            style={{ 
              fontSize: `${sizeH1}px`, 
              color: warnaAksen,
              borderColor: warnaAksen
            }}
          >
            {grup.judul}
          </h3>
          {grup.items.map((exp, idx) => (
            <div key={idx} data-cv-flow-item="true" className="space-y-0.5 cv-avoid-break">
              <div 
                className="flex justify-between items-baseline font-bold"
                style={{ fontSize: `${sizeH2H3}px` }}
              >
                <span className="text-stone-900">{exp.posisi || t.cvBuilder.atsPosisiPlaceholder}</span>
                <span 
                  className="text-stone-500 font-normal"
                  style={{ fontSize: `${sizeBody}px` }}
                >
                  {exp.periode}
                </span>
              </div>
              <div 
                className="text-stone-600 font-medium italic"
                style={{ fontSize: `${sizeBody}px` }}
              >
                {exp.perusahaan}
              </div>
              {exp.deskripsi && renderDaftarPoin(exp.deskripsi, 'text-stone-700')}
            </div>
          ))}
        </div>
      ))}

      {/* ATS Proyek & Karya (Dikelompokkan Dinamis per Kategori) */}
      {grupProyek.map((grup) => (
        <div key={grup.kategori} className="space-y-2.5">
          <h3 
            data-cv-flow-item="true"
            data-cv-flow-heading="true"
            className={`font-bold uppercase tracking-wider pb-1.5 cv-heading-keep ${
              templateId === 'europass_slate' 
                ? 'border-l-4 pl-2' 
                : 'border-b'
            }`}
            style={{ 
              fontSize: `${sizeH1}px`, 
              color: warnaAksen,
              borderColor: warnaAksen
            }}
          >
            {grup.judul}
          </h3>
          {grup.items.map((proj, idx) => (
            <div key={idx} data-cv-flow-item="true" className="space-y-0.5 cv-avoid-break">
              <div 
                className="flex justify-between items-baseline font-bold"
                style={{ fontSize: `${sizeH2H3}px` }}
              >
                <span className="text-stone-900">{proj.nama || t.cvBuilder.atsNamaProyekPlaceholder}</span>
                {proj.teknologi && (
                  <span 
                    className="text-stone-500 font-normal font-mono"
                    style={{ fontSize: `${sizeBody}px` }}
                  >
                    [{proj.teknologi}]
                  </span>
                )}
              </div>
              {proj.deskripsi && renderDaftarPoin(proj.deskripsi, 'text-stone-700')}
            </div>
          ))}
        </div>
      ))}

      {/* ATS Pendidikan Formal */}
      {edukasiTerisi.length > 0 && (
        <div className="space-y-2.5">
          <h3 
            data-cv-flow-item="true"
            data-cv-flow-heading="true"
            className={`font-bold uppercase tracking-wider pb-1.5 cv-heading-keep ${
              templateId === 'europass_slate' 
                ? 'border-l-4 pl-2' 
                : 'border-b'
            }`}
            style={{ 
              fontSize: `${sizeH1}px`, 
              color: warnaAksen,
              borderColor: warnaAksen
            }}
          >
            {templateId === 'bumn_nasional' 
              ? t.cvBuilder.atsHeadingPendidikanBumn 
              : t.cvBuilder.atsHeadingPendidikanFormal}
          </h3>
          {edukasiTerisi.map((edu, idx) => (
            <div key={idx} data-cv-flow-item="true" className="space-y-0.5 cv-avoid-break">
              <div 
                className="flex justify-between items-baseline font-bold"
                style={{ fontSize: `${sizeH2H3}px` }}
              >
                <span className="text-stone-900">{edu.institusi || t.cvBuilder.atsInstitusiPlaceholder}</span>
                <span 
                  className="text-stone-500 font-normal"
                  style={{ fontSize: `${sizeBody}px` }}
                >
                  {edu.tahun}
                </span>
              </div>
              <div 
                className="text-stone-700"
                style={{ fontSize: `${sizeBody}px` }}
              >
                {edu.gelar ? `${edu.gelar} - ` : ''}{edu.jurusan}
                {edu.ipk ? ` (IPK: ${edu.ipk})` : ''}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* ATS Keahlian Teknis (Posisi bawah untuk template non-tech_silicon) */}
      {templateId !== 'tech_silicon' && daftarKeahlian.length > 0 && (
        <div data-cv-flow-item="true" className="space-y-1.5 cv-avoid-break">
          <h3 
            className={`font-bold uppercase tracking-wider pb-1.5 cv-heading-keep ${
              templateId === 'europass_slate' 
                ? 'border-l-4 pl-2' 
                : 'border-b'
            }`}
            style={{ 
              fontSize: `${sizeH1}px`, 
              color: warnaAksen,
              borderColor: warnaAksen
            }}
          >
            {t.cvBuilder.atsHeadingKeahlianKompetensi}
          </h3>
          <div className="space-y-1 text-stone-800 leading-relaxed" style={{ fontSize: `${sizeBody}px` }}>
            {(() => {
              const grupKategori: Record<string, string[]> = {};
              const tanpaKategori: string[] = [];
              daftarKeahlian.forEach((item) => {
                const idx = item.indexOf(':');
                if (idx !== -1) {
                  const kat = item.slice(0, idx).trim();
                  const val = item.slice(idx + 1).trim();
                  if (!grupKategori[kat]) grupKategori[kat] = [];
                  if (!grupKategori[kat].includes(val)) grupKategori[kat].push(val);
                } else {
                  tanpaKategori.push(item);
                }
              });

              const adaKategori = Object.keys(grupKategori).length > 0;
              if (adaKategori) {
                return Object.entries(grupKategori).map(([kat, items], kIdx) => (
                  <div key={kIdx} className="leading-snug">
                    <span className="font-bold text-stone-900">{kat}: </span>
                    <span className="text-stone-700">{items.join(', ')}</span>
                  </div>
                ));
              }

              return <p>{daftarKeahlian.join(' • ')}</p>;
            })()}
          </div>
        </div>
      )}
        </div>
        {renderGarisPemisahHalaman()}
        </div>
      </div>
    </div>
  </div>
);
};
