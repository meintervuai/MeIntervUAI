# Test Suite: Gerbang Ngasal Deterministik & Respon Marah Bina
# Lokasi: backend/tests/test_bina_ngasal.py
# Spec: jawaban baik ditanggapi mengalir; jawaban ngasal / karangan TIDAK
# diikuti alurnya, Bina merespon tegas seperti marah (marah profesional),
# menyebut konsekuensi kredibilitas, dan menarik kembali ke pertanyaan semula.
# Semua test berjalan offline: jalur ngasal tidak boleh memanggil LLM sama sekali.

import os
from unittest.mock import patch

from app.services.bina_service import (
    deteksi_jawaban_ngasal,
    bangun_respon_marah_bina,
    bangun_system_prompt_bina,
    normalisasi_mode_respon,
    hitung_eskalasi_ngasal,
    hasilkan_respon_bina,
    evaluasi_biner_relevansi_kerja,
    evaluasi_skor_wawancara_4pilar,
    ekstraksi_ringkasan_cv_untuk_bina,
)
from app.services.bina_colab_client import panggil_bina_colab

CV_BUDI = {
    "data_kontak": {"nama_lengkap": "Budi Pratama", "domisili": "Jakarta Selatan"},
    "ringkasan_eksekutif": "Senior Backend Engineer dengan 5 tahun pengalaman.",
    "pengalaman_kerja": [
        {
            "posisi": "Tech Lead",
            "perusahaan": "Fintech Nusantara",
            "periode_mulai": "2022",
            "periode_selesai": "2025",
            "deskripsi": "Memimpin arsitektur microservices pembayaran, throughput naik 300%.",
        }
    ],
    "keahlian": [{"nama_keahlian": "Python"}, {"nama_keahlian": "Kafka"}],
}
DOSSIER_BUDI = ekstraksi_ringkasan_cv_untuk_bina(CV_BUDI, "Backend Engineer")
PERTANYAAN = "Ceritakan proyek paling menantang yang pernah Anda pimpin dan peran pribadi Anda di dalamnya?"
RIWAYAT_AWAL = [{"pengirim": "pewawancara", "teks": f"Halo Budi Pratama, saya Bina dari MeIntervUAI. {PERTANYAAN}"}]

JAWABAN_BAIK = (
    "Saya memimpin tim 5 engineer di Fintech Nusantara memigrasikan sistem pembayaran ke Kafka "
    "dan throughput transaksi naik 300% dalam enam bulan, keputusan arsitekturnya saya ambil sendiri."
)


class TestDeteksiNgasal:
    def test_gibberish_keyboard_mash(self):
        hasil = deteksi_jawaban_ngasal("asdfghjkl", PERTANYAAN, DOSSIER_BUDI, "Backend Engineer", RIWAYAT_AWAL)
        assert hasil is not None and hasil["kategori"] == "GIBBERISH"

    def test_gibberish_pendek_exact(self):
        hasil = deteksi_jawaban_ngasal("asda", PERTANYAAN, DOSSIER_BUDI, "Backend Engineer", RIWAYAT_AWAL)
        assert hasil is not None and hasil["kategori"] == "GIBBERISH"

    def test_sapaan_menghindar_setelah_pertanyaan(self):
        hasil = deteksi_jawaban_ngasal("halo", PERTANYAAN, DOSSIER_BUDI, "Backend Engineer", RIWAYAT_AWAL)
        assert hasil is not None and hasil["kategori"] == "SAPAAN_MENGHINDAR"

    def test_sapaan_tanpa_konteks_pertanyaan_bukan_ngasal(self):
        hasil = deteksi_jawaban_ngasal("halo", "", "", "Backend Engineer", [])
        assert hasil is None

    def test_mengelak_keras(self):
        hasil = deteksi_jawaban_ngasal("no comment, itu bukan ranah saya", PERTANYAAN, DOSSIER_BUDI, "Backend Engineer", RIWAYAT_AWAL)
        assert hasil is not None and hasil["kategori"] == "MENGELAK"

    def test_mengelak_pasif_pendek(self):
        hasil = deteksi_jawaban_ngasal("gak tau sih, terserah", PERTANYAAN, DOSSIER_BUDI, "Backend Engineer", RIWAYAT_AWAL)
        assert hasil is not None and hasil["kategori"] == "MENGELAK"

    def test_sirkular_frasa(self):
        hasil = deteksi_jawaban_ngasal("karena ya itu itu dan ya seperti itu saja pokoknya", PERTANYAAN, DOSSIER_BUDI, "Backend Engineer", RIWAYAT_AWAL)
        assert hasil is not None and hasil["kategori"] == "SIRKULAR"

    def test_sirkular_repetitif(self):
        hasil = deteksi_jawaban_ngasal("kerja kerja kerja kerja kerja kerja kerja kerja", PERTANYAAN, DOSSIER_BUDI, "Backend Engineer", RIWAYAT_AWAL)
        assert hasil is not None and hasil["kategori"] == "SIRKULAR"

    def test_oot_matematika(self):
        hasil = deteksi_jawaban_ngasal("1+1 berapa?", PERTANYAAN, DOSSIER_BUDI, "Backend Engineer", RIWAYAT_AWAL)
        assert hasil is not None and hasil["kategori"] == "OOT"

    def test_oot_trivia_presiden(self):
        hasil = deteksi_jawaban_ngasal("siapa presiden Indonesia sekarang?", PERTANYAAN, DOSSIER_BUDI, "Backend Engineer", RIWAYAT_AWAL)
        assert hasil is not None and hasil["kategori"] == "OOT"

    def test_oot_perintah_puisi(self):
        hasil = deteksi_jawaban_ngasal("buatkan puisi tentang laut dong", PERTANYAAN, DOSSIER_BUDI, "Backend Engineer", RIWAYAT_AWAL)
        assert hasil is not None and hasil["kategori"] == "OOT"

    def test_oot_apa_itu_di_luar_konteks(self):
        hasil = deteksi_jawaban_ngasal("google itu apa ya?", PERTANYAAN, DOSSIER_BUDI, "Backend Engineer", RIWAYAT_AWAL)
        assert hasil is not None and hasil["kategori"] == "OOT"

    def test_klarifikasi_roi_bukan_ngasal(self):
        pertanyaan_roi = "Apa yang Anda lakukan untuk memastikan strategi Anda mengoptimalkan ROI?"
        hasil = deteksi_jawaban_ngasal("boleh saya tanya, ROI itu apa ya?", pertanyaan_roi, DOSSIER_BUDI, "Digital Marketing Lead", RIWAYAT_AWAL)
        assert hasil is None

    def test_klarifikasi_istilah_kerja_bukan_ngasal(self):
        hasil = deteksi_jawaban_ngasal("apa itu closing bulanan?", PERTANYAAN, DOSSIER_BUDI, "Staff Accounting", RIWAYAT_AWAL)
        assert hasil is None

    def test_minta_ulang_bukan_ngasal(self):
        hasil = deteksi_jawaban_ngasal("bisa diulangi pertanyaannya? saya kurang jelas", PERTANYAAN, DOSSIER_BUDI, "Backend Engineer", RIWAYAT_AWAL)
        assert hasil is None

    def test_karangan_pt_tidak_ada_di_cv(self):
        jawaban = "Saya pernah bekerja di PT Karya Palsu Sejahtera selama dua tahun memimpin tim besar dengan hasil luar biasa"
        hasil = deteksi_jawaban_ngasal(jawaban, PERTANYAAN, DOSSIER_BUDI, "Backend Engineer", RIWAYAT_AWAL)
        assert hasil is not None and hasil["kategori"] == "KARANGAN"
        assert "Karya Palsu" in hasil["entitas"]

    def test_perusahaan_asli_di_cv_bukan_karangan(self):
        jawaban = "Di PT Fintech Nusantara saya memimpin migrasi sistem pembayaran dan throughput naik signifikan"
        hasil = deteksi_jawaban_ngasal(jawaban, PERTANYAAN, DOSSIER_BUDI, "Backend Engineer", RIWAYAT_AWAL)
        assert hasil is None

    def test_jawaban_baik_bukan_ngasal(self):
        hasil = deteksi_jawaban_ngasal(JAWABAN_BAIK, PERTANYAAN, DOSSIER_BUDI, "Backend Engineer", RIWAYAT_AWAL)
        assert hasil is None


class TestResponMarah:
    def _cek_format_marah(self, teks: str):
        assert teks.count("?") == 1
        assert "\u2014" not in teks and "\u2013" not in teks
        assert "\n" not in teks
        assert "terima kasih" not in teks.lower()

    def test_level_1_tegas_dan_kembali_ke_pertanyaan(self):
        deteksi = {"kategori": "MENGELAK", "alasan": "Anda mengelak dan tidak memberikan jawaban atas pertanyaan saya"}
        teks = bangun_respon_marah_bina(deteksi, "Backend Engineer", PERTANYAAN, level=1)
        assert teks.startswith("Anda mengelak dan tidak memberikan jawaban")
        assert "peringatan pertama" in teks
        assert "merusak kredibilitas" in teks
        assert PERTANYAAN in teks
        self._cek_format_marah(teks)

    def test_level_2_bendera_merah_kedua(self):
        deteksi = {"kategori": "GIBBERISH", "alasan": "Jawaban Anda hanya tulisan acak tanpa kalimat yang bisa dipahami"}
        teks = bangun_respon_marah_bina(deteksi, "Backend Engineer", PERTANYAAN, level=2)
        assert teks.startswith("Ini adalah peringatan kedua")
        assert "bendera merah" not in teks
        self._cek_format_marah(teks)

    def test_level_3_peringatan_terakhir_ke_bukti_cv(self):
        deteksi = {"kategori": "OOT", "alasan": "Jawaban itu di luar konteks wawancara dan tidak menjawab pertanyaan saya"}
        teks = bangun_respon_marah_bina(deteksi, "Backend Engineer", PERTANYAAN, level=3)
        assert teks.startswith("Ini adalah peringatan ketiga sekaligus yang terakhir")
        assert "penilaian akhir" in teks
        assert "tercantum dalam CV Anda" in teks
        assert "bendera merah" not in teks
        self._cek_format_marah(teks)

    def test_karangan_ditantang_verifikasi_bukan_diikuti(self):
        deteksi = {"kategori": "KARANGAN", "alasan": "Anda menyebut PT Karya Palsu Sejahtera yang tidak tercantum di CV Anda", "entitas": "PT Karya Palsu Sejahtera"}
        teks = bangun_respon_marah_bina(deteksi, "Backend Engineer", PERTANYAAN, level=1)
        assert "tidak tercantum dalam CV Anda" in teks
        assert "peringatan pertama" in teks
        assert "Kapan tepatnya Anda bekerja di PT Karya Palsu Sejahtera" in teks
        assert "pengalaman yang menarik" not in teks.lower()
        self._cek_format_marah(teks)

    def test_pertanyaan_dari_pesan_panjang_hanya_kalimat_tanya_terakhir(self):
        deteksi = {"kategori": "GIBBERISH", "alasan": "Jawaban Anda hanya tulisan acak tanpa kalimat yang bisa dipahami"}
        sapaan_panjang = "Halo Budi Pratama, saya Bina dari MeIntervUAI. Saya sudah lihat CV Anda sebagai Tech Lead di Fintech Nusantara. Sebagai pembuka untuk posisi Backend Engineer, boleh ceritakan singkat tentang diri Anda dan pencapaian Anda saat ini?"
        teks = bangun_respon_marah_bina(deteksi, "Backend Engineer", sapaan_panjang, level=1)
        assert "Halo Budi" not in teks
        assert "saya Bina dari MeIntervUAI. Saya sudah lihat" not in teks
        assert teks.endswith("boleh ceritakan singkat tentang diri Anda dan pencapaian Anda saat ini?")
        self._cek_format_marah(teks)

    def test_hitung_eskalasi(self):
        riwayat = [
            {"pengirim": "pewawancara", "teks": "Stop. Saya tidak akan menilai jawaban ngasal seperti ini, dan sikap ini merusak kredibilitas Anda. Ceritakan pengalaman Anda?"},
            {"pengirim": "kandidat", "teks": "asdf"},
            {"pengirim": "pewawancara", "teks": "Anda menyebut Kafka untuk antrean transaksi. Keputusan apa yang Anda ambil sendiri?"},
        ]
        assert hitung_eskalasi_ngasal(riwayat) == 1
        assert hitung_eskalasi_ngasal([]) == 0


class TestGerbangDiHasilkanRespon:
    def test_ngasal_tidak_memanggil_llm_sama_sekali(self):
        with patch("app.services.bina_service.panggil_bina_colab") as mock_colab, \
             patch("app.services.bina_service.panggil_cohere_chat") as mock_cohere, \
             patch("app.services.bina_service.panggil_gemini_chat") as mock_gemini:
            mock_colab.return_value = "Ikuti cerita kandidat dan lanjutkan dengan hangat?"
            mock_cohere.return_value = "Ikuti cerita kandidat dan lanjutkan dengan hangat?"
            mock_gemini.return_value = "Ikuti cerita kandidat dan lanjutkan dengan hangat?"
            teks = hasilkan_respon_bina("Backend Engineer", "asdfghjkl", RIWAYAT_AWAL, CV_BUDI)
            assert "peringatan pertama" in teks
            assert "merusak kredibilitas" in teks
            assert mock_colab.call_count == 0
            assert mock_cohere.call_count == 0
            assert mock_gemini.call_count == 0

    def test_karangan_ditolak_di_hasilkan_respon(self):
        with patch("app.services.bina_service.panggil_bina_colab", return_value=""), \
             patch("app.services.bina_service.panggil_cohere_chat", return_value="Ceritanya menarik, lalu apa yang terjadi setelah itu di PT Karya Palsu?"):
            teks = hasilkan_respon_bina(
                "Backend Engineer",
                "Saya pernah bekerja di PT Karya Palsu Sejahtera selama dua tahun memimpin tim besar dengan hasil luar biasa",
                RIWAYAT_AWAL,
                CV_BUDI,
            )
            assert "tidak tercantum dalam CV Anda" in teks
            assert "Ceritanya menarik" not in teks

    def test_eskalasi_naik_di_giliran_ngasal_berikutnya(self):
        riwayat = RIWAYAT_AWAL + [
            {"pengirim": "kandidat", "teks": "asdf"},
            {"pengirim": "pewawancara", "teks": "Stop. Jawaban Anda hanya tulisan acak. Saya tidak akan menilai jawaban ngasal seperti ini, dan di wawancara asli sikap ini langsung merusak kredibilitas Anda. Ceritakan proyek Anda?"},
        ]
        teks = hasilkan_respon_bina("Backend Engineer", "gak tau sih", riwayat, CV_BUDI)
        assert "peringatan kedua" in teks
        assert "bendera merah" not in teks
        assert teks.count("?") == 1

    def test_jawaban_baik_ditanggapi_mengalir_dari_llm(self):
        respon_llm = "Anda menyebut throughput naik 300% setelah migrasi ke Kafka di Fintech Nusantara. Keputusan teknis apa yang Anda ambil sendiri saat consumer lag terjadi di jam sibuk?"
        with patch("app.services.bina_service.panggil_bina_colab", return_value=""), \
             patch("app.services.bina_service.panggil_cohere_chat", return_value=respon_llm), \
             patch("app.services.bina_service.panggil_gemini_chat", return_value=""):
            teks = hasilkan_respon_bina("Backend Engineer", JAWABAN_BAIK, RIWAYAT_AWAL, CV_BUDI)
            assert teks == respon_llm
            assert "merusak kredibilitas" not in teks
            assert teks.count("?") == 1

    def test_jawaban_baik_saat_llm_mati_pakai_fallback_mengalir(self):
        with patch("app.services.bina_service.panggil_bina_colab", return_value=""), \
             patch("app.services.bina_service.panggil_cohere_chat", return_value=""), \
             patch("app.services.bina_service.panggil_gemini_chat", return_value=""):
            teks = hasilkan_respon_bina("Backend Engineer", JAWABAN_BAIK, RIWAYAT_AWAL, CV_BUDI)
            assert teks.count("?") == 1
            assert "merusak kredibilitas" not in teks
            assert not teks.startswith("Menarik")
            assert "Pengalaman yang menarik" not in teks


class TestEvaluatorTidakFailOpen:
    def test_evaluator_ngasal_false_tanpa_llm(self):
        with patch("app.services.bina_service.panggil_cohere_chat", return_value=""), \
             patch("app.services.bina_service.panggil_gemini_chat", return_value=""):
            assert evaluasi_biner_relevansi_kerja("asdfghjkl", "Backend Engineer", PERTANYAAN) is False
            assert evaluasi_biner_relevansi_kerja("1+1 berapa?", "Backend Engineer", PERTANYAAN) is False
            assert evaluasi_biner_relevansi_kerja("no comment, bukan ranah saya", "Backend Engineer", PERTANYAAN) is False

    def test_evaluator_jawaban_baik_true_saat_llm_mati(self):
        with patch("app.services.bina_service.panggil_cohere_chat", return_value=""), \
             patch("app.services.bina_service.panggil_gemini_chat", return_value=""):
            assert evaluasi_biner_relevansi_kerja(JAWABAN_BAIK, "Backend Engineer", PERTANYAAN) is True


class TestResponSesuaiMode:
    """Respon marah wajib menyebut medium yang benar untuk tiap mode:
    teks = tulisan, suara = ucapan, video = ucapan di depan kamera."""

    DETEKSI_GIBBERISH = {"kategori": "GIBBERISH", "alasan": "Jawaban Anda hanya berupa tulisan acak yang tidak membentuk kalimat yang dapat dipahami"}

    def test_mode_teks_menyebut_tulisan(self):
        teks = bangun_respon_marah_bina(self.DETEKSI_GIBBERISH, "Backend Engineer", PERTANYAAN, level=1, mode="teks")
        assert "tulisan acak" in teks
        assert "Ucapan Anda" not in teks
        assert teks.count("?") == 1

    def test_mode_suara_menyebut_ucapan_bukan_tulisan(self):
        teks = bangun_respon_marah_bina(self.DETEKSI_GIBBERISH, "Backend Engineer", PERTANYAAN, level=1, mode="suara")
        assert teks.startswith("Ucapan Anda tidak membentuk kalimat yang dapat saya pahami.")
        assert "tulisan" not in teks.lower()
        assert "peringatan pertama" in teks
        assert teks.count("?") == 1

    def test_mode_video_menyebut_di_depan_kamera(self):
        teks = bangun_respon_marah_bina(self.DETEKSI_GIBBERISH, "Backend Engineer", PERTANYAAN, level=1, mode="video")
        assert "di depan kamera" in teks
        assert "tulisan" not in teks.lower()
        assert teks.count("?") == 1

    def test_normalisasi_mode(self):
        assert normalisasi_mode_respon(None) == "teks"
        assert normalisasi_mode_respon("audio") == "suara"
        assert normalisasi_mode_respon("voice") == "suara"
        assert normalisasi_mode_respon("vid") == "video"
        assert normalisasi_mode_respon("VIDEO") == "video"

    def test_alias_mode_audio_dan_vid(self):
        teks_suara = bangun_respon_marah_bina(self.DETEKSI_GIBBERISH, "Backend Engineer", PERTANYAAN, level=1, mode="audio")
        assert teks_suara.startswith("Ucapan Anda")
        teks_video = bangun_respon_marah_bina(self.DETEKSI_GIBBERISH, "Backend Engineer", PERTANYAAN, level=1, mode="vid")
        assert "di depan kamera" in teks_video

    def test_mode_suara_jawaban_kosong_menyebut_lisan(self):
        deteksi = {"kategori": "KOSONG", "alasan": "Anda tidak memberikan jawaban apa pun yang dapat saya nilai"}
        teks = bangun_respon_marah_bina(deteksi, "Backend Engineer", PERTANYAAN, level=1, mode="suara")
        assert "jawaban lisan" in teks

    def test_mode_teks_sapaan_menyebut_menuliskan(self):
        deteksi = {"kategori": "SAPAAN_MENGHINDAR", "alasan": "Anda hanya mengulang sapaan, padahal pertanyaan inti sudah saya ajukan"}
        teks_teks = bangun_respon_marah_bina(deteksi, "Backend Engineer", PERTANYAAN, level=1, mode="teks")
        assert "menuliskan sapaan" in teks_teks
        teks_suara = bangun_respon_marah_bina(deteksi, "Backend Engineer", PERTANYAAN, level=1, mode="suara")
        assert "mengucapkan sapaan" in teks_suara

    def test_hasilkan_respon_mode_suara_tidak_memanggil_llm(self):
        with patch("app.services.bina_service.panggil_bina_colab") as mock_colab, \
             patch("app.services.bina_service.panggil_cohere_chat") as mock_cohere:
            teks = hasilkan_respon_bina("Backend Engineer", "asdfghjkl", RIWAYAT_AWAL, CV_BUDI, mode="suara")
            assert teks.startswith("Ucapan Anda")
            assert "tulisan" not in teks.lower()
            assert mock_colab.call_count == 0
            assert mock_cohere.call_count == 0

    def test_hasilkan_respon_mode_video(self):
        teks = hasilkan_respon_bina("Backend Engineer", "asdfghjkl", RIWAYAT_AWAL, CV_BUDI, mode="video")
        assert "di depan kamera" in teks
        assert "tulisan" not in teks.lower()

    def test_prompt_menyebut_mode_interaksi(self):
        prompt_suara = bangun_system_prompt_bina("Backend Engineer", DOSSIER_BUDI, mode="suara")
        assert "MODE INTERAKSI: Suara." in prompt_suara
        prompt_video = bangun_system_prompt_bina("Backend Engineer", DOSSIER_BUDI, mode="video")
        assert "MODE INTERAKSI: Video tatap muka." in prompt_video
        prompt_teks = bangun_system_prompt_bina("Backend Engineer", DOSSIER_BUDI, mode="teks")
        assert "MODE INTERAKSI: Teks tertulis." in prompt_teks


class TestEvaluasiSesuaiMode:
    """Penilaian akhir Bina wajib sadar mode: dimensi khusus per mode, bobot
    berbeda, bahasa tubuh video hanya dari telemetri nyata, dan peringatan
    selama sesi mengurangi skor keseluruhan."""

    RIWAYAT_BAGUS = [
        {"pengirim": "pewawancara", "teks": "Ceritakan pencapaian Anda?"},
        {"pengirim": "kandidat", "teks": "Saya memimpin migrasi database SQL dan throughput naik 300 persen dengan keputusan prioritas yang taktis."},
        {"pengirim": "kandidat", "teks": "Saya mengembangkan API pembayaran dan menyelesaikan insiden produksi dengan solusi yang terukur."},
    ]

    def test_mode_teks_dimensi_komunikasi_tertulis(self):
        hasil = evaluasi_skor_wawancara_4pilar(self.RIWAYAT_BAGUS, "Backend Engineer", mode="teks")
        assert hasil["mode"] == "teks"
        assert hasil["label_dimensi_mode"] == "Komunikasi Tertulis"
        assert hasil["dimensi_mode_dinilai"] is True
        assert isinstance(hasil["skor_dimensi_mode"], int)
        assert "jawaban tertulis" in hasil["kutipan_bina"]

    def test_mode_suara_dimensi_vokal(self):
        hasil = evaluasi_skor_wawancara_4pilar(self.RIWAYAT_BAGUS, "Backend Engineer", mode="suara")
        assert hasil["label_dimensi_mode"] == "Artikulasi dan Kejelasan Vokal"
        assert "artikulasi dan kejelasan vokal" in hasil["kutipan_bina"]

    def test_mode_suara_filler_menurunkan_skor_vokal(self):
        riwayat = [
            {"pengirim": "kandidat", "teks": "eee jadi anu saya itu eee hmm mengerjakan eee proyek anu yang eee cukup besar eee bersama tim."},
            {"pengirim": "kandidat", "teks": "eee lalu anu hasilnya eee hmm lumayan eee baik anu untuk perusahaan."},
        ]
        bersih = evaluasi_skor_wawancara_4pilar(self.RIWAYAT_BAGUS, "Backend Engineer", mode="suara")
        berfiller = evaluasi_skor_wawancara_4pilar(riwayat, "Backend Engineer", mode="suara")
        assert berfiller["skor_dimensi_mode"] < bersih["skor_dimensi_mode"]

    def test_mode_video_tanpa_telemetri_tidak_dinilai(self):
        hasil = evaluasi_skor_wawancara_4pilar(self.RIWAYAT_BAGUS, "Backend Engineer", mode="video")
        assert hasil["label_dimensi_mode"] == "Bahasa Tubuh dan Kontak Mata"
        assert hasil["skor_dimensi_mode"] is None
        assert hasil["dimensi_mode_dinilai"] is False
        assert "tidak dihitung karena data telemetri kamera tidak tersedia" in hasil["kutipan_bina"]

    def test_mode_video_dengan_telemetri_dinilai(self):
        hasil = evaluasi_skor_wawancara_4pilar(
            self.RIWAYAT_BAGUS, "Backend Engineer", mode="video",
            telemetri={"kontak_mata_rata_rata": 80, "skor_postur": 70},
        )
        assert hasil["dimensi_mode_dinilai"] is True
        assert hasil["skor_dimensi_mode"] == 75

    def test_keseriusan_ekspresi_mengejek_mengurangi_skor_video(self):
        bersih = evaluasi_skor_wawancara_4pilar(
            self.RIWAYAT_BAGUS, "Backend Engineer", mode="video",
            telemetri={"kontak_mata_rata_rata": 90},
        )
        mengejek = evaluasi_skor_wawancara_4pilar(
            self.RIWAYAT_BAGUS, "Backend Engineer", mode="video",
            telemetri={"kontak_mata_rata_rata": 90, "persen_mengejek": 40, "persen_gerakan_tangan_besar": 80},
        )
        # Kalibrasi longgar: mengejek 40% -> 6 poin, tangan besar 80% -> 4 poin.
        assert bersih["skor_dimensi_mode"] == 90
        assert mengejek["skor_dimensi_mode"] == 90 - 10
        assert "mengejek" in mengejek["kutipan_bina"]
        assert "mengurangi skor bahasa tubuh Anda sebesar 10 poin" in mengejek["kutipan_bina"]

    def test_fokus_menatap_sekitar_dan_pergi_mengurangi_skor_video(self):
        hasil = evaluasi_skor_wawancara_4pilar(
            self.RIWAYAT_BAGUS, "Backend Engineer", mode="video",
            telemetri={
                "kontak_mata_rata_rata": 90,
                "persen_menatap_sekitar": 70,
                "persen_wajah_tidak_terdeteksi": 80,
                "detik_terlama_pergi": 20,
            },
        )
        # Kalibrasi longgar: sekitar 70% -> 5, tidak terdeteksi 80% -> 10, pergi 20 detik -> 5.
        assert hasil["skor_dimensi_mode"] == 90 - 20
        assert "menatap ke sekitar" in hasil["kutipan_bina"]
        assert "meninggalkan kamera selama 20 detik" in hasil["kutipan_bina"]

    def test_keseriusan_senyum_dan_serius_tidak_dihukum(self):
        hasil = evaluasi_skor_wawancara_4pilar(
            self.RIWAYAT_BAGUS, "Backend Engineer", mode="video",
            telemetri={"kontak_mata_rata_rata": 90, "persen_senyum": 60},
        )
        assert hasil["skor_dimensi_mode"] == 90
        assert "mengejek" not in hasil["kutipan_bina"]

    def test_peringatan_mengurangi_skor_keseluruhan(self):
        riwayat_dengan_peringatan = self.RIWAYAT_BAGUS + [
            {"pengirim": "pewawancara", "teks": "Ucapan Anda tidak membentuk kalimat yang dapat saya pahami. Ini adalah peringatan pertama untuk Anda: jawaban yang asal-asalan seperti ini tidak saya nilai."},
            {"pengirim": "pewawancara", "teks": "Ini adalah peringatan kedua untuk Anda."},
        ]
        tanpa = evaluasi_skor_wawancara_4pilar(self.RIWAYAT_BAGUS, "Backend Engineer", mode="teks")
        dengan = evaluasi_skor_wawancara_4pilar(riwayat_dengan_peringatan, "Backend Engineer", mode="teks")
        assert dengan["jumlah_peringatan"] == 2
        assert dengan["skor_keseluruhan"] == tanpa["skor_keseluruhan"] - 10
        assert "2 peringatan" in dengan["kutipan_bina"]


class TestRentangSkorEkstrem:
    """Rentang skor penuh 0-100: ngasal total atau peringatan ketiga berarti
    skor keseluruhan 0, dan jawaban sempurna dapat mencapai 100."""

    RIWAYAT_SEMPURNA = [
        {"pengirim": "pewawancara", "teks": "Ceritakan pencapaian terbesar Anda?"},
        {"pengirim": "kandidat", "teks": "Saya memimpin migrasi database dan arsitektur microservices dengan Kafka dan Docker secara penuh. Keputusan saya didasarkan pada analisis risiko dan prioritas bisnis yang jelas. Hasilnya throughput meningkat 300 persen dan efisiensi biaya operasional perusahaan naik secara signifikan."},
        {"pengirim": "pewawancara", "teks": "Bagaimana Anda memimpin tim saat insiden?"},
        {"pengirim": "kandidat", "teks": "Inisiatif saya adalah membentuk tim respons insiden dengan strategi mitigasi dan delegasi yang terukur. Tanggung jawab saya mencakup koordinasi lintas tim dan monitoring berkelanjutan. Kami menyelesaikan insiden besar dan menurunkan waktu pemulihan sebesar 60 persen dengan pengujian menyeluruh."},
    ]

    def test_semua_jawaban_ngasal_skor_nol(self):
        riwayat = [
            {"pengirim": "pewawancara", "teks": "Ceritakan pencapaian Anda?"},
            {"pengirim": "kandidat", "teks": "asdfghjkl qwerty"},
            {"pengirim": "pewawancara", "teks": "Jawaban Anda hanya berupa tulisan acak. Ini adalah peringatan pertama untuk Anda."},
            {"pengirim": "kandidat", "teks": "zxcvbnm asdfgh"},
            {"pengirim": "pewawancara", "teks": "Ini adalah peringatan kedua untuk Anda."},
        ]
        hasil = evaluasi_skor_wawancara_4pilar(riwayat, "Backend Engineer", mode="teks")
        assert hasil["skor_keseluruhan"] == 0
        assert hasil["skor_dampak_car"] <= 20
        assert hasil["skor_keaslian_taktis"] <= 20
        assert "skor keseluruhan Anda adalah nol" in hasil["kutipan_bina"]

    def test_peringatan_ketiga_skor_nol(self):
        riwayat = self.RIWAYAT_SEMPURNA + [
            {"pengirim": "pewawancara", "teks": "Ini adalah peringatan pertama untuk Anda."},
            {"pengirim": "pewawancara", "teks": "Ini adalah peringatan kedua untuk Anda."},
            {"pengirim": "pewawancara", "teks": "Ini adalah peringatan ketiga sekaligus yang terakhir untuk Anda."},
        ]
        hasil = evaluasi_skor_wawancara_4pilar(riwayat, "Backend Engineer", mode="teks")
        assert hasil["jumlah_peringatan"] == 3
        assert hasil["skor_keseluruhan"] == 0

    def test_jawaban_sempurna_skor_100_teks(self):
        hasil = evaluasi_skor_wawancara_4pilar(self.RIWAYAT_SEMPURNA, "Backend Engineer", mode="teks")
        assert hasil["skor_keseluruhan"] == 100
        assert hasil["skor_dimensi_mode"] == 100
        assert hasil["skor_dampak_car"] == 100
        assert hasil["skor_validitas_teknis"] == 100

    def test_jawaban_sempurna_skor_100_suara(self):
        hasil = evaluasi_skor_wawancara_4pilar(self.RIWAYAT_SEMPURNA, "Backend Engineer", mode="suara")
        assert hasil["skor_keseluruhan"] == 100
        assert hasil["skor_dimensi_mode"] == 100


class TestColabClient:
    def test_colab_nonaktif_jika_url_kosong(self):
        with patch.dict(os.environ, {}, clear=True):
            assert panggil_bina_colab([{"role": "user", "content": {"type": "text", "text": "halo"}}], "prompt") == ""

    def test_colab_menolak_skema_non_http(self):
        with patch.dict(os.environ, {"BINA_COLAB_URL": "file:///etc/passwd"}, clear=True):
            assert panggil_bina_colab([{"role": "user", "content": {"type": "text", "text": "halo"}}], "prompt") == ""


class TestRegresiAntiFalsePositiveDanZeroLLM:
    def test_klien_atau_perusahaan_tujuan_pt_bukan_karangan(self):
        jawaban_klien = "Saat di Fintech Nusantara saya memimpin proyek integrasi untuk klien PT Telkom Indonesia dan hasilnya stabil."
        assert deteksi_jawaban_ngasal(jawaban_klien, PERTANYAAN, DOSSIER_BUDI, "Backend Engineer", RIWAYAT_AWAL, cv_data=CV_BUDI) is None
        jawaban_tujuan = "Motivasi saya melamar ke PT Bank Mandiri adalah skala transaksi nasionalnya yang menantang."
        assert deteksi_jawaban_ngasal(jawaban_tujuan, PERTANYAAN, DOSSIER_BUDI, "Backend Engineer", RIWAYAT_AWAL, cv_data=CV_BUDI) is None

    def test_singkatan_pt_cocok_dengan_cv(self):
        cv_bca = {
            "data_kontak": {"nama_lengkap": "Rina"},
            "pengalaman_kerja": [{"posisi": "Analyst", "perusahaan": "PT BCA Tbk", "deskripsi": "Analisis data."}],
        }
        dossier = ekstraksi_ringkasan_cv_untuk_bina(cv_bca, "Data Analyst")
        jawaban = "Saat bekerja di PT Bank Central Asia saya menangani pelaporan harian."
        assert deteksi_jawaban_ngasal(jawaban, PERTANYAAN, dossier, "Data Analyst", RIWAYAT_AWAL, cv_data=cv_bca) is None

    def test_pengalaman_keempat_di_cv_bukan_karangan(self):
        cv_banyak = {
            "data_kontak": {"nama_lengkap": "Dedi"},
            "pengalaman_kerja": [
                {"posisi": "Lead", "perusahaan": "Perusahaan Satu", "deskripsi": "A"},
                {"posisi": "Senior", "perusahaan": "Perusahaan Dua", "deskripsi": "B"},
                {"posisi": "Mid", "perusahaan": "Perusahaan Tiga", "deskripsi": "C"},
                {"posisi": "Junior", "perusahaan": "PT Empat Nusantara", "deskripsi": "D"},
            ],
        }
        dossier = ekstraksi_ringkasan_cv_untuk_bina(cv_banyak, "Backend Engineer")
        jawaban = "Pengalaman awal saya di PT Empat Nusantara membangun API inventaris."
        assert deteksi_jawaban_ngasal(jawaban, PERTANYAAN, dossier, "Backend Engineer", RIWAYAT_AWAL, cv_data=cv_banyak) is None

    def test_singkatan_teknis_pendek_bukan_gibberish(self):
        assert deteksi_jawaban_ngasal("SQL, PHP, AWS, GCP", PERTANYAAN, DOSSIER_BUDI, "Backend Engineer", RIWAYAT_AWAL) is None

    def test_cek_mic_mode_suara_bukan_sapaan_menghindar(self):
        assert deteksi_jawaban_ngasal("tes", PERTANYAAN, DOSSIER_BUDI, "Backend Engineer", RIWAYAT_AWAL, mode="suara") is None
        assert deteksi_jawaban_ngasal("tes", PERTANYAAN, DOSSIER_BUDI, "Backend Engineer", RIWAYAT_AWAL, mode="teks")["kategori"] == "SAPAAN_MENGHINDAR"

    def test_evaluasi_pesan_kosong_skor_nol(self):
        hasil = evaluasi_skor_wawancara_4pilar([], "Backend Engineer", mode="teks")
        assert hasil["skor_keseluruhan"] == 0
        assert hasil["skor_dampak_car"] == 0

    def test_router_jawab_ngasal_nol_panggilan_evaluator_llm(self):
        from fastapi.testclient import TestClient
        from unittest.mock import MagicMock
        from app.main import app

        client = TestClient(app)
        mock_sb = MagicMock()
        mock_sb.table.return_value.select.return_value.eq.return_value.limit.return_value.execute.return_value = MagicMock(
            data=[{"konten_json": CV_BUDI}]
        )
        with patch("app.routers.simulasi.get_supabase_client", return_value=mock_sb), \
             patch("app.routers.simulasi.evaluasi_biner_relevansi_kerja") as mock_eval:
            resp = client.post("/api/simulasi/jawab", json={
                "sesi_id": "sesi_zero_llm",
                "pengguna_id": "user_zero_llm_test",
                "target_role": "Backend Engineer",
                "jawaban_kandidat": "asdfghjkl",
                "riwayat_chat": RIWAYAT_AWAL,
                "mode": "teks",
            })
            assert resp.status_code == 200
            data = resp.json()
            assert data["kategori_guardrail"] == "NGASAL_GIBBERISH"
            assert mock_eval.call_count == 0

    def test_endpoint_evaluasi_hitung(self):
        from fastapi.testclient import TestClient
        from app.main import app

        client = TestClient(app)
        resp = client.post("/api/simulasi/evaluasi/hitung", json={
            "target_role": "Backend Engineer",
            "mode_simulasi": "teks",
            "riwayat_chat": TestRentangSkorEkstrem.RIWAYAT_SEMPURNA,
        })
        assert resp.status_code == 200
        data = resp.json()
        assert data["status"] == "sukses"
        assert data["evaluasi"]["skor_keseluruhan"] == 100
