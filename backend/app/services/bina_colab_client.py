# Client Model Bina Fine-Tuned di Google Colab (bina_colab_client.py)
# Kontrak: panggil_bina_colab(messages_payload, system_prompt, max_tokens) -> str
# - Jika env BINA_COLAB_URL tidak diisi, fungsi langsung mengembalikan "" agar
#   bina_service.py jatuh ke fallback Cohere -> Gemini -> Fallback Dinamis.
# - Jika URL aktif, request POST JSON dikirim dengan timeout singkat dan SEMUA
#   kegagalan jaringan/format ditelan menjadi "" (tidak pernah raise), supaya
#   sesi wawancara tidak pernah crash karena endpoint Colab mati.

import json
import os
import urllib.request
from typing import Any, Dict, List


def _ekstrak_teks_dari_respon(data: Any) -> str:
    """Mengambil teks balasan dari berbagai bentuk respon umum endpoint Colab."""
    if isinstance(data, str):
        return data.strip()
    if not isinstance(data, dict):
        return ""
    for kunci in ("text", "response", "output", "jawaban", "result"):
        nilai = data.get(kunci)
        if isinstance(nilai, str) and nilai.strip():
            return nilai.strip()
    # Bentuk mirip OpenAI / Cohere
    pilihan = data.get("choices")
    if isinstance(pilihan, list) and pilihan:
        pesan = (pilihan[0] or {}).get("message", {}) if isinstance(pilihan[0], dict) else {}
        teks = pesan.get("content", "") if isinstance(pesan, dict) else ""
        if isinstance(teks, str) and teks.strip():
            return teks.strip()
    pesan = data.get("message")
    if isinstance(pesan, dict):
        konten = pesan.get("content")
        if isinstance(konten, list) and konten:
            teks = (konten[0] or {}).get("text", "") if isinstance(konten[0], dict) else ""
            if isinstance(teks, str) and teks.strip():
                return teks.strip()
    return ""


def panggil_bina_colab(
    messages_payload: List[Dict[str, Any]],
    system_prompt: str,
    max_tokens: int = 180,
) -> str:
    """
    Memanggil model Bina fine-tuned yang di-host di Google Colab.
    Mengembalikan "" jika BINA_COLAB_URL kosong atau endpoint gagal dihubungi.
    """
    url = (os.environ.get("BINA_COLAB_URL") or "").strip()
    if not url:
        return ""

    payload = {
        "system_prompt": system_prompt,
        "messages": messages_payload,
        "max_tokens": max_tokens,
        "temperature": 0.7,
    }
    headers = {"Content-Type": "application/json"}
    token = (os.environ.get("BINA_COLAB_API_KEY") or "").strip()
    if token:
        headers["Authorization"] = f"Bearer {token}"

    try:
        req = urllib.request.Request(
            url,
            data=json.dumps(payload).encode("utf-8"),
            headers=headers,
            method="POST",
        )
        with urllib.request.urlopen(req, timeout=8) as resp:
            hasil = json.loads(resp.read().decode("utf-8"))
            return _ekstrak_teks_dari_respon(hasil)
    except Exception as e:
        print("[Bina Colab warning]:", e)
        return ""
