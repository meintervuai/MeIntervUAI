# Pengujian Unit & Integrasi Ekspor PDF CV Headless Chrome (tests/test_cv_pdf.py)
# Memverifikasi sanitasi HTML anti-XSS/SSRF, penyusunan @page 1:1, dan render PDF multi-halaman vektor asli.

import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.services.pdf_service import (
    bangun_dokumen_html_cetak,
    cari_binary_chrome,
    sanitasi_html_cv,
)

client = TestClient(app)


def test_sanitasi_html_menghapus_elemen_berbahaya():
    html_kotor = (
        '<div id="lembar-cv-target" onclick="alert(1)">'
        '<script>alert("xss")</script>'
        '<iframe src="http://169.254.169.254/"></iframe>'
        '<a href="javascript:evil()">Klik</a>'
        '<h1>R Agil</h1>'
        '</div>'
    )
    hasil = sanitasi_html_cv(html_kotor)
    assert "<script" not in hasil.lower()
    assert "<iframe" not in hasil.lower()
    assert "onclick" not in hasil.lower()
    assert "javascript:" not in hasil.lower()
    assert "R Agil" in hasil


def test_bangun_dokumen_html_cetak_margin_a4_dan_modern_ats():
    doc_a4 = bangun_dokumen_html_cetak(
        html_cv='<div id="lembar-cv-target">Konten</div>',
        css_teks="body { color: #111; }</style><script>bad()</script>",
        ukuran_kertas="a4",
        margin_mm=12,
        is_modern_ats=False,
    )
    assert "size: 210.0mm 297.0mm;" in doc_a4
    assert "margin: 12.0mm 0mm 12.0mm 0mm;" in doc_a4
    assert "padding-left: 12.0mm !important;" in doc_a4
    assert "</style><script>" not in doc_a4

    doc_modern = bangun_dokumen_html_cetak(
        html_cv='<div id="lembar-cv-target">Konten Modern</div>',
        css_teks="",
        ukuran_kertas="letter",
        margin_mm=18,
        is_modern_ats=True,
    )
    assert "size: 215.9mm 279.4mm;" in doc_modern
    assert "margin: 0.0mm 0mm 0.0mm 0mm;" in doc_modern


@pytest.mark.skipif(not cari_binary_chrome(), reason="Chrome/Chromium tidak terpasang di lingkungan uji")
def test_endpoint_ekspor_pdf_multi_halaman_vektor_asli():
    # Bangun konten > 1 halaman A4 untuk memastikan multi-halaman & PDF vektor asli
    item_pengalaman = "".join(
        f'<div class="cv-avoid-break" style="margin-bottom: 18px;">'
        f'<strong>Senior Accounting Analyst #{i}</strong>'
        f'<p>Memimpin audit konsolidasi laporan keuangan PSAK/IFRS dan otomatisasi rekonsiliasi SAP ERP.</p>'
        f'</div>'
        for i in range(1, 22)
    )
    html_cv = f'<div id="lembar-cv-target"><h1>R AGIL, S.E., M.AK.</h1>{item_pengalaman}</div>'

    res = client.post(
        "/api/cv/ekspor-pdf",
        json={
            "pengguna_id": "test_pdf_user",
            "nama_file": "R Agil S.E. M.Ak.",
            "html_cv": html_cv,
            "css_teks": "body { font-family: 'Times New Roman', serif; font-size: 11px; }",
            "ukuran_kertas": "a4",
            "margin_mm": 12,
            "is_modern_ats": False,
        },
    )

    assert res.status_code == 200
    assert res.headers["content-type"] == "application/pdf"
    assert "CV_R_Agil_S_E__M_Ak_.pdf" in res.headers["content-disposition"]
    pdf_bytes = res.content
    assert pdf_bytes.startswith(b"%PDF-")
    assert len(pdf_bytes) > 5000
    # Verifikasi dokumen benar-benar menghasilkan > 1 halaman (objek /Type /Page)
    jumlah_page_marker = pdf_bytes.count(b"/Type /Page\n") + pdf_bytes.count(b"/Type /Page ") + pdf_bytes.count(b"/Type/Page")
    assert jumlah_page_marker >= 2
