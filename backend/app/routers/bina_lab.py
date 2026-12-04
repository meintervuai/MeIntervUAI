# Router Sandbox Pengujian Karakter Bina (routers/bina_lab.py)
# Khusus mode pengembangan lokal: tanpa autentikasi, tanpa potong kuota token, tanpa simpan ke DB.
# Seluruh hasil pengetesan dan evaluasi disimpan ke folder lokal: backend/bina_test_logs/

import json
import os
import re
import time
from pathlib import Path
from typing import Any, Dict, List, Optional

from fastapi import APIRouter, File, Form, HTTPException, UploadFile
from fastapi.responses import PlainTextResponse
from pydantic import BaseModel

from app.routers.simulasi import deteksi_anomali_input
from app.services.audio_service import (
    sintesis_suara_bina_base64,
    transkripsi_suara_groq,
)
from app.services.bina_training_service import (
    ekspor_jsonl_dataset,
    hapus_golden_example,
    muat_semua_golden,
    tambah_golden_example,
)
from app.services.bina_service import (
    bangun_sapaan_awal_bina,
    deteksi_pertanyaan_klarifikasi_kandidat,
    ekstraksi_ringkasan_cv_untuk_bina,
    evaluasi_biner_relevansi_kerja,
    evaluasi_skor_wawancara_4pilar,
    hasilkan_respon_bina,
    tentukan_fase_wawancara,
)
from app.services.bina_trainer_service import (
    ekspor_dataset_jsonl,
    hapus_contoh_latihan,
    muat_semua_contoh,
    tambah_contoh_latihan,
)

router = APIRouter(prefix="/api/bina-lab", tags=["Bina AI Lab (Dev)"])

# Folder lokal penyimpanan log hasil pengetesan (tidak memakai database)
BASE_DIR = Path(__file__).resolve().parents[2]
FOLDER_LOG_TES = BASE_DIR / "bina_test_logs"
FOLDER_LOG_TES.mkdir(parents=True, exist_ok=True)

POLA_NAMA_FILE_AMAN = re.compile(r"^[a-zA-Z0-9_-]+\.json$")


def _validasi_path_log(nama_file: str) -> Path:
    """Mencegah path traversal saat membaca/menghapus file log pengujian."""
    nama_bersih = os.path.basename(nama_file)
    if not POLA_NAMA_FILE_AMAN.match(nama_bersih):
        raise HTTPException(status_code=400, detail="Nama file log tidak valid.")
    jalur = (FOLDER_LOG_TES / nama_bersih).resolve()
    if jalur.parent != FOLDER_LOG_TES.resolve():
        raise HTTPException(status_code=400, detail="Akses path ditolak.")
    return jalur


class PermintaanMulaiLab(BaseModel):
    target_role: str
    cv_dummy: Optional[Dict[str, Any]] = None
    tts_aktif: bool = True


class PermintaanJawabLab(BaseModel):
    sesi_id: str
    target_role: str
    jawaban_kandidat: str
    riwayat_chat: List[Dict[str, Any]]
    cv_dummy: Optional[Dict[str, Any]] = None
    instruksi_tambahan: Optional[str] = None
    tts_aktif: bool = True


class PermintaanSimpanLogLab(BaseModel):
    sesi_id: Optional[str] = None
    target_role: str
    mode_simulasi: str = "video"
    instruksi_tambahan: Optional[str] = None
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
    riwayat_chat: List[Dict[str, Any]]
    telemetri_sesi: Optional[List[Dict[str, Any]]] = None


@router.post("/mulai")
async def mulai_lab_bina(data: PermintaanMulaiLab):
    """Memulai sesi sandbox pengujian Bina tanpa autentikasi dan tanpa memotong token."""
    waktu_awal = time.perf_counter()
    konten_cv = data.cv_dummy or {}
    teks_sapaan = bangun_sapaan_awal_bina(data.target_role, konten_cv)

    audio_url = ""
    if data.tts_aktif:
        try:
            audio_url = await sintesis_suara_bina_base64(teks_sapaan)
        except Exception as exc:
            print("[Bina Lab] TTS sapaan gagal:", exc)

    durasi_ms = round((time.perf_counter() - waktu_awal) * 1000)
    sesi_id = f"lab_{int(time.time() * 1000)}"

    return {
        "status": "sukses",
        "sesi_id": sesi_id,
        "pesan_awal": {
            "id": f"msg_{int(time.time() * 1000)}",
            "pengirim": "pewawancara",
            "nama": "Bina",
            "peran": "Head of Talent Acquisition (Lab)",
            "teks": teks_sapaan,
            "audio_url": audio_url,
            "waktu": "Baru saja",
        },
        "telemetri": {
            "fase": "Fase 1: Perkenalan & Motivasi",
            "giliran": 1,
            "is_relevan": True,
            "is_inquiry": False,
            "kategori_guardrail": "NORMAL",
            "durasi_ms": durasi_ms,
        },
    }


@router.post("/jawab")
async def jawab_lab_bina(data: PermintaanJawabLab):
    """Menguji respons teks Bina lengkap dengan telemetri internal dan opsi tuning prompt."""
    waktu_awal = time.perf_counter()

    kategori_fisik, respon_fisik = deteksi_anomali_input(
        data.jawaban_kandidat, data.target_role
    )
    if kategori_fisik in ["TOXIC", "URL_ARTICLE_COPAS"]:
        audio_bina = ""
        if data.tts_aktif:
            try:
                audio_bina = await sintesis_suara_bina_base64(respon_fisik)
            except Exception:
                pass
        durasi_ms = round((time.perf_counter() - waktu_awal) * 1000)
        return {
            "status": "sukses",
            "pesan_pewawancara": {
                "id": f"msg_{int(time.time() * 1000)}",
                "pengirim": "pewawancara",
                "nama": "Bina",
                "peran": "Head of Talent Acquisition (Lab)",
                "teks": respon_fisik,
                "audio_url": audio_bina,
                "waktu": "Baru saja",
            },
            "telemetri": {
                "fase": "Guardrail Interceptor",
                "giliran": len(data.riwayat_chat),
                "is_relevan": False,
                "is_inquiry": False,
                "kategori_guardrail": kategori_fisik,
                "durasi_ms": durasi_ms,
            },
        }

    pertanyaan_terakhir = "Ceritakan tentang diri, latar belakang, dan motivasi kerja Anda."
    for msg in reversed(data.riwayat_chat):
        if msg.get("pengirim") == "pewawancara":
            pertanyaan_terakhir = msg.get("teks", "")
            break

    is_relevan = evaluasi_biner_relevansi_kerja(
        jawaban=data.jawaban_kandidat,
        target_role=data.target_role,
        pertanyaan_terakhir=pertanyaan_terakhir,
    )
    is_inquiry = deteksi_pertanyaan_klarifikasi_kandidat(data.jawaban_kandidat)
    fase_info = tentukan_fase_wawancara(data.riwayat_chat)

    teks_balasan = hasilkan_respon_bina(
        target_role=data.target_role,
        jawaban_kandidat=data.jawaban_kandidat,
        riwayat_chat=data.riwayat_chat,
        cv_data=data.cv_dummy or {},
        is_oot=not is_relevan,
        instruksi_tambahan=data.instruksi_tambahan,
    )

    audio_bina = ""
    if data.tts_aktif:
        try:
            audio_bina = await sintesis_suara_bina_base64(teks_balasan)
        except Exception as exc:
            print("[Bina Lab] TTS balasan gagal:", exc)

    durasi_ms = round((time.perf_counter() - waktu_awal) * 1000)

    return {
        "status": "sukses",
        "pesan_pewawancara": {
            "id": f"msg_{int(time.time() * 1000)}",
            "pengirim": "pewawancara",
            "nama": "Bina",
            "peran": "Head of Talent Acquisition (Lab)",
            "teks": teks_balasan,
            "audio_url": audio_bina,
            "waktu": "Baru saja",
        },
        "telemetri": {
            "fase": fase_info.get("nama_fase", "Fase Dinamis"),
            "giliran": fase_info.get("giliran", 1),
            "is_relevan": is_relevan,
            "is_inquiry": is_inquiry,
            "kategori_guardrail": "NORMAL",
            "durasi_ms": durasi_ms,
        },
    }


@router.post("/suara/proses")
async def proses_suara_lab_bina(
    audio_file: UploadFile = File(...),
    sesi_id: str = Form(...),
    target_role: str = Form(...),
    live_transcript: str = Form(""),
    riwayat_chat_json: str = Form("[]"),
    cv_dummy_json: str = Form("{}"),
    instruksi_tambahan: str = Form(""),
    tts_aktif: str = Form("true"),
):
    """Memproses interaksi suara/video kandidat di Bina Lab tanpa menyentuh DB."""
    waktu_awal = time.perf_counter()
    pakai_tts = tts_aktif.strip().lower() != "false"

    try:
        riwayat_chat = json.loads(riwayat_chat_json)
    except Exception:
        riwayat_chat = []

    try:
        cv_dummy = json.loads(cv_dummy_json) if cv_dummy_json else {}
    except Exception:
        cv_dummy = {}

    # Prioritaskan Groq Whisper (jauh lebih akurat untuk campuran ID+EN daripada Web Speech browser)
    teks_transkripsi = ""
    audio_bytes = await audio_file.read()
    if audio_bytes and len(audio_bytes) >= 3500:
        try:
            fname = (
                audio_file.filename
                if audio_file.filename and "." in audio_file.filename
                else "rekaman.webm"
            )
            hasil_whisper = transkripsi_suara_groq(
                audio_bytes,
                filename=fname,
                context_prompt=f"Wawancara kerja Bahasa Indonesia untuk posisi {target_role}.",
            )
            halusinasi_hening = {
                "terima kasih.", "terima kasih", "terima kasih telah menonton.",
                "terima kasih sudah menonton.", "thank you.", "thanks for watching.",
            }
            if hasil_whisper.strip().lower() not in halusinasi_hening or len(audio_bytes) > 15000:
                teks_transkripsi = hasil_whisper
        except Exception as exc:
            print("[Bina Lab] Transkripsi Groq gagal:", exc)

    # Fallback ke live_transcript browser jika Whisper gagal/offline
    if not teks_transkripsi and live_transcript and live_transcript.strip() and not live_transcript.startswith("🎙️"):
        teks_transkripsi = live_transcript.strip()

    if not teks_transkripsi or not teks_transkripsi.strip() or "tidak tertangkap jelas" in teks_transkripsi:
        pertanyaan_terakhir = "Ceritakan tentang diri, latar belakang, dan motivasi kerja Anda."
        for msg in reversed(riwayat_chat):
            if msg.get("pengirim") == "pewawancara":
                pertanyaan_terakhir = msg.get("teks", "")
                break
        respon_bina = f"Maaf, suara Anda tadi belum tertangkap jelas. Boleh diulangi kembali? {pertanyaan_terakhir}"
        audio_bina = await sintesis_suara_bina_base64(respon_bina) if pakai_tts else ""
        durasi_ms = round((time.perf_counter() - waktu_awal) * 1000)
        return {
            "status": "sukses",
            "transkripsi_kandidat": "(Suara tidak tertangkap)",
            "pesan_pewawancara": {
                "id": f"msg_{int(time.time() * 1000)}",
                "pengirim": "pewawancara",
                "nama": "Bina",
                "peran": "Head of Talent Acquisition (Lab)",
                "teks": respon_bina,
                "audio_url": audio_bina,
                "waktu": "Baru saja",
            },
            "telemetri": {
                "fase": "Audio Retry",
                "giliran": len(riwayat_chat),
                "is_relevan": False,
                "is_inquiry": False,
                "kategori_guardrail": "EMPTY_AUDIO",
                "durasi_ms": durasi_ms,
            },
        }

    req_jawab = PermintaanJawabLab(
        sesi_id=sesi_id,
        target_role=target_role,
        jawaban_kandidat=teks_transkripsi,
        riwayat_chat=riwayat_chat,
        cv_dummy=cv_dummy,
        instruksi_tambahan=instruksi_tambahan,
        tts_aktif=pakai_tts,
    )
    hasil = await jawab_lab_bina(req_jawab)
    hasil["transkripsi_kandidat"] = teks_transkripsi
    return hasil


@router.post("/evaluasi/simpan")
async def simpan_log_evaluasi_lab(payload: PermintaanSimpanLogLab):
    """Menyimpan skor evaluasi 4 pilar dan transkrip uji ke folder lokal bina_test_logs."""
    FOLDER_LOG_TES.mkdir(parents=True, exist_ok=True)
    ringkasan_cv = ""
    skor_backend = evaluasi_skor_wawancara_4pilar(
        riwayat_chat=payload.riwayat_chat,
        target_role=payload.target_role,
        ringkasan_cv=ringkasan_cv,
    )

    cap_waktu = time.strftime("%Y%m%d_%H%M%S")
    nama_file = f"bina_test_{cap_waktu}_{int(time.time() * 1000) % 10000}.json"
    jalur_file = _validasi_path_log(nama_file)

    data_simpan = {
        "id": nama_file.replace(".json", ""),
        "nama_file": nama_file,
        "sesi_id": payload.sesi_id or f"lab_{int(time.time() * 1000)}",
        "tanggal": time.strftime("%Y-%m-%d %H:%M:%S"),
        "target_role": payload.target_role,
        "mode_simulasi": payload.mode_simulasi,
        "instruksi_tambahan": payload.instruksi_tambahan or "",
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
        "skor_4pilar_backend": skor_backend,
        "riwayat_pertanyaan": payload.riwayat_pertanyaan,
        "riwayat_chat": payload.riwayat_chat,
        "telemetri_sesi": payload.telemetri_sesi or [],
    }

    with open(jalur_file, "w", encoding="utf-8") as f:
        json.dump(data_simpan, f, ensure_ascii=False, indent=2)

    return {
        "status": "sukses",
        "nama_file": nama_file,
        "folder": str(FOLDER_LOG_TES),
        "data": data_simpan,
    }


@router.get("/logs")
async def daftar_log_lab():
    """Mengambil daftar seluruh file hasil uji Bina dari folder lokal."""
    FOLDER_LOG_TES.mkdir(parents=True, exist_ok=True)
    daftar: List[Dict[str, Any]] = []
    files = sorted(FOLDER_LOG_TES.glob("*.json"), key=lambda p: p.stat().st_mtime, reverse=True)
    for fp in files:
        try:
            with open(fp, "r", encoding="utf-8") as f:
                isi = json.load(f)
            daftar.append({
                "nama_file": fp.name,
                "id": isi.get("id", fp.stem),
                "tanggal": isi.get("tanggal", ""),
                "target_role": isi.get("target_role", "-"),
                "mode_simulasi": isi.get("mode_simulasi", "video"),
                "skor_keseluruhan": isi.get("skor_keseluruhan", 0),
                "jumlah_pesan": len(isi.get("riwayat_chat", [])),
                "instruksi_tambahan": isi.get("instruksi_tambahan", ""),
            })
        except Exception as exc:
            print(f"[Bina Lab] Gagal baca log {fp.name}:", exc)

    return {
        "status": "sukses",
        "folder": str(FOLDER_LOG_TES),
        "logs": daftar,
    }


@router.get("/logs/{nama_file}")
async def detail_log_lab(nama_file: str):
    """Membaca isi lengkap satu file log pengujian Bina dari folder lokal."""
    jalur = _validasi_path_log(nama_file)
    if not jalur.exists():
        raise HTTPException(status_code=404, detail="File log tidak ditemukan.")
    with open(jalur, "r", encoding="utf-8") as f:
        isi = json.load(f)
    return {"status": "sukses", "data": isi}


@router.delete("/logs/{nama_file}")
async def hapus_log_lab(nama_file: str):
    """Menghapus satu file log pengujian Bina dari folder lokal."""
    jalur = _validasi_path_log(nama_file)
    if not jalur.exists():
        raise HTTPException(status_code=404, detail="File log tidak ditemukan.")
    jalur.unlink()
    return {"status": "sukses", "nama_file": nama_file}


class PermintaanTambahGolden(BaseModel):
    target_role: str = "Umum"
    kategori: str = "umum"
    pertanyaan_bina: str = ""
    input_kandidat: str
    respon_salah_bina: str = ""
    respon_ideal_bina: str
    catatan: str = ""


@router.get("/golden")
async def daftar_golden_examples():
    """Mengambil seluruh pasangan koreksi (Golden Examples) dari folder lokal."""
    items = muat_semua_golden()
    return {"status": "sukses", "total": len(items), "items": items}


@router.post("/golden")
async def simpan_golden_example(data: PermintaanTambahGolden):
    """Menyimpan koreksi respon ideal Bina agar langsung dipelajari via Dynamic Few-Shot."""
    if not data.input_kandidat.strip() or not data.respon_ideal_bina.strip():
        raise HTTPException(status_code=400, detail="Input kandidat dan respon ideal Bina wajib diisi.")
    entri = tambah_golden_example(
        target_role=data.target_role,
        pertanyaan_bina=data.pertanyaan_bina,
        input_kandidat=data.input_kandidat,
        respon_salah_bina=data.respon_salah_bina,
        respon_ideal_bina=data.respon_ideal_bina,
        kategori=data.kategori,
        catatan=data.catatan,
    )
    return {"status": "sukses", "item": entri}


@router.delete("/golden/{example_id}")
async def hapus_golden(example_id: str):
    """Menghapus satu contoh pelatihan dari golden_examples.json."""
    if not hapus_golden_example(example_id):
        raise HTTPException(status_code=404, detail="Contoh pelatihan tidak ditemukan.")
    return {"status": "sukses", "id": example_id}


@router.get("/golden/export")
async def ekspor_golden_jsonl(format: str = "sft"):
    """Mengekspor seluruh Golden Examples menjadi dataset JSONL (sft / dpo) siap Unsloth/DSPy."""
    fmt = "dpo" if format.lower() == "dpo" else "sft"
    isi = ekspor_jsonl_dataset(fmt)
    return PlainTextResponse(
        content=isi,
        media_type="application/x-ndjson",
        headers={"Content-Disposition": f'attachment; filename="bina_dataset_{fmt}.jsonl"'},
    )



class PermintaanTambahLatihan(BaseModel):
    input_kandidat: str
    respon_benar: str
    respon_salah: Optional[str] = ""
    target_role: Optional[str] = ""
    pertanyaan_sebelumnya: Optional[str] = ""
    kategori_sinyal: Optional[str] = "UMUM"


@router.get("/latihan")
async def daftar_contoh_latihan():
    """Mengambil daftar seluruh golden examples (pelatihan Bina) dari folder lokal."""
    contoh = muat_semua_contoh()
    return {
        "status": "sukses",
        "total": len(contoh),
        "contoh": contoh,
    }


@router.post("/latihan")
async def simpan_contoh_latihan(payload: PermintaanTambahLatihan):
    """Menyimpan koreksi respon Bina ke golden_examples.json agar otomatis dipelajari."""
    if not payload.input_kandidat.strip() or not payload.respon_benar.strip():
        raise HTTPException(status_code=400, detail="Input kandidat dan respon benar wajib diisi.")
    entri = tambah_contoh_latihan(
        input_kandidat=payload.input_kandidat,
        respon_benar=payload.respon_benar,
        respon_salah=payload.respon_salah or "",
        target_role=payload.target_role or "",
        pertanyaan_sebelumnya=payload.pertanyaan_sebelumnya or "",
        kategori_sinyal=payload.kategori_sinyal or "UMUM",
    )
    return {"status": "sukses", "data": entri}


@router.delete("/latihan/{contoh_id}")
async def hapus_contoh_latihan_endpoint(contoh_id: str):
    """Menghapus satu contoh pelatihan berdasarkan ID."""
    berhasil = hapus_contoh_latihan(contoh_id)
    if not berhasil:
        raise HTTPException(status_code=404, detail="Contoh pelatihan tidak ditemukan.")
    return {"status": "sukses", "id": contoh_id}


@router.get("/latihan/ekspor")
async def ekspor_latihan_jsonl():
    """Mengekspor seluruh golden examples ke format JSONL siap DSPy / Unsloth."""
    jsonl_str = ekspor_dataset_jsonl()
    return {
        "status": "sukses",
        "format": "jsonl",
        "jsonl": jsonl_str,
    }
