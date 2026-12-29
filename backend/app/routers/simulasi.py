# Router Simulasi Wawancara Adaptif & Suara Bina (routers/simulasi.py)
# Standar BE-01 (Rate limit AI), BE-02 (Pydantic v2 & Anti-SQLi), BE-03 (Single Dynamic Cognitive HR Engine)
# Mengadopsi Riset Praktisi HR & Karakter Resmi AI Bina (Head of Talent Acquisition & Lead Career Evaluator).
# Mode Teks & Mode Suara (Full Interactive Audio Mode dengan Edge-TTS Microsoft Neural 'id-ID-ArdiNeural' & Whisper Groq).

import asyncio
import time
import os
import json
import re
from pathlib import Path
from typing import Optional, Dict, Any, List
from fastapi import APIRouter, HTTPException, UploadFile, File, Form, status
from pydantic import BaseModel
from app.services.supabase_service import get_supabase_client, buat_id_terstruktur
from app.services.bina_service import (
    hasilkan_respon_bina,
    evaluasi_biner_relevansi_kerja,
    deteksi_jawaban_ngasal,
    deteksi_minta_ulang_atau_bingung,
    ekstraksi_ringkasan_cv_untuk_bina,
    bangun_sapaan_awal_bina,
    analisis_cv_4pilar,
    buat_pertanyaan_fase,
    tanggapi_jawaban_kandidat,
    evaluasi_skor_wawancara_4pilar
)
from app.services.audio_service import (
    sintesis_suara_bina_base64,
    transkripsi_suara_groq
)
from app.services.bina_evaluator import (
    apakah_jawaban_placeholder,
    evaluasi_wawancara_ai_hybrid,
)
from app.services.bina_guardrail import (
    cari_pertanyaan_wawancara_terakhir,
    hitung_eskalasi_ngasal,
)

router = APIRouter(prefix="/api/simulasi", tags=["Simulasi Wawancara"])

# Pelacak rate limit memori untuk simulasi pesan (BE-01: 20 request/menit per user)
riwayat_pesan_user: Dict[str, List[float]] = {}

def cek_rate_limit_simulasi(pengguna_id: str, limit_per_menit: int = 20):
    sekarang = time.time()
    daftar_waktu = riwayat_pesan_user.get(pengguna_id, [])
    daftar_waktu = [t for t in daftar_waktu if sekarang - t < 60]
    if len(daftar_waktu) >= limit_per_menit:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Batas laju percakapan tercapai. Silakan jeda sejenak sebelum mengirim pesan."
        )
    daftar_waktu.append(sekarang)
    riwayat_pesan_user[pengguna_id] = daftar_waktu

def deteksi_anomali_input(jawaban: str, target_role: str) -> tuple[str, str]:
    """
    Deterministic Guardrail Interceptor:
    Mencegah kata kasar/toxic dan tautan URL luar agar sesi tetap profesional.
    """
    j = jawaban.strip().lower()

    # 1. Deteksi Kata Kasar / Vulgar / Toxic / Godaan
    toxic_words = [
        "memek", "kontol", "anjing", "babi", "bangsat", "ngentot", "taek", "bajingan", "tolol", 
        "goblok", "itil", "pantek", "asu", "kampang", "sayang", "bebeb", "cantik", "pacaran", "jodoh"
    ]
    if any(tw in j for tw in toxic_words):
        return (
            "TOXIC",
            f"Saya adalah Bina, Head of Talent Acquisition MeIntervUAI. Saya mengharapkan etika dan profesionalisme yang ketat selama sesi wawancara ini. Sikap tidak pantas tidak memiliki tempat di lingkungan kerja profesional. Mari kita kembali fokus ke evaluasi kompetensi Anda untuk posisi {target_role}."
        )

    # 2. Deteksi URL / Link Promosi / Copas Artikel Berita
    if re.search(r"https?://|www\.|\.com|\.id|\.net|\.org|kmp\.im|bit\.ly", j):
        return (
            "URL_ARTICLE_COPAS",
            f"Di meja wawancara ini, kami ingin mendengarkan pemikiran, pengalaman, dan jawaban asli dari Anda, bukan kutipan tautan atau artikel berita dari luar. Mari kita kembali fokus ke posisi {target_role}."
        )

    return ("NORMAL", "")

# Biaya Token per Sesi Menengah (Standar BE-01 & DB-04, bebas tanpa batas pertanyaan):
# - 0 jawaban -> pengembalian 100% (0T)
# - Sesi pendek (1-8 jawaban) -> pengembalian 50% (biaya bersih: Teks 5T, Suara 10T, Video 12T)
# - Sesi menengah/panjang (>= 9 jawaban) -> biaya penuh, selebihnya bebas tanpa tambahan
TARIF_SIMULASI_MODE: Dict[str, int] = {
    "teks": 10,
    "suara": 20,
    "audio": 20,
    "video": 24,
}
BATAS_JAWABAN_SESI_PENDEK = 8

# Pelacak idempotensi pengembalian token per sesi & cache audio sapaan awal (hemat kuota TTS)
sesi_tercatat_memori: Dict[str, Dict[str, Any]] = {}
sesi_sudah_refund: set[str] = set()
cache_audio_sapaan: Dict[str, str] = {}


def hitung_pengembalian_token_sesi(
    mode: Optional[str],
    jumlah_jawaban: int,
    gagal_total_ngasal: bool = False,
) -> Dict[str, Any]:
    """
    Menghitung pengembalian token otomatis saat sesi wawancara berakhir:
    - 0 jawaban -> refund 100%
    - 1-8 jawaban (bukan gagal peringatan ke-3) -> refund 50%
    - >= 9 jawaban -> refund 0% (bebas lanjut tanpa batas pertanyaan)
    """
    mode_standar = normalisasi_mode_simulasi(mode)
    biaya_awal = TARIF_SIMULASI_MODE.get(mode_standar, 10)
    if jumlah_jawaban <= 0:
        return {
            "mode": mode_standar,
            "biaya_awal": biaya_awal,
            "refund_token": biaya_awal,
            "persen_refund": 100,
            "biaya_bersih": 0,
            "kategori_sesi": "kosong",
        }
    if gagal_total_ngasal:
        return {
            "mode": mode_standar,
            "biaya_awal": biaya_awal,
            "refund_token": 0,
            "persen_refund": 0,
            "biaya_bersih": biaya_awal,
            "kategori_sesi": "gagal_peringatan",
        }
    if jumlah_jawaban <= BATAS_JAWABAN_SESI_PENDEK:
        refund = biaya_awal // 2
        return {
            "mode": mode_standar,
            "biaya_awal": biaya_awal,
            "refund_token": refund,
            "persen_refund": 50,
            "biaya_bersih": biaya_awal - refund,
            "kategori_sesi": "pendek",
        }
    return {
        "mode": mode_standar,
        "biaya_awal": biaya_awal,
        "refund_token": 0,
        "persen_refund": 0,
        "biaya_bersih": biaya_awal,
        "kategori_sesi": "penuh",
    }

def normalisasi_mode_simulasi(mode: Optional[str]) -> str:
    """
    Menormalisasi parameter mode simulasi wawancara menjadi format standar: teks, suara, atau video.
    Menangani huruf kecil, spasi kosong, dan alias umum (suara/audio/voice -> suara, video/vid -> video).
    Default: 'teks'.
    """
    if not mode:
        return "teks"
    m = mode.strip().lower()
    if m in ["suara", "audio", "voice"]:
        return "suara"
    if m in ["video", "vid"]:
        return "video"
    return "teks"

class PermintaanMulaiSimulasi(BaseModel):
    pengguna_id: str
    target_role: str
    mode: Optional[str] = "teks" # teks, suara, video
    bahasa: Optional[str] = "id"
    konteks_lowongan: Optional[Dict[str, Any]] = None

class PermintaanKirimJawaban(BaseModel):
    sesi_id: str
    pengguna_id: str
    target_role: str
    jawaban_kandidat: str
    riwayat_chat: List[Dict[str, Any]]
    mode: Optional[str] = "teks" # teks (mode suara/video memakai /suara/proses)
    bahasa: Optional[str] = "id"
    konteks_lowongan: Optional[Dict[str, Any]] = None

class PermintaanTTS(BaseModel):
    teks: str
    konteks: Optional[str] = "probing"
    style_arahan: Optional[str] = None
    bahasa: Optional[str] = "id"

class PermintaanSelesaiSimulasi(BaseModel):
    sesi_id: str
    pengguna_id: str
    mode: Optional[str] = "teks"
    target_role: Optional[str] = ""
    riwayat_chat: List[Dict[str, Any]] = []

def _evaluasi_kelayakan_konten_cv(konten: Dict[str, Any], target_role_cv: str = "") -> Dict[str, Any]:
    """
    Memvalidasi 4 syarat inti CV agar Bina memiliki bahan probing STAR/CAR yang kuat (ramah fresh graduate):
    1. Kontak & Target Posisi (nama, email/telepon, target posisi)
    2. Riwayat Pendidikan (minimal 1 berisi teks nyata)
    3. Pengalaman Kerja ATAU Proyek/Portofolio (minimal 1 salah satu)
    4. Keahlian / Skills (minimal 3 keahlian)
    """
    konten_safe = konten if isinstance(konten, dict) else {}
    data_kontak = konten_safe.get("data_kontak", {}) or {}
    riwayat_edukasi = konten_safe.get("riwayat_edukasi", []) or []
    pengalaman_kerja = konten_safe.get("pengalaman_kerja", []) or []
    proyek_portofolio = konten_safe.get("proyek_portofolio", []) or []
    keahlian_raw = konten_safe.get("keahlian", []) or []

    kontak_dasar = bool(
        str(data_kontak.get("nama_lengkap") or "").strip()
        and (str(data_kontak.get("email") or "").strip() or str(data_kontak.get("telepon") or "").strip())
    )
    target_terisi = len(str(target_role_cv or "").strip()) >= 2
    kontak_terisi = kontak_dasar and target_terisi

    edukasi_terisi = any(
        isinstance(e, dict)
        and (str(e.get("institusi") or "").strip() or str(e.get("jurusan") or "").strip())
        for e in riwayat_edukasi
    )

    ada_pengalaman = any(
        isinstance(p, dict)
        and (
            str(p.get("posisi") or "").strip()
            or str(p.get("perusahaan") or "").strip()
            or str(p.get("deskripsi") or "").strip()
        )
        for p in pengalaman_kerja
    )
    ada_proyek = any(
        isinstance(pr, dict)
        and (
            str(pr.get("nama_proyek") or pr.get("nama") or "").strip()
            or str(pr.get("deskripsi") or "").strip()
        )
        for pr in proyek_portofolio
    )
    pengalaman_atau_proyek_terisi = ada_pengalaman or ada_proyek

    keahlian_valid = []
    for k in keahlian_raw:
        if isinstance(k, dict):
            nama_k = str(k.get("nama_keahlian") or k.get("nama") or "").strip()
        else:
            nama_k = str(k or "").strip()
        if nama_k:
            keahlian_valid.append(nama_k)
    keahlian_terisi = len(keahlian_valid) >= 3

    bisa_simulasi = (
        kontak_terisi
        and edukasi_terisi
        and pengalaman_atau_proyek_terisi
        and keahlian_terisi
    )

    kurang_id = []
    kurang_en = []
    if not kontak_terisi:
        kurang_id.append("kontak & target posisi")
        kurang_en.append("contact details & target role")
    if not edukasi_terisi:
        kurang_id.append("minimal 1 pendidikan")
        kurang_en.append("at least 1 education entry")
    if not pengalaman_atau_proyek_terisi:
        kurang_id.append("minimal 1 pengalaman kerja atau proyek")
        kurang_en.append("at least 1 work experience or project")
    if not keahlian_terisi:
        kurang_id.append("minimal 3 keahlian")
        kurang_en.append("at least 3 skills")

    alasan = (
        f"Lengkapi {', '.join(kurang_id)} di CV Builder agar Bina dapat menyusun pertanyaan wawancara berbasis bukti nyata."
        if kurang_id
        else ""
    )
    alasan_en = (
        f"Please complete {', '.join(kurang_en)} in ATS Resume Builder so Bina can run a grounded, evidence-based interview."
        if kurang_en
        else ""
    )

    return {
        "kontak_terisi": kontak_terisi,
        "edukasi_terisi": edukasi_terisi,
        "pengalaman_atau_proyek_terisi": pengalaman_atau_proyek_terisi,
        "keahlian_terisi": keahlian_terisi,
        "bisa_simulasi": bisa_simulasi,
        "alasan": alasan,
        "alasan_en": alasan_en,
    }


@router.get("/kelayakan/{pengguna_id}")
async def cek_kelayakan_simulasi(pengguna_id: str):
    """
    Memeriksa kelayakan pengguna untuk mengakses studio simulasi wawancara.
    Aturan Mutlak:
    1. Minimal kontak (nama/email) dan riwayat edukasi harus terisi di CV.
    2. Ekstraksi daftar posisi rekomendasi dinamis dari database (CV target_role, riwayat pengalaman, dan hasil analisis AI sebelumnya).
    3. Memberitahukan apakah CV sudah pernah dianalisis AI atau belum (tanpa memicu analisis ulang).
    """
    sb = get_supabase_client()
    try:
        # 1. Ambil data CV pengguna
        cv_res = sb.table("cv_pengguna").select("*").eq("pengguna_id", pengguna_id).limit(1).execute()
        
        cv_ada = bool(cv_res.data and len(cv_res.data) > 0)
        if not cv_ada:
            return {
                "status": "sukses",
                "bisa_simulasi": False,
                "alasan": "CV belum dibuat. Lengkapi kontak & target posisi, pendidikan, pengalaman/proyek, dan minimal 3 keahlian di CV Builder.",
                "alasan_en": "No CV found yet. Complete your contact & target role, education, work experience or project, and at least 3 skills in ATS Resume Builder.",
                "cv_tersedia": False,
                "kontak_terisi": False,
                "edukasi_terisi": False,
                "pengalaman_atau_proyek_terisi": False,
                "keahlian_terisi": False,
                "cv_teranalisis": False,
                "posisi_rekomendasi": [],
                "target_posisi_utama": ""
            }

        cv = cv_res.data[0]
        konten = cv.get("konten_json", {}) or {}
        pengalaman_kerja = konten.get("pengalaman_kerja", []) or []

        hasil_kelayakan = _evaluasi_kelayakan_konten_cv(konten, cv.get("target_role") or "")
        kontak_terisi = hasil_kelayakan["kontak_terisi"]
        edukasi_terisi = hasil_kelayakan["edukasi_terisi"]
        pengalaman_atau_proyek_terisi = hasil_kelayakan["pengalaman_atau_proyek_terisi"]
        keahlian_terisi = hasil_kelayakan["keahlian_terisi"]
        bisa_simulasi = hasil_kelayakan["bisa_simulasi"]

        # 2. Periksa apakah sudah pernah dianalisis oleh AI
        rekomendasi_ai = cv.get("rekomendasi_ai") or {}
        cv_teranalisis = bool(cv.get("skor_ats", 0) > 0 or (isinstance(rekomendasi_ai, dict) and rekomendasi_ai.get("target_role")))

        # 3. Kumpulkan posisi rekomendasi murni dari database (Zero Hardcode)
        posisi_set = []

        # Sumber A: Target role di CV atau rekomendasi AI
        target_role_cv = cv.get("target_role", "").strip()
        target_role_ai = rekomendasi_ai.get("target_role", "").strip() if isinstance(rekomendasi_ai, dict) else ""
        if target_role_cv and target_role_cv not in posisi_set:
            posisi_set.append(target_role_cv)
        if target_role_ai and target_role_ai not in posisi_set:
            posisi_set.append(target_role_ai)

        # Sumber B: Jabatan/posisi dari riwayat pengalaman kerja kandidat
        for p in pengalaman_kerja:
            posisi_exp = p.get("posisi", "").strip()
            if posisi_exp and posisi_exp not in posisi_set:
                posisi_set.append(posisi_exp)

        # Sumber C: Role impian dari profil pengguna
        profil_res = sb.table("profil_pengguna").select("role_impian").eq("pengguna_id", pengguna_id).limit(1).execute()
        if profil_res.data and len(profil_res.data) > 0:
            role_impian = profil_res.data[0].get("role_impian", "").strip()
            if role_impian and role_impian not in posisi_set:
                posisi_set.append(role_impian)

        target_posisi_utama = posisi_set[0] if posisi_set else ""
        alasan = hasil_kelayakan["alasan"]

        return {
            "status": "sukses",
            "bisa_simulasi": bisa_simulasi,
            "alasan": alasan,
            "alasan_en": hasil_kelayakan["alasan_en"],
            "cv_tersedia": True,
            "kontak_terisi": kontak_terisi,
            "edukasi_terisi": edukasi_terisi,
            "pengalaman_atau_proyek_terisi": pengalaman_atau_proyek_terisi,
            "keahlian_terisi": keahlian_terisi,
            "cv_teranalisis": cv_teranalisis,
            "skor_ats": cv.get("skor_ats", 0),
            "posisi_rekomendasi": posisi_set,
            "target_posisi_utama": target_posisi_utama
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Gagal memeriksa kelayakan simulasi: {str(e)}")

@router.post("/mulai")
async def mulai_sesi_wawancara(data: PermintaanMulaiSimulasi):
    """
    Menginisialisasi sesi simulasi wawancara baru.
    Memotong tarif sesi menengah di awal (dengan pengembalian otomatis bila sesi berakhir lebih pendek):
    - Teks: 10 token (0 jwb -> kembali 10T, 1-8 jwb -> kembali 5T)
    - Suara/Audio: 20 token (0 jwb -> kembali 20T, 1-8 jwb -> kembali 10T)
    - Video & Postur: 24 token (0 jwb -> kembali 24T, 1-8 jwb -> kembali 12T)
    Menyusun sapaan awal profesional oleh Bina, serta menyertakan audio suara (base64) jika mode suara atau video aktif.
    """
    cek_rate_limit_simulasi(data.pengguna_id)
    sb = get_supabase_client()
    mode_standar = normalisasi_mode_simulasi(data.mode)
    biaya_token = TARIF_SIMULASI_MODE.get(mode_standar, 10)

    try:
        # 1. Cek saldo token pengguna
        saldo_res = sb.table("saldo_token").select("saldo_id, jumlah_saldo, total_terpakai").eq("pengguna_id", data.pengguna_id).limit(1).execute()
        if not saldo_res.data or saldo_res.data[0]["jumlah_saldo"] < biaya_token:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Saldo token tidak mencukupi untuk memulai simulasi mode {mode_standar}. Diperlukan {biaya_token} token."
            )

        saldo_info = saldo_res.data[0]
        saldo_lama = saldo_info["jumlah_saldo"]
        saldo_baru = saldo_lama - biaya_token
        total_terpakai_baru = saldo_info.get("total_terpakai", 0) + biaya_token

        # 2. Ambil & validasi kelayakan CV pengguna SEBELUM memotong token (Defense in Depth)
        cv_res = sb.table("cv_pengguna").select("konten_json, target_role").eq("pengguna_id", data.pengguna_id).limit(1).execute()
        konten_cv = {}
        target_role_cv = data.target_role or ""
        if cv_res.data and len(cv_res.data) > 0:
            konten_cv = cv_res.data[0].get("konten_json", {}) or {}
            target_role_cv = cv_res.data[0].get("target_role") or target_role_cv

        bahasa_aktif = "en" if str(data.bahasa or "id").strip().lower() == "en" else "id"
        cek_cv = _evaluasi_kelayakan_konten_cv(konten_cv, target_role_cv)
        if not cek_cv["bisa_simulasi"]:
            pesan_tolak = cek_cv["alasan_en"] if bahasa_aktif == "en" else cek_cv["alasan"]
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=pesan_tolak,
            )

        teks_sapaan = bangun_sapaan_awal_bina(
            data.target_role,
            konten_cv,
            bahasa=bahasa_aktif,
            konteks_lowongan=data.konteks_lowongan,
        )

        audio_url = ""
        if mode_standar in ["suara", "video"]:
            kunci_cache_sapaan = f"{data.pengguna_id}::{bahasa_aktif}::{data.target_role.strip().lower()}::{teks_sapaan}"
            if kunci_cache_sapaan in cache_audio_sapaan:
                audio_url = cache_audio_sapaan[kunci_cache_sapaan]
            else:
                try:
                    audio_url = await sintesis_suara_bina_base64(teks_sapaan, konteks="sapaan", bahasa=bahasa_aktif)
                    if audio_url:
                        if len(cache_audio_sapaan) >= 100:
                            cache_audio_sapaan.clear()
                        cache_audio_sapaan[kunci_cache_sapaan] = audio_url
                except Exception as ea:
                    print("Audio synthesis error on start:", ea)

        # 3. Potong token di database
        sb.table("saldo_token").update({
            "jumlah_saldo": saldo_baru,
            "total_terpakai": total_terpakai_baru
        }).eq("pengguna_id", data.pengguna_id).execute()

        # 4. Buat sesi_id lebih dulu agar tercatat di buku besar transaksi_token (tahan restart server)
        sesi_id = buat_id_terstruktur("sesi", "transaksi_token", "transaksi_id")
        transaksi_id = buat_id_terstruktur("tran", "transaksi_token", "transaksi_id")
        sb.table("transaksi_token").insert({
            "transaksi_id": transaksi_id,
            "pengguna_id": data.pengguna_id,
            "jenis_transaksi": f"simulasi_{mode_standar}",
            "jumlah_token": -biaya_token,
            "saldo_sebelum": saldo_lama,
            "saldo_sesudah": saldo_baru,
            "keterangan": f"Simulasi Wawancara Kerja Mode {mode_standar.capitalize()} ({data.target_role}) [{sesi_id}]"
        }).execute()

        if len(sesi_tercatat_memori) >= 2000:
            sesi_tercatat_memori.clear()
        sesi_tercatat_memori[sesi_id] = {
            "pengguna_id": data.pengguna_id,
            "mode": mode_standar,
            "biaya_token": biaya_token,
            "konteks_lowongan": data.konteks_lowongan,
        }

        pesan_awal = {
            "id": f"msg_{int(time.time()*1000)}",
            "pengirim": "pewawancara",
            "nama": "Bina",
            "peran": "Head of Talent Acquisition",
            "teks": teks_sapaan,
            "audio_url": audio_url,
            "waktu": "Just now" if bahasa_aktif == "en" else "Baru saja"
        }

        return {
            "status": "sukses",
            "sesi_id": sesi_id,
            "saldo_token": saldo_baru,
            "pesan_awal": pesan_awal
        }
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Gagal memulai simulasi: {str(e)}")

@router.post("/jawab")
async def tangani_jawaban_chat(data: PermintaanKirimJawaban):
    """
    Mode Teks: Menerima jawaban kandidat dan menghasilkan respons cerdas dari Bina
    menggunakan Single Dynamic Cognitive Engine berbasis 4 pilar riset HR.
    """
    cek_rate_limit_simulasi(data.pengguna_id)

    # 1. Filter Deterministic Guardrail (Kata Kasar / URL Copas)
    kategori_fisik, respon_fisik = deteksi_anomali_input(data.jawaban_kandidat, data.target_role)
    if kategori_fisik in ["TOXIC", "URL_ARTICLE_COPAS"]:
        pesan_guardrail = {
            "id": f"msg_{int(time.time()*1000)}",
            "pengirim": "pewawancara",
            "nama": "Bina",
            "peran": "Head of Talent Acquisition",
            "teks": respon_fisik,
            "waktu": "Baru saja"
        }
        return {
            "status": "sukses",
            "kategori_guardrail": kategori_fisik,
            "pesan_pewawancara": pesan_guardrail
        }

    # 2. Ambil pertanyaan terakhir dari riwayat
    pertanyaan_terakhir = "Ceritakan tentang diri, latar belakang, dan motivasi kerja Anda."
    for msg in reversed(data.riwayat_chat):
        if msg.get("pengirim") == "pewawancara":
            pertanyaan_terakhir = msg.get("teks", "")
            break

    # 3. Ambil data CV kandidat terlebih dahulu untuk verifikasi silang & grounding
    sb = get_supabase_client()
    konten_cv = {}
    try:
        cv_res = sb.table("cv_pengguna").select("konten_json").eq("pengguna_id", data.pengguna_id).limit(1).execute()
        if cv_res.data and len(cv_res.data) > 0:
            konten_cv = cv_res.data[0].get("konten_json", {}) or {}
    except Exception as ecv:
        print("[Simulasi Jawab] Info: Data CV tidak ditemukan / offline:", ecv)

    # 4. Gerbang Ngasal Deterministik dijalankan SEBELUM evaluator LLM (benar-benar 0 panggilan LLM)
    mode_aktif = normalisasi_mode_simulasi(data.mode)
    is_minta_ulang = deteksi_minta_ulang_atau_bingung(data.jawaban_kandidat)
    deteksi_ngasal = None if is_minta_ulang else deteksi_jawaban_ngasal(
        data.jawaban_kandidat,
        pertanyaan_terakhir=pertanyaan_terakhir,
        ringkasan_cv=ekstraksi_ringkasan_cv_untuk_bina(konten_cv, data.target_role),
        target_role=data.target_role,
        riwayat_chat=data.riwayat_chat,
        cv_data=konten_cv,
        mode=mode_aktif,
    )
    kategori_guardrail = f"NGASAL_{deteksi_ngasal['kategori']}" if deteksi_ngasal else "NORMAL"

    # 5. Evaluasi Relevansi Kerja (hanya dipanggil jika lolos gerbang deterministik)
    is_relevan = False if deteksi_ngasal else await asyncio.to_thread(
        evaluasi_biner_relevansi_kerja,
        jawaban=data.jawaban_kandidat,
        target_role=data.target_role,
        pertanyaan_terakhir=pertanyaan_terakhir,
    )

    # 6. Dialog Utama Adaptif Bina (non-blocking thread pool, tanpa hitung ulang ngasal)
    bahasa_jawab = "en" if str(data.bahasa or "id").strip().lower() == "en" else "id"
    konteks_loker_aktif = data.konteks_lowongan or (sesi_tercatat_memori.get(data.sesi_id) or {}).get("konteks_lowongan")
    teks_balasan = await asyncio.to_thread(
        hasilkan_respon_bina,
        target_role=data.target_role,
        jawaban_kandidat=data.jawaban_kandidat,
        riwayat_chat=data.riwayat_chat,
        cv_data=konten_cv,
        is_oot=not is_relevan,
        mode=mode_aktif,
        pra_deteksi_ngasal=deteksi_ngasal,
        bahasa=bahasa_jawab,
        konteks_lowongan=konteks_loker_aktif,
    )

    pesan_baru = {
        "id": f"msg_{int(time.time()*1000)}",
        "pengirim": "pewawancara",
        "nama": "Bina",
        "peran": "Head of Talent Acquisition",
        "teks": teks_balasan,
        "waktu": "Just now" if bahasa_jawab == "en" else "Baru saja"
    }

    return {
        "status": "sukses",
        "kategori_guardrail": kategori_guardrail,
        "pesan_pewawancara": pesan_baru
    }

HALUSINASI_HENING_MUTLAK = (
    "terima kasih telah menonton",
    "terima kasih sudah menonton",
    "thanks for watching",
    "thank you for watching",
    "subtitles by",
    "amara org",
)

HALUSINASI_HENING_SINGKAT = {
    "terima kasih",
    "thank you",
    "thanks",
    "you",
    "bye",
    "hmm",
    "hm",
    "uh",
    "um",
    "eh",
    "oh",
    "ah",
    "mm",
    "mbc",
    "music",
    "musik",
    "subscribe",
}


def _apakah_transkrip_tidak_terdengar(teks: str, live_transcript: str = "") -> bool:
    """Mendeteksi transkrip kosong, hanya tanda baca ('.'/'...'), atau halusinasi hening Whisper."""
    bersih = (teks or "").strip()
    if not bersih or "tidak tertangkap jelas" in bersih.lower():
        return True
    alfanum = re.sub(r"[^a-zA-Z0-9]", "", bersih)
    if len(alfanum) < 2:
        return True
    norm = re.sub(r"\s+", " ", re.sub(r"[^a-zA-Z0-9\s]", " ", bersih.lower())).strip()
    if any(frasa in norm for frasa in HALUSINASI_HENING_MUTLAK):
        return True
    live_alfanum = re.sub(r"[^a-zA-Z0-9]", "", (live_transcript or "").strip())
    if not live_alfanum and norm in HALUSINASI_HENING_SINGKAT:
        return True
    return False


@router.post("/suara/proses")
async def proses_interaksi_suara(
    audio_file: UploadFile = File(...),
    sesi_id: str = Form(...),
    pengguna_id: str = Form(...),
    target_role: str = Form(...),
    live_transcript: str = Form(""),
    riwayat_chat_json: str = Form("[]"),
    mode: str = Form("suara"),
    bahasa: str = Form("id"),
    konteks_lowongan_json: str = Form(""),
):
    """
    Mode Suara AI Interaktif (Voice Mode ala Gemini / GPT):
    1. Menerima rekaman audio kandidat (WebM/WAV/MP3) beserta live_transcript browser.
    2. Transkripsi suara kandidat menjadi teks via Groq Whisper Large V3 Turbo dengan fallback live_transcript.
    3. Evaluasi dan hasilkan respons adaptif dari Bina sesuai bahasa sesi (ID / EN).
    4. Sintesis suara balasan Bina sesuai bahasa sesi (Gemini 3.8 TTS / Edge-TTS).
    5. Kembalikan teks transkrip kandidat, teks balasan Bina, dan audio Base64 data URL.
    """
    cek_rate_limit_simulasi(pengguna_id)
    bahasa_suara = "en" if str(bahasa or "id").strip().lower() == "en" else "id"

    try:
        riwayat_chat = json.loads(riwayat_chat_json)
    except Exception:
        riwayat_chat = []

    # 1. Prioritaskan Groq Whisper untuk akurasi transkripsi sesuai bahasa sesi
    live_bersih = (
        live_transcript.strip()
        if live_transcript and live_transcript.strip() and not live_transcript.startswith("🎙️")
        else ""
    )
    teks_transkripsi_kandidat = ""
    audio_bytes = await audio_file.read()
    if audio_bytes and len(audio_bytes) >= 3500:
        try:
            fname = audio_file.filename if audio_file.filename and "." in audio_file.filename else "rekaman.webm"
            hasil_whisper = transkripsi_suara_groq(
                audio_bytes,
                filename=fname,
                context_prompt=(
                    f"Professional job interview in English for the {target_role} role."
                    if bahasa_suara == "en"
                    else f"Wawancara kerja Bahasa Indonesia untuk posisi {target_role}."
                ),
                bahasa=bahasa_suara,
            )
            if not _apakah_transkrip_tidak_terdengar(hasil_whisper, live_bersih):
                teks_transkripsi_kandidat = hasil_whisper
        except Exception as e:
            print("Transkripsi suara Groq error/unreachable:", e)

    # Fallback ke live_transcript browser jika Whisper gagal/hening namun browser menangkap ucapan valid
    if not teks_transkripsi_kandidat and live_bersih and not _apakah_transkrip_tidak_terdengar(live_bersih, live_bersih):
        teks_transkripsi_kandidat = live_bersih

    # Jika suara tidak tertangkap jelas (kosong/hening/tanda baca/halusinasi), cukup minta ulang jawaban tanpa mengulang pertanyaan
    if _apakah_transkrip_tidak_terdengar(teks_transkripsi_kandidat, live_bersih):
        respon_bina = (
            "Sorry, your audio didn't come through clearly. Could you please repeat your answer?"
            if bahasa_suara == "en"
            else "Maaf, suara Anda belum terdengar jelas. Bisa tolong ulangi jawaban Anda?"
        )
        audio_bina = await sintesis_suara_bina_base64(respon_bina, konteks="cek_mic", bahasa=bahasa_suara)
        return {
            "status": "sukses",
            "transkripsi_kandidat": "(Audio not captured)" if bahasa_suara == "en" else "(Suara tidak tertangkap)",
            "pesan_pewawancara": {
                "id": f"msg_{int(time.time()*1000)}",
                "pengirim": "pewawancara",
                "nama": "Bina",
                "peran": "Head of Talent Acquisition",
                "teks": respon_bina,
                "audio_url": audio_bina,
                "waktu": "Just now" if bahasa_suara == "en" else "Baru saja"
            }
        }

    # 2. Filter Guardrail Fisik
    kategori_fisik, respon_fisik = deteksi_anomali_input(teks_transkripsi_kandidat, target_role)
    if kategori_fisik in ["TOXIC", "URL_ARTICLE_COPAS"]:
        audio_bina = await sintesis_suara_bina_base64(respon_fisik, konteks="tegas_peringatan")
        return {
            "status": "sukses",
            "transkripsi_kandidat": teks_transkripsi_kandidat,
            "kategori_guardrail": kategori_fisik,
            "pesan_pewawancara": {
                "id": f"msg_{int(time.time()*1000)}",
                "pengirim": "pewawancara",
                "nama": "Bina",
                "peran": "Head of Talent Acquisition",
                "teks": respon_fisik,
                "audio_url": audio_bina,
                "waktu": "Baru saja"
            }
        }

    # 3. Ambil pertanyaan wawancara substantif terakhir (lewati pesan meta cek mic / minta ulang audio)
    pertanyaan_terakhir = cari_pertanyaan_wawancara_terakhir(riwayat_chat)

    # 3b. Pengecualian cek mikrofon ('tes'/'test'/'cek mic') pada mode suara/video (tanpa penalti dan tanpa mengulang pertanyaan)
    if re.fullmatch(r"(tes+|test+|cek(\s+mic|\s+suara)?|check)[\s!?.]*", teks_transkripsi_kandidat.strip().lower()):
        respon_mic = (
            "Your audio comes through clearly. Please go ahead with your answer."
            if bahasa_suara == "en"
            else "Suara Anda sudah terdengar jelas. Silakan lanjutkan jawaban Anda."
        )
        try:
            audio_bina = await sintesis_suara_bina_base64(respon_mic, konteks="cek_mic", bahasa=bahasa_suara)
        except Exception as ea:
            print("TTS error on mic check:", ea)
            audio_bina = ""
        return {
            "status": "sukses",
            "transkripsi_kandidat": teks_transkripsi_kandidat,
            "kategori_guardrail": "CEK_MIKROFON",
            "pesan_pewawancara": {
                "id": f"msg_{int(time.time()*1000)}",
                "pengirim": "pewawancara",
                "nama": "Bina",
                "peran": "Head of Talent Acquisition",
                "teks": respon_mic,
                "audio_url": audio_bina,
                "waktu": "Just now" if bahasa_suara == "en" else "Baru saja"
            }
        }

    # 4. Ambil data CV kandidat terlebih dahulu untuk verifikasi silang & grounding
    sb = get_supabase_client()
    konten_cv = {}
    try:
        cv_res = sb.table("cv_pengguna").select("konten_json").eq("pengguna_id", pengguna_id).limit(1).execute()
        if cv_res.data and len(cv_res.data) > 0:
            konten_cv = cv_res.data[0].get("konten_json", {}) or {}
    except Exception as ecv:
        print("[Simulasi Suara] Info: Data CV tidak ditemukan / offline:", ecv)

    # 4b. Gerbang Ngasal Deterministik SEBELUM evaluator LLM (benar-benar 0 panggilan LLM)
    mode_suara_aktif = normalisasi_mode_simulasi(mode or "suara")
    is_minta_ulang_suara = deteksi_minta_ulang_atau_bingung(teks_transkripsi_kandidat)
    deteksi_ngasal_suara = None if is_minta_ulang_suara else deteksi_jawaban_ngasal(
        teks_transkripsi_kandidat,
        pertanyaan_terakhir=pertanyaan_terakhir,
        ringkasan_cv=ekstraksi_ringkasan_cv_untuk_bina(konten_cv, target_role),
        target_role=target_role,
        riwayat_chat=riwayat_chat,
        cv_data=konten_cv,
        mode=mode_suara_aktif,
    )
    kategori_guardrail_suara = f"NGASAL_{deteksi_ngasal_suara['kategori']}" if deteksi_ngasal_suara else "NORMAL"

    is_relevan = False if deteksi_ngasal_suara else await asyncio.to_thread(
        evaluasi_biner_relevansi_kerja,
        jawaban=teks_transkripsi_kandidat,
        target_role=target_role,
        pertanyaan_terakhir=pertanyaan_terakhir,
    )

    konteks_loker_suara: Optional[Dict[str, Any]] = None
    if konteks_lowongan_json and konteks_lowongan_json.strip():
        try:
            parsed_loker = json.loads(konteks_lowongan_json)
            if isinstance(parsed_loker, dict):
                konteks_loker_suara = parsed_loker
        except Exception:
            konteks_loker_suara = None
    if not konteks_loker_suara:
        konteks_loker_suara = (sesi_tercatat_memori.get(sesi_id) or {}).get("konteks_lowongan")

    teks_balasan = await asyncio.to_thread(
        hasilkan_respon_bina,
        target_role=target_role,
        jawaban_kandidat=teks_transkripsi_kandidat,
        riwayat_chat=riwayat_chat,
        cv_data=konten_cv,
        is_oot=not is_relevan,
        mode=mode_suara_aktif,
        pra_deteksi_ngasal=deteksi_ngasal_suara,
        bahasa=bahasa_suara,
        konteks_lowongan=konteks_loker_suara,
    )

    # 5. Sintesis Suara Bina Anti-Robot (Gemini 3.8 Flash TTS + Arahan Gaya Kontekstual)
    konteks_suara_balasan = (
        "tegas_peringatan"
        if (deteksi_ngasal_suara or not is_relevan)
        else "klarifikasi"
        if is_minta_ulang_suara
        else "probing"
    )
    try:
        audio_bina = await sintesis_suara_bina_base64(teks_balasan, konteks=konteks_suara_balasan, bahasa=bahasa_suara)
    except Exception as ea:
        print("TTS error on voice reply:", ea)
        audio_bina = ""

    return {
        "status": "sukses",
        "transkripsi_kandidat": teks_transkripsi_kandidat,
        "kategori_guardrail": kategori_guardrail_suara,
        "pesan_pewawancara": {
            "id": f"msg_{int(time.time()*1000)}",
            "pengirim": "pewawancara",
            "nama": "Bina",
            "peran": "Head of Talent Acquisition",
            "teks": teks_balasan,
            "audio_url": audio_bina,
            "waktu": "Just now" if bahasa_suara == "en" else "Baru saja"
        }
    }

@router.post("/tts")
async def sintesis_teks_ke_suara(data: PermintaanTTS):
    """
    Endpoint utilitas untuk mengonversi teks apa pun dari Bina menjadi audio base64 (WAV/MP3).
    """
    konteks_valid = data.konteks if data.konteks in ("sapaan", "probing", "klarifikasi", "tegas_peringatan", "cek_mic") else "probing"
    bahasa_tts = "en" if str(data.bahasa or "id").strip().lower() == "en" else "id"
    try:
        audio_b64 = await sintesis_suara_bina_base64(
            data.teks,
            style_arahan=data.style_arahan,
            konteks=konteks_valid,
            bahasa=bahasa_tts,
        )
        return {
            "status": "sukses",
            "audio_url": audio_b64
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Gagal sintesis teks ke suara: {str(e)}")

# Store persisten lokal untuk riwayat sesi & evaluasi per pengguna (tahan terhadap restart uvicorn)
HISTORI_SIMULASI_FILE = Path(__file__).resolve().parents[2] / "data" / "histori_simulasi.json"


def _muat_histori_file() -> Dict[str, List[Dict[str, Any]]]:
    try:
        if HISTORI_SIMULASI_FILE.exists():
            data = json.loads(HISTORI_SIMULASI_FILE.read_text(encoding="utf-8"))
            if isinstance(data, dict):
                return data
    except Exception:
        pass
    return {}


def _simpan_histori_file(store: Dict[str, List[Dict[str, Any]]]) -> None:
    try:
        HISTORI_SIMULASI_FILE.parent.mkdir(parents=True, exist_ok=True)
        HISTORI_SIMULASI_FILE.write_text(json.dumps(store, ensure_ascii=False), encoding="utf-8")
    except Exception as e:
        print("[Simulasi] Info: gagal menulis histori_simulasi.json:", e)


penyimpanan_histori_memori: Dict[str, List[Dict[str, Any]]] = _muat_histori_file()

class HitungEvaluasiRequest(BaseModel):
    target_role: str
    mode_simulasi: Optional[str] = "teks"
    riwayat_chat: List[Dict[str, Any]]
    ringkasan_cv: Optional[str] = ""
    pengguna_id: Optional[str] = None
    telemetri: Optional[Dict[str, Any]] = None
    bahasa: Optional[str] = "id"
    gunakan_ai: Optional[bool] = False
    konteks_lowongan: Optional[Dict[str, Any]] = None


@router.post("/evaluasi/hitung")
async def hitung_evaluasi_simulasi(payload: HitungEvaluasiRequest):
    """
    Sumber kebenaran tunggal backend untuk menghitung evaluasi 4 pilar + dimensi mode
    berbasis AI hybrid (ketika gunakan_ai=True) + guardrail deterministik ketat (non-blocking I/O).
    """
    ringkasan_cv_final = (payload.ringkasan_cv or "").strip()
    if not ringkasan_cv_final and payload.pengguna_id:
        try:
            sb = get_supabase_client()
            cv_res = sb.table("cv_pengguna").select("konten_json").eq("pengguna_id", payload.pengguna_id).limit(1).execute()
            if cv_res.data and len(cv_res.data) > 0:
                ringkasan_cv_final = ekstraksi_ringkasan_cv_untuk_bina(
                    cv_res.data[0].get("konten_json", {}) or {},
                    payload.target_role,
                )
        except Exception:
            pass

    hasil = await asyncio.to_thread(
        evaluasi_wawancara_ai_hybrid,
        riwayat_chat=payload.riwayat_chat,
        target_role=payload.target_role,
        ringkasan_cv=ringkasan_cv_final,
        mode=payload.mode_simulasi or "teks",
        telemetri=payload.telemetri,
        bahasa=payload.bahasa or "id",
        gunakan_ai=bool(payload.gunakan_ai),
        konteks_lowongan=payload.konteks_lowongan,
    )
    return {
        "status": "sukses",
        "evaluasi": hasil,
    }


@router.post("/selesai")
async def selesaikan_sesi_dan_refund_token(payload: PermintaanSelesaiSimulasi):
    """
    Menutup sesi simulasi dan mengembalikan token secara otomatis & idempoten
    apabila sesi berakhir lebih pendek:
    - 0 jawaban -> kembali 100% (10T / 20T / 24T)
    - 1-8 jawaban -> kembali 50% (5T / 10T / 12T)
    - >= 9 jawaban -> 0 pengembalian (bebas lanjut sepanjang apa pun tanpa tambahan)
    """
    sesi_id = (payload.sesi_id or "").strip()
    if not sesi_id:
        return {
            "status": "sukses",
            "sudah_diproses": False,
            "refund_token": 0,
            "persen_refund": 0,
            "pesan": "ID sesi tidak valid untuk pengembalian token.",
        }

    if sesi_id in sesi_sudah_refund:
        return {
            "status": "sukses",
            "sudah_diproses": True,
            "refund_token": 0,
            "persen_refund": 0,
            "pesan": "Pengembalian token untuk sesi ini sudah diproses sebelumnya.",
        }

    sb = get_supabase_client()
    mode_standar = normalisasi_mode_simulasi(payload.mode)

    # Verifikasi kepemilikan & keabsahan sesi (cegah forged sesi_id & cross-mode refund spoofing)
    info_sesi = sesi_tercatat_memori.get(sesi_id)
    if info_sesi:
        if info_sesi.get("pengguna_id") != payload.pengguna_id:
            return {
                "status": "sukses",
                "sudah_diproses": False,
                "refund_token": 0,
                "persen_refund": 0,
                "pesan": "Sesi tidak sesuai dengan akun pengguna.",
            }
        mode_standar = info_sesi.get("mode", mode_standar)
    else:
        terverifikasi_db = False
        try:
            trx_res = (
                sb.table("transaksi_token")
                .select("jenis_transaksi, jumlah_token, keterangan")
                .eq("pengguna_id", payload.pengguna_id)
                .execute()
            )
            baris_trx = trx_res.data or []
            if any(
                isinstance(r, dict)
                and str(r.get("jenis_transaksi") or "").startswith("refund_simulasi_")
                and f"[{sesi_id}]" in str(r.get("keterangan") or "")
                for r in baris_trx
            ):
                sesi_sudah_refund.add(sesi_id)
                return {
                    "status": "sukses",
                    "sudah_diproses": True,
                    "refund_token": 0,
                    "persen_refund": 0,
                    "pesan": "Pengembalian token untuk sesi ini sudah diproses sebelumnya.",
                }
            for r in baris_trx:
                if (
                    isinstance(r, dict)
                    and str(r.get("jenis_transaksi") or "").startswith("simulasi_")
                    and int(r.get("jumlah_token") or 0) < 0
                    and f"[{sesi_id}]" in str(r.get("keterangan") or "")
                ):
                    jenis = str(r.get("jenis_transaksi") or "").replace("simulasi_", "")
                    mode_standar = normalisasi_mode_simulasi(jenis)
                    terverifikasi_db = True
                    break
        except Exception as e_ver:
            print("[Simulasi Selesai] Warning verifikasi sesi di DB:", e_ver)

        if not terverifikasi_db:
            return {
                "status": "sukses",
                "sudah_diproses": False,
                "refund_token": 0,
                "persen_refund": 0,
                "pesan": "Sesi tidak ditemukan atau tidak valid untuk pengembalian token.",
            }

    # Hitung jawaban kandidat valid di sisi server (abaikan placeholder gagal rekam)
    jumlah_jawaban = sum(
        1
        for m in (payload.riwayat_chat or [])
        if isinstance(m, dict)
        and m.get("pengirim") in ("kandidat", "user")
        and not apakah_jawaban_placeholder(str(m.get("teks") or ""))
    )
    gagal_total_ngasal = hitung_eskalasi_ngasal(payload.riwayat_chat or []) >= 3

    calc = hitung_pengembalian_token_sesi(
        mode=mode_standar,
        jumlah_jawaban=jumlah_jawaban,
        gagal_total_ngasal=gagal_total_ngasal,
    )
    refund_token = calc["refund_token"]

    if len(sesi_sudah_refund) >= 5000:
        sesi_sudah_refund.clear()
    sesi_sudah_refund.add(sesi_id)

    if refund_token <= 0:
        sesi_tercatat_memori.pop(sesi_id, None)
        return {
            "status": "sukses",
            "sudah_diproses": False,
            "refund_token": 0,
            "persen_refund": 0,
            "biaya_bersih": calc["biaya_bersih"],
            "kategori_sesi": calc["kategori_sesi"],
            "jumlah_jawaban": jumlah_jawaban,
            "pesan": "Sesi selesai tanpa pengembalian token.",
        }

    saldo_baru = None
    try:
        saldo_res = (
            sb.table("saldo_token")
            .select("saldo_id, jumlah_saldo, total_terpakai")
            .eq("pengguna_id", payload.pengguna_id)
            .limit(1)
            .execute()
        )
        if saldo_res.data:
            saldo_info = saldo_res.data[0]
            saldo_lama = int(saldo_info.get("jumlah_saldo", 0))
            saldo_baru = saldo_lama + refund_token
            total_terpakai_baru = max(0, int(saldo_info.get("total_terpakai", 0)) - refund_token)

            sb.table("saldo_token").update({
                "jumlah_saldo": saldo_baru,
                "total_terpakai": total_terpakai_baru,
            }).eq("pengguna_id", payload.pengguna_id).execute()

            transaksi_id = buat_id_terstruktur("tran", "transaksi_token", "transaksi_id")
            sb.table("transaksi_token").insert({
                "transaksi_id": transaksi_id,
                "pengguna_id": payload.pengguna_id,
                "jenis_transaksi": f"refund_simulasi_{mode_standar}",
                "jumlah_token": refund_token,
                "saldo_sebelum": saldo_lama,
                "saldo_sesudah": saldo_baru,
                "keterangan": (
                    f"Pengembalian {calc['persen_refund']}% Token Simulasi Mode {mode_standar.capitalize()} "
                    f"({jumlah_jawaban} jawaban) [{sesi_id}]"
                ),
            }).execute()
    except Exception as e_ref:
        print("[Simulasi Selesai] Warning saat refund token:", e_ref)
        saldo_baru = None

    if saldo_baru is None:
        sesi_sudah_refund.discard(sesi_id)
        return {
            "status": "gagal",
            "sudah_diproses": False,
            "refund_token": 0,
            "persen_refund": 0,
            "pesan": "Gagal memproses pengembalian token ke basis data. Silakan coba lagi.",
        }

    sesi_tercatat_memori.pop(sesi_id, None)

    pesan_refund = (
        f"Sesi berakhir tanpa jawaban. Pengembalian penuh +{refund_token} Token telah masuk ke saldo Anda."
        if jumlah_jawaban == 0
        else f"Sesi singkat selesai ({jumlah_jawaban} jawaban). Pengembalian +{refund_token} Token (50%) telah masuk ke saldo Anda."
    )

    return {
        "status": "sukses",
        "sudah_diproses": False,
        "refund_token": refund_token,
        "persen_refund": calc["persen_refund"],
        "biaya_bersih": calc["biaya_bersih"],
        "kategori_sesi": calc["kategori_sesi"],
        "jumlah_jawaban": jumlah_jawaban,
        "saldo_token": saldo_baru,
        "pesan": pesan_refund,
    }


class SimpanEvaluasiRequest(BaseModel):
    pengguna_id: str
    target_role: str
    mode_simulasi: str
    skor_keseluruhan: int
    persentil: int
    skor_car: int
    skor_komunikasi: int
    skor_teknis: int
    skor_bahasa_tubuh: int
    kontak_mata_rata_rata: int
    catatan_postur: str
    kutipan_bina: str
    durasi_formatted: str
    riwayat_pertanyaan: List[Dict[str, Any]]
    riwayat_chat: Optional[List[Dict[str, Any]]] = None

@router.post("/evaluasi/simpan")
async def simpan_evaluasi_simulasi(payload: SimpanEvaluasiRequest):
    """
    Menyimpan laporan evaluasi hasil akhir simulasi wawancara ke basis data / store persisten.
    """
    eval_id = buat_id_terstruktur("eval")
    riwayat_chat_ringkas = [
        {k: v for k, v in m.items() if k != "audio_url"}
        for m in (payload.riwayat_chat or [])
        if isinstance(m, dict)
    ]
    item_histori = {
        "id": eval_id,
        "sesi_id": f"sesi_{int(time.time()*1000)}",
        "pengguna_id": payload.pengguna_id,
        "target_role": payload.target_role,
        "mode_simulasi": payload.mode_simulasi,
        "skor_keseluruhan": payload.skor_keseluruhan,
        "persentil": payload.persentil,
        "skor_car": payload.skor_car,
        "skor_komunikasi": payload.skor_komunikasi,
        "skor_teknis": payload.skor_teknis,
        "skor_bahasa_tubuh": payload.skor_bahasa_tubuh,
        "kontak_mata_rata_rata": payload.kontak_mata_rata_rata,
        "catatan_postur": payload.catatan_postur,
        "kutipan_bina": payload.kutipan_bina,
        "durasi_formatted": payload.durasi_formatted,
        "riwayat_pertanyaan": payload.riwayat_pertanyaan,
        "riwayat_chat": riwayat_chat_ringkas,
        "tanggal": time.strftime("%Y-%m-%d %H:%M"),
        "dibuat_pada": time.time(),
    }

    # Coba simpan ke Supabase jika tabel tersedia
    sb = get_supabase_client()
    tersimpan_di_db = False
    try:
        sb.table("evaluasi_wawancara").insert({
            "evaluasi_id": eval_id,
            "pengguna_id": payload.pengguna_id,
            "target_role": payload.target_role,
            "mode_simulasi": payload.mode_simulasi,
            "skor_keseluruhan": payload.skor_keseluruhan,
            "konten_json": item_histori
        }).execute()
        tersimpan_di_db = True
    except Exception as e:
        # Fallback senyap jika tabel publik belum dimigrasi
        pass

    # Simpan di memori & file JSON persisten per pengguna
    pid = payload.pengguna_id
    if pid not in penyimpanan_histori_memori:
        penyimpanan_histori_memori[pid] = []
    penyimpanan_histori_memori[pid].insert(0, item_histori)
    _simpan_histori_file(penyimpanan_histori_memori)

    return {
        "status": "sukses",
        "evaluasi_id": eval_id,
        "tersimpan_di_db": tersimpan_di_db,
        "data": item_histori
    }

@router.get("/histori/{pengguna_id}")
async def ambil_histori_simulasi(pengguna_id: str):
    """
    Mengambil daftar histori simulasi dan laporan evaluasi pengguna.
    """
    sb = get_supabase_client()
    try:
        res = sb.table("evaluasi_wawancara").select("*").eq("pengguna_id", pengguna_id).order("dibuat_pada", desc=True).execute()
        if res.data and len(res.data) > 0:
            histori_db = [r.get("konten_json", r) for r in res.data]
            return {
                "status": "sukses",
                "histori": histori_db
            }
    except Exception:
        pass

    # Fallback ke store persisten lokal
    daftar_memori = penyimpanan_histori_memori.get(pengguna_id, [])
    if not daftar_memori:
        penyimpanan_histori_memori.update(_muat_histori_file())
        daftar_memori = penyimpanan_histori_memori.get(pengguna_id, [])
    return {
        "status": "sukses",
        "histori": daftar_memori
    }


class PermintaanTerjemahEvaluasi(BaseModel):
    target_bahasa: str = "en"
    kutipan_bina: Optional[str] = ""
    catatan_postur: Optional[str] = ""
    daftar_pertanyaan: Optional[List[Dict[str, Any]]] = None


@router.post("/evaluasi/terjemah")
async def terjemahkan_evaluasi_simulasi(payload: PermintaanTerjemahEvaluasi):
    """
    Menerjemahkan narasi laporan evaluasi simulasi (kutipan Bina, catatan postur, dan umpan balik
    per pertanyaan) secara on-demand ke ID atau EN tanpa mengubah skor maupun struktur.
    """
    from app.services.bina_llm_client import panggil_cohere_chat, panggil_gemini_chat

    target_lang = "English" if str(payload.target_bahasa).strip().lower() == "en" else "Bahasa Indonesia"
    sumber_pertanyaan = []
    for item in (payload.daftar_pertanyaan or [])[:12]:
        sumber_pertanyaan.append({
            "pertanyaan": item.get("pertanyaan") or "",
            "kekuatanCAR": item.get("kekuatanCAR") or [],
            "areaPeningkatan": item.get("areaPeningkatan") or [],
            "rekomendasiJawabanBina": item.get("rekomendasiJawabanBina") or "",
            "poinKunciBina": item.get("poinKunciBina") or [],
            "contohJawabanKonkret": item.get("contohJawabanKonkret") or "",
        })

    data_sumber = {
        "kutipan_bina": payload.kutipan_bina or "",
        "catatan_postur": payload.catatan_postur or "",
        "daftar_pertanyaan": sumber_pertanyaan,
    }

    prompt = (
        f"Translate all string values in the following JSON object naturally and professionally into {target_lang}. "
        f"Keep the exact same JSON keys and array lengths. Do NOT invent metrics, do NOT add markdown fences, "
        f"do NOT use em-dashes. Return ONLY valid JSON.\n\n"
        f"{json.dumps(data_sumber, ensure_ascii=False)}"
    )

    def _panggil():
        teks = panggil_cohere_chat(
            [{"role": "user", "content": {"type": "text", "text": prompt}}],
            system_prompt="Return ONLY valid JSON preserving the exact schema.",
            max_tokens=1600,
        )
        if not teks:
            teks = panggil_gemini_chat(prompt, max_tokens=1600)
        return teks

    try:
        hasil_raw = await asyncio.to_thread(_panggil)
        if hasil_raw:
            match = re.search(r"\{[\s\S]*\}", hasil_raw)
            if match:
                parsed = json.loads(match.group(0))
                if isinstance(parsed, dict):
                    return {
                        "status": "sukses",
                        "target_bahasa": "en" if target_lang == "English" else "id",
                        "terjemahan": parsed,
                    }
    except Exception as e:
        print("[Simulasi] Info terjemah evaluasi fallback:", e)

    return {
        "status": "fallback",
        "target_bahasa": "en" if target_lang == "English" else "id",
        "terjemahan": data_sumber,
    }

