# Service Pelatihan & Dynamic Few-Shot Retrieval untuk Karakter Bina (bina_trainer_service.py)
# Menyimpan koreksi respon HR ("Golden Examples") di folder lokal backend/bina_test_logs/golden_examples.json
# tanpa menyentuh database, lalu menyuntikkan 2-3 contoh paling relevan ke prompt Bina secara real-time.

import json
import re
import time
from pathlib import Path
from typing import Any, Dict, List

BASE_DIR = Path(__file__).resolve().parents[2]
FOLDER_LOG_TES = BASE_DIR / "bina_test_logs"
FILE_GOLDEN_EXAMPLES = FOLDER_LOG_TES / "golden_examples.json"

STOPWORDS_ID = {
    "yang", "dan", "di", "ke", "dari", "ini", "itu", "untuk", "dengan", "pada",
    "adalah", "saya", "anda", "kita", "kami", "ada", "tidak", "bisa", "akan",
    "sudah", "belum", "atau", "juga", "lebih", "saat", "karena", "jika", "apa",
}


def _pastikan_file_ada() -> None:
    FOLDER_LOG_TES.mkdir(parents=True, exist_ok=True)
    if not FILE_GOLDEN_EXAMPLES.exists():
        with open(FILE_GOLDEN_EXAMPLES, "w", encoding="utf-8") as f:
            json.dump([], f, ensure_ascii=False, indent=2)


def _ekstrak_token(teks: str) -> set:
    kata = re.findall(r"[a-z0-9]+", (teks or "").lower())
    return {k for k in kata if len(k) > 2 and k not in STOPWORDS_ID}


def muat_semua_contoh() -> List[Dict[str, Any]]:
    """Membaca seluruh golden examples dari folder lokal."""
    _pastikan_file_ada()
    try:
        with open(FILE_GOLDEN_EXAMPLES, "r", encoding="utf-8") as f:
            data = json.load(f)
            return data if isinstance(data, list) else []
    except Exception:
        return []


def _simpan_semua_contoh(daftar: List[Dict[str, Any]]) -> None:
    _pastikan_file_ada()
    with open(FILE_GOLDEN_EXAMPLES, "w", encoding="utf-8") as f:
        json.dump(daftar, f, ensure_ascii=False, indent=2)


def tambah_contoh_latihan(
    input_kandidat: str,
    respon_benar: str,
    respon_salah: str = "",
    target_role: str = "",
    pertanyaan_sebelumnya: str = "",
    kategori_sinyal: str = "UMUM",
) -> Dict[str, Any]:
    """Menambahkan 1 pasangan pelatihan baru ke golden_examples.json."""
    daftar = muat_semua_contoh()
    entri = {
        "id": f"train_{int(time.time() * 1000)}",
        "tanggal": time.strftime("%Y-%m-%d %H:%M:%S"),
        "target_role": target_role.strip(),
        "kategori_sinyal": (kategori_sinyal or "UMUM").strip().upper(),
        "pertanyaan_sebelumnya": pertanyaan_sebelumnya.strip(),
        "input_kandidat": input_kandidat.strip(),
        "respon_salah": respon_salah.strip(),
        "respon_benar": respon_benar.strip(),
    }
    daftar.insert(0, entri)
    _simpan_semua_contoh(daftar)
    return entri


def hapus_contoh_latihan(contoh_id: str) -> bool:
    """Menghapus contoh pelatihan berdasarkan ID."""
    daftar = muat_semua_contoh()
    baru = [item for item in daftar if item.get("id") != contoh_id]
    if len(baru) == len(daftar):
        return False
    _simpan_semua_contoh(baru)
    return True


def cari_contoh_relevan(
    input_kandidat: str,
    target_role: str = "",
    kategori_sinyal: str = "UMUM",
    top_k: int = 3,
) -> List[Dict[str, Any]]:
    """
    Mencari top-K golden examples paling relevan (0ms, 0 extra LLM call)
    menggunakan kombinasi kemiripan kategori sinyal + irisan kata kunci + kecocokan role.
    """
    daftar = muat_semua_contoh()
    if not daftar:
        return []

    token_input = _ekstrak_token(input_kandidat)
    role_low = (target_role or "").strip().lower()
    sinyal_up = (kategori_sinyal or "UMUM").strip().upper()

    terhitung = []
    for item in daftar:
        skor = 0.0
        # 1. Kecocokan sinyal perilaku HR (bobot besar)
        if sinyal_up != "UMUM" and item.get("kategori_sinyal") == sinyal_up:
            skor += 3.0

        # 2. Irisan kata kunci input kandidat (Jaccard / overlap)
        token_item = _ekstrak_token(item.get("input_kandidat", ""))
        if token_input and token_item:
            irisan = len(token_input.intersection(token_item))
            if irisan > 0:
                skor += (irisan / max(1, len(token_input))) * 4.0

        # 3. Kecocokan target role
        item_role = (item.get("target_role") or "").lower()
        if role_low and item_role and (role_low in item_role or item_role in role_low):
            skor += 1.0

        # Beri skor kecil minimal jika kategori UMUM agar contoh terbaru tetap bisa memandu gaya
        if skor == 0.0 and item.get("kategori_sinyal") == "UMUM":
            skor = 0.2

        if skor > 0:
            terhitung.append((skor, item))

    terhitung.sort(key=lambda x: x[0], reverse=True)
    return [item for _, item in terhitung[:top_k]]


def format_few_shot_untuk_prompt(contoh_list: List[Dict[str, Any]]) -> str:
    """Memformat daftar golden examples secara padat untuk disuntikkan ke system prompt Bina."""
    if not contoh_list:
        return ""
    baris = [
        "\n\nCONTOH REFERENSI CARA MENANGGAPI (PELATIHAN HR - TIRU GAYA & KETAJAMAN INI):"
    ]
    for idx, c in enumerate(contoh_list, 1):
        baris.append(
            f"{idx}. Jika kandidat berkata: \"{c.get('input_kandidat', '')}\"\n"
            f"   Respon Bina yang ideal: \"{c.get('respon_benar', '')}\""
        )
    return "\n".join(baris)


def ekspor_dataset_jsonl() -> str:
    """
    Mengekspor seluruh golden examples ke format JSONL standar (SFT + DPO chosen/rejected)
    agar siap digunakan pada DSPy, Unsloth, atau LLaMA-Factory.
    """
    daftar = muat_semua_contoh()
    baris_jsonl = []
    for item in daftar:
        rec = {
            "id": item.get("id"),
            "target_role": item.get("target_role", ""),
            "kategori_sinyal": item.get("kategori_sinyal", "UMUM"),
            "messages": [
                {"role": "assistant", "content": item.get("pertanyaan_sebelumnya", "")},
                {"role": "user", "content": item.get("input_kandidat", "")},
                {"role": "assistant", "content": item.get("respon_benar", "")},
            ],
            "chosen": item.get("respon_benar", ""),
            "rejected": item.get("respon_salah", ""),
        }
        baris_jsonl.append(json.dumps(rec, ensure_ascii=False))
    return "\n".join(baris_jsonl)
