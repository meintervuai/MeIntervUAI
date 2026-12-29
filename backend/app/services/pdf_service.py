# Layanan Render PDF Presisi Berbasis Headless Chrome (app/services/pdf_service.py)
# Merender HTML + CSS CV secara native memakai mesin Chromium (Blink + Skia)
# agar output PDF 100% identik dengan Preview browser & berupa teks vektor asli (lolos ATS).

import asyncio
import logging
import os
import re
import shutil
import subprocess
import tempfile
from pathlib import Path
from typing import Literal, Optional

logger = logging.getLogger(__name__)

# Batasi konkurensi maksimal 2 proses Chrome Headless sekaligus untuk menjaga RAM server
_SEMAPHORE_CETAK = asyncio.Semaphore(2)

# Batas ukuran input untuk mencegah payload raksasa / DoS
MAKS_UKURAN_HTML = 8_000_000  # 8 MB (termasuk pasfoto base64)
MAKS_UKURAN_CSS = 2_000_000   # 2 MB
TIMEOUT_CETAK_DETIK = 30

# Pola sanitasi tag dan atribut berbahaya (anti-XSS & anti-SSRF)
_POLA_TAG_BERBAHAYA = re.compile(
    r"<\s*(script|iframe|object|embed|applet|base|form)\b[^>]*>.*?<\s*/\s*\1\s*>"
    r"|<\s*(script|iframe|object|embed|applet|base|meta)\b[^>]*/?\s*>",
    flags=re.IGNORECASE | re.DOTALL,
)
_POLA_EVENT_HANDLER = re.compile(
    r"""\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)""",
    flags=re.IGNORECASE,
)
_POLA_JS_URI = re.compile(
    r"""(href|src|action)\s*=\s*(?:"\s*(?:javascript|vbscript):[^"]*"|'\s*(?:javascript|vbscript):[^']*')""",
    flags=re.IGNORECASE,
)


class ChromeTidakTersediaError(RuntimeError):
    """Dilempar saat binary Chrome/Chromium/Edge tidak ditemukan di sistem."""


class GagalRenderPdfError(RuntimeError):
    """Dilempar saat proses render PDF oleh Headless Chrome gagal atau timeout."""


def cari_binary_chrome() -> Optional[str]:
    """Mencari path executable Chrome / Chromium / Edge di sistem secara berurutan."""
    kandidat_env = os.getenv("CHROME_BIN", "").strip()
    if kandidat_env and Path(kandidat_env).is_file():
        return kandidat_env

    for nama_bin in ("google-chrome", "google-chrome-stable", "chromium", "chromium-browser", "msedge", "chrome"):
        ditemukan = shutil.which(nama_bin)
        if ditemukan:
            return ditemukan

    kandidat_path = [
        os.path.join(os.environ.get("ProgramFiles", r"C:\Program Files"), r"Google\Chrome\Application\chrome.exe"),
        os.path.join(os.environ.get("ProgramFiles(x86)", r"C:\Program Files (x86)"), r"Google\Chrome\Application\chrome.exe"),
        os.path.join(os.environ.get("LocalAppData", ""), r"Google\Chrome\Application\chrome.exe"),
        os.path.join(os.environ.get("ProgramFiles", r"C:\Program Files"), r"Microsoft\Edge\Application\msedge.exe"),
        os.path.join(os.environ.get("ProgramFiles(x86)", r"C:\Program Files (x86)"), r"Microsoft\Edge\Application\msedge.exe"),
        "/usr/bin/google-chrome",
        "/usr/bin/chromium",
        "/usr/bin/chromium-browser",
        "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    ]
    for path_str in kandidat_path:
        if path_str and Path(path_str).is_file():
            return path_str

    return None


def sanitasi_html_cv(html_mentah: str) -> str:
    """Membersihkan elemen berbahaya dari fragmen HTML CV sebelum dirender Headless Chrome."""
    if not html_mentah or not html_mentah.strip():
        raise ValueError("Konten HTML CV tidak boleh kosong.")
    if len(html_mentah) > MAKS_UKURAN_HTML:
        raise ValueError("Ukuran konten HTML CV melebihi batas maksimum 8 MB.")

    bersih = _POLA_TAG_BERBAHAYA.sub("", html_mentah)
    bersih = _POLA_EVENT_HANDLER.sub("", bersih)
    bersih = _POLA_JS_URI.sub("", bersih)
    return bersih


def sanitasi_css_cv(css_mentah: str) -> str:
    """Validasi ukuran dan bersihkan tag penutup style dari CSS terkompilasi."""
    if len(css_mentah) > MAKS_UKURAN_CSS:
        raise ValueError("Ukuran CSS melebihi batas maksimum 2 MB.")
    # Mencegah breakout keluar dari elemen <style>
    return re.sub(r"<\s*/\s*style\s*>", "", css_mentah, flags=re.IGNORECASE)


def bangun_dokumen_html_cetak(
    html_cv: str,
    css_teks: str,
    ukuran_kertas: Literal["a4", "letter"] = "a4",
    margin_mm: float = 18.0,
    is_modern_ats: bool = False,
) -> str:
    """Membungkus fragmen CV menjadi dokumen HTML5 mandiri untuk cetak PDF 1:1."""
    html_bersih = sanitasi_html_cv(html_cv)
    css_bersih = sanitasi_css_cv(css_teks or "")

    lebar_mm = 215.9 if ukuran_kertas == "letter" else 210.0
    tinggi_mm = 279.4 if ukuran_kertas == "letter" else 297.0
    margin_aman = max(0.0, min(float(margin_mm), 35.0))
    margin_vertikal = 0.0 if is_modern_ats else margin_aman

    if is_modern_ats:
        aturan_sheet = f"""
      width: {lebar_mm}mm !important;
      min-width: {lebar_mm}mm !important;
      max-width: {lebar_mm}mm !important;
      min-height: {tinggi_mm}mm !important;
      height: auto !important;
      padding: 0 !important;
        """
    else:
        aturan_sheet = f"""
      width: {lebar_mm}mm !important;
      min-width: {lebar_mm}mm !important;
      max-width: {lebar_mm}mm !important;
      min-height: 0 !important;
      height: auto !important;
      padding-top: 0 !important;
      padding-bottom: 0 !important;
      padding-left: {margin_aman}mm !important;
      padding-right: {margin_aman}mm !important;
        """

    return f"""<!doctype html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <style>
{css_bersih}
  </style>
  <style>
    @page {{
      size: {lebar_mm}mm {tinggi_mm}mm;
      margin: {margin_vertikal}mm 0mm {margin_vertikal}mm 0mm;
    }}
    html, body {{
      margin: 0 !important;
      padding: 0 !important;
      width: {lebar_mm}mm !important;
      background: #ffffff !important;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }}
    #lembar-cv-target {{
      {aturan_sheet}
      box-sizing: border-box !important;
      margin: 0 !important;
      border: none !important;
      border-radius: 0 !important;
      box-shadow: none !important;
      transform: none !important;
      overflow: visible !important;
    }}
    #lembar-cv-target aside {{
      border-radius: 0 !important;
    }}
    [data-cv-page-guide="true"] {{
      display: none !important;
    }}
    .cv-avoid-break {{
      break-inside: avoid !important;
      page-break-inside: avoid !important;
    }}
    .cv-heading-keep {{
      break-after: avoid !important;
      page-break-after: avoid !important;
    }}
  </style>
</head>
<body>
{html_bersih}
</body>
</html>"""


def _jalankan_chrome_sinkron(chrome_bin: str, dokumen_html: str) -> bytes:
    """Menjalankan Chrome Headless dalam direktori sementara terisolasi (auto-cleanup)."""
    with tempfile.TemporaryDirectory(prefix="meintervu_pdf_") as temp_dir:
        temp_path = Path(temp_dir)
        html_path = temp_path / "cv.html"
        pdf_path = temp_path / "cv.pdf"
        profile_dir = temp_path / "chrome_profile"
        profile_dir.mkdir(exist_ok=True)

        html_path.write_text(dokumen_html, encoding="utf-8")
        html_uri = html_path.resolve().as_uri()

        cmd = [
            chrome_bin,
            "--headless=new",
            "--disable-gpu",
            "--no-sandbox",
            "--disable-dev-shm-usage",
            "--disable-extensions",
            "--disable-sync",
            "--disable-background-networking",
            "--no-first-run",
            "--no-default-browser-check",
            "--no-pdf-header-footer",
            f"--user-data-dir={profile_dir}",
            f"--print-to-pdf={pdf_path}",
            html_uri,
        ]

        try:
            hasil = subprocess.run(
                cmd,
                stdout=subprocess.PIPE,
                stderr=subprocess.PIPE,
                timeout=TIMEOUT_CETAK_DETIK,
                check=False,
            )
        except subprocess.TimeoutExpired as exc:
            raise GagalRenderPdfError("Proses render PDF melebihi batas waktu.") from exc
        except OSError as exc:
            raise GagalRenderPdfError(f"Gagal menjalankan browser cetak PDF: {exc}") from exc

        if not pdf_path.is_file() or pdf_path.stat().st_size == 0:
            err_tail = (hasil.stderr or b"").decode("utf-8", errors="ignore")[-400:]
            logger.error("Chrome Headless gagal membuat PDF (code=%s): %s", hasil.returncode, err_tail)
            raise GagalRenderPdfError("Chrome Headless tidak menghasilkan berkas PDF yang valid.")

        pdf_bytes = pdf_path.read_bytes()
        if not pdf_bytes.startswith(b"%PDF-"):
            raise GagalRenderPdfError("Keluaran berkas bukan format PDF yang valid.")

        return pdf_bytes


async def render_html_ke_pdf(
    html_cv: str,
    css_teks: str,
    ukuran_kertas: Literal["a4", "letter"] = "a4",
    margin_mm: float = 18.0,
    is_modern_ats: bool = False,
) -> bytes:
    """Entrypoint asinkron dengan pembatasan konkurensi untuk ekspor PDF CV."""
    chrome_bin = cari_binary_chrome()
    if not chrome_bin:
        raise ChromeTidakTersediaError(
            "Browser Chromium/Chrome tidak ditemukan di server. Setel CHROME_BIN atau gunakan cetak native browser."
        )

    dokumen_html = bangun_dokumen_html_cetak(
        html_cv=html_cv,
        css_teks=css_teks,
        ukuran_kertas=ukuran_kertas,
        margin_mm=margin_mm,
        is_modern_ats=is_modern_ats,
    )

    async with _SEMAPHORE_CETAK:
        return await asyncio.to_thread(_jalankan_chrome_sinkron, chrome_bin, dokumen_html)
