# Modul Analisis CV AI Hybrid Dwibahasa (services/cv_ai_analyzer.py)
# Memperkaya audit CV deterministik dengan 1 panggilan JSON LLM (Gemini 3.1 Flash Lite -> Cohere A -> Groq)
# untuk menghasilkan kelebihan spesifik, kekurangan konkret, kata kunci dinamis untuk profesi apa pun,
# Before-After rewrite nyata (anti-karangan angka), catatan 4 lensa HR, dan pertanyaan jebakan dalam ID & EN.

import json
import re
from typing import Any, Dict, List, Optional

from app.services.bina_llm_client import (
    panggil_cohere_chat,
    panggil_gemini_chat,
    panggil_groq_chat,
)
from app.services.bina_service import ekstraksi_ringkasan_cv_untuk_bina


def _ekstrak_json_dict(teks: str) -> Optional[Dict[str, Any]]:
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
        data = json.loads(bersih[mulai : akhir + 1])
        return data if isinstance(data, dict) else None
    except Exception:
        return None


def _daftar_str_bersih(val: Any, maks: int = 4) -> List[str]:
    if not isinstance(val, list):
        return []
    hasil = []
    for item in val:
        teks = str(item or "").replace("\u2014", " - ").replace("\u2013", "-").strip()
        if teks:
            hasil.append(teks)
        if len(hasil) >= maks:
            break
    return hasil


def _str_bersih(val: Any) -> str:
    return str(val or "").replace("\u2014", " - ").replace("\u2013", "-").strip()


def perkaya_analisis_cv_dengan_ai(
    konten_json: Dict[str, Any],
    role_target: str,
    skor_ats: int,
    skor_human: int,
    verifikasi_keaslian: Dict[str, Any],
) -> Optional[Dict[str, Any]]:
    """
    Menghasilkan analisis semantik CV personal dalam 2 bahasa (id & en) sekaligus melalui 1 panggilan JSON.
    Mengembalikan dict hasil terstruktur atau None jika seluruh LLM tidak tersedia (fallback aman ke deterministik).
    """
    dossier = ekstraksi_ringkasan_cv_untuk_bina(konten_json, role_target)
    if not dossier or "belum diisi lengkap" in dossier:
        return None

    temuan_keaslian = [
        t.get("pesan", "")
        for t in (verifikasi_keaslian.get("temuan") or [])
        if isinstance(t, dict) and t.get("tingkat") in ("kuat", "sedang")
    ][:3]

    prompt = (
        f"Anda adalah Bina, Head of Talent Acquisition MeIntervUAI (DILARANG menyebut nama tokoh/praktisi HR luar).\n"
        f"Lakukan audit CV profesional yang TAJAM, SPESIFIK, dan JUJUR untuk target posisi: '{role_target}'.\n"
        f"Skor terukur saat ini: ATS={skor_ats}/100, Human Appeal={skor_human}/100.\n"
        f"Temuan keaslian data: {json.dumps(temuan_keaslian, ensure_ascii=False)}.\n\n"
        f"DATA CV NYATA KANDIDAT:\n{dossier}\n\n"
        f"ATURAN MUTLAK:\n"
        f"1. Setiap poin_positif dan poin_perbaikan WAJIB mengutip fakta nyata dari CV di atas (nama proyek, posisi, perusahaan, atau skill), BUKAN template umum.\n"
        f"2. analisis_kata_kunci: deteksi 4-6 kata kunci relevan untuk '{role_target}' yang BENAR-BENAR muncul di CV (terdeteksi), dan 4-6 kata kunci industri penting untuk '{role_target}' yang BELUM ada di CV (hilang).\n"
        f"3. ai_rewrite: ambil 1 kalimat pengalaman/proyek terlemah dari CV kandidat ('sebelum'), lalu tulis ulang menjadi versi berdampak profesional berformat Action Verb + Konteks + Hasil ('sesudah'). "
        f"DILARANG mengarang angka palsu! Jika angka belum ada di CV, pakai placeholder '[isi metrik nyata Anda]' (ID) / '[insert your real metric]' (EN).\n"
        f"4. catatan_hr: berikan 4 saran tajam personal (car_impact, skimmability, validasi_teknis, relevansi_karier) tanpa menyebut nama praktisi HR luar.\n"
        f"5. pertanyaan_jebakan: buat 1 pertanyaan wawancara tajam berdasarkan klaim atau celah nyata di CV ini.\n"
        f"6. Dilarang memakai karakter em-dash panjang. Kembalikan HANYA JSON valid dengan 2 bahasa lengkap ('id' dan 'en'):\n"
        f'{{"kata_kunci_terdeteksi":["..."],"kata_kunci_hilang":["..."],'
        f'"id":{{"ringkasan_status":"...","poin_positif":["..."],"poin_perbaikan":["..."],'
        f'"ai_rewrite":{{"sebelum":"...","sesudah":"..."}},'
        f'"catatan_hr":{{"car_impact":"...","skimmability":"...","validasi_teknis":"...","relevansi_karier":"..."}},'
        f'"pertanyaan_jebakan":"..."}},'
        f'"en":{{"ringkasan_status":"...","poin_positif":["..."],"poin_perbaikan":["..."],'
        f'"ai_rewrite":{{"sebelum":"...","sesudah":"..."}},'
        f'"catatan_hr":{{"car_impact":"...","skimmability":"...","validasi_teknis":"...","relevansi_karier":"..."}},'
        f'"pertanyaan_jebakan":"..."}}}}'
    )

    teks = panggil_gemini_chat(prompt, max_tokens=1800, json_mode=True, temperature=0.25, timeout_detik=14.0)
    parsed = _ekstrak_json_dict(teks) if teks else None

    if not parsed:
        teks_c = panggil_cohere_chat(
            [{"role": "user", "content": {"type": "text", "text": prompt}}],
            system_prompt="Return ONLY valid JSON object preserving the exact schema.",
            max_tokens=1800,
            temperature=0.25,
            timeout_detik=14.0,
        )
        parsed = _ekstrak_json_dict(teks_c) if teks_c else None

    if not parsed:
        teks_g = panggil_groq_chat(
            [{"role": "user", "content": {"type": "text", "text": prompt}}],
            system_prompt="Return ONLY valid JSON object preserving the exact schema.",
            max_tokens=1800,
            temperature=0.25,
            timeout_detik=12.0,
        )
        parsed = _ekstrak_json_dict(teks_g) if teks_g else None

    if not parsed or not isinstance(parsed.get("id"), dict) or not isinstance(parsed.get("en"), dict):
        return None

    def _norm_bahasa(blok: Dict[str, Any]) -> Dict[str, Any]:
        rw = blok.get("ai_rewrite") if isinstance(blok.get("ai_rewrite"), dict) else {}
        ch = blok.get("catatan_hr") if isinstance(blok.get("catatan_hr"), dict) else {}
        return {
            "ringkasan_status": _str_bersih(blok.get("ringkasan_status")),
            "poin_positif": _daftar_str_bersih(blok.get("poin_positif"), maks=4),
            "poin_perbaikan": _daftar_str_bersih(blok.get("poin_perbaikan"), maks=4),
            "ai_rewrite": {
                "sebelum": _str_bersih(rw.get("sebelum")),
                "sesudah": _str_bersih(rw.get("sesudah")),
            },
            "catatan_hr": {
                "car_impact": _str_bersih(ch.get("car_impact")),
                "skimmability": _str_bersih(ch.get("skimmability")),
                "validasi_teknis": _str_bersih(ch.get("validasi_teknis")),
                "relevansi_karier": _str_bersih(ch.get("relevansi_karier")),
            },
            "pertanyaan_jebakan": _str_bersih(blok.get("pertanyaan_jebakan")),
        }

    return {
        "kata_kunci_terdeteksi": _daftar_str_bersih(parsed.get("kata_kunci_terdeteksi"), maks=8),
        "kata_kunci_hilang": _daftar_str_bersih(parsed.get("kata_kunci_hilang"), maks=8),
        "id": _norm_bahasa(parsed["id"]),
        "en": _norm_bahasa(parsed["en"]),
    }
