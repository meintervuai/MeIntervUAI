# Router CV ATS Builder & Analyzer (routers/cv.py)
# Standar BE-01 (Rate Limit 10 req/menit untuk AI), BE-02 (Pydantic v2 & Anti SQLi),
# DB-04 (Bahasa Indonesia snake_case), DB-05 (ID terstruktur cvvvYYYYMMDDXXXX).
# Seluruh data disimpan dan dimuat langsung dari basis data Supabase (100% Anti Data Hardcoded).

import asyncio
import re
import time
from typing import Optional, Dict, Any, List, Literal
from fastapi import APIRouter, HTTPException, Request, Response, status
from pydantic import BaseModel, Field
from app.services.supabase_service import get_supabase_client, buat_id_terstruktur
from app.services.bina_service import verifikasi_keaslian_data_cv
from app.services.cv_ai_analyzer import perkaya_analisis_cv_dengan_ai
from app.services.pdf_service import (
    render_html_ke_pdf,
    ChromeTidakTersediaError,
    GagalRenderPdfError,
)

router = APIRouter(prefix="/api/cv", tags=["CV ATS"])

# Pelacak rate limit memori untuk endpoint analisis AI (BE-01: 10 request/menit per user)
riwayat_analisis_user: Dict[str, List[float]] = {}
riwayat_ekspor_pdf: Dict[str, List[float]] = {}

def cek_rate_limit_ekspor_pdf(kunci: str, limit_per_menit: int = 20):
    sekarang = time.time()
    daftar_waktu = [t for t in riwayat_ekspor_pdf.get(kunci, []) if sekarang - t < 60]
    if len(daftar_waktu) >= limit_per_menit:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Terlalu banyak permintaan unduh PDF. Silakan tunggu sebentar."
        )
    daftar_waktu.append(sekarang)
    riwayat_ekspor_pdf[kunci] = daftar_waktu

def cek_rate_limit_ai(pengguna_id: str, limit_per_menit: int = 10):
    sekarang = time.time()
    daftar_waktu = riwayat_analisis_user.get(pengguna_id, [])
    # Filter waktu dalam 60 detik terakhir
    daftar_waktu = [t for t in daftar_waktu if sekarang - t < 60]
    if len(daftar_waktu) >= limit_per_menit:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Batas laju tercapai (Maksimal 10 analisis per menit). Silakan coba sesaat lagi."
        )
    daftar_waktu.append(sekarang)
    riwayat_analisis_user[pengguna_id] = daftar_waktu

class PermintaanSimpanCV(BaseModel):
    pengguna_id: str
    judul_cv: Optional[str] = "CV ATS Utama"
    target_role: Optional[str] = ""
    konten_json: Dict[str, Any]

class PermintaanAnalisisCV(BaseModel):
    pengguna_id: str

class PermintaanEksporPdfCV(BaseModel):
    pengguna_id: Optional[str] = "anon"
    nama_file: Optional[str] = "CV"
    html_cv: str = Field(..., min_length=10, max_length=8_000_000)
    css_teks: str = Field(default="", max_length=2_000_000)
    ukuran_kertas: Literal["a4", "letter"] = "a4"
    margin_mm: float = Field(default=18.0, ge=0.0, le=35.0)
    is_modern_ats: bool = False

@router.post("/ekspor-pdf")
async def ekspor_pdf_cv(data: PermintaanEksporPdfCV, request: Request):
    """
    Merender HTML + CSS Pratinjau CV menjadi PDF vektor asli 1:1 menggunakan Headless Chrome.
    """
    kunci_limit = data.pengguna_id or (request.client.host if request.client else "anon")
    cek_rate_limit_ekspor_pdf(kunci_limit)

    nama_aman = re.sub(r"[^a-zA-Z0-9_-]", "_", (data.nama_file or "CV").strip()) or "CV"
    if not nama_aman.lower().startswith("cv_"):
        nama_aman = f"CV_{nama_aman}"

    try:
        pdf_bytes = await render_html_ke_pdf(
            html_cv=data.html_cv,
            css_teks=data.css_teks,
            ukuran_kertas=data.ukuran_kertas,
            margin_mm=data.margin_mm,
            is_modern_ats=data.is_modern_ats,
        )
        return Response(
            content=pdf_bytes,
            media_type="application/pdf",
            headers={
                "Content-Disposition": f'attachment; filename="{nama_aman}.pdf"',
                "Cache-Control": "no-store",
            },
        )
    except ChromeTidakTersediaError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=str(exc),
        )
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(exc),
        )
    except GagalRenderPdfError as exc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=str(exc),
        )

@router.get("/status/{pengguna_id}")
async def ambil_status_cv(pengguna_id: str):
    """
    Mengambil data CV ATS pengguna yang tersimpan di database beserta skor ATS & hasil auditnya.
    """
    sb = get_supabase_client()
    try:
        res = sb.table("cv_pengguna").select("*").eq("pengguna_id", pengguna_id).limit(1).execute()
        if res.data and len(res.data) > 0:
            cv = res.data[0]
            return {
                "status": "sukses",
                "cv_tersedia": True,
                "cv": cv
            }
        return {
            "status": "sukses",
            "cv_tersedia": False,
            "cv": None
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Gagal memuat data CV: {str(e)}")

@router.post("/simpan")
async def simpan_draf_cv(data: PermintaanSimpanCV):
    """
    Menyimpan atau memperbarui draf CV ATS pengguna ke tabel cv_pengguna (0 Token).
    """
    sb = get_supabase_client()
    try:
        # Periksa apakah pengguna sudah punya CV sebelumnya
        cek_cv = sb.table("cv_pengguna").select("cv_id").eq("pengguna_id", data.pengguna_id).limit(1).execute()
        
        # Hitung kelengkapan sederhana (profil, edukasi, pengalaman, proyek, keahlian)
        konten = data.konten_json or {}
        ada_profil = bool(konten.get("data_kontak", {}).get("nama_lengkap"))
        ada_edukasi = len(konten.get("riwayat_edukasi", [])) > 0
        ada_pengalaman = len(konten.get("pengalaman_kerja", [])) > 0
        ada_keahlian = len(konten.get("keahlian", [])) > 0
        lengkap_minimal = ada_profil and (ada_edukasi or ada_pengalaman or ada_keahlian)

        if cek_cv.data and len(cek_cv.data) > 0:
            cv_id = cek_cv.data[0]["cv_id"]
            sb.table("cv_pengguna").update({
                "judul_cv": data.judul_cv,
                "target_role": data.target_role,
                "konten_json": data.konten_json,
                "status_terverifikasi": lengkap_minimal,
            }).eq("cv_id", cv_id).execute()
        else:
            cv_id = buat_id_terstruktur("cvvv", "cv_pengguna", "cv_id")
            sb.table("cv_pengguna").insert({
                "cv_id": cv_id,
                "pengguna_id": data.pengguna_id,
                "judul_cv": data.judul_cv,
                "target_role": data.target_role,
                "skor_ats": 0,
                "konten_json": data.konten_json,
                "status_terverifikasi": lengkap_minimal,
            }).execute()

        return {
            "status": "sukses",
            "pesan": "Draf CV ATS berhasil disimpan ke database.",
            "cv_id": cv_id,
            "status_terverifikasi": lengkap_minimal
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Gagal menyimpan CV: {str(e)}")

@router.post("/analisis")
async def analisis_skor_ats(data: PermintaanAnalisisCV):
    """
    Menganalisis keterbacaan ATS & kata kunci industri CV pengguna.
    Memotong 10 Token, memperbarui skor ATS (0-100), dan mencatat mutasi token.
    """
    cek_rate_limit_ai(data.pengguna_id)
    sb = get_supabase_client()
    BIAYA_TOKEN_CV = 10

    try:
        # 1. Cek saldo token pengguna
        saldo_res = sb.table("saldo_token").select("saldo_id, jumlah_saldo, total_terpakai").eq("pengguna_id", data.pengguna_id).limit(1).execute()
        if not saldo_res.data or saldo_res.data[0]["jumlah_saldo"] < BIAYA_TOKEN_CV:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Saldo token tidak mencukupi untuk Analisis CV AI. Diperlukan {BIAYA_TOKEN_CV} token."
            )
        
        saldo_info = saldo_res.data[0]
        saldo_lama = saldo_info["jumlah_saldo"]
        saldo_baru = saldo_lama - BIAYA_TOKEN_CV
        total_terpakai_baru = saldo_info.get("total_terpakai", 0) + BIAYA_TOKEN_CV

        # 2. Ambil data CV pengguna
        cv_res = sb.table("cv_pengguna").select("*").eq("pengguna_id", data.pengguna_id).limit(1).execute()
        if not cv_res.data or len(cv_res.data) == 0:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Belum ada data CV yang tersimpan. Silakan isi draf CV Anda terlebih dahulu."
            )
        
        cv_item = cv_res.data[0]
        konten = cv_item.get("konten_json", {}) or {}
        role_target = cv_item.get("target_role") or "Umum"

        # 3. Evaluasi Kualitas Dual-Dimensi (Metode Jev Decision Primitives & Standar Praktisi HR)
        data_kontak = konten.get("data_kontak", {})
        ringkasan = konten.get("ringkasan_eksekutif", "")
        edukasi = konten.get("riwayat_edukasi", [])
        pengalaman = konten.get("pengalaman_kerja", [])
        proyek = konten.get("proyek_portofolio", [])
        keahlian = konten.get("keahlian", [])

        # Kumpulkan deskripsi pengalaman
        daftar_deskripsi = [p.get("deskripsi", "") for p in pengalaman] + [p.get("deskripsi", "") for p in proyek]
        teks_pengalaman = " ".join(daftar_deskripsi)

        # Normalisasi nama keahlian: item CV bisa berbentuk dict
        # {"nama_keahlian": "..."} atau string polos. Tanpa normalisasi ini,
        # nama keahlian tampil sebagai dict mentah di hasil analisis.
        daftar_nama_keahlian = []
        for k in keahlian:
            if isinstance(k, dict):
                nama_k = str(k.get("nama_keahlian", "")).strip()
            else:
                nama_k = str(k).strip()
            if nama_k:
                daftar_nama_keahlian.append(nama_k)

        # Teks utuh CV untuk pencocokan kata kunci yang nyata (bukan pool tetap)
        teks_cv_penuh = " ".join([
            ringkasan,
            teks_pengalaman,
            " ".join(daftar_nama_keahlian),
            " ".join(str(p.get("tech_stack", "")) for p in proyek if isinstance(p, dict)),
            " ".join(str(p.get("posisi", "")) for p in pengalaman if isinstance(p, dict)),
        ]).lower()
        
        import re
        daftar_deskripsi_valid = [d.strip() for d in daftar_deskripsi if d and d.strip()]
        total_poin = max(len(daftar_deskripsi_valid), 1)
        poin_dengan_angka = sum(1 for d in daftar_deskripsi_valid if re.search(r'\d+%|\b\d+\b', d))
        edukasi = konten.get("riwayat_edukasi", []) or []
        edukasi_valid = [
            e for e in edukasi
            if isinstance(e, dict) and (str(e.get("institusi", "")).strip() or str(e.get("jurusan", "")).strip())
        ]
        pengalaman_valid = [
            p for p in pengalaman
            if isinstance(p, dict) and (str(p.get("posisi", "")).strip() or str(p.get("perusahaan", "")).strip() or str(p.get("deskripsi", "")).strip())
        ]
        proyek_valid = [
            p for p in proyek
            if isinstance(p, dict) and (str(p.get("nama_proyek", "") or p.get("nama", "")).strip() or str(p.get("deskripsi", "")).strip())
        ]

        # Cek apakah CV masih kosong substansi (hanya Nama/Email tanpa isi CV nyata)
        cv_tanpa_substansi = (
            len(ringkasan.strip()) < 20
            and len(edukasi_valid) == 0
            and len(pengalaman_valid) == 0
            and len(proyek_valid) == 0
            and len(daftar_nama_keahlian) == 0
        )

        # Primitive 1: Skimmability 6-9 Detik (0% jika CV hanya nama/email tanpa substansi)
        if cv_tanpa_substansi:
            skor_skimmability = 0
        else:
            skor_skimmability = 0
            if data_kontak.get("nama_lengkap") and (data_kontak.get("email") or data_kontak.get("telepon")):
                skor_skimmability += 5
            if data_kontak.get("telepon") and data_kontak.get("domisili"):
                skor_skimmability += 10
            elif data_kontak.get("telepon") or data_kontak.get("domisili"):
                skor_skimmability += 5
            if len(ringkasan.strip()) >= 50:
                skor_skimmability += 20
            elif len(ringkasan.strip()) >= 20:
                skor_skimmability += 10
            if len(edukasi_valid) > 0:
                skor_skimmability += 15
            if len(pengalaman_valid) > 0:
                skor_skimmability += 30
            if len(proyek_valid) > 0:
                skor_skimmability += 10
            if len(daftar_nama_keahlian) >= 3:
                skor_skimmability += 10
            elif len(daftar_nama_keahlian) > 0:
                skor_skimmability += 5
            skor_skimmability = min(skor_skimmability, 96)

        # Primitive 2: Formula Dampak Kuantitatif CAR/XYZ (Zero-Based, 0 jika belum ada pengalaman/proyek)
        action_verbs_list = [
            "mengembangkan", "merancang", "meningkatkan", "membangun", "mengoptimalkan",
            "memimpin", "mengelola", "menyelesaikan", "meluncurkan", "mengurangi",
            "developed", "built", "increased", "designed", "optimized", "spearheaded",
            "reduced", "led", "implemented", "launched", "managed", "engineered",
        ]
        teks_proyek = " ".join(str(p.get("deskripsi", "")) for p in proyek_valid)
        teks_aksi_gabung = f"{teks_pengalaman} {teks_proyek}".strip()
        ada_action_verb = any(v in teks_aksi_gabung.lower() for v in action_verbs_list)

        if cv_tanpa_substansi or (len(daftar_deskripsi_valid) == 0 and len(teks_proyek.strip()) < 20):
            skor_formula_xyz = 0
        else:
            skor_formula_xyz = 20 if len(teks_aksi_gabung) >= 30 else 10
            if ada_action_verb:
                skor_formula_xyz += 30
            if poin_dengan_angka > 0:
                rasio = poin_dengan_angka / total_poin
                skor_formula_xyz += int(rasio * 45)
            skor_formula_xyz = min(skor_formula_xyz, 95)

        # Primitive 3: Anti-Slop / Keaslian Bahasa (0 jika CV belum memiliki narasi teks)
        kata_slop = [
            "hardworking", "passionate", "synergized", "go-getter", "out of the box",
            "pekerja keras", "bertanggung jawab atas", "detail-oriented", "team player",
        ]
        teks_narasi = f"{ringkasan} {teks_aksi_gabung}".strip()
        slop_terdeteksi = [sl for sl in kata_slop if sl in teks_narasi.lower()]
        if cv_tanpa_substansi or len(teks_narasi) < 30:
            skor_anti_slop = 0
        else:
            skor_anti_slop = max(95 - (len(slop_terdeteksi) * 20), 20)

        # Primitive 4: Relevansi Role Impian (Zero-Based, tanpa bonus gratis saat isi kosong)
        keywords_pool_by_role = {
            "fullstack": (["React", "TypeScript", "Node", "REST API", "PostgreSQL"], ["Docker", "CI/CD", "Unit Testing"]),
            "accounting": (["Financial Reporting", "Tax Compliance", "Budgeting", "SAP"], ["IFRS", "Cost Reduction", "Cash Flow Forecasting"]),
            "keuangan": (["Financial Reporting", "Tax Compliance", "Budgeting", "SAP"], ["IFRS", "Cost Reduction", "Cash Flow Forecasting"]),
            "frontend": (["React", "TypeScript", "Tailwind", "REST API"], ["Performance Optimization", "State Management", "Unit Testing"]),
            "backend": (["Python", "FastAPI", "PostgreSQL", "Docker"], ["Microservices", "Redis", "CI/CD"]),
            "data": (["Python", "SQL", "Dashboard", "ETL"], ["Machine Learning", "BigQuery", "A/B Testing"]),
            "product": (["Roadmap", "KPI", "User Research", "PRD"], ["A/B Testing", "Funnel", "Agile"]),
            "ui": (["Figma", "Wireframe", "Prototype", "Design System"], ["Usability Testing", "Accessibility", "User Flow"]),
            "umum": (["Komunikasi", "Manajemen Proyek", "Analisis"], ["Efisiensi", "Kolaborasi", "Strategi"]),
        }
        target_asli = str(cv_item.get("target_role") or "").strip()
        target_lower = role_target.lower()
        role_key = next((k for k in keywords_pool_by_role if k in target_lower), "umum")
        pool_awal, pool_tambahan = keywords_pool_by_role[role_key]
        semua_kata_kunci = pool_awal + pool_tambahan
        kw_terdeteksi = [kw for kw in semua_kata_kunci if kw.lower() in teks_cv_penuh]
        kw_hilang = [kw for kw in semua_kata_kunci if kw.lower() not in teks_cv_penuh]
        rasio_kw = len(kw_terdeteksi) / max(len(semua_kata_kunci), 1)

        if cv_tanpa_substansi:
            skor_relevansi = 0
        else:
            skor_relevansi = int(rasio_kw * 60)
            if len(target_asli) >= 3 and (len(kw_terdeteksi) > 0 or len(pengalaman_valid) > 0 or len(proyek_valid) > 0):
                skor_relevansi += 10
            if len(pengalaman_valid) > 0 or len(proyek_valid) > 0:
                skor_relevansi += 20
            if len(daftar_nama_keahlian) >= 3:
                skor_relevansi += 10
            skor_relevansi = min(skor_relevansi, 100)

        # Primitive 5: Kesiapan Validasi Wawancara (Zero-Based)
        if cv_tanpa_substansi:
            skor_interview = 0
        else:
            skor_interview = 0
            if len(daftar_deskripsi_valid) > 0:
                skor_interview += 30
            if len(proyek_valid) > 0:
                skor_interview += 25
            if poin_dengan_angka > 0:
                skor_interview += 25
            if len(daftar_nama_keahlian) >= 3:
                skor_interview += 15
            elif len(daftar_nama_keahlian) > 0:
                skor_interview += 5
            skor_interview = min(skor_interview, 95)

        # Hitung Skor Dual Dimensi Realistis (0/100 penuh jika CV belum berisi substansi)
        skor_ats_hitung = 0 if cv_tanpa_substansi else int((skor_skimmability * 0.5) + (skor_relevansi * 0.5))
        skor_human_hitung = 0 if cv_tanpa_substansi else int((skor_formula_xyz * 0.35) + (skor_anti_slop * 0.25) + (skor_interview * 0.25) + (skor_skimmability * 0.15))

        poin_positif = []
        poin_perbaikan = []

        if skor_skimmability >= 80:
            poin_positif.append("Struktur tajuk & kontak sangat cepat dibaca dalam 6-9 detik skimming rekruter.")
        else:
            poin_perbaikan.append("Lengkapi ringkasan profil di bagian atas agar rekruter langsung menangkap target karir Anda.")

        if poin_dengan_angka > 0:
            poin_positif.append(f"{poin_dengan_angka} dari {total_poin} poin pengalaman memiliki bukti metrik angka/persentase konkret.")
        else:
            poin_perbaikan.append("Tambahkan metrik kuantitatif (angka, %, nominal, waktu) di bagian pengalaman kerja.")

        if ada_action_verb:
            poin_positif.append("Poin pengalaman kerja menggunakan kata kerja aktif yang kuat (Action Verbs).")
        else:
            poin_perbaikan.append("Perbanyak penggunaan kata kerja aktif (Action Verbs) untuk menonjolkan peran proaktif.")

        if len(proyek) > 0:
            poin_positif.append("Portofolio projek memperkuat keahlian Anda untuk bahan pembuktian di sesi wawancara.")
        else:
            poin_perbaikan.append("Lengkapi deskripsi projek atau portofolio untuk menghindari resiko dicecar saat wawancara.")

        # Verifikasi keaslian seluruh data CV (kampus, perusahaan, IPK,
        # garis waktu, kontak): temuan kuat masuk sebagai perbaikan wajib
        verifikasi_keaslian = verifikasi_keaslian_data_cv(konten)
        for t in verifikasi_keaslian["temuan"]:
            if t["tingkat"] == "kuat":
                poin_perbaikan.append(f"Keaslian data: {t['pesan']}")
        if verifikasi_keaslian["status_keaslian"] == "Konsisten":
            poin_positif.append("Seluruh data CV Anda lolos pemeriksaan konsistensi dan keaslian dasar Bina.")

        # Before vs After diambil dari kalimat NYATA kandidat; angka hasil
        # tidak pernah dikarang. Jika kalimat asli belum memiliki metrik,
        # bagian hasil ditandai sebagai tempat yang wajib diisi kandidat
        # dengan angka nyatanya sendiri.
        deskripsi_pertama = next((d.strip() for d in daftar_deskripsi if d and d.strip()), "")
        if deskripsi_pertama:
            kalimat_asli = deskripsi_pertama.split(". ")[0].strip()
            if not kalimat_asli.endswith("."):
                kalimat_asli += "."
            if re.search(r'\d+%|\b\d+\b', kalimat_asli):
                kalimat_sesudah = kalimat_asli
            else:
                kalimat_sesudah = kalimat_asli.rstrip(".") + " [tambahkan hasil terukur Anda di sini: persentase, nominal, atau durasi nyata dari pekerjaan ini]."
        else:
            kalimat_asli = "(Belum ada deskripsi pengalaman kerja yang dapat ditulis ulang.)"
            kalimat_sesudah = "(Isi deskripsi pengalaman kerja terlebih dahulu, lalu gunakan pola: kata kerja aktif + tugas utama + hasil terukur.)"
        ai_rewrite = {
            "sebelum": kalimat_asli,
            "sesudah": kalimat_sesudah
        }

        # Prediksi Pertanyaan Jebakan Wawancara Berdasarkan Kelemahan CV
        keahlian_utama = daftar_nama_keahlian[0] if daftar_nama_keahlian else role_target
        pertanyaan_jebakan = f"Di CV Anda menyebut menguasai {keahlian_utama}. Bisakah jelaskan satu studi kasus tersulit saat implementasi alat tersebut dan bagaimana Anda mengatasinya?"

        rekomendasi = {
            "target_role": role_target,
            "skor": skor_ats_hitung,
            "skor_human": skor_human_hitung,
            "level": "Sangat Siap" if skor_human_hitung >= 80 else "Perlu Revisi" if skor_human_hitung >= 60 else "Kritis",
            "ringkasan_status": "CV Anda lolos standar parsing mesin, namun membutuhkan penyesuaian metrik kuantitatif dan kata kunci industri." if skor_human_hitung < 85 else "CV Anda siap bersaing dan memiliki daya pikat tinggi bagi perekrut manusia.",
            "kriteria_jev": {
                "skimmability": {
                    "skor": skor_skimmability,
                    "keterangan": f"Nama dan kontak {'lengkap' if data_kontak.get('nama_lengkap') and (data_kontak.get('email') or data_kontak.get('telepon')) else 'belum lengkap'}, ringkasan profil {'sudah terisi' if len(ringkasan.strip()) >= 30 else 'belum terisi memadai'}, dan {'sudah ada' if len(pengalaman) > 0 else 'belum ada'} riwayat pengalaman kerja di bagian utama CV."
                },
                "formula_xyz": {
                    "skor": skor_formula_xyz,
                    "keterangan": f"{poin_dengan_angka} dari {total_poin} poin pengalaman kerja sudah memiliki metrik %, Rp, atau durasi waktu."
                },
                "anti_slop": {
                    "skor": skor_anti_slop,
                    "keterangan": f"Terdeteksi {len(slop_terdeteksi)} kata klise generik: {', '.join(slop_terdeteksi) if slop_terdeteksi else 'Tidak ada kata klise berlebihan'}."
                },
                "relevansi_role": {
                    "skor": skor_relevansi,
                    "keterangan": f"{len(kw_terdeteksi)} dari {len(semua_kata_kunci)} kata kunci industri untuk posisi '{role_target}' benar-benar ditemukan di CV Anda."
                },
                "validasi_interview": {
                    "skor": skor_interview,
                    "keterangan": f"Klaim keahlian '{keahlian_utama}' berpotensi menjadi target pertanyaan uji studi kasus pewawancara."
                },
            },
            "analisis_kata_kunci": {
                "terdeteksi": kw_terdeteksi,
                "hilang": kw_hilang
            },
            "audit_persona": {
                "vina_muliana": {
                    "status": "Lulus Standar" if skor_formula_xyz >= 75 else "Perlu Revisi",
                    "catatan": "Terapkan formula CAR (Context-Action-Result) dan formula La-Pis-An pada ringkasan profil.",
                    "ai_rewrite": ai_rewrite
                },
                "eza_hazami": {
                    "status": "Lulus Standar" if skor_skimmability >= 75 else "Perlu Revisi",
                    "kontak_lengkap": bool(data_kontak.get("nama_lengkap") and data_kontak.get("email")),
                    "portofolio_aktif": bool(data_kontak.get("linkedin") or data_kontak.get("github") or data_kontak.get("portofolio") or len(proyek) > 0),
                    "catatan": "Pastikan pencapaian utama ada di 2 baris teratas & pastikan tautan portofolio tidak terkunci publik."
                },
                "yova_ridha": {
                    "keahlian_diuji": keahlian_utama,
                    "catatan": f"Anda mencantumkan keahlian '{keahlian_utama}'. Siap diuji studi kasus mendalam tentang ini saat interview?",
                    "pertanyaan_jebakan": pertanyaan_jebakan
                },
                "apri_rokhyadi": {
                    "status": "Optimal" if len(proyek) > 0 and poin_dengan_angka > 0 else "Perlu Penguatan",
                    "catatan": "Fokus pada substansi kontribusi nyata dan skala dampak proyek dibanding template estetik visual semata."
                }
            },
            "poin_positif": poin_positif,
            "poin_perbaikan": poin_perbaikan,
            "pertanyaan_jebakan": pertanyaan_jebakan,
            "verifikasi_keaslian": verifikasi_keaslian
        }

        poin_positif_en = []
        poin_perbaikan_en = []
        if skor_skimmability >= 80:
            poin_positif_en.append("Header and contact structure are fast to scan within a 6-9 second recruiter skim.")
        else:
            poin_perbaikan_en.append("Complete your top executive summary so recruiters immediately grasp your career target.")

        if poin_dengan_angka > 0:
            poin_positif_en.append(f"{poin_dengan_angka} of {total_poin} experience bullets contain concrete numbers or percentage metrics.")
        else:
            poin_perbaikan_en.append("Add quantitative metrics (numbers, %, revenue, duration) to your work experience bullets.")

        if ada_action_verb:
            poin_positif_en.append("Experience bullets open with strong action verbs that highlight ownership.")
        else:
            poin_perbaikan_en.append("Use more strong action verbs to highlight your proactive individual role.")

        if len(proyek) > 0:
            poin_positif_en.append("Portfolio projects reinforce your skills as concrete proof during interviews.")
        else:
            poin_perbaikan_en.append("Add project or portfolio descriptions to strengthen evidence during technical interviews.")

        if verifikasi_keaslian["status_keaslian"] == "Konsisten":
            poin_positif_en.append("All CV entries passed Bina's baseline consistency and authenticity check.")
        for t in verifikasi_keaslian["temuan"]:
            if t["tingkat"] == "kuat":
                poin_perbaikan_en.append(f"Data authenticity: {t['pesan']}")

        if deskripsi_pertama:
            kalimat_sesudah_en = (
                kalimat_asli
                if re.search(r'\d+%|\b\d+\b', kalimat_asli)
                else kalimat_asli.rstrip(".") + " [add your measurable outcome here: percentage, amount, or real duration from this work]."
            )
            kalimat_asli_en = kalimat_asli
        else:
            kalimat_asli_en = "(No work experience description available to rewrite yet.)"
            kalimat_sesudah_en = "(Fill in your work experience description first, then follow: Action Verb + Core Task + Measurable Result.)"

        pertanyaan_jebakan_en = (
            f"Your CV lists {keahlian_utama} as a core skill. Could you walk me through the hardest real-world case where you applied it and how you resolved it?"
        )

        versi_en = {
            "level": "Interview Ready" if skor_human_hitung >= 80 else "Needs Revision" if skor_human_hitung >= 60 else "Critical",
            "ringkasan_status": (
                "Your CV passes ATS machine parsing, but still needs stronger quantitative metrics and role-specific keywords."
                if skor_human_hitung < 85
                else "Your CV is competitive and immediately compelling to human recruiters."
            ),
            "kriteria_jev": {
                "skimmability": {
                    "skor": skor_skimmability,
                    "keterangan": f"Name and contact are {'complete' if data_kontak.get('nama_lengkap') and (data_kontak.get('email') or data_kontak.get('telepon')) else 'incomplete'}, summary is {'filled adequately' if len(ringkasan.strip()) >= 30 else 'too brief or empty'}, and work experience is {'present' if len(pengalaman) > 0 else 'missing'} in the main section."
                },
                "formula_xyz": {
                    "skor": skor_formula_xyz,
                    "keterangan": f"{poin_dengan_angka} of {total_poin} work experience bullets include measurable %, currency, or duration metrics."
                },
                "anti_slop": {
                    "skor": skor_anti_slop,
                    "keterangan": f"Detected {len(slop_terdeteksi)} generic buzzwords: {', '.join(slop_terdeteksi) if slop_terdeteksi else 'No excessive cliches found'}."
                },
                "relevansi_role": {
                    "skor": skor_relevansi,
                    "keterangan": f"{len(kw_terdeteksi)} of {len(semua_kata_kunci)} industry keywords for '{role_target}' were found in your CV."
                },
                "validasi_interview": {
                    "skor": skor_interview,
                    "keterangan": f"Your claimed skill '{keahlian_utama}' is likely to be probed with a deep case study during interviews."
                },
            },
            "audit_persona": {
                "vina_muliana": {
                    "status": "Passed Standard" if skor_formula_xyz >= 75 else "Needs Revision",
                    "catatan": "Apply the CAR (Context-Action-Result) structure and measurable outcomes in your profile summary.",
                    "ai_rewrite": {
                        "sebelum": kalimat_asli_en,
                        "sesudah": kalimat_sesudah_en
                    }
                },
                "eza_hazami": {
                    "status": "Passed Standard" if skor_skimmability >= 75 else "Needs Revision",
                    "kontak_lengkap": bool(data_kontak.get("nama_lengkap") and data_kontak.get("email")),
                    "portofolio_aktif": bool(data_kontak.get("linkedin") or data_kontak.get("github") or data_kontak.get("portofolio") or len(proyek) > 0),
                    "catatan": "Place key achievements in the top 2 lines and ensure portfolio links are publicly accessible."
                },
                "yova_ridha": {
                    "keahlian_diuji": keahlian_utama,
                    "catatan": f"You listed '{keahlian_utama}'. Be ready for a deep-dive case study on this skill during your interview.",
                    "pertanyaan_jebakan": pertanyaan_jebakan_en
                },
                "apri_rokhyadi": {
                    "status": "Optimal" if len(proyek) > 0 and poin_dengan_angka > 0 else "Needs Strengthening",
                    "catatan": "Focus on concrete contribution substance and project impact scale over decorative templates."
                }
            },
            "poin_positif": poin_positif_en,
            "poin_perbaikan": poin_perbaikan_en,
            "pertanyaan_jebakan": pertanyaan_jebakan_en,
        }

        rekomendasi["dwibahasa"] = {
            "id": {
                "level": rekomendasi["level"],
                "ringkasan_status": rekomendasi["ringkasan_status"],
                "kriteria_jev": rekomendasi["kriteria_jev"],
                "audit_persona": rekomendasi["audit_persona"],
                "poin_positif": rekomendasi["poin_positif"],
                "poin_perbaikan": rekomendasi["poin_perbaikan"],
                "pertanyaan_jebakan": rekomendasi["pertanyaan_jebakan"],
            },
            "en": versi_en,
        }

        # 3b. Perkaya dengan Analisis AI Semantik Hybrid (hanya bila CV memiliki substansi nyata)
        if not cv_tanpa_substansi:
            try:
                hasil_ai_cv = await asyncio.to_thread(
                    perkaya_analisis_cv_dengan_ai,
                    konten,
                    role_target,
                    skor_ats_hitung,
                    skor_human_hitung,
                    verifikasi_keaslian,
                )
                if hasil_ai_cv:
                    if hasil_ai_cv.get("kata_kunci_terdeteksi") or hasil_ai_cv.get("kata_kunci_hilang"):
                        rekomendasi["analisis_kata_kunci"] = {
                            "terdeteksi": hasil_ai_cv["kata_kunci_terdeteksi"] or kw_terdeteksi,
                            "hilang": hasil_ai_cv["kata_kunci_hilang"] or kw_hilang,
                        }
                    for kode_lang in ("id", "en"):
                        blok_ai = hasil_ai_cv.get(kode_lang) or {}
                        target_blok = rekomendasi["dwibahasa"][kode_lang]
                        if blok_ai.get("ringkasan_status"):
                            target_blok["ringkasan_status"] = blok_ai["ringkasan_status"]
                        if blok_ai.get("poin_positif"):
                            target_blok["poin_positif"] = blok_ai["poin_positif"]
                        if blok_ai.get("poin_perbaikan"):
                            target_blok["poin_perbaikan"] = blok_ai["poin_perbaikan"]
                        if blok_ai.get("pertanyaan_jebakan"):
                            target_blok["pertanyaan_jebakan"] = blok_ai["pertanyaan_jebakan"]
                        rw_ai = blok_ai.get("ai_rewrite") or {}
                        if rw_ai.get("sebelum") and rw_ai.get("sesudah"):
                            target_blok["audit_persona"]["vina_muliana"]["ai_rewrite"] = rw_ai
                        ch_ai = blok_ai.get("catatan_hr") or {}
                        if ch_ai.get("car_impact"):
                            target_blok["audit_persona"]["vina_muliana"]["catatan"] = ch_ai["car_impact"]
                        if ch_ai.get("skimmability"):
                            target_blok["audit_persona"]["eza_hazami"]["catatan"] = ch_ai["skimmability"]
                        if ch_ai.get("validasi_teknis"):
                            target_blok["audit_persona"]["yova_ridha"]["catatan"] = ch_ai["validasi_teknis"]
                            if blok_ai.get("pertanyaan_jebakan"):
                                target_blok["audit_persona"]["yova_ridha"]["pertanyaan_jebakan"] = blok_ai["pertanyaan_jebakan"]
                        if ch_ai.get("relevansi_karier"):
                            target_blok["audit_persona"]["apri_rokhyadi"]["catatan"] = ch_ai["relevansi_karier"]

                    # Sinkronkan field top-level ke versi ID terbaru hasil AI Hybrid
                    id_final = rekomendasi["dwibahasa"]["id"]
                    rekomendasi["ringkasan_status"] = id_final["ringkasan_status"]
                    rekomendasi["poin_positif"] = id_final["poin_positif"]
                    rekomendasi["poin_perbaikan"] = id_final["poin_perbaikan"]
                    rekomendasi["pertanyaan_jebakan"] = id_final["pertanyaan_jebakan"]
                    rekomendasi["audit_persona"] = id_final["audit_persona"]
                    rekomendasi["sumber_analisis"] = "ai_hybrid"
            except Exception as e_ai_cv:
                print("[CV AI Hybrid fallback ke deterministik]:", e_ai_cv)

        # 4. Potong Saldo Token
        sb.table("saldo_token").update({
            "jumlah_saldo": saldo_baru,
            "total_terpakai": total_terpakai_baru,
        }).eq("pengguna_id", data.pengguna_id).execute()

        # 5. Catat ke Transaksi Token (Buku Besar)
        transaksi_id = buat_id_terstruktur("tran", "transaksi_token", "transaksi_id")
        sb.table("transaksi_token").insert({
            "transaksi_id": transaksi_id,
            "pengguna_id": data.pengguna_id,
            "jenis_transaksi": "pemakaian_cv",
            "jumlah_token": -BIAYA_TOKEN_CV,
            "saldo_sebelum": saldo_lama,
            "saldo_sesudah": saldo_baru,
            "keterangan": f"Analisis Skor CV ATS AI untuk target {role_target}",
        }).execute()

        # 6. Perbarui data CV di database
        sb.table("cv_pengguna").update({
            "skor_ats": skor_ats_hitung,
            "status_terverifikasi": True,
            "rekomendasi_ai": rekomendasi,
        }).eq("cv_id", cv_item["cv_id"]).execute()

        return {
            "status": "sukses",
            "pesan": "Analisis Skor CV ATS berhasil dilakukan.",
            "skor_ats": skor_ats_hitung,
            "saldo_token": saldo_baru,
            "rekomendasi_ai": rekomendasi,
            "status_terverifikasi": True
        }
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Gagal melakukan analisis CV: {str(e)}")
