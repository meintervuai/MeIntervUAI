# Pengujian Layanan TTS Anti-Robot Bina (tests/test_audio_tts.py)
# Memverifikasi arahan gaya aktor (VO Anti-Robot), naskah verbatim Gemini 3.8 TTS,
# rantai fallback otomatis, dan keluaran audio WAV nyata dari Gemini 3.8 Flash TTS.

import os
from unittest.mock import patch

import pytest
from dotenv import load_dotenv

from app.services.audio_service import (
    MODEL_GEMINI_TTS_CADANGAN,
    MODEL_GEMINI_TTS_UTAMA,
    SUARA_EDGE_DEFAULT,
    bangun_arahan_gaya_bina,
    siapkan_naskah_gemini_tts,
    sintesis_suara_bina_base64,
)

load_dotenv()


def test_arahan_gaya_menyertakan_kutipan_kalimat_dan_pelafalan_relevan():
    teks = (
        "Halo Agil, selamat datang di MeIntervUAI. "
        "Dari CV Anda, bisa ceritakan bagaimana Anda memakai SAP untuk mempercepat closing?"
    )
    style = bangun_arahan_gaya_bina(teks, konteks="sapaan")

    assert "Jakarta" in style
    assert "bukan seperti iklan" in style
    assert '"Halo Agil, selamat datang di MeIntervUAI."' in style
    assert '"MeIntervUAI" dibaca "Mi Intervyu Ey Ay"' in style
    assert '"CV" dibaca "si-vi"' in style
    assert '"SAP" dibaca "es-ei-pi"' in style
    # Istilah yang tidak ada di teks tidak ikut memenuhi style
    assert "Kubernetes" not in style
    assert "IFRS" not in style


def test_arahan_gaya_tegas_peringatan_dan_klarifikasi():
    style_tegas = bangun_arahan_gaya_bina(
        "Mohon fokus pada pertanyaan saya. Apa peran pribadi Anda saat audit?",
        konteks="tegas_peringatan",
    )
    assert "tegas" in style_tegas.lower()
    assert "tanpa berteriak" in style_tegas.lower()
    assert '"Apa peran pribadi Anda saat audit?"' in style_tegas

    style_klarifikasi = bangun_arahan_gaya_bina(
        "CAR adalah kerangka Context, Action, dan Result. Sekarang bisa jelaskan kasus Anda?",
        konteks="klarifikasi",
    )
    assert "sabar" in style_klarifikasi.lower()
    assert '"CAR" dibaca "si-ei-ar"' in style_klarifikasi


def test_siapkan_naskah_gemini_tts_verbatim_dengan_jeda_alami():
    teks = "**Terima kasih** penjelasannya soal Accounting. Bagaimana hasil akhirnya secara angka?"
    naskah = siapkan_naskah_gemini_tts(teks)
    # Tidak mengubah ejaan asli menjadi G2P rusak ("Ekaunting")
    assert "Accounting" in naskah
    assert "Ekaunting" not in naskah
    assert "**" not in naskah
    assert "<short pause> Bagaimana hasil akhirnya secara angka?" in naskah


@pytest.mark.asyncio
async def test_rantai_fallback_flash_ke_lite_ke_edgetts():
    panggilan_model = []

    def fake_gemini_sukses_di_lite(teks, style, voice, model):
        panggilan_model.append(model)
        if model == MODEL_GEMINI_TTS_UTAMA:
            raise RuntimeError("simulasi limit model utama")
        return (b"RIFF....WAVEfmt ", "audio/wav")

    with patch("app.services.audio_service._sintesis_gemini_tts_sync", side_effect=fake_gemini_sukses_di_lite):
        hasil = await sintesis_suara_bina_base64("Halo kandidat.", konteks="sapaan")

    assert panggilan_model == [MODEL_GEMINI_TTS_UTAMA, MODEL_GEMINI_TTS_CADANGAN]
    assert hasil.startswith("data:audio/wav;base64,")
    assert SUARA_EDGE_DEFAULT == "id-ID-ArdiNeural"


@pytest.mark.asyncio
@pytest.mark.skipif(
    not (os.getenv("GEMINI_API_KEY") or os.getenv("GOOGLE_API_KEY_1")),
    reason="GEMINI_API_KEY tidak tersedia di lingkungan uji",
)
async def test_live_sintesis_bina_mengembalikan_wav_gemini_38_tts():
    data_url = await sintesis_suara_bina_base64(
        "Halo Agil, selamat datang di ruang simulasi wawancara MeIntervUAI. Bisa ceritakan proyek terpenting Anda?",
        konteks="sapaan",
    )
    assert data_url.startswith("data:audio/wav;base64,"), f"Harus WAV dari Gemini TTS, bukan fallback: {data_url[:40]}"
    assert len(data_url) > 20_000
