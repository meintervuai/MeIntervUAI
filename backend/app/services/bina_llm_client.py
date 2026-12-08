# Client LLM Multi-Provider untuk Bina (bina_llm_client.py)
# Menyediakan pemanggilan Cohere (v2 -> v1 fallback) dan Google Gemini (gemini-3.1-flash-lite)
# dengan penutupan koneksi HTTP deterministik melalui httpx.Client.

import os
from typing import Any, Dict, List
import httpx


def panggil_cohere_chat(
    messages_payload: List[Dict[str, Any]],
    system_prompt: str,
    max_tokens: int = 250,
) -> str:
    """
    Pemanggilan Cohere API dengan fallback otomatis antara v2 dan v1 endpoint.
    """
    cohere_key = os.environ.get("COHERE_API_KEY")
    if not cohere_key:
        return ""

    headers = {
        "Authorization": f"Bearer {cohere_key}",
        "Content-Type": "application/json",
    }

    with httpx.Client(timeout=8.0) as client:
        # 1. Coba Cohere v2 API
        try:
            payload_v2 = {
                "model": "command-r7b-12-2024",
                "messages": [{"role": "system", "content": system_prompt}] + messages_payload,
            }
            resp = client.post("https://api.cohere.com/v2/chat", json=payload_v2, headers=headers)
            resp.raise_for_status()
            hasil = resp.json()
            konten = hasil.get("message", {}).get("content", [{}])
            teks = (konten[0].get("text", "") if konten else "").strip()
            if teks:
                return teks
        except Exception as e_v2:
            print("[Cohere v2 warning]:", e_v2)

        # 2. Fallback ke Cohere v1 API
        try:
            pesan_terakhir = "Halo"
            chat_history = []
            for idx, m in enumerate(messages_payload):
                role = "USER" if m.get("role") == "user" else "CHATBOT"
                text_val = m.get("content", "")
                if isinstance(text_val, dict):
                    text_val = text_val.get("text", "")
                if idx == len(messages_payload) - 1 and m.get("role") == "user":
                    pesan_terakhir = text_val
                else:
                    chat_history.append({"role": role, "message": text_val})

            payload_v1 = {
                "model": "command-r7b-12-2024",
                "preamble": system_prompt,
                "message": pesan_terakhir,
                "chat_history": chat_history[-6:],
                "temperature": 0.7,
                "max_tokens": max_tokens,
            }
            resp_v1 = client.post("https://api.cohere.com/v1/chat", json=payload_v1, headers=headers)
            resp_v1.raise_for_status()
            hasil = resp_v1.json()
            teks = str(hasil.get("text", "")).strip()
            if teks:
                return teks
        except Exception as e_v1:
            print("[Cohere v1 warning]:", e_v1)

    return ""


def panggil_gemini_chat(prompt_utuh: str, max_tokens: int = 250) -> str:
    """
    Pemanggilan Google Gemini API sebagai fallback otomatis (gemini-3.1-flash-lite).
    """
    gemini_key = os.environ.get("GEMINI_API_KEY") or os.environ.get("GOOGLE_API_KEY_1")
    if not gemini_key:
        return ""

    url = f"https://generativelanguage.googleapis.com/v1beta/models/gemini-3.1-flash-lite:generateContent?key={gemini_key}"
    data = {
        "contents": [{"parts": [{"text": prompt_utuh}]}],
        "generationConfig": {
            "temperature": 0.7,
            "maxOutputTokens": max_tokens,
        },
    }

    try:
        with httpx.Client(timeout=8.0) as client:
            resp = client.post(url, json=data, headers={"Content-Type": "application/json"})
            resp.raise_for_status()
            res = resp.json()
            kandidat = res.get("candidates") or []
            if kandidat:
                parts = kandidat[0].get("content", {}).get("parts") or []
                if parts:
                    teks = str(parts[0].get("text", "")).strip()
                    if teks:
                        return teks
    except Exception as eg:
        print("[Gemini Fallback warning]:", eg)

    return ""
