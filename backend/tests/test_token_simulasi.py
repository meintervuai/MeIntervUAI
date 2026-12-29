# Pengujian Unit dan Integrasi untuk Tarif & Normalisasi Mode Simulasi Wawancara (Standar BE-01, DB-04)
from unittest.mock import patch, MagicMock
from fastapi.testclient import TestClient
from app.main import app
from app.routers.simulasi import (
    TARIF_SIMULASI_MODE,
    hitung_pengembalian_token_sesi,
    normalisasi_mode_simulasi,
    sesi_sudah_refund,
    sesi_tercatat_memori,
)

client = TestClient(app)

def test_tarif_simulasi_mode_standar():
    """Memastikan konstanta tarif mode simulasi sesuai spesifikasi sesi menengah: Teks (10), Suara (20), Audio (20), Video (24)."""
    assert TARIF_SIMULASI_MODE["teks"] == 10
    assert TARIF_SIMULASI_MODE["suara"] == 20
    assert TARIF_SIMULASI_MODE["audio"] == 20
    assert TARIF_SIMULASI_MODE["video"] == 24

def test_normalisasi_mode_simulasi_alias_dan_formatting():
    """Memastikan fungsi normalisasi menangani huruf besar/kecil, spasi, dan alias secara konsisten."""
    # Default dan kosong
    assert normalisasi_mode_simulasi(None) == "teks"
    assert normalisasi_mode_simulasi("") == "teks"
    assert normalisasi_mode_simulasi("   ") == "teks"

    # Teks
    assert normalisasi_mode_simulasi("teks") == "teks"
    assert normalisasi_mode_simulasi("TEKS") == "teks"
    assert normalisasi_mode_simulasi("  teks  ") == "teks"

    # Suara & Audio & Voice
    assert normalisasi_mode_simulasi("suara") == "suara"
    assert normalisasi_mode_simulasi("SUARA") == "suara"
    assert normalisasi_mode_simulasi("audio") == "suara"
    assert normalisasi_mode_simulasi("  AUDIO  ") == "suara"
    assert normalisasi_mode_simulasi("voice") == "suara"

    # Video & Vid
    assert normalisasi_mode_simulasi("video") == "video"
    assert normalisasi_mode_simulasi("VIDEO") == "video"
    assert normalisasi_mode_simulasi("vid") == "video"
    assert normalisasi_mode_simulasi("  vid  ") == "video"

    # Fallback nilai tidak dikenal
    assert normalisasi_mode_simulasi("format_acak") == "teks"

def test_mulai_simulasi_saldo_tidak_cukup_blocking():
    """Memastikan request ditolak dengan HTTP 400 jika saldo kurang dari biaya token yang dibutuhkan."""
    mock_sb = MagicMock()
    # Mock data saldo_token = 5 token (kurang dari 10 teks, 15 suara, 25 video)
    mock_saldo_table = MagicMock()
    mock_saldo_table.select.return_value.eq.return_value.limit.return_value.execute.return_value = MagicMock(
        data=[{"saldo_id": "sald_test", "jumlah_saldo": 5, "total_terpakai": 20}]
    )

    def table_router(nama_tabel):
        if nama_tabel == "saldo_token":
            return mock_saldo_table
        return MagicMock()

    mock_sb.table.side_effect = table_router

    with patch("app.routers.simulasi.get_supabase_client", return_value=mock_sb):
        # 1. Coba mode video (butuh 24, saldo 5)
        resp_video = client.post("/api/simulasi/mulai", json={
            "pengguna_id": "peng_test_saldo_kurang",
            "target_role": "Backend Engineer",
            "mode": "video"
        })
        assert resp_video.status_code == 400
        assert "Saldo token tidak mencukupi untuk memulai simulasi mode video" in resp_video.json()["detail"]
        assert "24 token" in resp_video.json()["detail"]

        # 2. Coba mode suara (butuh 20, saldo 5)
        resp_suara = client.post("/api/simulasi/mulai", json={
            "pengguna_id": "peng_test_saldo_kurang",
            "target_role": "Backend Engineer",
            "mode": "suara"
        })
        assert resp_suara.status_code == 400
        assert "Saldo token tidak mencukupi untuk memulai simulasi mode suara" in resp_suara.json()["detail"]
        assert "20 token" in resp_suara.json()["detail"]

        # 3. Coba mode teks (butuh 10, saldo 5)
        resp_teks = client.post("/api/simulasi/mulai", json={
            "pengguna_id": "peng_test_saldo_kurang",
            "target_role": "Backend Engineer",
            "mode": "teks"
        })
        assert resp_teks.status_code == 400
        assert "Saldo token tidak mencukupi untuk memulai simulasi mode teks" in resp_teks.json()["detail"]
        assert "10 token" in resp_teks.json()["detail"]

def test_mulai_simulasi_deduksi_dan_buku_besar_berhasil():
    """Memastikan token terpotong dengan benar, CV diambil sebelum pemotongan, dan buku besar transaksi dicatat."""
    mock_sb = MagicMock()
    mock_saldo_table = MagicMock()
    mock_transaksi_table = MagicMock()
    mock_cv_table = MagicMock()

    # Saldo awal 50 token
    mock_saldo_table.select.return_value.eq.return_value.limit.return_value.execute.return_value = MagicMock(
        data=[{"saldo_id": "sald_test", "jumlah_saldo": 50, "total_terpakai": 10}]
    )
    mock_saldo_table.update.return_value.eq.return_value.execute.return_value = MagicMock(data=[])

    mock_cv_table.select.return_value.eq.return_value.limit.return_value.execute.return_value = MagicMock(
        data=[{
            "target_role": "Product Manager",
            "konten_json": {
                "data_kontak": {"nama_lengkap": "Budi Santoso", "email": "budi@example.com"},
                "riwayat_edukasi": [{"institusi": "Universitas Indonesia", "jurusan": "Sistem Informasi"}],
                "pengalaman_kerja": [{"posisi": "Associate PM", "perusahaan": "PT Tech Nusantara"}],
                "keahlian": ["Product Strategy", "SQL", "A/B Testing"],
            }
        }]
    )

    mock_transaksi_table.insert.return_value.execute.return_value = MagicMock(data=[])

    def table_router(nama_tabel):
        if nama_tabel == "saldo_token":
            return mock_saldo_table
        elif nama_tabel == "cv_pengguna":
            return mock_cv_table
        elif nama_tabel == "transaksi_token":
            return mock_transaksi_table
        return MagicMock()

    mock_sb.table.side_effect = table_router

    with patch("app.routers.simulasi.get_supabase_client", return_value=mock_sb), \
         patch("app.routers.simulasi.sintesis_suara_bina_base64", return_value="data:audio/mp3;base64,mockaudio"):
        resp = client.post("/api/simulasi/mulai", json={
            "pengguna_id": "peng_test_deduksi",
            "target_role": "Product Manager",
            "mode": "audio" # Alias audio -> suara (biaya 20)
        })

        assert resp.status_code == 200
        data = resp.json()
        assert data["status"] == "sukses"
        assert data["saldo_token"] == 30 # 50 - 20
        assert "Budi Santoso" in data["pesan_awal"]["teks"]
        assert data["pesan_awal"]["audio_url"] == "data:audio/mp3;base64,mockaudio"

        # Verifikasi pemanggilan update saldo_token
        mock_saldo_table.update.assert_called_with({
            "jumlah_saldo": 30,
            "total_terpakai": 30
        })

        # Verifikasi pencatatan buku besar transaksi_token
        insert_args = mock_transaksi_table.insert.call_args[0][0]
        assert insert_args["pengguna_id"] == "peng_test_deduksi"
        assert insert_args["jenis_transaksi"] == "simulasi_suara"
        assert insert_args["jumlah_token"] == -20
        assert insert_args["saldo_sebelum"] == 50
        assert insert_args["saldo_sesudah"] == 30


def test_mulai_simulasi_ditolak_jika_cv_belum_lengkap():
    """Memastikan POST /api/simulasi/mulai menolak CV tanpa edukasi dan tidak memotong token."""
    mock_sb = MagicMock()
    mock_saldo_table = MagicMock()
    mock_cv_table = MagicMock()

    mock_saldo_table.select.return_value.eq.return_value.limit.return_value.execute.return_value = MagicMock(
        data=[{"saldo_id": "sald_test", "jumlah_saldo": 50, "total_terpakai": 10}]
    )
    mock_cv_table.select.return_value.eq.return_value.limit.return_value.execute.return_value = MagicMock(
        data=[{"konten_json": {"data_kontak": {"nama_lengkap": "R Agil", "email": "r23agil@gmail.com"}, "riwayat_edukasi": []}}]
    )

    def table_router(nama_tabel):
        if nama_tabel == "saldo_token":
            return mock_saldo_table
        if nama_tabel == "cv_pengguna":
            return mock_cv_table
        return MagicMock()

    mock_sb.table.side_effect = table_router

    with patch("app.routers.simulasi.get_supabase_client", return_value=mock_sb):
        resp = client.post("/api/simulasi/mulai", json={
            "pengguna_id": "peng_test_cv_kosong",
            "target_role": "Software Engineer",
            "mode": "teks",
        })
        assert resp.status_code == 400
        mock_saldo_table.update.assert_not_called()


def test_hitung_pengembalian_token_sesi_seluruh_tier():
    """Memverifikasi rumus auto-refund: 0 jwb -> 100%, 1-8 jwb -> 50%, >=9 jwb -> 0%, gagal peringatan ke-3 -> 0%."""
    assert hitung_pengembalian_token_sesi("video", 0)["refund_token"] == 24
    assert hitung_pengembalian_token_sesi("suara", 0)["refund_token"] == 20
    assert hitung_pengembalian_token_sesi("teks", 0)["refund_token"] == 10

    assert hitung_pengembalian_token_sesi("video", 4)["refund_token"] == 12
    assert hitung_pengembalian_token_sesi("suara", 8)["refund_token"] == 10
    assert hitung_pengembalian_token_sesi("teks", 1)["refund_token"] == 5

    assert hitung_pengembalian_token_sesi("video", 9)["refund_token"] == 0
    assert hitung_pengembalian_token_sesi("suara", 25)["refund_token"] == 0
    assert hitung_pengembalian_token_sesi("video", 3, gagal_total_ngasal=True)["refund_token"] == 0


def test_endpoint_selesai_auto_refund_idempoten():
    """Memastikan POST /api/simulasi/selesai mengembalikan token 50% untuk sesi pendek & menolak double-refund."""
    sesi_sudah_refund.discard("sesi_test_refund_01")
    sesi_tercatat_memori["sesi_test_refund_01"] = {
        "pengguna_id": "peng_refund",
        "mode": "video",
        "biaya_token": 24,
    }
    mock_sb = MagicMock()
    mock_saldo_table = MagicMock()
    mock_transaksi_table = MagicMock()

    mock_saldo_table.select.return_value.eq.return_value.limit.return_value.execute.return_value = MagicMock(
        data=[{"saldo_id": "sald_ref", "jumlah_saldo": 76, "total_terpakai": 24}]
    )
    mock_saldo_table.update.return_value.eq.return_value.execute.return_value = MagicMock(data=[])
    mock_transaksi_table.insert.return_value.execute.return_value = MagicMock(data=[])

    def table_router(nama_tabel):
        if nama_tabel == "saldo_token":
            return mock_saldo_table
        if nama_tabel == "transaksi_token":
            return mock_transaksi_table
        return MagicMock()

    mock_sb.table.side_effect = table_router

    payload = {
        "sesi_id": "sesi_test_refund_01",
        "pengguna_id": "peng_refund",
        "mode": "video",
        "target_role": "Backend Engineer",
        "riwayat_chat": [
            {"pengirim": "pewawancara", "teks": "Ceritakan proyek Anda?"},
            {"pengirim": "kandidat", "teks": "Saya membangun API pembayaran menggunakan FastAPI dan PostgreSQL."},
        ],
    }

    with patch("app.routers.simulasi.get_supabase_client", return_value=mock_sb):
        resp1 = client.post("/api/simulasi/selesai", json=payload)
        assert resp1.status_code == 200
        d1 = resp1.json()
        assert d1["refund_token"] == 12
        assert d1["persen_refund"] == 50
        assert d1["saldo_token"] == 88

        # Panggilan kedua untuk sesi_id sama tidak boleh refund ganda
        resp2 = client.post("/api/simulasi/selesai", json=payload)
        assert resp2.status_code == 200
        d2 = resp2.json()
        assert d2["sudah_diproses"] is True
        assert d2["refund_token"] == 0


def test_endpoint_selesai_keamanan_sesi_palsu_dan_spoofing_mode():
    """Mencegah token farming lewat sesi_id palsu/kosong, lintas pengguna, dan spoofing mode teks -> video."""
    sesi_sudah_refund.discard("sesi_spoof_mode")
    sesi_tercatat_memori["sesi_spoof_mode"] = {
        "pengguna_id": "peng_sah",
        "mode": "teks",
        "biaya_token": 10,
    }
    mock_sb = MagicMock()
    mock_saldo_table = MagicMock()
    mock_transaksi_table = MagicMock()
    mock_saldo_table.select.return_value.eq.return_value.limit.return_value.execute.return_value = MagicMock(
        data=[{"saldo_id": "sald_sec", "jumlah_saldo": 90, "total_terpakai": 10}]
    )
    mock_saldo_table.update.return_value.eq.return_value.execute.return_value = MagicMock(data=[])
    mock_transaksi_table.select.return_value.eq.return_value.execute.return_value = MagicMock(data=[])
    mock_transaksi_table.insert.return_value.execute.return_value = MagicMock(data=[])

    def table_router(nama_tabel):
        if nama_tabel == "saldo_token":
            return mock_saldo_table
        if nama_tabel == "transaksi_token":
            return mock_transaksi_table
        return MagicMock()

    mock_sb.table.side_effect = table_router

    with patch("app.routers.simulasi.get_supabase_client", return_value=mock_sb):
        # 1. Sesi kosong ditolak
        r_empty = client.post("/api/simulasi/selesai", json={
            "sesi_id": "",
            "pengguna_id": "peng_sah",
            "mode": "video",
            "riwayat_chat": [],
        })
        assert r_empty.json()["refund_token"] == 0

        # 2. Sesi palsu tidak terdaftar di memori/DB ditolak
        r_forged = client.post("/api/simulasi/selesai", json={
            "sesi_id": "sesi_palsu_999999",
            "pengguna_id": "peng_sah",
            "mode": "video",
            "riwayat_chat": [],
        })
        assert r_forged.json()["refund_token"] == 0

        # 3. Pengguna lain mencoba klaim refund sesi milik peng_sah ditolak
        r_other = client.post("/api/simulasi/selesai", json={
            "sesi_id": "sesi_spoof_mode",
            "pengguna_id": "peng_penyerang",
            "mode": "teks",
            "riwayat_chat": [],
        })
        assert r_other.json()["refund_token"] == 0

        # 4. Spoofing mode: sesi asli 'teks' (10T) dikirim sebagai 'video' (24T) -> tetap dihitung dari 'teks' (10T)
        r_spoof = client.post("/api/simulasi/selesai", json={
            "sesi_id": "sesi_spoof_mode",
            "pengguna_id": "peng_sah",
            "mode": "video",
            "riwayat_chat": [],
        })
        assert r_spoof.json()["refund_token"] == 10
        assert r_spoof.json()["saldo_token"] == 100
