# Client LLM Multi-Provider untuk Bina (bina_llm_client.py)
# Prioritas cepat & natural:
# 1. Google Gemini (gemini-3.1-flash-lite -> gemini-flash-lite-latest, rotasi 3 API key)
# 2. Cohere v2/v1 (command-a-03-2025 -> command-r7b-12-2024)
# 3. Groq OpenAI-compatible (openai/gpt-oss-120b)
# Seluruh koneksi ditutup deterministik melalui httpx.Client.

import os
from typing import Any, Dict, List, Optional
import httpx


def _ambil_gemini_keys() -> List[str]:
    keys: List[str] = []
    for env_name in ("GEMINI_API_KEY", "GOOGLE_API_KEY_1", "GOOGLE_API_KEY_2"):
        val = (os.environ.get(env_name) or "").strip()
        if val and val not in keys:
            keys.append(val)
    return keys


def panggil_gemini_chat(
    prompt_utuh: str,
    max_tokens: int = 250,
    system_prompt: Optional[str] = None,
    json_mode: bool = False,
    temperature: float = 0.55,
    timeout_detik: float = 12.0,
) -> str:
    """
    Pemanggilan Google Gemini API dengan rotasi multi-key dan fallback model cepat
    (gemini-3.1-flash-lite -> gemini-flash-lite-latest).
    """
    gemini_keys = _ambil_gemini_keys()
    if not gemini_keys:
        return ""

    gen_config: Dict[str, Any] = {
        "temperature": temperature,
        "maxOutputTokens": max_tokens,
    }
    if json_mode:
        gen_config["responseMimeType"] = "application/json"

    data: Dict[str, Any] = {
        "contents": [{"parts": [{"text": prompt_utuh}]}],
        "generationConfig": gen_config,
    }
    if system_prompt and system_prompt.strip():
        data["systemInstruction"] = {"parts": [{"text": system_prompt.strip()}]}

    with httpx.Client(timeout=timeout_detik) as client:
        for model_name in ("gemini-3.1-flash-lite", "gemini-flash-lite-latest"):
            for gemini_key in gemini_keys:
                url = f"https://generativelanguage.googleapis.com/v1beta/models/{model_name}:generateContent?key={gemini_key}"
                try:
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
                    print(f"[Gemini {model_name} warning]:", eg)

    return ""


def panggil_cohere_chat(
    messages_payload: List[Dict[str, Any]],
    system_prompt: str,
    max_tokens: int = 250,
    temperature: float = 0.55,
    timeout_detik: float = 12.0,
) -> str:
    """
    Pemanggilan Cohere API dengan prioritas model command-a-03-2025 (jauh lebih cepat & tajam
    dibanding command-r7b-12-2024) serta fallback v2 -> v1 otomatis.
    """
    cohere_key = (os.environ.get("COHERE_API_KEY") or "").strip()
    if not cohere_key:
        return ""

    headers = {
        "Authorization": f"Bearer {cohere_key}",
        "Content-Type": "application/json",
    }

    with httpx.Client(timeout=timeout_detik) as client:
        for model_cohere in ("command-a-03-2025", "command-r7b-12-2024"):
            try:
                payload_v2 = {
                    "model": model_cohere,
                    "temperature": temperature,
                    "max_tokens": max_tokens,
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
                print(f"[Cohere v2 {model_cohere} warning]:", e_v2)

        # Fallback terakhir ke Cohere v1 API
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
                "temperature": temperature,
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


def panggil_groq_chat(
    messages_payload: List[Dict[str, Any]],
    system_prompt: str,
    max_tokens: int = 350,
    temperature: float = 0.5,
    timeout_detik: float = 10.0,
) -> str:
    """Fallback cepat melalui Groq API (openai/gpt-oss-120b)."""
    groq_key = (os.environ.get("GROQ_API_KEY") or "").strip()
    if not groq_key:
        return ""

    msgs = [{"role": "system", "content": system_prompt}]
    for m in messages_payload:
        text_val = m.get("content", "")
        if isinstance(text_val, dict):
            text_val = text_val.get("text", "")
        msgs.append({"role": m.get("role", "user"), "content": str(text_val)})

    try:
        with httpx.Client(timeout=timeout_detik) as client:
            resp = client.post(
                "https://api.groq.com/openai/v1/chat/completions",
                headers={
                    "Authorization": f"Bearer {groq_key}",
                    "Content-Type": "application/json",
                },
                json={
                    "model": "openai/gpt-oss-120b",
                    "messages": msgs,
                    "max_tokens": max_tokens,
                    "temperature": temperature,
                },
            )
            resp.raise_for_status()
            choices = resp.json().get("choices") or []
            if choices:
                teks = str((choices[0].get("message") or {}).get("content") or "").strip()
                if teks:
                    return teks
    except Exception as eg:
        print("[Groq fallback warning]:", eg)

    return ""
