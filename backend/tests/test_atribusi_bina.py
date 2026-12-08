"""
Test Atribusi Bina: nama praktisi HR sungguhan TIDAK BOLEH tampil di
permukaan yang dilihat kandidat. Seluruh penilaian, rekomendasi, dan
evaluasi harus diatribusikan kepada Bina saja.

Yang diuji:
- Label UI di file lokalisasi frontend (id.ts, en.ts) bebas nama praktisi.
- System prompt Bina memuat larangan eksplisit menyebut nama praktisi.
- Keluaran analisis CV, evaluasi, dan analisis 4 pilar tidak memuat nama
  praktisi pada nilai teksnya (kunci JSON internal tidak dihitung).
"""
import json
import pathlib

from app.services.bina_service import (
    analisis_cv_4pilar,
    bangun_system_prompt_bina,
    evaluasi_skor_wawancara_4pilar,
)

NAMA_PRAKTISI = ["muliana", "hazami", "beltz", "rokhyadi", "poetri", "samuel ray", "hrdbacot"]

REPO_ROOT = pathlib.Path(__file__).resolve().parents[2]

CV_CONTOH = {
    "data_kontak": {"nama_lengkap": "Budi Pratama", "email": "budi@example.com"},
    "ringkasan_eksekutif": "Backend Engineer berpengalaman membangun layanan pembayaran dengan Python.",
    "pengalaman_kerja": [{
        "posisi": "Backend Engineer", "perusahaan": "Fintech Nusantara",
        "periode_mulai": "2022", "periode_selesai": "2025",
        "deskripsi": "Mengembangkan API pembayaran dengan Python dan FastAPI.",
    }],
    "keahlian": [{"nama_keahlian": "Python"}],
}


def _semua_nilai_teks(obj):
    if isinstance(obj, dict):
        for v in obj.values():
            yield from _semua_nilai_teks(v)
    elif isinstance(obj, list):
        for v in obj:
            yield from _semua_nilai_teks(v)
    elif isinstance(obj, str):
        yield obj


def _assert_bebas_nama(obj, konteks):
    for teks in _semua_nilai_teks(obj):
        rendah = teks.lower()
        for nama in NAMA_PRAKTISI:
            assert nama not in rendah, f"Nama praktisi '{nama}' bocor di {konteks}: {teks[:80]}"


class TestLabelFrontendBebasNama:
    def test_file_lokalisasi_tidak_memuat_nama_praktisi(self):
        for berkas in ["id.ts", "en.ts"]:
            isi = (REPO_ROOT / "frontend" / "src" / "i18n" / "locales" / berkas).read_text(encoding="utf-8").lower()
            for nama in NAMA_PRAKTISI:
                assert nama not in isi, f"Nama '{nama}' masih ada di locales/{berkas}"
            assert "bina" in isi


class TestPromptBina:
    def test_prompt_memuat_larangan_menyebut_nama_praktisi(self):
        prompt = bangun_system_prompt_bina("Backend Engineer", "Nama Kandidat: Budi")
        assert "IDENTITAS SUMBER PENILAIAN" in prompt
        assert "DILARANG KERAS menyebut nama praktisi" in prompt


class TestKeluaranBebasNama:
    def test_analisis_cv_4pilar_bebas_nama(self):
        hasil = analisis_cv_4pilar(CV_CONTOH, "Backend Engineer")
        _assert_bebas_nama(hasil, "analisis_cv_4pilar")

    def test_evaluasi_bebas_nama(self):
        riwayat = [
            {"pengirim": "pewawancara", "teks": "Ceritakan pencapaian Anda?"},
            {"pengirim": "kandidat", "teks": "Saya memimpin migrasi database SQL dan throughput naik 300 persen."},
        ]
        hasil = evaluasi_skor_wawancara_4pilar(riwayat, "Backend Engineer", mode="teks")
        _assert_bebas_nama(hasil, "evaluasi_skor_wawancara_4pilar")
        assert "Bina" in json.dumps(hasil, ensure_ascii=False) or "MeIntervUAI" in hasil["kutipan_bina"]
