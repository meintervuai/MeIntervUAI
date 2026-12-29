// Modul Ekspor PDF CV 1:1 (pages/cv/eksporPdfCV.ts)
// Jalur Utama: Headless Chrome di backend (POST /api/cv/ekspor-pdf) -> 1-klik unduh PDF vektor asli.
// Jalur Cadangan: Native Browser Print Iframe bila server belum memasang Chromium (HTTP 503).

import { KonfigurasiVisualCV } from './tipePengaturanCV';

const API_BASE_URL = '/api';

export function hitungMarginMm(konfigurasi: KonfigurasiVisualCV): number {
  if (konfigurasi.templateId === 'modern_ats') return 0;
  if (konfigurasi.margin === 'kompak') return 12;
  if (konfigurasi.margin === 'lega') return 24;
  return 18;
}

function kumpulkanCssHalaman(): string {
  const daftarRule: string[] = [];

  for (const sheet of Array.from(document.styleSheets)) {
    try {
      const rules = sheet.cssRules;
      if (!rules) continue;
      for (const rule of Array.from(rules)) {
        daftarRule.push(rule.cssText);
      }
    } catch {
      // Abaikan stylesheet eksternal lintas-origin yang tidak mengizinkan pembacaan cssRules
    }
  }

  return daftarRule.join('\n');
}

async function ubahUrlKeDataUrl(url: string): Promise<string | null> {
  if (!url) return null;
  if (url.startsWith('data:')) return url;

  const urlAbsolut = new URL(url, window.location.href).href;

  try {
    const res = await fetch(urlAbsolut, { mode: 'cors' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const blob = await res.blob();
    return await new Promise<string | null>((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(typeof reader.result === 'string' ? reader.result : null);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

async function siapkanHtmlCvMandiri(elemenAsli: HTMLElement): Promise<string> {
  const clone = elemenAsli.cloneNode(true) as HTMLElement;

  // Bersihkan elemen bantu pratinjau & spasi dorong halaman agar @page Chrome bekerja murni
  clone.querySelectorAll('[data-cv-page-guide="true"]').forEach((node) => node.remove());
  clone.querySelectorAll<HTMLElement>('[data-cv-preview-pushed="true"]').forEach((node) => {
    node.style.removeProperty('margin-top');
    node.removeAttribute('data-cv-preview-pushed');
  });

  // Inline seluruh gambar agar Chrome Headless merender 100% offline & bebas error CORS/path relatif
  const daftarImg = Array.from(clone.querySelectorAll('img')) as HTMLImageElement[];
  await Promise.all(
    daftarImg.map(async (img) => {
      const src = img.getAttribute('src');
      if (!src || src.startsWith('data:')) return;
      const dataUrl = await ubahUrlKeDataUrl(src);
      if (dataUrl) {
        img.setAttribute('src', dataUrl);
      } else {
        img.setAttribute('src', new URL(src, window.location.href).href);
      }
    })
  );

  // Hapus transform zoom preview agar dimensi kembali ke 100% fisik
  clone.style.transform = 'none';
  clone.style.margin = '0';
  clone.style.boxShadow = 'none';
  clone.style.border = 'none';
  clone.style.borderRadius = '0';

  return clone.outerHTML;
}

function picuUnduhanBlob(blob: Blob, namaFilePdf: string): void {
  const objectUrl = URL.createObjectURL(blob);
  try {
    const link = document.createElement('a');
    link.href = objectUrl;
    link.download = namaFilePdf;
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  } finally {
    window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1500);
  }
}

async function cetakMelaluiIframeNative(
  htmlCv: string,
  cssTeks: string,
  ukuranKertas: 'a4' | 'letter',
  marginMm: number,
  isModernAts: boolean,
  namaFileTanpaEkstensi: string
): Promise<void> {
  const lebarMm = ukuranKertas === 'letter' ? 215.9 : 210;
  const tinggiMm = ukuranKertas === 'letter' ? 279.4 : 297;
  const marginVertikal = isModernAts ? 0 : marginMm;

  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  iframe.setAttribute('aria-hidden', 'true');
  document.body.appendChild(iframe);

  const judulAsli = document.title;

  try {
    const doc = iframe.contentDocument || iframe.contentWindow?.document;
    if (!doc || !iframe.contentWindow) {
      throw new Error('Gagal membuka konteks cetak browser.');
    }

    const aturanSheet = isModernAts
      ? `width: ${lebarMm}mm !important; min-width: ${lebarMm}mm !important; min-height: ${tinggiMm}mm !important; height: auto !important; padding: 0 !important;`
      : `width: ${lebarMm}mm !important; min-width: ${lebarMm}mm !important; min-height: 0 !important; height: auto !important; padding: 0 ${marginMm}mm !important;`;

    doc.open();
    doc.write(`<!doctype html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <title>${namaFileTanpaEkstensi}</title>
  <style>${cssTeks}</style>
  <style>
    @page { size: ${lebarMm}mm ${tinggiMm}mm; margin: ${marginVertikal}mm 0mm ${marginVertikal}mm 0mm; }
    html, body { margin: 0 !important; padding: 0 !important; width: ${lebarMm}mm !important; background: #ffffff !important; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
    #lembar-cv-target { ${aturanSheet} box-sizing: border-box !important; margin: 0 !important; border: none !important; border-radius: 0 !important; box-shadow: none !important; transform: none !important; overflow: visible !important; }
    #lembar-cv-target aside { border-radius: 0 !important; }
    .cv-avoid-break { break-inside: avoid !important; page-break-inside: avoid !important; }
    .cv-heading-keep { break-after: avoid !important; page-break-after: avoid !important; }
  </style>
</head>
<body>${htmlCv}</body>
</html>`);
    doc.close();

    if (doc.fonts && doc.fonts.ready) {
      await doc.fonts.ready;
    }

    document.title = namaFileTanpaEkstensi;
    iframe.contentWindow.focus();
    iframe.contentWindow.print();
  } finally {
    window.setTimeout(() => {
      document.title = judulAsli;
      if (iframe.parentNode) {
        iframe.parentNode.removeChild(iframe);
      }
    }, 1000);
  }
}

export interface ParameterEksporPdfCV {
  elemenCv: HTMLElement;
  konfigurasiVisual: KonfigurasiVisualCV;
  namaKandidat: string;
  penggunaId?: string;
}

export async function eksporPdfCvPresisi({
  elemenCv,
  konfigurasiVisual,
  namaKandidat,
  penggunaId,
}: ParameterEksporPdfCV): Promise<'backend' | 'native_print'> {
  if (document.fonts && document.fonts.ready) {
    await document.fonts.ready;
  }

  const ukuranKertas: 'a4' | 'letter' = konfigurasiVisual.ukuranKertas === 'letter' ? 'letter' : 'a4';
  const isModernAts = konfigurasiVisual.templateId === 'modern_ats';
  const marginMm = hitungMarginMm(konfigurasiVisual);

  const namaBersih = (namaKandidat || 'CV').trim().replace(/[^a-zA-Z0-9_-]/g, '_') || 'CV';
  const namaFileTanpaEkstensi = namaBersih.toLowerCase().startsWith('cv_')
    ? namaBersih
    : `CV_${namaBersih}`;

  const [htmlCv, cssTeks] = await Promise.all([
    siapkanHtmlCvMandiri(elemenCv),
    Promise.resolve(kumpulkanCssHalaman()),
  ]);

  const controller = new AbortController();
  const timerId = window.setTimeout(() => controller.abort(), 35000);

  try {
    const respon = await fetch(`${API_BASE_URL}/cv/ekspor-pdf`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        pengguna_id: penggunaId || 'anon',
        nama_file: namaFileTanpaEkstensi,
        html_cv: htmlCv,
        css_teks: cssTeks,
        ukuran_kertas: ukuranKertas,
        margin_mm: marginMm,
        is_modern_ats: isModernAts,
      }),
    });

    if (respon.ok) {
      const pdfBlob = await respon.blob();
      if (pdfBlob.size > 0) {
        picuUnduhanBlob(pdfBlob, `${namaFileTanpaEkstensi}.pdf`);
        return 'backend';
      }
    }

    // Jika server belum memasang Chromium (503), fallback mulus ke Native Print Chrome browser
    if (respon.status === 503) {
      await cetakMelaluiIframeNative(
        htmlCv,
        cssTeks,
        ukuranKertas,
        marginMm,
        isModernAts,
        namaFileTanpaEkstensi
      );
      return 'native_print';
    }

    let detailError = `HTTP ${respon.status}`;
    try {
      const errJson = await respon.json();
      if (errJson?.detail) detailError = String(errJson.detail);
    } catch {
      // Abaikan bila respon error bukan JSON
    }
    throw new Error(detailError);
  } catch (err: any) {
    // Fallback otomatis ke Native Browser Print bila jaringan backend gagal/tidak terjangkau
    if (err?.name === 'TypeError' || err?.name === 'AbortError') {
      await cetakMelaluiIframeNative(
        htmlCv,
        cssTeks,
        ukuranKertas,
        marginMm,
        isModernAts,
        namaFileTanpaEkstensi
      );
      return 'native_print';
    }
    throw err;
  } finally {
    window.clearTimeout(timerId);
  }
}
