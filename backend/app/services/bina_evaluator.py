# Evaluator Wawancara AI Hybrid + Guardrail Ketat (bina_evaluator.py)
# Menggabungkan penilaian semantik AI (JSON terstruktur) dengan aturan
# deterministik keras agar skor Mode Teks, Suara, dan Video adil, akurat,
# anti-inflasi, dan selalu 0 bila kandidat belum menjawab atau ngasal total.

import json
import os
import re
from typing import Any, Dict, List, Optional, Tuple
import httpx

from app.services.bina_guardrail import (
    apakah_pesan_meta_audio_bina,
    deteksi_jawaban_ngasal,
    hitung_eskalasi_ngasal,
    normalisasi_mode_respon,
)
from app.services.bina_llm_client import (
    panggil_cohere_chat,
    panggil_gemini_chat,
    panggil_groq_chat,
)
from app.services.bina_scoring import (
    _penalti_keseriusan_telemetri,
    _skor_dimensi_mode,
    evaluasi_skor_wawancara_4pilar,
)
from app.services.job_detail_service import format_dossier_lowongan_untuk_bina

PLACEHOLDER_AUDIO_PATTERNS = (
    "(suara kandidat terekam)",
    "(suara tidak tertangkap jelas)",
    "(suara tidak tertangkap)",
    "(audio not captured)",
    "menganalisis audio ucapan anda",
    "suara belum tertangkap",
)


def apakah_jawaban_placeholder(teks: str) -> bool:
    low = (teks or "").strip().lower()
    if not low:
        return True
    return any(p in low for p in PLACEHOLDER_AUDIO_PATTERNS)


def ekstrak_pasangan_tanya_jawab(
    riwayat_chat: List[Dict[str, Any]],
    bahasa: str = "id",
) -> List[Dict[str, Any]]:
    pasangan: List[Dict[str, Any]] = []
    pertanyaan_terakhir = ""
    default_q = (
        "Tell me about yourself and your relevant professional experience."
        if bahasa == "en"
        else "Ceritakan tentang diri dan pengalaman profesional Anda yang relevan."
    )
    for i, pesan in enumerate(riwayat_chat or []):
        pengirim = pesan.get("pengirim")
        teks = (pesan.get("teks") or "").strip()
        if not teks:
            continue
        if pengirim == "pewawancara":
            if not apakah_pesan_meta_audio_bina(teks):
                pertanyaan_terakhir = teks
        elif pengirim in ("kandidat", "user"):
            if apakah_jawaban_placeholder(teks):
                continue
            setelah = riwayat_chat[i + 1] if i + 1 < len(riwayat_chat) else None
            respon_bina = (
                (setelah.get("teks") or "").strip()
                if setelah and setelah.get("pengirim") == "pewawancara"
                else ""
            )
            pasangan.append({
                "pertanyaan": pertanyaan_terakhir or default_q,
                "jawaban": teks,
                "respon_bina": respon_bina,
            })
            pertanyaan_terakhir = ""
    return pasangan


def _bangun_prompt_evaluator(
    pasangan: List[Dict[str, Any]],
    target_role: str,
    mode_norm: str,
    bahasa: str,
    telemetri: Optional[Dict[str, Any]],
    ringkasan_cv: str = "",
    konteks_lowongan: Optional[Dict[str, Any]] = None,
) -> str:
    lang_label = "English" if bahasa == "en" else "Bahasa Indonesia"
    daftar_qa = []
    for idx, item in enumerate(pasangan, start=1):
        daftar_qa.append(
            f"Q{idx}: {item['pertanyaan']}\n"
            f"A{idx}: {item['jawaban']}\n"
            f"Bina follow-up: {item['respon_bina'][:220]}"
        )
    blok_qa = "\n\n".join(daftar_qa)
    info_telemetri = json.dumps(telemetri, ensure_ascii=False) if (mode_norm == "video" and telemetri) else "none"
    blok_cv = ringkasan_cv.strip() if ringkasan_cv and ringkasan_cv.strip() else "(CV summary not provided)"
    blok_lowongan = format_dossier_lowongan_untuk_bina(konteks_lowongan)
    seksi_lowongan = f"\n{blok_lowongan}\n" if blok_lowongan else ""
    placeholder_metrik = "[insert your real metric here]" if bahasa == "en" else "[isi angka metrik nyata Anda di sini]"

    return (
        f"Anda adalah Bina, Head of Talent Acquisition MeIntervUAI (DILARANG menyebut nama tokoh/praktisi HR luar).\n"
        f"Nilai sesi wawancara kerja nyata berikut secara OBJEKTIF, KETAT, dan ADIL untuk posisi: {target_role}.\n"
        f"Mode sesi: {mode_norm}. Bahasa output WAJIB: {lang_label}. Dilarang memakai karakter em-dash.\n"
        f"Telemetri kamera (jika mode video): {info_telemetri}\n\n"
        f"DOSSIER CV KANDIDAT (SUMBER FAKTA NYATA):\n{blok_cv}\n"
        f"{seksi_lowongan}\n"
        f"ATURAN PENILAIAN KETAT:\n"
        f"1. Jawaban basa-basi (misal 'terima kasih', 'halo', 'oke'), placeholder gagal rekam, mengelak ('no comment', 'tidak tahu'), "
        f"atau melenceng dari pertanyaan WAJIB diberi skor 0 sampai 15.\n"
        f"2. Jawaban singkat umum tanpa contoh nyata / tanpa peran pribadi diberi skor 25 sampai 55.\n"
        f"3. Skor 75-95 HANYA untuk jawaban yang benar-benar menjawab pertanyaan, relevan dengan {target_role}, memuat aksi spesifik pribadi, dan dampak/hasil nyata.\n"
        f"4. Nilai 4 pilar SECARA TERPISAH berdasarkan isi jawaban: skor_car (struktur Context-Action-Result), skor_komunikasi (kejelasan & struktur penyampaian), "
        f"skor_teknis (kedalaman keahlian domain {target_role}), dan skor_kepemimpinan (kepemilikan keputusan, inisiatif pribadi, dan tata kelola hasil).\n"
        f"5. ATURAN ANTI-KARANGAN pada contoh_jawaban_konkret (MUTLAK): HANYA gunakan perusahaan, peran, tech stack, dan angka yang BENAR-BENAR ada di CV atau jawaban kandidat! "
        f"DILARANG mengarang framework/tool atau angka fiktif yang tidak ada di CV/transkrip. Jika kandidat belum punya metrik/angka, tulis placeholder '{placeholder_metrik}'.\n"
        f"6. ATURAN kutipan_bina (EXECUTIVE SUMMARY): Tulis 2 kalimat ringkasan evaluasi purna wawancara yang objektif (1 kekuatan utama + 1 prioritas perbaikan). "
        f"DILARANG menulis seperti chat pembuka ('Halo...', 'Terima kasih atas penjelasannya...', 'Mari kita fokus...').\n\n"
        f"TRANSKRIP SESI:\n{blok_qa}\n\n"
        f"Kembalikan HANYA JSON valid (tanpa markdown fence) dengan struktur persis:\n"
        f'{{"skor_car":0,"skor_komunikasi":0,"skor_teknis":0,"skor_kepemimpinan":0,"kutipan_bina":"...",'
        f'"daftar_pertanyaan":[{{"nomor":1,"skor":0,"kekuatan_car":["..."],"area_peningkatan":["..."],'
        f'"rekomendasi_bina":"...","poin_kunci_bina":["..."],"contoh_jawaban_konkret":"..."}}]}}'
    )


def _ekstrak_json_objek(teks: str) -> Optional[Dict[str, Any]]:
    bersih = (teks or "").strip()
    if not bersih:
        return None
    if bersih.startswith("```"):
        bersih = re.sub(r"^```(?:json)?\s*|\s*```$", "", bersih, flags=re.IGNORECASE).strip()
    mulai = bersih.find("{")
    akhir = bersih.rfind("}")
    if mulai == -1 or akhir == -1 or akhir <= mulai:
        return None
    try:
        data = json.loads(bersih[mulai:akhir + 1])
        return data if isinstance(data, dict) else None
    except Exception:
        return None


def _panggil_llm_evaluator_json(prompt: str) -> Optional[Dict[str, Any]]:
    """Prioritas cepat: Gemini 3.1 Flash Lite JSON (rotasi 3 key) -> Cohere command-a -> Groq."""
    teks_gemini = panggil_gemini_chat(
        prompt,
        max_tokens=1600,
        json_mode=True,
        temperature=0.2,
        timeout_detik=14.0,
    )
    if teks_gemini:
        parsed = _ekstrak_json_objek(teks_gemini)
        if parsed:
            return parsed

    teks_cohere = panggil_cohere_chat(
        [{"role": "user", "content": {"type": "text", "text": prompt}}],
        system_prompt="Output strictly valid JSON object only without markdown fences.",
        max_tokens=1600,
        temperature=0.2,
        timeout_detik=14.0,
    )
    if teks_cohere:
        parsed = _ekstrak_json_objek(teks_cohere)
        if parsed:
            return parsed

    teks_groq = panggil_groq_chat(
        [{"role": "user", "content": {"type": "text", "text": prompt}}],
        system_prompt="Output strictly valid JSON object only without markdown fences.",
        max_tokens=1600,
        temperature=0.2,
        timeout_detik=12.0,
    )
    if teks_groq:
        parsed = _ekstrak_json_objek(teks_groq)
        if parsed:
            return parsed

    return None


def _batas_skor_per_jawaban_deterministik(
    jawaban: str,
    respon_bina: str,
    target_role: str,
    mode_norm: str,
) -> Tuple[Optional[int], bool]:
    """Kembalikan (batas_maks_skor, apakah_gagal) untuk mencegah LLM memberi skor inflasi (ID / EN)."""
    if apakah_jawaban_placeholder(jawaban):
        return 0, True
    kata = jawaban.split()
    low = jawaban.strip().lower()
    respon_low = (respon_bina or "").lower()

    if any(p in respon_low for p in (
        "peringatan pertama", "peringatan kedua", "peringatan ketiga", "tidak saya nilai",
        "final warning", "cannot evaluate it yet", "cannot score it",
    )):
        return 5, True
    if deteksi_jawaban_ngasal(jawaban, pertanyaan_terakhir="", target_role=target_role, mode=mode_norm):
        return 10, True
    if len(kata) < 6:
        return min(18, len(kata) * 3), True
    if re.match(r"^(terima kasih|makasih|thanks|thank you|halo|hai|oke|siap|selamat|hello|hi)\b", low) and len(kata) < 8:
        return 12, True
    return None, False


def evaluasi_wawancara_ai_hybrid(
    riwayat_chat: List[Dict[str, Any]],
    target_role: str,
    ringkasan_cv: str = "",
    mode: Optional[str] = "teks",
    telemetri: Optional[Dict[str, Any]] = None,
    bahasa: str = "id",
    gunakan_ai: bool = True,
    konteks_lowongan: Optional[Dict[str, Any]] = None,
) -> Dict[str, Any]:
    """
    Evaluasi wawancara akurat berbasis AI + guardrail deterministik ketat.
    Menjamin 0 jawaban / placeholder -> skor 0, dan suara/video terkalibrasi adil.
    """
    mode_norm = normalisasi_mode_respon(mode)
    bahasa_norm = "en" if bahasa == "en" else "id"
    pasangan = ekstrak_pasangan_tanya_jawab(riwayat_chat, bahasa_norm)

    # 1. Nol jawaban kandidat -> langsung 0 tanpa dummy dan tanpa panggilan LLM
    if not pasangan:
        dimensi_kosong = _skor_dimensi_mode(mode_norm, [], telemetri)
        kutipan_kosong = (
            f"No candidate responses were recorded for {target_role}. Complete at least one answer so Bina can evaluate your readiness."
            if bahasa_norm == "en"
            else f"Belum ada jawaban kandidat yang dapat dinilai untuk posisi {target_role}. Jawab minimal satu pertanyaan agar Bina dapat menyusun evaluasi Anda."
        )
        return {
            "skor_keseluruhan": 0,
            "skor_dampak_car": 0,
            "skor_keaslian_taktis": 0,
            "skor_validitas_teknis": 0,
            "skor_kepemimpinan_krisis": 0,
            "mode": mode_norm,
            "label_dimensi_mode": dimensi_kosong["label"],
            "skor_dimensi_mode": 0 if mode_norm != "video" else None,
            "dimensi_mode_dinilai": False,
            "jumlah_peringatan": 0,
            "kutipan_bina": kutipan_kosong,
            "daftar_pertanyaan": [],
            "sumber_evaluasi": "kosong",
            "belum_ada_jawaban": True,
        }

    # 2. Evaluasi dasar deterministik (juga sebagai fallback bila LLM tidak tersedia)
    hasil_dasar = evaluasi_skor_wawancara_4pilar(
        riwayat_chat=riwayat_chat,
        target_role=target_role,
        ringkasan_cv=ringkasan_cv,
        mode=mode_norm,
        telemetri=telemetri,
    )

    pesan_kandidat = [p["jawaban"] for p in pasangan]
    semua_placeholder = all(apakah_jawaban_placeholder(j) for j in pesan_kandidat)
    jumlah_peringatan = hitung_eskalasi_ngasal(riwayat_chat)
    penalti_peringatan = min(15, jumlah_peringatan * 5)

    # Faktor kelengkapan sesi: sesi yang berhenti di 1 soal dibatasi agar tidak langsung 90-100
    jumlah_soal = len(pasangan)
    faktor_kelengkapan = 0.72 if jumlah_soal == 1 else 1.0

    hasil_ai: Optional[Dict[str, Any]] = None
    if gunakan_ai and not semua_placeholder:
        prompt = _bangun_prompt_evaluator(
            pasangan,
            target_role,
            mode_norm,
            bahasa_norm,
            telemetri,
            ringkasan_cv=ringkasan_cv,
            konteks_lowongan=konteks_lowongan,
        )
        hasil_ai = _panggil_llm_evaluator_json(prompt)

    def _clamp(val: Any, default: int) -> int:
        try:
            return max(0, min(100, int(round(float(val)))))
        except Exception:
            return default

    daftar_ai = hasil_ai.get("daftar_pertanyaan") if isinstance(hasil_ai, dict) else None
    daftar_terkalibrasi: List[Dict[str, Any]] = []
    jumlah_gagal = 0

    for idx, item in enumerate(pasangan):
        batas_maks, is_gagal = _batas_skor_per_jawaban_deterministik(
            item["jawaban"], item["respon_bina"], target_role, mode_norm
        )
        if is_gagal:
            jumlah_gagal += 1

        ai_item = daftar_ai[idx] if (isinstance(daftar_ai, list) and idx < len(daftar_ai) and isinstance(daftar_ai[idx], dict)) else None
        if ai_item:
            skor_soal = _clamp(ai_item.get("skor"), hasil_dasar["skor_keseluruhan"])
            if batas_maks is not None:
                skor_soal = min(skor_soal, batas_maks)
            daftar_terkalibrasi.append({
                "nomor": idx + 1,
                "pertanyaan": item["pertanyaan"],
                "jawaban": item["jawaban"],
                "skor": skor_soal,
                "kekuatan_car": [str(x) for x in (ai_item.get("kekuatan_car") or []) if str(x).strip()][:3],
                "area_peningkatan": [str(x) for x in (ai_item.get("area_peningkatan") or []) if str(x).strip()][:3],
                "rekomendasi_bina": str(ai_item.get("rekomendasi_bina") or "").strip(),
                "poin_kunci_bina": [str(x) for x in (ai_item.get("poin_kunci_bina") or []) if str(x).strip()][:2],
                "contoh_jawaban_konkret": str(ai_item.get("contoh_jawaban_konkret") or "").strip(),
            })

    semua_gagal = semua_placeholder or (jumlah_gagal >= jumlah_soal) or (jumlah_peringatan >= 3)

    if hasil_ai and not semua_gagal:
        rata_soal_ai = (
            round(sum(q["skor"] for q in daftar_terkalibrasi) / len(daftar_terkalibrasi))
            if daftar_terkalibrasi
            else hasil_dasar["skor_keseluruhan"]
        )
        skor_car = round(_clamp(hasil_ai.get("skor_car"), rata_soal_ai) * faktor_kelengkapan)
        skor_kom = round(_clamp(hasil_ai.get("skor_komunikasi"), rata_soal_ai) * faktor_kelengkapan)
        skor_tek = round(_clamp(hasil_ai.get("skor_teknis"), rata_soal_ai) * faktor_kelengkapan)
        kutipan_bina = str(hasil_ai.get("kutipan_bina") or hasil_dasar["kutipan_bina"]).strip()
        sumber = "ai_hybrid"
    else:
        skor_car = round(hasil_dasar["skor_dampak_car"] * faktor_kelengkapan)
        skor_kom = round(hasil_dasar["skor_keaslian_taktis"] * faktor_kelengkapan)
        skor_tek = round(hasil_dasar["skor_validitas_teknis"] * faktor_kelengkapan)
        kutipan_bina = hasil_dasar["kutipan_bina"]
        sumber = "deterministik"

    rata_substansi = (skor_car + skor_kom + skor_tek) / 3

    # Dimensi mode terkalibrasi (anti-inflasi untuk Mode Suara & Video)
    dimensi = _skor_dimensi_mode(mode_norm, [j for j in pesan_kandidat if not apakah_jawaban_placeholder(j)], telemetri)
    skor_dimensi = dimensi["skor"]
    dimensi_dinilai = bool(dimensi["dinilai"])

    if mode_norm == "teks":
        # Pilar ke-4 mode teks (Kepemimpinan & Tata Kelola) dilarang terinflasi ke 100% hanya dari jumlah kata;
        # gunakan penilaian semantik AI skor_kepemimpinan yang terkalibrasi terhadap substansi.
        if hasil_ai and isinstance(hasil_ai.get("skor_kepemimpinan"), (int, float)):
            skor_kep_ai = round(_clamp(hasil_ai.get("skor_kepemimpinan"), round(rata_substansi)) * faktor_kelengkapan)
            skor_dimensi = min(skor_kep_ai, round(min(100, rata_substansi + 15)))
            dimensi_dinilai = True
        elif skor_dimensi is not None:
            batas_teks = round(min(100, rata_substansi + 12) * faktor_kelengkapan)
            skor_dimensi = min(skor_dimensi, max(0, batas_teks))
    elif mode_norm == "suara":
        if semua_placeholder or skor_dimensi is None:
            skor_dimensi = 0
            dimensi_dinilai = False
        else:
            # Vokal tidak bisa melambung ke 100% jika substansi jawaban rendah atau sesi terlalu singkat
            batas_vokal = round(min(100, rata_substansi + 22) * faktor_kelengkapan)
            skor_dimensi = min(skor_dimensi, max(10 if not semua_gagal else 0, batas_vokal))
    elif mode_norm == "video" and dimensi_dinilai and skor_dimensi is not None:
        # Jika telemetri nyata terekam, tetap jujur laporkan bahasa tubuh,
        # namun saat substansi gagal total, skor keseluruhan wajib 0.
        skor_dimensi = max(0, min(100, int(skor_dimensi)))

    if semua_gagal:
        skor_car = 0
        skor_kom = 0
        skor_tek = 0
        skor_dimensi = 0
        skor_total = 0
        if semua_placeholder:
            kutipan_bina = (
                f"Audio transcription could not capture clear speech for {target_role}. Ensure your microphone is active and speak clearly."
                if bahasa_norm == "en"
                else f"Audio ucapan Anda belum tertangkap dengan jelas untuk posisi {target_role}. Pastikan mikrofon aktif dan berbicara dengan volume jelas."
            )
    else:
        if dimensi_dinilai and skor_dimensi is not None:
            bobot_sub = 0.85 if mode_norm == "teks" else 0.80
            bobot_dim = 0.15 if mode_norm == "teks" else 0.20
            skor_total = round(rata_substansi * bobot_sub + skor_dimensi * bobot_dim)
        else:
            skor_total = round(rata_substansi)
        skor_total = max(0, min(100, skor_total - penalti_peringatan))

    return {
        "skor_keseluruhan": skor_total,
        "skor_dampak_car": skor_car,
        "skor_keaslian_taktis": skor_kom,
        "skor_validitas_teknis": skor_tek,
        "skor_kepemimpinan_krisis": hasil_dasar["skor_kepemimpinan_krisis"],
        "mode": mode_norm,
        "label_dimensi_mode": dimensi["label"],
        "skor_dimensi_mode": skor_dimensi,
        "dimensi_mode_dinilai": dimensi_dinilai,
        "jumlah_peringatan": jumlah_peringatan,
        "kutipan_bina": kutipan_bina,
        "daftar_pertanyaan": daftar_terkalibrasi,
        "sumber_evaluasi": sumber,
        "belum_ada_jawaban": False,
    }
