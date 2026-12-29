# Service Audio AI MeIntervUAI (services/audio_service.py)
# Standar: BE-01, BE-02, BE-03, BE-05
# Mengelola:
# 1. Text-To-Speech (TTS) Anti-Robot (Metode Pengarahan Aktor / Style Direction):
#    - Utama: Gemini 3.8 Flash TTS (gemini-3.8-flash-tts) + suara pria native Jakarta 'id-id-podcaster-1'
#    - Cadangan 1: Gemini 3.8 Flash-Lite TTS (gemini-3.8-flash-lite-tts)
#    - Cadangan 2: Microsoft Neural Bahasa Indonesia 'id-ID-ArdiNeural' via edge-tts
# 2. Speech-To-Text (STT): Groq Whisper Large V3 Turbo (~300ms) atau Web Speech API.

import asyncio
import base64
import io
import json
import logging
import os
import re
import urllib.error
import urllib.request
from typing import Literal, Optional, Tuple

from groq import Groq

logger = logging.getLogger(__name__)

KonteksSuaraBina = Literal["sapaan", "probing", "klarifikasi", "tegas_peringatan", "cek_mic"]

# Model & Suara Resmi Karakter Bina MeIntervUAI
MODEL_GEMINI_TTS_UTAMA = "gemini-3.8-flash-tts"
MODEL_GEMINI_TTS_CADANGAN = "gemini-3.8-flash-lite-tts"
SUARA_GEMINI_DEFAULT = os.getenv("BINA_GEMINI_VOICE", "id-id-podcaster-1").strip() or "id-id-podcaster-1"
SUARA_GEMINI_EN_DEFAULT = os.getenv("BINA_GEMINI_VOICE_EN", "en-us-podcaster-1").strip() or "en-us-podcaster-1"
SUARA_EDGE_DEFAULT = "id-ID-ArdiNeural"
SUARA_EDGE_EN_DEFAULT = "en-US-AndrewMultilingualNeural"

# Panduan pelafalan singkat yang disuntikkan ke speech_metadata.style (bukan merusak naskah)
PANDUAN_PELAFALAN_STYLE = [
    (r"\bmeintervuai\b", '"MeIntervUAI" dibaca "Mi Intervyu Ey Ay"'),
    (r"\bmeintervu\b", '"MeIntervU" dibaca "Mi Intervyu"'),
    (r"\bcv\b", '"CV" dibaca "si-vi"'),
    (r"\bai\b", '"AI" dibaca "ei-ai"'),
    (r"\bhrd\b", '"HRD" dibaca "ha-er-de"'),
    (r"\bhr\b", '"HR" dibaca "eic-ar"'),
    (r"\bats\b", '"ATS" dibaca "ei-ti-es"'),
    (r"\bcar\b", '"CAR" dibaca "si-ei-ar"'),
    (r"\bstar\b", '"STAR" dibaca "star"'),
    (r"\bkpi\b", '"KPI" dibaca "kei-pi-ai"'),
    (r"\broi\b", '"ROI" dibaca "ar-o-ai"'),
    (r"\bsap\b", '"SAP" dibaca "es-ei-pi"'),
    (r"\bpsak\b", '"PSAK" dibaca "pe-es-a-ka"'),
    (r"\bifrs\b", '"IFRS" dibaca "ai-ef-ar-es"'),
    (r"\bsql\b", '"SQL" dibaca "es-kiu-el"'),
    (r"\bapi\b", '"API" dibaca "ei-pi-ai"'),
    (r"\bui\b", '"UI" dibaca "yu-ai"'),
    (r"\bux\b", '"UX" dibaca "yu-eks"'),
    (r"\bbumn\b", '"BUMN" dibaca "be-u-em-en"'),
]

ARAHAN_GAYA_BINA_DEFAULT = (
    "Bacakan seperti Head of Talent Acquisition pria profesional Jakarta yang hangat, tenang, "
    "dan berwibawa saat ngobrol langsung satu lawan satu dengan kandidat di ruang wawancara, "
    "bukan seperti membaca iklan atau penyiar berita. Tempo bicara sedang dengan jeda pendek alami antarkalimat. "
    "Tanggapi secara objektif dan natural, lalu naikkan sedikit rasa ingin tahu dan ketegasan saat bertanya."
)

# Kamus Normalisasi Fonetik khusus fallback Edge-TTS (id-ID-ArdiNeural)
KAMUS_FONETIK_INGGRIS_INDONESIA = {
    r"\bmeintervuai\b": "Me Inter viyu Ey Ay",
    r"\bmeintervu\b": "Me Inter viyu",
    r"\bintervuai\b": "Inter viyu Ey Ay",
    r"\bintervu\b": "Inter viyu",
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
    r"\bdesigner\b": "Disainer",
    r"\bproduct\b": "Prodak",
    r"\bofficer\b": "Ofiser",
    r"\bsupervisor\b": "Supervaisor",
    r"\bcash flow\b": "Kesh Flou",
    r"\bbudget\b": "Bajet",
    r"\bbudgeting\b": "Bajeting",
    r"\bforecast\b": "Forkes",
    r"\bforecasting\b": "Forkesting",
    r"\bquarter\b": "Kuarter",
    r"\brevenue\b": "Refenyu",
    r"\bebitda\b": "Ibitda",
    r"\btax\b": "Teks",
    r"\bcompliance\b": "Komplayens",
    r"\bbalance sheet\b": "Belens Sit",
    r"\bgeneral ledger\b": "Jenderal Lejer",
    r"\breconciliation\b": "Rekonsiliesyen",
    r"\bcar\b": "C A R",
    r"\bsituation\b": "Sityueisyen",
    r"\btask\b": "Tesk",
    r"\baction\b": "Eksyen",
    r"\bresult\b": "Risalt",
    r"\bcontext\b": "Konteks",
    r"\bframework\b": "Fremwork",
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
    r"\bcritical thinking\b": "Kritikel tingking",
    r"\boverview\b": "Oferfyu",
    r"\bfeedback\b": "Fidbek",
    r"\bsharing\b": "Syering",
    r"\bmeeting\b": "Miting",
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
    r"\bscrum\b": "Skram",
    r"\bagile\b": "Ejail",
}


def _bersihkan_teks_dasar(teks: str) -> str:
    """Menghapus simbol markdown dan spasi berlebih tanpa mengubah kosa kata asli."""
    if not teks:
        return ""
    bersih = teks.replace("**", "").replace("*", "").replace("`", "").replace("#", "")
    bersih = re.sub(r"\s+", " ", bersih).strip()
    return bersih


def _ekstrak_kutipan_pendek(kalimat: str, maks_kata: int = 12) -> str:
    kata = kalimat.strip().split()
    if len(kata) <= maks_kata:
        return " ".join(kata)
    return " ".join(kata[:maks_kata]) + "..."


def _kumpulkan_pelafalan_relevan(teks: str) -> str:
    aturan_cocok = []
    for pola, panduan in PANDUAN_PELAFALAN_STYLE:
        if re.search(pola, teks, flags=re.IGNORECASE):
            aturan_cocok.append(panduan)
    if not aturan_cocok:
        return ""
    return " Cara baca istilah: " + ", ".join(aturan_cocok) + "."


def bangun_arahan_gaya_bina(
    teks: str,
    konteks: KonteksSuaraBina = "probing",
    bahasa: str = "id",
) -> str:
    """
    Menyusun speech_metadata.style ala sutradara mengarahkan aktor (VO Anti-Robot):
    siapa berbicara ke siapa, tempo, jeda, penekanan emosi pada kalimat penting yang dikutip,
    dan cara pelafalan istilah asing/singkatan yang muncul di naskah.
    """
    teks_bersih = _bersihkan_teks_dasar(teks)
    daftar_kalimat = [k.strip() for k in re.split(r"(?<=[.!?])\s+", teks_bersih) if k.strip()]
    kalimat_pembuka = daftar_kalimat[0] if daftar_kalimat else ""
    kalimat_tanya = next((k for k in reversed(daftar_kalimat) if k.endswith("?")), "")

    if str(bahasa).strip().lower() == "en":
        if konteks == "sapaan":
            return (
                "Speak in natural, warm, authoritative American English like a senior male Head of Talent Acquisition "
                "welcoming a job candidate one-on-one in an interview room, never like a commercial or news anchor. "
                "Use a conversational medium pace with brief natural pauses between sentences, and lift your curiosity gently on the closing question."
            )
        if konteks == "tegas_peringatan":
            return (
                "Speak in composed, firm, authoritative American English like a senior male HR interviewer calmly refocusing "
                "an evasive candidate. Never shout; slow down slightly with crisp articulation and decisive pauses."
            )
        if konteks == "klarifikasi":
            return (
                "Speak in patient, clear, supportive American English like a senior male HR mentor clarifying an interview question "
                "one-on-one. Keep the pace relaxed and natural."
            )
        if konteks == "cek_mic":
            return (
                "Speak briefly, warmly, and naturally in American English like a colleague in a meeting checking that the candidate's microphone is audible."
            )
        return (
            "Speak in natural, attentive, executive American English like a senior male Head of Talent Acquisition conducting "
            "a live one-on-one job interview. Use a steady conversational pace with short natural pauses, respond objectively, "
            "and bring focused curiosity into the final question."
        )

    pelafalan = _kumpulkan_pelafalan_relevan(teks_bersih)

    if konteks == "sapaan":
        bagian_kutipan = ""
        if kalimat_pembuka:
            bagian_kutipan += f' Mulai dengan senyum hangat dan bersahabat di "{_ekstrak_kutipan_pendek(kalimat_pembuka)}".'
        if kalimat_tanya and kalimat_tanya != kalimat_pembuka:
            bagian_kutipan += f' Lalu naikkan sedikit nada penasaran yang ramah saat bertanya "{_ekstrak_kutipan_pendek(kalimat_tanya)}".'
        return (
            "Bacakan seperti Head of Talent Acquisition pria profesional dari Jakarta yang ramah, hangat, dan santai "
            "saat menyambut kandidat secara langsung satu lawan satu di ruang wawancara, bukan seperti iklan atau penyiar berita. "
            "Tempo sedang mengalir alami dengan jeda pendek antarkalimat."
            f"{bagian_kutipan}{pelafalan}"
        )

    if konteks == "tegas_peringatan":
        bagian_kutipan = ""
        if kalimat_pembuka:
            bagian_kutipan += f' Beri penekanan serius, tenang, dan berwibawa tanpa berteriak pada "{_ekstrak_kutipan_pendek(kalimat_pembuka)}".'
        if kalimat_tanya and kalimat_tanya != kalimat_pembuka:
            bagian_kutipan += f' Lalu kembali netral dan tegas saat mengulang pertanyaan "{_ekstrak_kutipan_pendek(kalimat_tanya)}".'
        return (
            "Bacakan seperti pewawancara HR senior Jakarta yang tegas, tenang, tapi serius menegur kandidat agar kembali fokus, "
            "bukan marah berteriak melainkan berwibawa dan langsung ke inti. "
            "Tempo sedikit melambat dengan artikulasi jelas dan jeda singkat yang tegas."
            f"{bagian_kutipan}{pelafalan}"
        )

    if konteks == "klarifikasi":
        bagian_kutipan = ""
        if kalimat_tanya:
            bagian_kutipan = f' Setelah menjelaskan dengan sabar, arahkan balik dengan ramah pada "{_ekstrak_kutipan_pendek(kalimat_tanya)}".'
        return (
            "Bacakan seperti mentor HR senior Jakarta yang sabar, jelas, dan suportif saat menjawab pertanyaan klarifikasi kandidat. "
            "Tempo bicara santai dan sedikit lebih pelan agar mudah dipahami, bukan kaku seperti membaca teks buku."
            f"{bagian_kutipan}{pelafalan}"
        )

    if konteks == "cek_mic":
        return (
            "Bacakan singkat, santai, dan ramah seperti rekan bicara di ruang rapat yang memastikan suara mikrofon sudah terdengar jelas. "
            "Tempo sedang dan natural tanpa nada iklan."
            f"{pelafalan}"
        )

    # Default: probing / dialog wawancara normal
    bagian_kutipan = ""
    if kalimat_tanya:
        bagian_kutipan = f' Tanggapi dengan tenang dan objektif, lalu naikkan sedikit rasa ingin tahu yang fokus di kalimat "{_ekstrak_kutipan_pendek(kalimat_tanya)}".'
    return (
        "Bacakan seperti Head of Talent Acquisition pria profesional Jakarta yang menyimak serius dan ngobrol langsung "
        "satu lawan satu dengan kandidat di ruang wawancara, bukan seperti membaca iklan atau berita. "
        "Tempo bicara sedang, natural, dan mengalir dengan jeda pendek alami antarkalimat."
        f"{bagian_kutipan}{pelafalan}"
    )


def siapkan_naskah_gemini_tts(teks: str) -> str:
    """
    Membersihkan naskah untuk Gemini 3.8 TTS (verbatim transcript) dan menyisipkan
    jeda mikro alami (<short pause>) sebelum kalimat tanya terakhir agar tidak terburu-buru.
    """
    teks_bersih = _bersihkan_teks_dasar(teks)
    if not teks_bersih:
        return ""

    daftar_kalimat = [k.strip() for k in re.split(r"(?<=[.!?])\s+", teks_bersih) if k.strip()]
    if len(daftar_kalimat) >= 2 and daftar_kalimat[-1].endswith("?"):
        return " ".join(daftar_kalimat[:-1]) + " <short pause> " + daftar_kalimat[-1]
    return teks_bersih


def normalisasi_teks_untuk_suara(teks: str) -> str:
    """
    Normalisasi fonetik G2P khusus untuk fallback Edge-TTS agar istilah Inggris lebih mudah dibaca.
    Tidak dipakai untuk Gemini 3.8 TTS karena Gemini membaca pelafalan dari speech_metadata.style.
    """
    teks_hasil = _bersihkan_teks_dasar(teks)
    if not teks_hasil:
        return ""
    for pola, pengganti in KAMUS_FONETIK_INGGRIS_INDONESIA.items():
        teks_hasil = re.sub(pola, pengganti, teks_hasil, flags=re.IGNORECASE)
    return teks_hasil


async def sintesis_suara_edgetts_bytes(
    teks: str,
    voice: str = SUARA_EDGE_DEFAULT,
    bahasa: str = "id",
) -> bytes:
    """Sintesis suara cadangan menggunakan Microsoft Neural (id-ID-ArdiNeural / en-US-AndrewMultilingualNeural)."""
    import edge_tts

    is_en = str(bahasa).strip().lower() == "en"
    voice_final = SUARA_EDGE_EN_DEFAULT if is_en else voice
    teks_bersih = _bersihkan_teks_dasar(teks) if is_en else normalisasi_teks_untuk_suara(teks)
    communicate = edge_tts.Communicate(teks_bersih, voice=voice_final, rate="+2%", pitch="+0Hz")
    audio_buffer = bytearray()
    async for chunk in communicate.stream():
        if chunk["type"] == "audio":
            audio_buffer.extend(chunk["data"])
    return bytes(audio_buffer)


def _ambil_daftar_gemini_keys() -> list[str]:
    kandidat = [
        os.environ.get("GEMINI_API_KEY", "").strip(),
        os.environ.get("GOOGLE_API_KEY_1", "").strip(),
        os.environ.get("GOOGLE_API_KEY_2", "").strip(),
    ]
    hasil: list[str] = []
    for k in kandidat:
        if k and k not in hasil:
            hasil.append(k)
    return hasil


def _sintesis_gemini_tts_sync(
    teks: str,
    style_arahan: str,
    voice: str = SUARA_GEMINI_DEFAULT,
    model: str = MODEL_GEMINI_TTS_UTAMA,
) -> Optional[Tuple[bytes, str]]:
    """
    Sintesis suara ekspresif anti-robot menggunakan Gemini 3.8 TTS (Interactions API)
    dengan speech_metadata.style dan rotasi API key otomatis.
    Mengembalikan tuple (audio_bytes, mime_type) atau None.
    """
    daftar_key = _ambil_daftar_gemini_keys()
    if not daftar_key:
        return None

    naskah_verbatim = siapkan_naskah_gemini_tts(teks)
    if not naskah_verbatim:
        return None

    url = "https://generativelanguage.googleapis.com/v1beta/interactions"
    payload = {
        "model": model,
        "input": [
            {
                "type": "user_input",
                "content": [
                    {
                        "type": "text",
                        "text": naskah_verbatim,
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
            "speech_config": [{"voice": voice}],
        },
    }
    body_bytes = json.dumps(payload).encode("utf-8")

    res = None
    last_err: Optional[Exception] = None
    for idx, api_key in enumerate(daftar_key):
        try:
            req = urllib.request.Request(
                url,
                data=body_bytes,
                headers={
                    "x-goog-api-key": api_key,
                    "Content-Type": "application/json",
                },
                method="POST",
            )
            with urllib.request.urlopen(req, timeout=25) as resp:
                res = json.loads(resp.read().decode("utf-8"))
            break
        except urllib.error.HTTPError as exc:
            err_snippet = exc.read().decode("utf-8", errors="ignore")[:200]
            logger.warning("Gemini TTS (%s) key#%d HTTP %s: %s", model, idx + 1, exc.code, err_snippet)
            last_err = exc
        except Exception as exc:
            logger.warning("Gemini TTS (%s) key#%d error: %s", model, idx + 1, exc)
            last_err = exc

    if not res:
        if last_err:
            raise last_err
        return None

    audio_b64 = ""
    mime_type = "audio/wav"

    if isinstance(res.get("output_audio"), dict) and res["output_audio"].get("data"):
        audio_b64 = res["output_audio"]["data"]
        mime_type = res["output_audio"].get("mime_type") or mime_type

    if not audio_b64:
        for step in res.get("steps", []):
            for item in step.get("content", []):
                if item.get("type") == "audio" and item.get("data"):
                    audio_b64 = item["data"]
                    mime_type = item.get("mime_type") or mime_type
                    break
            if audio_b64:
                break

    if not audio_b64:
        return None

    return base64.b64decode(audio_b64), mime_type


async def sintesis_suara_bina_base64(
    teks: str,
    style_arahan: Optional[str] = None,
    konteks: KonteksSuaraBina = "probing",
    bahasa: str = "id",
) -> str:
    """
    Mengubah teks ucapan Bina menjadi Data URL audio siap putar di browser.
    Urutan prioritas anti-robot:
    1. Gemini 3.8 Flash TTS (voice ID / EN + arahan gaya aktor)
    2. Gemini 3.8 Flash-Lite TTS (cadangan cepat jika model utama limit/timeout)
    3. Edge-TTS (id-ID-ArdiNeural / en-US-AndrewMultilingualNeural) bila seluruh API key Gemini tidak tersedia
    """
    if not teks or not teks.strip():
        return ""

    is_en = str(bahasa).strip().lower() == "en"
    voice_aktif = (
        (os.getenv("BINA_GEMINI_VOICE_EN", SUARA_GEMINI_EN_DEFAULT).strip() or SUARA_GEMINI_EN_DEFAULT)
        if is_en
        else (os.getenv("BINA_GEMINI_VOICE", SUARA_GEMINI_DEFAULT).strip() or SUARA_GEMINI_DEFAULT)
    )
    gaya_final = (
        style_arahan.strip()
        if style_arahan and style_arahan.strip()
        else bangun_arahan_gaya_bina(teks, konteks=konteks, bahasa="en" if is_en else "id")
    )

    # 1 & 2. Coba Gemini 3.8 Flash TTS lalu fallback ke Flash-Lite TTS secara non-blocking
    for model_tts in (MODEL_GEMINI_TTS_UTAMA, MODEL_GEMINI_TTS_CADANGAN):
        try:
            hasil = await asyncio.to_thread(
                _sintesis_gemini_tts_sync,
                teks,
                gaya_final,
                voice_aktif,
                model_tts,
            )
            if hasil:
                audio_bytes, mime_type = hasil
                encoded = base64.b64encode(audio_bytes).decode("utf-8")
                return f"data:{mime_type};base64,{encoded}"
        except Exception as exc:
            logger.warning("Gagal sintesis Bina via %s, mencoba cadangan: %s", model_tts, exc)

    # 3. Fallback terakhir: Edge-TTS (id-ID-ArdiNeural / en-US-AndrewMultilingualNeural)
    try:
        mp3_bytes = await sintesis_suara_edgetts_bytes(
            teks,
            voice=SUARA_EDGE_EN_DEFAULT if is_en else SUARA_EDGE_DEFAULT,
            bahasa="en" if is_en else "id",
        )
        encoded = base64.b64encode(mp3_bytes).decode("utf-8")
        return f"data:audio/mp3;base64,{encoded}"
    except Exception as e_edge:
        logger.error("Seluruh engine TTS (Gemini & EdgeTTS) gagal: %s", e_edge)
        return ""


def _ambil_field_segmen(segmen: Any, kunci: str, default: float) -> float:
    """Membaca properti numerik segmen Whisper (mendukung dict maupun object SDK)."""
    nilai = segmen.get(kunci, default) if isinstance(segmen, dict) else getattr(segmen, kunci, default)
    try:
        return float(nilai)
    except (TypeError, ValueError):
        return default


def _apakah_segmen_whisper_hening(segments: Any) -> bool:
    """Mendeteksi audio hening / noise murni dari metadata verbose_json Whisper."""
    if not segments:
        return False
    daftar = list(segments)
    if not daftar:
        return False
    for seg in daftar:
        no_speech = _ambil_field_segmen(seg, "no_speech_prob", 0.0)
        avg_logprob = _ambil_field_segmen(seg, "avg_logprob", 0.0)
        terdeteksi_hening = (no_speech >= 0.70) or (no_speech >= 0.55 and avg_logprob <= -1.0)
        if not terdeteksi_hening:
            return False
    return True


def transkripsi_suara_groq(
    file_bytes: bytes,
    filename: str = "kandidat_audio.webm",
    context_prompt: str = "",
    bahasa: str = "id",
) -> str:
    """
    Mengubah audio kandidat menjadi teks menggunakan Groq API (whisper-large-v3-turbo).
    Menyertakan prompt konteks wawancara serta filter hening berbasis no_speech_prob verbose_json.
    """
    groq_api_key = os.environ.get("GROQ_API_KEY")
    if not groq_api_key:
        raise ValueError("GROQ_API_KEY belum dikonfigurasi di environment backend.")

    is_en = str(bahasa).strip().lower() == "en"
    client = Groq(api_key=groq_api_key)
    file_obj = (filename, io.BytesIO(file_bytes))
    prompt_default = (
        "Professional job interview in English. Common terms: CV, resume, MeIntervUAI, "
        "STAR, CAR, KPI, ROI, SQL, API, architecture, sprint, deployment, audit, budget."
        if is_en
        else "Wawancara kerja profesional dalam Bahasa Indonesia. "
        "Istilah umum: CV, MeIntervUAI, Senior Accounting, Financial Controller, "
        "audit, budget, closing, SAP, CAR, STAR."
    )

    transcription = client.audio.transcriptions.create(
        file=file_obj,
        model="whisper-large-v3-turbo",
        response_format="verbose_json",
        language="en" if is_en else "id",
        prompt=context_prompt or prompt_default,
        temperature=0.0,
    )

    segments = getattr(transcription, "segments", None)
    if _apakah_segmen_whisper_hening(segments):
        return ""

    teks = (getattr(transcription, "text", "") or "").strip()
    if not re.search(r"[a-zA-Z0-9]", teks):
        return ""
    return teks
