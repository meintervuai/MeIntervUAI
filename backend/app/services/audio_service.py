# Service Audio AI MeIntervUAI (services/audio_service.py)
# Standar: BE-01, BE-02, BE-03, BE-05
# Mengelola:
# 1. Text-To-Speech (TTS):
#    - Model Resmi: Microsoft Neural Multilingual 'en-US-BrianMultilingualNeural' via edge-tts (Gratis, Cepat <1s, Native ID-EN)
# 2. Speech-To-Text (STT): Menggunakan Groq Whisper Large V3 Turbo (~300ms) atau Direct Web Speech API.

import os
import io
import re
import json
import wave
import base64
import asyncio
import urllib.request
from typing import Optional
from groq import Groq

# Model Suara Resmi Karakter Bina MeIntervUAI
# Primary: Gemini 3.8 Flash TTS dengan arahan gaya baca (Anti-Robot Style Direction)
# Fallback: Microsoft Neural Multilingual 'en-US-BrianMultilingualNeural' via edge-tts
SUARA_GEMINI_DEFAULT = "Charon"
SUARA_EDGE_DEFAULT = "en-US-BrianMultilingualNeural"

ARAHAN_GAYA_BINA_DEFAULT = (
    "Bacakan sebagai Head of Talent Acquisition senior yang hangat, tenang, dan berwibawa saat mewawancarai kandidat secara langsung. "
    "Gunakan gaya bicara percakapan tatap muka yang natural, bukan seperti membaca iklan atau berita. "
    "Tempo sedang dengan jeda pendek yang alami antar kalimat. "
    "Nadanya ramah saat menyapa atau merespons, lalu sedikit tegas dan penasaran saat mengajukan pertanyaan. "
    "Ucapkan 'MeIntervUAI' sebagai 'Mi Intervyu Ey Ay', 'CV' sebagai 'si-vi', dan 'AI' sebagai 'ei-ai'."
)

# Kamus Normalisasi Fonetik Profesional (Grapheme-to-Phoneme / G2P)
# Menyelaraskan istilah kerja, jabatan, dan istilah teknis bahasa Inggris agar diucapkan
# secara fasih dan natural oleh mesin TTS fallback Bahasa Indonesia (id-ID-ArdiNeural) tanpa terdengar kaku.
KAMUS_FONETIK_INGGRIS_INDONESIA = {
    # 1. Branding Resmi MeIntervUAI ("Me" "Inter" "v" "YOU" "AI")
    r"\bmeintervuai\b": "Me Inter viyu Ey Ay",
    r"\bmeintervu\b": "Me Inter viyu",
    r"\bintervuai\b": "Inter viyu Ey Ay",
    r"\bintervu\b": "Inter viyu",

    # 2. Posisi, Jabatan & Level Karir
    r"\baccounting\b": "Ekaunting",
    r"\baccountant\b": "Ekauntan",
    r"\bcontroller\b": "Kontroler",
    r"\bfinancial\b": "Finensyel",
    r"\bfinance\b": "Fainens",
    r"\banalyst\b": "Enelis",
    r"\bdeveloper\b": "Defelofer",
    r"\bengineer\b": "Enjiner",
    r"\bengineering\b": "Enjiniring",
    r"\bsoftware\b": "Softwer",
    r"\bhardware\b": "Hardwer",
    r"\bmanager\b": "Menejer",
    r"\bproject management\b": "Projek Menejmen",
    r"\bproject\b": "Projek",
    r"\blead\b": "Lid",
    r"\bleader\b": "Lider",
    r"\bhead of\b": "Hed of",
    r"\btalent acquisition\b": "Telent Ekuisisyen",
    r"\brecruiter\b": "Rikruter",
    r"\bhuman resources\b": "Hyumen Risorsis",
    r"\bhr\b": "Eych Ar",
    r"\bhrd\b": "Ha Er De",
    r"\bmarketing\b": "Marketing",
    r"\bdesigner\b": "Disainer",
    r"\bproduct\b": "Prodak",
    r"\bofficer\b": "Ofiser",
    r"\bsupervisor\b": "Supervaisor",

    # 3. Metrik, Istilah Bisnis, Keuangan & Operasional
    r"\bcash flow\b": "Kesh Flou",
    r"\bbudget\b": "Bajet",
    r"\bbudgeting\b": "Bajeting",
    r"\bforecast\b": "Forkes",
    r"\bforecasting\b": "Forkesting",
    r"\bquarter\b": "Kuarter",
    r"\brevenue\b": "Refenyu",
    r"\bprofit\b": "Profit",
    r"\bebitda\b": "Ibitda",
    r"\baudit\b": "Audit",
    r"\bauditing\b": "Auditing",
    r"\bauditor\b": "Auditor",
    r"\btax\b": "Teks",
    r"\bcompliance\b": "Komplayens",
    r"\bbalance sheet\b": "Belens Sit",
    r"\bgeneral ledger\b": "Jenderal Lejer",
    r"\breconciliation\b": "Rekonsiliesyen",

    # 4. Metode Wawancara & Evaluasi
    r"\bstar\b": "Star",
    r"\bcar\b": "C A R",
    r"\bsituation\b": "Sityueisyen",
    r"\btask\b": "Tesk",
    r"\baction\b": "Eksyen",
    r"\bresult\b": "Risalt",
    r"\bcontext\b": "Konteks",
    r"\bframework\b": "Fremwork",
    r"\bportfolio\b": "Portofolio",
    r"\bresume\b": "Resyume",
    r"\bcurriculum vitae\b": "Kurikulum Vite",
    r"\bcv\b": "Si Vi",
    r"\bats\b": "Ey Ti Es",
    r"\bdeadline\b": "Dedlain",
    r"\bmilestone\b": "Mailstoun",
    r"\bteamwork\b": "Tim work",
    r"\bleadership\b": "Lidersyip",
    r"\bsoft skills?\b": "Soft skil",
    r"\bhard skills?\b": "Hard skil",
    r"\bproblem solving\b": "Problem solving",
    r"\bcritical thinking\b": "Kritikel tingking",
    r"\boverview\b": "Oferfyu",
    r"\bfeedback\b": "Fidbek",
    r"\bsharing\b": "Syering",
    r"\bmeeting\b": "Miting",

    # 5. Teknologi & Coding (Tech & Engineering)
    r"\bai\b": "Ey Ay",
    r"\bapi\b": "Ey Pi Ay",
    r"\bui\b": "Yu Ay",
    r"\bux\b": "Yu Eks",
    r"\bdatabase\b": "Deitabeis",
    r"\bbackend\b": "Bek end",
    r"\bfrontend\b": "Front end",
    r"\bfullstack\b": "Ful stek",
    r"\bcloud\b": "Klaud",
    r"\bdevops\b": "Def Ops",
    r"\bgithub\b": "Git Hab",
    r"\bgit\b": "Git",
    r"\bpython\b": "Paifon",
    r"\bjavascript\b": "Jafaskrip",
    r"\btypescript\b": "Taipskrip",
    r"\breact\b": "Riekt",
    r"\bvue\b": "Vyu",
    r"\bnext\.js\b": "Neks Je Es",
    r"\bnode\.js\b": "Noud Je Es",
    r"\bdocker\b": "Doker",
    r"\bkubernetes\b": "Kubernitis",
    r"\bmachine learning\b": "Mesyin lerning",
    r"\bdeep learning\b": "Dip lerning",
    r"\bprompt engineering\b": "Promt enjiniring",
    r"\bsprint\b": "Sprint",
    r"\bscrum\b": "Skram",
    r"\bagile\b": "Ejail",
}

def normalisasi_teks_untuk_suara(teks: str) -> str:
    """
    Menormalkan teks sebelum disintesis oleh TTS agar pelafalan kata bahasa Inggris
    dan istilah teknis diucapkan dengan intonasi fasih, alami, dan tidak kaku.
    """
    if not teks:
        return ""

    import re
    teks_hasil = teks.replace("**", "").replace("*", "").replace("`", "").replace("#", "").strip()

    # Terapkan pemetaan fonetik regex case-insensitive
    for pola, pengganti in KAMUS_FONETIK_INGGRIS_INDONESIA.items():
        teks_hasil = re.sub(pola, pengganti, teks_hasil, flags=re.IGNORECASE)

    return teks_hasil

async def sintesis_suara_edgetts_bytes(teks: str, voice: str = SUARA_EDGE_DEFAULT) -> bytes:
    """
    Sintesis suara fallback menggunakan Microsoft Neural Multilingual (en-US-BrianMultilingualNeural).
    Menerapkan normalisasi fonetik agar pelafalan istilah teknis & bahasa Inggris lebih natural.
    """
    import edge_tts
    teks_bersih = normalisasi_teks_untuk_suara(teks)

    communicate = edge_tts.Communicate(teks_bersih, voice=voice, rate="+4%", pitch="+0Hz")
    audio_buffer = bytearray()
    async for chunk in communicate.stream():
        if chunk["type"] == "audio":
            audio_buffer.extend(chunk["data"])
    return bytes(audio_buffer)


def _sintesis_gemini_tts_sync(
    teks: str,
    style_arahan: str = ARAHAN_GAYA_BINA_DEFAULT,
    voice: str = SUARA_GEMINI_DEFAULT,
) -> Optional[bytes]:
    """
    Sintesis suara ekspresif anti-robot menggunakan Gemini 3.8 Flash TTS (Interactions API)
    dengan speech_metadata style instruction layaknya mengarahkan aktor.
    Mencoba rotasi GEMINI_API_KEY / GOOGLE_API_KEY_1 / GOOGLE_API_KEY_2 agar suara konsisten.
    """
    kandidat_keys = [
        os.environ.get("GEMINI_API_KEY", "").strip(),
        os.environ.get("GOOGLE_API_KEY_1", "").strip(),
        os.environ.get("GOOGLE_API_KEY_2", "").strip(),
    ]
    daftar_key = []
    for k in kandidat_keys:
        if k and k not in daftar_key:
            daftar_key.append(k)
    if not daftar_key:
        return None

    teks_bersih = teks.replace("**", "").replace("*", "").replace("`", "").replace("#", "").strip()
    if not teks_bersih:
        return None

    url = "https://generativelanguage.googleapis.com/v1beta/interactions"
    payload = {
        "model": "gemini-3.8-flash-tts",
        "input": [
            {
                "type": "user_input",
                "content": [
                    {
                        "type": "text",
                        "text": teks_bersih,
                        "annotations": [
                            {
                                "type": "speech_metadata",
                                "style": style_arahan,
                            }
                        ],
                    }
                ],
            }
        ],
        "response_format": {"type": "audio"},
        "generation_config": {
            "speech_config": [{"voice": voice}]
        },
    }

    res = None
    last_err = None
    for api_key in daftar_key:
        try:
            req = urllib.request.Request(
                url,
                data=json.dumps(payload).encode("utf-8"),
                headers={
                    "x-goog-api-key": api_key,
                    "Content-Type": "application/json",
                },
                method="POST",
            )
            with urllib.request.urlopen(req, timeout=20) as resp:
                res = json.loads(resp.read().decode("utf-8"))
            break
        except Exception as exc:
            last_err = exc
            continue

    if not res:
        if last_err:
            raise last_err
        return None

    # Ekstrak audio base64 dari output_audio atau steps[].content[]
    audio_b64 = ""
    if isinstance(res.get("output_audio"), dict):
        audio_b64 = res["output_audio"].get("data", "")

    if not audio_b64:
        for step in res.get("steps", []):
            for item in step.get("content", []):
                if item.get("type") == "audio" and item.get("data"):
                    audio_b64 = item["data"]
                    break
            if audio_b64:
                break

    if not audio_b64:
        return None
    return base64.b64decode(audio_b64)


async def sintesis_suara_bina_base64(
    teks: str,
    style_arahan: str = ARAHAN_GAYA_BINA_DEFAULT,
) -> str:
    """
    Mengubah teks ucapan Bina menjadi string Base64 Data URL audio siap putar di browser.
    Menggunakan 1 suara tunggal yang 100% konsisten ('en-US-BrianMultilingualNeural' via edge-tts)
    dengan normalisasi fonetik agar karakter suara tidak pernah berubah-ubah di tengah sesi.
    """
    if not teks or not teks.strip():
        return ""

    try:
        mp3_bytes = await sintesis_suara_edgetts_bytes(teks, voice=SUARA_EDGE_DEFAULT)
        encoded = base64.b64encode(mp3_bytes).decode("utf-8")
        return f"data:audio/mp3;base64,{encoded}"
    except Exception as e_edge:
        print("[EdgeTTS] Error:", e_edge)
        return ""

def transkripsi_suara_groq(
    file_bytes: bytes,
    filename: str = "kandidat_audio.webm",
    context_prompt: str = "",
) -> str:
    """
    Mengubah audio kandidat menjadi teks menggunakan Groq API (whisper-large-v3-turbo).
    Menyertakan prompt konteks wawancara agar istilah campuran Indonesia-Inggris akurat.
    """
    groq_api_key = os.environ.get("GROQ_API_KEY")
    if not groq_api_key:
        raise ValueError("GROQ_API_KEY belum dikonfigurasi di environment backend.")

    client = Groq(api_key=groq_api_key)
    file_obj = (filename, io.BytesIO(file_bytes))
    prompt_default = (
        "Wawancara kerja profesional dalam Bahasa Indonesia. "
        "Istilah umum: CV, MeIntervUAI, Senior Accounting, Financial Controller, "
        "audit, budget, closing, SAP, CAR, STAR."
    )

    transcription = client.audio.transcriptions.create(
        file=file_obj,
        model="whisper-large-v3-turbo",
        response_format="verbose_json",
        language="id",
        prompt=context_prompt or prompt_default,
        temperature=0.0
    )

    return transcription.text.strip()
