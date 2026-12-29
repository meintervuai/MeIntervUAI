# Pengujian Unit & Integrasi Evaluator Wawancara AI Hybrid (test_evaluasi_hybrid.py)
# Memastikan: 0 jawaban = skor 0, jawaban placeholder audio = skor 0, basa-basi mode suara
# tidak bisa dapat skor vokal 100%, mode video dengan jawaban gagal = skor 0 meski kontak mata tinggi,
# serta integrasi mock AI JSON + anti-inflation guardrail pada POST /api/simulasi/evaluasi/hitung.

from unittest.mock import patch
from fastapi.testclient import TestClient

from app.main import app
from app.services.bina_evaluator import (
    ekstrak_pasangan_tanya_jawab,
    evaluasi_wawancara_ai_hybrid,
)
from app.services.bina_guardrail import cari_pertanyaan_wawancara_terakhir


class TestEvaluasiHybridGuardrail:
    def test_nol_jawaban_skor_nol_tanpa_dummy_mode_suara(self):
        riwayat = [
            {"pengirim": "pewawancara", "teks": "Halo, boleh ceritakan singkat tentang diri Anda?"}
        ]
        hasil = evaluasi_wawancara_ai_hybrid(
            riwayat_chat=riwayat,
            target_role="Senior Accounting & Financial Controller",
            mode="suara",
            gunakan_ai=False,
        )
        assert hasil["skor_keseluruhan"] == 0
        assert hasil["skor_dampak_car"] == 0
        assert hasil["skor_keaslian_taktis"] == 0
        assert hasil["skor_validitas_teknis"] == 0
        assert hasil["skor_dimensi_mode"] == 0
        assert hasil["daftar_pertanyaan"] == []
        assert hasil["belum_ada_jawaban"] is True
        assert hasil["sumber_evaluasi"] == "kosong"

    def test_nol_jawaban_skor_nol_mode_video(self):
        riwayat = [
            {"pengirim": "pewawancara", "teks": "Ceritakan pengalaman Anda memimpin proyek."}
        ]
        hasil = evaluasi_wawancara_ai_hybrid(
            riwayat_chat=riwayat,
            target_role="Backend Engineer",
            mode="video",
            telemetri={"kontak_mata_rata_rata": 95},
            gunakan_ai=False,
        )
        assert hasil["skor_keseluruhan"] == 0
        assert hasil["dimensi_mode_dinilai"] is False
        assert hasil["daftar_pertanyaan"] == []

    def test_jawaban_placeholder_audio_skor_nol(self):
        riwayat = [
            {"pengirim": "pewawancara", "teks": "Ceritakan pencapaian terbesar Anda."},
            {"pengirim": "kandidat", "teks": "(Suara kandidat terekam)"},
        ]
        hasil = evaluasi_wawancara_ai_hybrid(
            riwayat_chat=riwayat,
            target_role="Product Manager",
            mode="suara",
            gunakan_ai=True,
        )
        assert hasil["skor_keseluruhan"] == 0
        assert hasil["skor_dampak_car"] == 0
        assert hasil["skor_dimensi_mode"] == 0

    def test_basa_basi_mode_suara_tidak_bisa_inflasi_vokal_100(self):
        riwayat = [
            {"pengirim": "pewawancara", "teks": "Ceritakan pencapaian Anda."},
            {"pengirim": "kandidat", "teks": "Terima kasih."},
        ]
        hasil = evaluasi_wawancara_ai_hybrid(
            riwayat_chat=riwayat,
            target_role="Senior Accounting & Financial Controller",
            mode="suara",
            gunakan_ai=False,
        )
        assert hasil["skor_keseluruhan"] == 0
        assert (hasil["skor_dimensi_mode"] or 0) <= 15

    def test_mode_video_jawaban_gagal_tetap_nol_meski_kontak_mata_tinggi(self):
        riwayat = [
            {"pengirim": "pewawancara", "teks": "Bagaimana Anda menyelesaikan konflik tim?"},
            {"pengirim": "kandidat", "teks": "Terima kasih."},
        ]
        hasil = evaluasi_wawancara_ai_hybrid(
            riwayat_chat=riwayat,
            target_role="Frontend Developer",
            mode="video",
            telemetri={"kontak_mata_rata_rata": 96},
            gunakan_ai=False,
        )
        assert hasil["skor_keseluruhan"] == 0
        assert hasil["skor_dampak_car"] <= 15

    def test_ai_evaluator_dibatasi_guardrail_kelengkapan_1_soal(self):
        riwayat = [
            {"pengirim": "pewawancara", "teks": "Ceritakan proyek backend terbaik Anda."},
            {
                "pengirim": "kandidat",
                "teks": "Saya merancang ulang pipeline pembayaran menggunakan Go dan Redis sehingga latensi turun 45 persen dan throughput naik 3 kali lipat saat trafik puncak.",
            },
        ]
        mock_ai_json = {
            "skor_car": 95,
            "skor_komunikasi": 92,
            "skor_teknis": 94,
            "kutipan_bina": "Jawaban sangat kuat dengan metrik jelas, namun sesi baru mencakup 1 pertanyaan.",
            "daftar_pertanyaan": [
                {
                    "nomor": 1,
                    "skor": 94,
                    "kekuatan_car": ["Menyebutkan peran mandiri dan teknologi konkret (Go, Redis)."],
                    "area_peningkatan": ["Tambahkan skala tim dan mitigasi rollback saat deployment."],
                    "rekomendasi_bina": "Jelaskan skenario fallback bila Redis mengalami failover.",
                    "poin_kunci_bina": ["Dampak kuantitatif sangat kuat (45% latensi, 3x throughput)."],
                    "contoh_jawaban_konkret": "Di proyek pembayaran nasional, saya memimpin migrasi cache ke Redis Cluster...",
                }
            ],
        }
        with patch("app.services.bina_evaluator._panggil_llm_evaluator_json", return_value=mock_ai_json):
            hasil = evaluasi_wawancara_ai_hybrid(
                riwayat_chat=riwayat,
                target_role="Backend Engineer",
                mode="suara",
                gunakan_ai=True,
            )
        assert hasil["sumber_evaluasi"] == "ai_hybrid"
        # Karena baru 1 pertanyaan terjawab (faktor kelengkapan 0.72), skor tidak boleh tembus 80+
        assert 55 <= hasil["skor_keseluruhan"] <= 76
        assert len(hasil["daftar_pertanyaan"]) == 1
        assert "Redis" in hasil["daftar_pertanyaan"][0]["contoh_jawaban_konkret"]

    def test_endpoint_evaluasi_hitung_mengembalikan_skor_nol_untuk_sesi_kosong(self):
        client = TestClient(app)
        resp = client.post(
            "/api/simulasi/evaluasi/hitung",
            json={
                "target_role": "Software Engineer",
                "mode_simulasi": "suara",
                "riwayat_chat": [
                    {"pengirim": "pewawancara", "teks": "Halo, ceritakan diri Anda."}
                ],
                "bahasa": "id",
                "gunakan_ai": False,
            },
        )
        assert resp.status_code == 200
        data = resp.json()
        assert data["status"] == "sukses"
        assert data["evaluasi"]["skor_keseluruhan"] == 0
        assert data["evaluasi"]["belum_ada_jawaban"] is True

    def test_minta_ulang_audio_tidak_menimpa_pertanyaan_inti(self):
        soal_asli = "Hello R Agil, could you walk me through your backend experience?"
        riwayat = [
            {"pengirim": "pewawancara", "teks": soal_asli},
            {"pengirim": "kandidat", "teks": "(Audio not captured)"},
            {
                "pengirim": "pewawancara",
                "teks": "Sorry, your audio didn't come through clearly. Could you please repeat your answer?",
            },
            {
                "pengirim": "kandidat",
                "teks": "I built FastAPI microservices with Redis caching and cut API latency by 42 percent.",
            },
        ]
        assert cari_pertanyaan_wawancara_terakhir(riwayat) == soal_asli
        pasangan = ekstrak_pasangan_tanya_jawab(riwayat, bahasa="en")
        assert len(pasangan) == 1
        assert pasangan[0]["pertanyaan"] == soal_asli
        assert "42 percent" in pasangan[0]["jawaban"]

    def test_suara_proses_menangkap_tanda_baca_titik_dan_halusinasi_hening(self):
        import json
        from unittest.mock import AsyncMock
        from app.services.audio_service import _apakah_segmen_whisper_hening

        assert _apakah_segmen_whisper_hening([{"no_speech_prob": 0.92, "avg_logprob": -1.4}]) is True
        assert _apakah_segmen_whisper_hening([{"no_speech_prob": 0.08, "avg_logprob": -0.25}]) is False

        client = TestClient(app)
        soal_asli = "How exactly did you implement Redis caching at PT Teknologi Nusantara Digital?"
        riwayat = [{"pengirim": "pewawancara", "teks": soal_asli}]

        for teks_noise in (".", "...", "Thank you."):
            with (
                patch("app.routers.simulasi.transkripsi_suara_groq", return_value=teks_noise),
                patch("app.routers.simulasi.sintesis_suara_bina_base64", new=AsyncMock(return_value="")),
                patch("app.routers.simulasi.hasilkan_respon_bina") as mock_llm,
            ):
                resp = client.post(
                    "/api/simulasi/suara/proses",
                    data={
                        "sesi_id": "sesi_test_hening",
                        "pengguna_id": "user_test_hening",
                        "target_role": "Fullstack Web Developer",
                        "riwayat_chat_json": json.dumps(riwayat),
                        "live_transcript": "",
                        "mode": "suara",
                        "bahasa": "en",
                    },
                    files={"audio_file": ("rekaman.webm", b"\x00" * 5000, "audio/webm")},
                )
            assert resp.status_code == 200
            body = resp.json()
            assert body["transkripsi_kandidat"] == "(Audio not captured)"
            assert body["pesan_pewawancara"]["teks"] == (
                "Sorry, your audio didn't come through clearly. Could you please repeat your answer?"
            )
            assert soal_asli not in body["pesan_pewawancara"]["teks"]
            mock_llm.assert_not_called()

        with (
            patch("app.routers.simulasi.transkripsi_suara_groq", return_value="."),
            patch("app.routers.simulasi.sintesis_suara_bina_base64", new=AsyncMock(return_value="")),
            patch("app.routers.simulasi.hasilkan_respon_bina") as mock_llm_id,
        ):
            resp_id = client.post(
                "/api/simulasi/suara/proses",
                data={
                    "sesi_id": "sesi_test_hening_id",
                    "pengguna_id": "user_test_hening",
                    "target_role": "Fullstack Web Developer",
                    "riwayat_chat_json": json.dumps(riwayat),
                    "live_transcript": "",
                    "mode": "suara",
                    "bahasa": "id",
                },
                files={"audio_file": ("rekaman.webm", b"\x00" * 5000, "audio/webm")},
            )
        assert resp_id.status_code == 200
        body_id = resp_id.json()
        assert body_id["transkripsi_kandidat"] == "(Suara tidak tertangkap)"
        assert body_id["pesan_pewawancara"]["teks"] == (
            "Maaf, suara Anda belum terdengar jelas. Bisa tolong ulangi jawaban Anda?"
        )
        assert soal_asli not in body_id["pesan_pewawancara"]["teks"]
        mock_llm_id.assert_not_called()
