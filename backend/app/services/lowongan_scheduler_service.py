# Layanan Penjadwalan Otomatis & Cache Katalog Lowongan Kerja (ADR-002 / BE-01)
# Menarik lowongan secara otomatis setiap hari pukul 03:00 WIB dan 10:00 WIB (Asia/Jakarta),
# menyimpan ke Supabase (tabel lowongan_kerja) serta cache persisten lokal agar pembacaan halaman /job instan.

import asyncio
import json
import os
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional

try:
    from zoneinfo import ZoneInfo
    WIB_TZ = ZoneInfo("Asia/Jakarta")
except Exception:
    WIB_TZ = timezone(timedelta(hours=7))

from app.services.job_scraper_service import aggregate_live_jobs
from app.services.supabase_service import get_supabase_client

JADWAL_SINKRON_JAM: List[tuple[int, int]] = [(3, 0), (10, 0)]
BATAS_MAKS_LOWONGAN = 150
KATA_KUNCI_UMUM = [
    "Accounting Finance",
    "Software Engineer",
    "Data Analyst",
    "Product Manager",
    "UI UX Designer",
    "Digital Marketing",
]

CACHE_DIR = Path(__file__).resolve().parents[2] / "data"
CACHE_FILE = CACHE_DIR / "lowongan_cache.json"

_lock_sinkronisasi = asyncio.Lock()
_sedang_sinkron = False
_terakhir_sinkron_iso: Optional[str] = None
_jumlah_tersimpan_terakhir: int = 0


def hitung_jadwal_berikutnya_wib(sekarang: Optional[datetime] = None) -> datetime:
    """Menghitung waktu eksekusi terdekat berikutnya pada pukul 03:00 atau 10:00 WIB."""
    now = sekarang.astimezone(WIB_TZ) if sekarang else datetime.now(WIB_TZ)
    kandidat: List[datetime] = []
    for jam, menit in JADWAL_SINKRON_JAM:
        t = now.replace(hour=jam, minute=menit, second=0, microsecond=0)
        if t <= now:
            t = t + timedelta(days=1)
        kandidat.append(t)
    return min(kandidat)


def _baca_cache_lokal() -> Dict[str, Any]:
    if not CACHE_FILE.exists():
        return {"terakhir_sinkron": None, "items": []}
    try:
        with open(CACHE_FILE, "r", encoding="utf-8") as f:
            data = json.load(f)
            if isinstance(data, dict) and isinstance(data.get("items"), list):
                return data
    except Exception:
        pass
    return {"terakhir_sinkron": None, "items": []}


def _tulis_cache_lokal(items: List[Dict[str, Any]], waktu_iso: str) -> None:
    try:
        CACHE_DIR.mkdir(parents=True, exist_ok=True)
        payload = {
            "terakhir_sinkron": waktu_iso,
            "total": len(items),
            "items": items[:BATAS_MAKS_LOWONGAN],
        }
        with open(CACHE_FILE, "w", encoding="utf-8") as f:
            json.dump(payload, f, ensure_ascii=False, indent=2)
    except Exception as e:
        print("[LowonganScheduler] Gagal menulis cache lokal:", e)


def _kumpulkan_kata_kunci_pengguna() -> List[str]:
    """Menggabungkan target_role unik dari pengguna aktif + kategori umum (maksimal 8 query)."""
    daftar_kw: List[str] = []
    seen = set()

    def tambah(kw: str) -> None:
        bersih = (kw or "").strip()
        if bersih and bersih.lower() not in seen:
            seen.add(bersih.lower())
            daftar_kw.append(bersih)

    try:
        sb = get_supabase_client()
        cv_rows = sb.table("cv_pengguna").select("target_role").limit(30).execute()
        for row in cv_rows.data or []:
            tambah(row.get("target_role", ""))
        prof_rows = sb.table("profil_pengguna").select("role_impian").limit(30).execute()
        for row in prof_rows.data or []:
            tambah(row.get("role_impian", ""))
    except Exception as e:
        print("[LowonganScheduler] Gagal membaca target role pengguna:", e)

    for kw_default in KATA_KUNCI_UMUM:
        tambah(kw_default)

    return daftar_kw[:8]


def _tarik_dan_gabungkan_sinkron() -> List[Dict[str, Any]]:
    """Menarik lowongan dari portal eksternal secara batch & menghapus duplikasi."""
    kata_kunci_list = _kumpulkan_kata_kunci_pengguna()
    gabungan: List[Dict[str, Any]] = []
    url_unik = set()
    judul_perusahaan_unik = set()
    tanggal_str = datetime.now(WIB_TZ).strftime("%Y%m%d")
    urutan = 0

    for kw in kata_kunci_list:
        try:
            hasil = aggregate_live_jobs(keyword=kw, location="Indonesia", portal="semua", limit=15)
            for item in hasil:
                url = (item.get("url_asli") or "").strip()
                kunci_jp = (
                    (item.get("judul") or "").strip().lower(),
                    (item.get("perusahaan") or "").strip().lower(),
                )
                if not url or url in url_unik or kunci_jp in judul_perusahaan_unik:
                    continue

                url_unik.add(url)
                judul_perusahaan_unik.add(kunci_jp)

                loker_id = f"loke{tanggal_str}{urutan:04d}"
                urutan += 1

                baris = dict(item)
                baris["id"] = loker_id
                baris["lowongan_id"] = loker_id
                baris["kategori"] = kw
                gabungan.append(baris)

                if len(gabungan) >= BATAS_MAKS_LOWONGAN:
                    return gabungan
        except Exception as e:
            print(f"[LowonganScheduler] Gagal tarik kata kunci '{kw}':", e)

    return gabungan


def _bersihkan_gaji_tampil(nilai: Any) -> str:
    """Mengembalikan nominal gaji asli saja; buang teks placeholder tanpa angka (misal 'Kompetitif (...)')."""
    teks = str(nilai or "").strip()
    if not teks:
        return ""
    if not any(ch.isdigit() for ch in teks):
        return ""
    return teks[:150]


def _simpan_ke_supabase_jika_tersedia(items: List[Dict[str, Any]], waktu_iso: str) -> bool:
    if not items:
        return False
    try:
        sb = get_supabase_client()
        payload_rows = []
        for item in items[:BATAS_MAKS_LOWONGAN]:
            payload_rows.append(
                {
                    "lowongan_id": item.get("lowongan_id") or item.get("id"),
                    "judul": (item.get("judul") or "")[:255],
                    "perusahaan": (item.get("perusahaan") or "")[:255],
                    "lokasi": (item.get("lokasi") or "Indonesia")[:255],
                    "tipe_kerja": (item.get("tipe_kerja") or "Onsite")[:30],
                    "sumber": (item.get("sumber") or "LinkedIn")[:50],
                    "logo_perusahaan": item.get("logo_perusahaan") or "",
                    "gaji_tampil": _bersihkan_gaji_tampil(item.get("gaji_tampil")),
                    "url_asli": item.get("url_asli") or "",
                    "kategori": (item.get("kategori") or "General")[:100],
                    "kata_kunci": item.get("kata_kunci") or [],
                    "deskripsi_singkat": item.get("deskripsi_singkat") or "",
                    "pengalaman_min_tahun": int(item.get("pengalaman_min_tahun") or 1),
                    "pendidikan_min": (item.get("pendidikan_min") or "D3 / S1")[:100],
                    "tanggal_tayang": (item.get("tanggal_tayang") or "Aktif")[:100],
                    "diperbarui_pada": waktu_iso,
                }
            )
        sb.table("lowongan_kerja").upsert(payload_rows, on_conflict="url_asli").execute()
        return True
    except Exception as e:
        print("[LowonganScheduler] Info penyimpanan Supabase (fallback lokal tetap aktif):", e)
        return False


async def sinkronkan_katalog_lowongan(alasan: str = "terjadwal") -> Dict[str, Any]:
    """Menjalankan penarikan katalog lowongan secara aman tanpa tumpang tindih."""
    global _sedang_sinkron, _terakhir_sinkron_iso, _jumlah_tersimpan_terakhir

    if _lock_sinkronisasi.locked():
        return {
            "status": "sedang_berjalan",
            "alasan": alasan,
            "terakhir_sinkron": _terakhir_sinkron_iso,
        }

    async with _lock_sinkronisasi:
        _sedang_sinkron = True
        try:
            items = await asyncio.to_thread(_tarik_dan_gabungkan_sinkron)
            waktu_iso = datetime.now(WIB_TZ).isoformat()
            if items:
                _tulis_cache_lokal(items, waktu_iso)
                await asyncio.to_thread(_simpan_ke_supabase_jika_tersedia, items, waktu_iso)
                _terakhir_sinkron_iso = waktu_iso
                _jumlah_tersimpan_terakhir = len(items)
            return {
                "status": "sukses",
                "alasan": alasan,
                "jumlah": len(items),
                "terakhir_sinkron": _terakhir_sinkron_iso,
            }
        finally:
            _sedang_sinkron = False


def ambil_katalog_lowongan_tersimpan(
    kata_kunci: Optional[str] = None,
    lokasi: Optional[str] = None,
    sumber: Optional[str] = None,
    tipe_kerja: Optional[str] = None,
) -> List[Dict[str, Any]]:
    """Membaca katalog lowongan instan (< 20ms) dari Supabase atau fallback cache lokal."""
    daftar: List[Dict[str, Any]] = []

    # 1. Prioritas baca dari Supabase jika tabel sudah tersedia dan terisi
    try:
        sb = get_supabase_client()
        res = (
            sb.table("lowongan_kerja")
            .select("*")
            .order("diperbarui_pada", desc=True)
            .limit(BATAS_MAKS_LOWONGAN)
            .execute()
        )
        if res.data:
            for row in res.data:
                item = dict(row)
                item["id"] = item.get("lowongan_id") or item.get("id")
                item["gaji_tampil"] = _bersihkan_gaji_tampil(item.get("gaji_tampil"))
                daftar.append(item)
    except Exception:
        pass

    # 2. Fallback ke cache persisten lokal bila tabel Supabase belum dibuat/kosong
    if not daftar:
        cache = _baca_cache_lokal()
        daftar = []
        for raw in (cache.get("items") or []):
            item = dict(raw)
            item["gaji_tampil"] = _bersihkan_gaji_tampil(item.get("gaji_tampil"))
            daftar.append(item)

    # 3. Filtering di memori (cepat & akurat)
    if sumber and sumber.strip().lower() != "semua":
        sumber_q = sumber.strip().lower()
        daftar = [d for d in daftar if (d.get("sumber") or "").lower() == sumber_q]

    if tipe_kerja and tipe_kerja.strip().lower() != "semua":
        tk_q = tipe_kerja.strip().lower()
        daftar = [d for d in daftar if (d.get("tipe_kerja") or "").lower() == tk_q]

    if lokasi and lokasi.strip().lower() not in ("", "semua", "indonesia"):
        loc_q = lokasi.strip().lower()
        daftar = [d for d in daftar if loc_q in (d.get("lokasi") or "").lower()]

    if kata_kunci and kata_kunci.strip():
        kw_q = kata_kunci.strip().lower()
        terms = [t for t in kw_q.split() if t]
        hasil_filter = []
        for d in daftar:
            gabungan_teks = " ".join(
                [
                    str(d.get("judul") or ""),
                    str(d.get("perusahaan") or ""),
                    str(d.get("kategori") or ""),
                    str(d.get("deskripsi_singkat") or ""),
                    " ".join(d.get("kata_kunci") or []),
                ]
            ).lower()
            if all(t in gabungan_teks for t in terms) or kw_q in gabungan_teks:
                hasil_filter.append(d)
        daftar = hasil_filter

    return daftar


def ambil_status_sinkronisasi() -> Dict[str, Any]:
    """Mengembalikan metadata jadwal 03:00 & 10:00 WIB dan status sinkronisasi terakhir."""
    cache = _baca_cache_lokal()
    terakhir = _terakhir_sinkron_iso or cache.get("terakhir_sinkron")
    total_katalog = len(ambil_katalog_lowongan_tersimpan())
    jadwal_berikut = hitung_jadwal_berikutnya_wib()
    return {
        "sedang_sinkron": _sedang_sinkron,
        "terakhir_sinkron": terakhir,
        "total_katalog": total_katalog,
        "jadwal_harian_wib": ["03:00", "10:00"],
        "jadwal_berikutnya_wib": jadwal_berikut.strftime("%Y-%m-%d %H:%M WIB"),
    }


async def loop_penjadwal_lowongan() -> None:
    """Background task FastAPI: backfill awal bila kosong + sinkronisasi otomatis jam 03:00 & 10:00 WIB."""
    try:
        # Initial backfill jika katalog masih kosong saat startup
        if len(ambil_katalog_lowongan_tersimpan()) == 0:
            print("[LowonganScheduler] Katalog masih kosong. Menjalankan pengisian awal di latar belakang...")
            await sinkronkan_katalog_lowongan(alasan="initial_backfill")

        while True:
            target = hitung_jadwal_berikutnya_wib()
            detik_tunggu = max(1.0, (target - datetime.now(WIB_TZ)).total_seconds())
            print(f"[LowonganScheduler] Jadwal sinkronisasi berikutnya: {target.strftime('%Y-%m-%d %H:%M:%S WIB')}")
            await asyncio.sleep(detik_tunggu)
            print("[LowonganScheduler] Memulai sinkronisasi otomatis lowongan...")
            await sinkronkan_katalog_lowongan(alasan="terjadwal_wib")
    except asyncio.CancelledError:
        print("[LowonganScheduler] Penjadwal dihentikan dengan aman.")
        raise
