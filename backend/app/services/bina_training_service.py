# Service Pelatihan & Dynamic Few-Shot Karakter Bina (services/bina_training_service.py)
# Menyimpan pasangan koreksi (Golden Examples) ke folder lokal: backend/bina_test_logs/golden_examples.json
# Tanpa menyentuh database, mendukung retrieval 0ms untuk Few-Shot Prompting & ekspor JSONL (SFT/DPO).

import json
import re
import time
from pathlib import Path
from typing import Any, Dict, List

BASE_DIR = Path(__file__).resolve().parents[2]
FOLDER_LOG_TES = BASE_DIR / "bina_test_logs"
FOLDER_LOG_TES.mkdir(parents=True, exist_ok=True)
FILE_GOLDEN = FOLDER_LOG_TES / "golden_examples.json"


def _tokenisasi(teks: str) -> set:
    return {
        w
        for w in re.findall(r"[a-z0-9]+", (teks or "").lower())
        if len(w) > 2
    }


def muat_semua_golden() -> List[Dict[str, Any]]:
    """Membaca daftar contoh pelatihan (Golden Examples) dari file JSON lokal."""
    FOLDER_LOG_TES.mkdir(parents=True, exist_ok=True)
    if not FILE_GOLDEN.exists():
        return []
    try:
        with open(FILE_GOLDEN, "r", encoding="utf-8") as f:
            data = json.load(f)
        return data if isinstance(data, list) else []
    except Exception as exc:
        print("[Bina Training] Gagal baca golden_examples.json:", exc)
        return []


def simpan_semua_golden(items: List[Dict[str, Any]]) -> None:
    FOLDER_LOG_TES.mkdir(parents=True, exist_ok=True)
    with open(FILE_GOLDEN, "w", encoding="utf-8") as f:
        json.dump(items, f, ensure_ascii=False, indent=2)


def tambah_golden_example(
    target_role: str,
    pertanyaan_bina: str,
    input_kandidat: str,
    respon_ideal_bina: str,
    respon_salah_bina: str = "",
    kategori: str = "umum",
    catatan: str = "",
) -> Dict[str, Any]:
    """Menyimpan 1 koreksi/contoh respon ideal Bina ke golden_examples.json."""
    items = muat_semua_golden()
    entri = {
        "id": f"gold_{int(time.time() * 1000)}",
        "tanggal": time.strftime("%Y-%m-%d %H:%M:%S"),
        "target_role": target_role.strip() or "Umum",
        "kategori": kategori.strip() or "umum",
        "pertanyaan_bina": pertanyaan_bina.strip(),
        "input_kandidat": input_kandidat.strip(),
        "respon_salah_bina": respon_salah_bina.strip(),
        "respon_ideal_bina": respon_ideal_bina.strip(),
        "catatan": catatan.strip(),
    }
    items.insert(0, entri)
    simpan_semua_golden(items)
    return entri


def hapus_golden_example(example_id: str) -> bool:
    items = muat_semua_golden()
    baru = [x for x in items if x.get("id") != example_id]
    if len(baru) == len(items):
        return False
    simpan_semua_golden(baru)
    return True


def cari_contoh_golden_terkait(
    input_kandidat: str,
    target_role: str = "",
    top_k: int = 3,
) -> List[Dict[str, Any]]:
    """
    Dynamic Few-Shot Retrieval (0ms, 0 token ekstra):
    Memilih maksimal top_k contoh koreksi yang paling mirip dengan ucapan kandidat saat ini.
    """
    items = muat_semua_golden()
    if not items:
        return []

    tok_in = _tokenisasi(input_kandidat)
    tok_role = _tokenisasi(target_role)
    skor_list = []

    for idx, item in enumerate(items):
        tok_ref = _tokenisasi(item.get("input_kandidat", "")) | _tokenisasi(item.get("kategori", ""))
        tok_ref_role = _tokenisasi(item.get("target_role", ""))

        irisan = len(tok_in & tok_ref)
        gabungan = max(1, len(tok_in | tok_ref))
        skor_teks = irisan / gabungan
        skor_role = 0.15 if (tok_role and (tok_role & tok_ref_role)) else 0.0
        # Sedikit prioritas ke contoh terbaru jika skor sama
        skor_total = skor_teks + skor_role + max(0.0, 0.05 - idx * 0.002)
        skor_list.append((skor_total, item))

    skor_list.sort(key=lambda x: x[0], reverse=True)
    return [item for _, item in skor_list[:top_k]]


def format_few_shot_untuk_prompt(contoh_list: List[Dict[str, Any]]) -> str:
    """Memformat contoh Golden menjadi blok ringkas untuk disuntikkan ke system prompt Bina."""
    if not contoh_list:
        return ""
    baris = ["CONTOH RESPON IDEAL BINA (PELAJARI & TIRU GAYA KETAJAMANNYA):"]
    for i, c in enumerate(contoh_list, 1):
        baris.append(
            f"{i}. Jika kandidat berkata: \"{c.get('input_kandidat', '')}\" -> "
            f"Respon ideal Bina: \"{c.get('respon_ideal_bina', '')}\""
        )
    return "\n".join(baris)


def ekspor_jsonl_dataset(format_tipe: str = "sft") -> str:
    """
    Mengekspor seluruh Golden Examples ke format JSONL siap pakai untuk Unsloth / LLaMA-Factory / DSPy.
    - format_tipe='sft': {"messages": [{"role":"system"...}, {"role":"user"...}, {"role":"assistant"...}]}
    - format_tipe='dpo': {"prompt": ..., "chosen": ..., "rejected": ...}
    """
    items = muat_semua_golden()
    baris_jsonl: List[str] = []
    for c in items:
        if format_tipe == "dpo":
            obj = {
                "prompt": f"[Posisi: {c.get('target_role')}] Pertanyaan Bina: {c.get('pertanyaan_bina')}\nKandidat: {c.get('input_kandidat')}",
                "chosen": c.get("respon_ideal_bina", ""),
                "rejected": c.get("respon_salah_bina", ""),
            }
        else:
            obj = {
                "messages": [
                    {
                        "role": "system",
                        "content": f"Kamu adalah Bina, Head of Talent Acquisition MeIntervUAI untuk posisi {c.get('target_role')}.",
                    },
                    {"role": "user", "content": c.get("input_kandidat", "")},
                    {"role": "assistant", "content": c.get("respon_ideal_bina", "")},
                ]
            }
        baris_jsonl.append(json.dumps(obj, ensure_ascii=False))
    return "\n".join(baris_jsonl)
