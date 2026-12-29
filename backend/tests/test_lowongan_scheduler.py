# Pengujian unit otomatis (OT-01) untuk penjadwalan otomatis lowongan (03:00 & 10:00 WIB)
# dan pembacaan katalog instan tanpa live scraping pada tiap request.

import asyncio
from datetime import datetime
from fastapi.testclient import TestClient
from app.main import app
import app.services.lowongan_scheduler_service as sched
import app.routers.lowongan as router_lowongan


def test_hitung_jadwal_berikutnya_wib():
    """Memastikan jadwal berikutnya selalu jatuh ke 03:00 atau 10:00 WIB terdekat."""
    pagi_dini = datetime(2026, 12, 4, 2, 30, tzinfo=sched.WIB_TZ)
    assert sched.hitung_jadwal_berikutnya_wib(pagi_dini).hour == 3

    pagi_siang = datetime(2026, 12, 4, 4, 15, tzinfo=sched.WIB_TZ)
    assert sched.hitung_jadwal_berikutnya_wib(pagi_siang).hour == 10

    sore = datetime(2026, 12, 4, 15, 0, tzinfo=sched.WIB_TZ)
    next_dt = sched.hitung_jadwal_berikutnya_wib(sore)
    assert next_dt.hour == 3
    assert next_dt.day == 5


def test_sinkronisasi_dan_cari_instan_dari_cache(tmp_path, monkeypatch):
    """Memastikan sinkronisasi menyimpan katalog ke cache dan /api/lowongan/cari membaca instan."""
    cache_file = tmp_path / "lowongan_cache.json"
    monkeypatch.setattr(sched, "CACHE_DIR", tmp_path)
    monkeypatch.setattr(sched, "CACHE_FILE", cache_file)
    monkeypatch.setattr(sched, "_terakhir_sinkron_iso", None)
    monkeypatch.setattr(
        sched,
        "_kumpulkan_kata_kunci_pengguna",
        lambda: ["Accounting Finance", "Software Engineer"],
    )
    monkeypatch.setattr(
        sched,
        "_simpan_ke_supabase_jika_tersedia",
        lambda items, waktu: False,
    )

    def fake_aggregate(keyword="accounting", location="Indonesia", portal="semua", limit=15):
        return [
            {
                "id": f"raw_{keyword}",
                "judul": f"Senior {keyword}",
                "perusahaan": "PT Contoh Nusantara",
                "lokasi": "Jakarta, Indonesia",
                "tipe_kerja": "Hybrid",
                "sumber": "LinkedIn",
                "logo_perusahaan": "",
                "gaji_tampil": "Kompetitif",
                "url_asli": f"https://example.com/jobs/{keyword.replace(' ', '_').lower()}",
                "kategori": "General",
                "kata_kunci": [keyword.lower()],
                "deskripsi_singkat": f"Lowongan {keyword}",
                "pengalaman_min_tahun": 2,
                "pendidikan_min": "S1",
                "tanggal_tayang": "Hari ini",
            }
        ]

    monkeypatch.setattr(sched, "aggregate_live_jobs", fake_aggregate)
    monkeypatch.setattr(
        sched,
        "get_supabase_client",
        lambda: (_ for _ in ()).throw(RuntimeError("skip db in unit test")),
    )
    monkeypatch.setattr(
        router_lowongan,
        "get_supabase_client",
        lambda: (_ for _ in ()).throw(RuntimeError("skip db in unit test")),
    )

    res_sync = asyncio.run(sched.sinkronkan_katalog_lowongan(alasan="test_unit"))
    assert res_sync["status"] == "sukses"
    assert res_sync["jumlah"] == 2
    assert cache_file.exists()

    client = TestClient(app)
    r_cari = client.get("/api/lowongan/cari?kata_kunci=Software")
    assert r_cari.status_code == 200
    body_cari = r_cari.json()
    assert body_cari["status"] == "sukses"
    assert body_cari["total"] == 1
    assert "Software Engineer" in body_cari["data"][0]["judul"]
    assert body_cari["meta_sinkronisasi"]["jadwal_harian_wib"] == ["03:00", "10:00"]

    r_status = client.get("/api/lowongan/status-sinkronisasi")
    assert r_status.status_code == 200
    assert r_status.json()["total_katalog"] == 2
    # Pastikan placeholder "Kompetitif" tanpa angka dibersihkan menjadi ""
    assert body_cari["data"][0]["gaji_tampil"] == ""


def test_bersihkan_gaji_tampil_hanya_nominal_asli():
    """Memastikan placeholder tanpa angka dihapus sementara nominal gaji asli dipertahankan."""
    assert sched._bersihkan_gaji_tampil("Kompetitif (Sesuai Kualifikasi)") == ""
    assert sched._bersihkan_gaji_tampil("Kompetitif (Kalibrr)") == ""
    assert sched._bersihkan_gaji_tampil("Competitive (Remote Global)") == ""
    assert sched._bersihkan_gaji_tampil("") == ""
    assert (
        sched._bersihkan_gaji_tampil("Rp 10.000.000 - Rp 15.000.000 / bln")
        == "Rp 10.000.000 - Rp 15.000.000 / bln"
    )
    assert sched._bersihkan_gaji_tampil("$70,000 - $90,000 / yr") == "$70,000 - $90,000 / yr"
