# lowongan.py - Router Agregasi & Rekomendasi Lowongan Kerja (Job Board Aggregator)
# Membaca instan dari katalog terjadwal (sinkronisasi otomatis setiap hari pukul 03:00 & 10:00 WIB)
# dan mendukung rekomendasi pintar berbasis data CV pengguna serta riwayat simulasi wawancara.

import asyncio
from typing import Optional, List, Dict, Any
from fastapi import APIRouter
from pydantic import BaseModel
from app.services.supabase_service import get_supabase_client
from app.services.lowongan_scheduler_service import (
    ambil_katalog_lowongan_tersimpan,
    ambil_status_sinkronisasi,
    sinkronkan_katalog_lowongan,
)
from app.services.job_detail_service import ambil_detail_lowongan_lengkap

router = APIRouter(prefix="/api/lowongan", tags=["Lowongan Kerja"])

# In-memory bookmark per user (BE-01 / DB-01 / UX-17)
bookmark_pengguna_memori: Dict[str, List[Dict[str, Any]]] = {}

class PermintaanBookmark(BaseModel):
    pengguna_id: str
    lowongan_id: str
    lowongan_data: Optional[Dict[str, Any]] = None


class PermintaanDetailLowongan(BaseModel):
    url_asli: Optional[str] = ""
    sumber: Optional[str] = ""
    judul: Optional[str] = ""
    perusahaan: Optional[str] = ""
    lokasi: Optional[str] = ""
    tipe_kerja: Optional[str] = ""
    pendidikan_min: Optional[str] = ""
    pengalaman_min_tahun: Optional[int] = 0
    kata_kunci: Optional[List[str]] = None
    bahasa: Optional[str] = "id"


@router.post("/detail")
async def ambil_detail_lowongan(payload: PermintaanDetailLowongan):
    """
    Mengambil deskripsi pekerjaan & kebutuhan/kualifikasi asli secara on-demand dari portal resmi
    (ber-cache 6 jam + allowlist domain anti-SSRF + fallback metadata katalog dwibahasa).
    """
    return await asyncio.to_thread(
        ambil_detail_lowongan_lengkap,
        url_asli=payload.url_asli or "",
        sumber=payload.sumber or "",
        judul=payload.judul or "",
        perusahaan=payload.perusahaan or "",
        lokasi=payload.lokasi or "",
        tipe_kerja=payload.tipe_kerja or "",
        pendidikan_min=payload.pendidikan_min or "",
        pengalaman_min_tahun=int(payload.pengalaman_min_tahun or 0),
        kata_kunci=payload.kata_kunci or [],
        bahasa=payload.bahasa or "id",
    )

@router.get("/cari")
async def cari_lowongan(
    kata_kunci: Optional[str] = None,
    lokasi: Optional[str] = None,
    sumber: Optional[str] = None,
    tipe_kerja: Optional[str] = None,
    kategori: Optional[str] = None
):
    """
    Endpoint pencarian dan penelusuran lowongan instan:
    Membaca langsung dari katalog terjadwal (sinkronisasi otomatis 03:00 & 10:00 WIB).
    """
    hasil = ambil_katalog_lowongan_tersimpan(
        kata_kunci=kata_kunci,
        lokasi=lokasi,
        sumber=sumber,
        tipe_kerja=tipe_kerja,
    )

    return {
        "status": "sukses",
        "total": len(hasil),
        "data": hasil,
        "meta_sinkronisasi": ambil_status_sinkronisasi(),
    }


@router.get("/status-sinkronisasi")
async def status_sinkronisasi_lowongan():
    """Mengembalikan jadwal penarikan otomatis (03:00 & 10:00 WIB) dan status cache terbaru."""
    return {
        "status": "sukses",
        **ambil_status_sinkronisasi(),
    }


@router.post("/sinkronkan")
async def pemicu_sinkronisasi_manual():
    """Memicu pembaruan katalog lowongan di luar jadwal otomatis."""
    status_sekarang = ambil_status_sinkronisasi()
    if status_sekarang.get("sedang_sinkron"):
        return {
            "status": "sedang_berjalan",
            "pesan": "Sinkronisasi katalog lowongan sedang berjalan di latar belakang.",
            **status_sekarang,
        }

    asyncio.create_task(sinkronkan_katalog_lowongan(alasan="manual_api"))
    return {
        "status": "sukses",
        "pesan": "Pembaruan katalog lowongan dimulai di latar belakang.",
        **ambil_status_sinkronisasi(),
    }


def _cocokkan_katalog_dengan_peran(katalog: List[Dict[str, Any]], peran: str, limit: int = 8) -> List[Dict[str, Any]]:
    """Memeringkat lowongan dari katalog tersimpan berdasarkan kecocokan peran target."""
    if not katalog:
        return []
    tokens = [t.strip().lower() for t in (peran or "").replace("/", " ").replace("&", " ").split() if len(t.strip()) >= 2]
    if not tokens:
        return katalog[:limit]

    skor_item = []
    for item in katalog:
        teks = " ".join(
            [
                str(item.get("judul") or ""),
                str(item.get("kategori") or ""),
                str(item.get("deskripsi_singkat") or ""),
                " ".join(item.get("kata_kunci") or []),
            ]
        ).lower()
        cocok = sum(1 for tok in tokens if tok in teks)
        skor_item.append((cocok, item))

    skor_item.sort(key=lambda x: x[0], reverse=True)
    cocok_list = [item for skor, item in skor_item if skor > 0]
    if not cocok_list:
        cocok_list = katalog
    return cocok_list[:limit]


@router.get("/rekomendasi/{pengguna_id}")
async def ambil_rekomendasi_lowongan(pengguna_id: str):
    """
    Menghasilkan rekomendasi lowongan instan dari katalog terjadwal:
    1. Berbasis analisis CV (target_role, keahlian).
    2. Berbasis hasil simulasi wawancara terakhir.
    """
    sb = get_supabase_client()
    target_role_cv = ""
    peran_simulasi = ""

    try:
        cv_res = sb.table("cv_pengguna").select("target_role").eq("pengguna_id", pengguna_id).limit(1).execute()
        if cv_res.data and len(cv_res.data) > 0:
            target_role_cv = cv_res.data[0].get("target_role") or ""
    except Exception as e:
        print("[Lowongan] Info: Gagal membaca CV untuk rekomendasi:", e)

    try:
        sim_res = sb.table("evaluasi_wawancara").select("target_role, skor_keseluruhan").eq("pengguna_id", pengguna_id).order("dibuat_pada", desc=True).limit(1).execute()
        if sim_res.data and len(sim_res.data) > 0:
            peran_simulasi = sim_res.data[0].get("target_role") or ""
    except Exception as e:
        print("[Lowongan] Info: Gagal membaca simulasi untuk rekomendasi:", e)

    katalog = ambil_katalog_lowongan_tersimpan()
    jobs_cv = _cocokkan_katalog_dengan_peran(katalog, target_role_cv, limit=8) if target_role_cv.strip() else []
    jobs_sim = _cocokkan_katalog_dengan_peran(katalog, peran_simulasi, limit=8) if peran_simulasi.strip() else []

    rekomendasi_cv = []
    for item in jobs_cv:
        c = dict(item)
        c["skor_kecocokan"] = 92
        c["alasan_rekomendasi"] = f"Cocok dengan target karir CV Anda ({target_role_cv or 'Profil Karir'})"
        rekomendasi_cv.append(c)

    rekomendasi_simulasi = []
    for item in jobs_sim:
        s = dict(item)
        s["skor_kecocokan"] = 90
        s["alasan_rekomendasi"] = f"Sesuai peran yang Anda simulasikan ({peran_simulasi or 'Wawancara'})"
        rekomendasi_simulasi.append(s)

    return {
        "status": "sukses",
        "target_role_cv": target_role_cv,
        "peran_simulasi": peran_simulasi,
        "rekomendasi_cv": rekomendasi_cv,
        "rekomendasi_simulasi": rekomendasi_simulasi,
    }

@router.get("/bookmark/{pengguna_id}")
async def ambil_bookmark_pengguna(pengguna_id: str):
    """
    Mengambil daftar lowongan yang disimpan/di-bookmark pengguna.
    """
    item_bookmark = bookmark_pengguna_memori.get(pengguna_id, [])
    daftar_id = [item["id"] for item in item_bookmark]
    return {
        "status": "sukses",
        "bookmark_ids": daftar_id,
        "data": item_bookmark
    }

@router.post("/bookmark/toggle")
async def toggle_bookmark_pengguna(payload: PermintaanBookmark):
    """
    Menyimpan atau menghapus lowongan dari daftar bookmark pengguna.
    """
    pid = payload.pengguna_id
    lid = payload.lowongan_id
    ldata = payload.lowongan_data
    daftar = bookmark_pengguna_memori.get(pid, [])
    
    idx = next((i for i, item in enumerate(daftar) if item["id"] == lid), None)
    if idx is not None:
        daftar.pop(idx)
        tersimpan = False
        pesan = "Lowongan dihapus dari daftar simpanan."
    else:
        if ldata:
            daftar.insert(0, ldata)
        else:
            daftar.insert(0, {"id": lid, "judul": "Lowongan Tersimpan"})
        tersimpan = True
        pesan = "Lowongan berhasil disimpan ke bookmark."

    bookmark_pengguna_memori[pid] = daftar
    return {
        "status": "sukses",
        "tersimpan": tersimpan,
        "pesan": pesan,
        "bookmark_ids": [item["id"] for item in daftar]
    }
