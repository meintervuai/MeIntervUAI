# Modul Guardrail Deterministik & Shadow Signal Bina (bina_guardrail.py)
# Deteksi klarifikasi, minta ulang, OOT beruntun, shadow signal HR,
# detektor jawaban ngasal (0 token, 0 LLM call), dan pembangun respon tegas bereskalasi.

import re
from typing import Any, Dict, List, Optional

_ISTILAH_KERJA_UMUM = {
    "closing", "roi", "kpi", "okr", "sprint", "agile", "database", "server",
    "api", "marketing", "sales", "budget", "deadline", "rekrutmen", "payroll",
    "audit", "invoice", "stok", "gudang", "produksi", "seo", "ads", "campaign",
    "brief", "desain", "testing", "deploy", "maintenance", "troubleshooting",
    "rekonsiliasi", "akuntansi", "pajak", "vendor", "tender", "logistik",
}

_SINGKATAN_TEKNIS_AMAN = {
    "sql", "php", "aws", "gcp", "css", "html", "jwt", "xml", "yaml", "json",
    "rest", "grpc", "ci", "cd", "qa", "qc", "ui", "ux", "pm", "hr", "hrd",
    "erp", "sap", "crm", "b2b", "b2c", "saas", "bumn", "psak", "ifrs", "gaap",
    "roi", "kpi", "okr", "npm", "git", "ssh", "tls", "ssl", "tcp", "dns",
    "cdn", "etl", "bi", "ml", "ai", "llm", "nlp", "cv", "pdf", "ppt", "xls",
    "s1", "s2", "s3", "d3", "d4", "smk", "sma", "sdk", "cli", "orm", "mvc",
    "tdd", "ddd", "k8s", "vps", "vm", "os", "db", "rds", "s3", "ec2", "iam",
}

_KATA_GENERIK_ENTITAS = {
    "saya", "waktu", "tahun", "dulu", "kemarin", "sekarang", "indonesia",
    "tbk", "dan", "group", "grup", "persero",
}

_POLA_KONTEKS_EKSTERNAL_PT = re.compile(
    r"(?:klien|client|vendor|partner|mitra|pelanggan|customer|melamar|lamar|"
    r"tujuan|target|kerja\s+sama|bekerja\s+sama|proyek\s+(?:dengan|untuk|di)|"
    r"audit\s+(?:di|untuk)|kompetitor|pesaing|supplier|pemasok|bermitra\s+dengan|"
    r"mengintegrasikan\s+dengan|perusahaan\s+tujuan)\s+(?:di\s+|ke\s+|dengan\s+|untuk\s+)?$",
    re.IGNORECASE,
)

_ALASAN_PER_MODE: Dict[str, Dict[str, str]] = {
    "GIBBERISH": {
        "teks": "Jawaban Anda hanya berupa tulisan acak yang tidak membentuk kalimat yang dapat dipahami",
        "suara": "Ucapan Anda tidak membentuk kalimat yang dapat saya pahami",
        "video": "Ucapan Anda di depan kamera tidak membentuk kalimat yang dapat saya pahami",
    },
    "KOSONG": {
        "teks": "Anda tidak memberikan jawaban tertulis apa pun yang dapat saya nilai",
        "suara": "Anda tidak memberikan jawaban lisan apa pun yang dapat saya nilai",
        "video": "Anda tidak memberikan jawaban apa pun yang dapat saya nilai selama sesi video ini",
    },
    "SAPAAN_MENGHINDAR": {
        "teks": "Anda hanya menuliskan sapaan, padahal pertanyaan inti sudah saya ajukan",
        "suara": "Anda hanya mengucapkan sapaan, padahal pertanyaan inti sudah saya ajukan",
        "video": "Anda hanya mengucapkan sapaan di depan kamera, padahal pertanyaan inti sudah saya ajukan",
    },
}


def deteksi_pertanyaan_klarifikasi_kandidat(teks: str) -> bool:
    """Mendeteksi apakah kandidat sedang bertanya balik / meminta klarifikasi konsep (ID / EN)."""
    t = (teks or "").strip().lower()
    pola_tanya = [
        r"boleh(\s+saya)?\s+tanya", r"bisa(\s+tolong)?\s+dijelaskan",
        r"maksud(nya| dari)?\s+", r"seperti apa( ya)?\??$",
        r"apa(\s+yang\s+dimaksud(\s+dengan)?)", r"apa(\s+itu)\s+",
        r"bagaimana(\s+maksudnya)", r"artinya\s+apa",
        r"kurang\s+paham", r"belum\s+paham", r"tidak\s+paham", r"gak\s+paham",
        r"masih\s+bingung", r"kurang\s+jelas", r"belum\s+jelas",
        r"bisa\s+beri\s+contoh", r"contohnya\s+seperti\s+apa",
        r"(ulang|ulangi|diulang|tulang)(\s+\w+){0,3}\s*pertanyaan",
        r"pertanyaan(nya| anda)?(\s+tadi|\s+itu)?\s+apa",
        r"minta\s+(kembali\s+)?pertanyaan", r"bisa\s+diulangi",
        r"(could|can)\s+you\s+(please\s+)?(clarify|explain|repeat|rephrase)",
        r"what\s+do\s+you\s+mean", r"what\s+does\s+.+\s+mean",
        r"(didn't|did\s+not|don't|do\s+not)\s+(understand|catch|hear)",
        r"say\s+that\s+again", r"come\s+again\??$", r"^pardon\??$",
    ]
    return any(re.search(p, t) for p in pola_tanya)


def deteksi_minta_ulang_atau_bingung(teks: str) -> bool:
    """Mendeteksi secara spesifik apakah kandidat meminta mengulang pertanyaan (ID / EN)."""
    t = (teks or "").strip().lower()
    pola_ulang_bingung = [
        r"(ulang|ulangi|diulang|tulang)(\s+\w+){0,3}\s*pertanyaan",
        r"pertanyaan(nya| anda)?(\s+tadi|\s+itu)?\s+apa",
        r"minta\s+(kembali\s+)?pertanyaan", r"bisa\s+diulangi",
        r"kurang\s+jelas", r"belum\s+jelas", r"masih\s+bingung",
        r"(kurang|belum|tidak|gak)\s+paham",
        r"jelaskan\s+(kembali\s+)?pertanyaan",
        r"(could|can)\s+you\s+(please\s+)?(repeat|rephrase)(\s+the\s+question|\s+that)?",
        r"(repeat|rephrase)\s+(the\s+)?question",
        r"(didn't|did\s+not)\s+(catch|hear|get)\s+(the\s+question|that)",
        r"say\s+that\s+again", r"i('m|\s+am)\s+confused", r"^pardon\??$",
    ]
    return any(re.search(p, t) for p in pola_ulang_bingung)


def hitung_oot_beruntun(riwayat_chat: List[Dict[str, Any]]) -> int:
    """Menghitung berapa kali berturut-turut Bina menegur karena belum menjawab (ID / EN)."""
    frasa_oot = [
        "belum menjawab pertanyaan", "belum menyentuh substansi",
        "tidak menjawab pertanyaan", "simulasi wawancara profesional",
        "peringatan pertama", "peringatan kedua", "peringatan ketiga",
        "merusak kredibilitas", "tidak saya nilai",
        "does not directly address", "does not answer my question",
        "cannot evaluate it yet", "cannot score it", "final warning",
    ]
    hitungan = 0
    for msg in reversed(riwayat_chat or []):
        if msg.get("pengirim") in ["pewawancara", "assistant"]:
            low = (msg.get("teks") or "").lower()
            if any(f in low for f in frasa_oot):
                hitungan += 1
            else:
                break
    return hitungan


def apakah_pesan_meta_audio_bina(teks: str) -> bool:
    """Mendeteksi pesan teknis Bina (minta ulang suara / cek mic) agar tidak menimpa pertanyaan inti."""
    low = (teks or "").strip().lower()
    if not low:
        return False
    frasa_audio_meta = (
        "suara anda tadi belum tertangkap",
        "suara anda belum terdengar jelas",
        "suara anda sudah terdengar jelas",
        "bisa tolong ulangi jawaban anda",
        "your audio didn't come through",
        "your audio comes through clearly",
        "could you please repeat your answer",
    )
    return any(f in low for f in frasa_audio_meta)


def cari_pertanyaan_wawancara_terakhir(riwayat_chat: List[Dict[str, Any]]) -> str:
    """Mencari pertanyaan wawancara substantif terakhir dari Bina."""
    frasa_meta = [
        "memastikan anda telah menjawab", "mengulangi jawaban anda",
        "suara anda tadi belum tertangkap", "memastikan bahwa saya dapat mendengar",
        "mengulangi pertanyaan saya", "belum menyentuh substansi pertanyaan",
        "merusak kredibilitas", "peringatan pertama", "peringatan kedua",
        "peringatan ketiga", "penilaian akhir", "tidak saya nilai",
        "does not directly address", "cannot evaluate it yet", "final warning",
    ]
    for msg in reversed(riwayat_chat or []):
        if msg.get("pengirim") in ["pewawancara", "assistant"]:
            teks = (msg.get("teks") or "").strip()
            if not teks:
                continue
            low = teks.lower()
            if apakah_pesan_meta_audio_bina(teks) or any(fm in low for fm in frasa_meta):
                continue
            return teks
    return "Boleh ceritakan pengalaman kerja paling relevan dan motivasi Anda melamar posisi ini?"


def analisis_sinyal_jawaban(jawaban_kandidat: str) -> Optional[str]:
    """Shadow Signal Detector (0ms, 0 token tambahan) untuk branching taktis HR (ID / EN)."""
    j = (jawaban_kandidat or "").strip().lower()
    if not j:
        return None
    if any(k in j for k in [
        "bukan ranah saya", "bukan di lana saya", "bukan bidang saya", "no comment",
        "not my job", "not my responsibility", "outside my scope",
    ]):
        return "ELAK_RANAH"
    if any(k in j for k in [
        "salah tim", "tim lain lambat", "rekan kerja", "atasan lama", "gara-gara tim", "bos saya dulu",
        "my team's fault", "teammates were slow", "blamed my", "my old boss",
    ]):
        return "BLAMING"
    if any(k in j for k in [
        "bos toxic", "atasan toxic", "gaji kecil banget", "kantor lama jelek", "perusahaan lama buruk",
        "toxic boss", "toxic manager", "terrible company", "horrible workplace",
    ]):
        return "RESIGN_EMOSI"
    if any(k in j for k in [
        "perfeksionis", "tidak pernah gagal", "gak pernah gagal", "terlalu pekerja keras",
        "perfectionist", "never failed", "i work too hard", "too hardworking",
    ]):
        return "KLISE_TEMPLATE"
    if (len(re.findall(r"\bkami\b", j)) >= 2 and len(re.findall(r"\bsaya\b", j)) == 0) or (
        len(re.findall(r"\bwe\b", j)) >= 2 and len(re.findall(r"\bi\b", j)) == 0
    ):
        return "DOMINAN_KAMI"
    if any(k in j for k in [
        "gak tau", "tidak tahu", "bingung mau jawab", "au ah", "kurang tahu sih",
        "i don't know", "not sure how to answer", "no idea",
    ]) and len(j.split()) <= 16:
        return "PASIF_BUNTU"
    return None


def _ekstrak_entitas_perusahaan_berawalan_pt(teks_mentah: str) -> List[Dict[str, str]]:
    """Mengambil entitas 'PT Xxx Yyy' beserta konteks kata sebelumnya."""
    entitas: List[Dict[str, str]] = []
    terlihat = set()
    teks = teks_mentah or ""
    for m in re.finditer(r"\bPT\.?\s+([A-Z][A-Za-z0-9&]*(?:\s+[A-Z][A-Za-z0-9&]*){0,2})", teks):
        nama = m.group(1).strip(" .,")
        if nama and nama.lower() not in terlihat:
            terlihat.add(nama.lower())
            prefix = teks[max(0, m.start() - 45): m.start()]
            entitas.append({"nama": nama, "prefix": prefix})
    return entitas


def _kumpulkan_teks_verifikasi_cv(ringkasan_cv: str, cv_data: Optional[Dict[str, Any]]) -> str:
    """Menggabungkan ringkasan CV dan SELURUH pengalaman/proyek/edukasi di cv_data."""
    bagian = [ringkasan_cv or ""]
    if isinstance(cv_data, dict):
        for p in cv_data.get("pengalaman_kerja") or []:
            if isinstance(p, dict):
                bagian.append(str(p.get("perusahaan", "")))
                bagian.append(str(p.get("posisi", "")))
                bagian.append(str(p.get("deskripsi", "")))
        for pr in cv_data.get("proyek_portofolio") or []:
            if isinstance(pr, dict):
                bagian.append(str(pr.get("nama_proyek", "")))
                bagian.append(str(pr.get("deskripsi", "")))
        for e in cv_data.get("riwayat_edukasi") or []:
            if isinstance(e, dict):
                bagian.append(str(e.get("institusi", "")))
    return " ".join(bagian).lower()


def _entitas_cocok_di_cv(nama_pt: str, cv_low: str) -> bool:
    """Memeriksa apakah nama PT cocok langsung atau cocok secara inisial/akronim di CV."""
    token_entitas = [
        t for t in re.findall(r"[a-z0-9]+", nama_pt.lower())
        if t not in _KATA_GENERIK_ENTITAS
    ]
    if not token_entitas:
        return True
    if all(t in cv_low for t in token_entitas):
        return True
    # Kecocokan inisial: misal 'Bank Central Asia' -> 'bca' ada di CV
    if len(token_entitas) >= 2:
        akronim = "".join(t[0] for t in token_entitas)
        if len(akronim) >= 2 and re.search(rf"\b{re.escape(akronim)}\b", cv_low):
            return True
    # Kecocokan balik: kandidat menyebut singkatan 'PT BCA', di CV tertulis 'Bank Central Asia'
    if len(token_entitas) == 1 and 2 <= len(token_entitas[0]) <= 5:
        kata_cv = re.findall(r"[a-z]+", cv_low)
        target = token_entitas[0]
        n = len(target)
        for i in range(max(0, len(kata_cv) - n + 1)):
            if "".join(k[0] for k in kata_cv[i: i + n]) == target:
                return True
    return False


def normalisasi_mode_respon(mode: Optional[str] = None) -> str:
    """Menormalisasi mode interaksi sesi menjadi teks / suara / video."""
    if not mode:
        return "teks"
    m = str(mode).strip().lower()
    if m in ["suara", "audio", "voice"]:
        return "suara"
    if m in ["video", "vid"]:
        return "video"
    return "teks"


def deteksi_jawaban_ngasal(
    jawaban_kandidat: str,
    pertanyaan_terakhir: str = "",
    ringkasan_cv: str = "",
    target_role: str = "",
    riwayat_chat: Optional[List[Dict[str, Any]]] = None,
    cv_data: Optional[Dict[str, Any]] = None,
    mode: Optional[str] = "teks",
) -> Optional[Dict[str, str]]:
    """
    Detektor deterministik jawaban ngasal / karangan (0 token, 0 LLM call).
    Mengembalikan None jika jawaban layak ditanggapi LLM, atau dict
    {"kategori": ..., "alasan": ...} jika wajib ditolak tegas.
    """
    mentah = (jawaban_kandidat or "").strip()
    j = mentah.lower()
    if not j:
        return {"kategori": "KOSONG", "alasan": "Anda tidak memberikan jawaban apa pun yang dapat saya nilai"}

    mode_norm = normalisasi_mode_respon(mode)
    kata = re.findall(r"[a-z0-9]+", j)
    konteks = f"{pertanyaan_terakhir} {target_role} {ringkasan_cv}".lower()

    # 1. OOT trivia / perintah di luar wawancara
    m_apa_itu = re.search(r"\bapa\s+itu\s+([a-z0-9]+)", j)
    if not m_apa_itu and len(kata) <= 7:
        m_apa_itu = re.search(r"\b([a-z0-9]+)\s+itu\s+apa\b", j)
    if m_apa_itu:
        istilah = m_apa_itu.group(1)
        if istilah not in konteks and istilah not in _ISTILAH_KERJA_UMUM and istilah not in _SINGKATAN_TEKNIS_AMAN:
            return {"kategori": "OOT", "alasan": "Jawaban tersebut berada di luar konteks wawancara dan tidak menjawab pertanyaan saya"}

    pola_oot = [
        r"\b\d+\s*[\+\-\*/x]\s*\d+\s*(berapa|hasilnya|=)",
        r"rumus\s+(segitiga|lingkaran|persegi|fisika|kimia|matematika)",
        r"siapa\s+presiden",
        r"resep\s+(masak|makanan|nasi|mie|masakan)",
        r"cuaca\s+(hari\s+ini|besok|sekarang)",
        r"(bikin|buatkan|buatin)\s+(puisi|pantun|lelucon|program\s+komputer|aplikasi\s+baru)",
        r"ringkas(kan)?\s+(video|artikel|berita)",
        r"jadwal\s+pertandingan",
        r"hewan\s+apa",
        r"terjemahkan\s+(teks|kalimat|ini)",
        r"cerita\s+dong\s+tentang",
        r"kamu\s+(ai|gpt|model|robot|chatbot)\b",
        r"kamu\s+siapa\s+sebenarnya",
        r"model\s+apa\s+yang\s+kamu\s+(pakai|gunakan)",
    ]
    if any(re.search(p, j) for p in pola_oot):
        return {"kategori": "OOT", "alasan": "Jawaban tersebut berada di luar konteks wawancara dan tidak menjawab pertanyaan saya"}

    # 2. Pengecualian manusiawi: minta ulang atau klarifikasi konsep kerja
    if deteksi_minta_ulang_atau_bingung(j) or deteksi_pertanyaan_klarifikasi_kandidat(j):
        return None

    # 3. Sapaan menghindar (pada mode suara/video, cek mic 'tes'/'test' tidak dimarahi)
    ada_pertanyaan_aktif = any(
        (m.get("pengirim") in ["pewawancara", "assistant"]) and ("?" in (m.get("teks") or ""))
        for m in (riwayat_chat or [])
    ) or ("?" in (pertanyaan_terakhir or ""))
    if ada_pertanyaan_aktif:
        pola_sapaan = (
            r"(hai+|halo+|hello+|hei+|p+|oi+|woi+|pagi|siang|sore|malam)[\s!?.]*"
            if mode_norm in ("suara", "video")
            else r"(hai+|halo+|hello+|hei+|p+|oi+|woi+|pagi|siang|sore|malam|tes|test)[\s!?.]*"
        )
        if re.fullmatch(pola_sapaan, j):
            return {"kategori": "SAPAAN_MENGHINDAR", "alasan": "Anda hanya mengulang sapaan, padahal pertanyaan inti sudah saya ajukan"}

    # 4. Gibberish / keyboard mash (lindungi singkatan teknis pendek yang valid)
    if len(kata) <= 5:
        semua_istilah_teknis = bool(kata) and all(
            k in _SINGKATAN_TEKNIS_AMAN or k in _ISTILAH_KERJA_UMUM or k in konteks
            for k in kata
        )
        if not semua_istilah_teknis:
            huruf = re.findall(r"[a-z]", j)
            total_huruf = len(huruf)
            rasio_vokal = (len(re.findall(r"[aiueo]", j)) / total_huruf) if total_huruf else 0
            kata_mash = {"asda", "asd", "qwe", "qwerty", "asdf", "zxcv", "hjkl", "aaaa", "zzzz"}
            if j.strip(" !?.") in kata_mash:
                return {"kategori": "GIBBERISH", "alasan": "Jawaban Anda hanya berupa tulisan acak yang tidak membentuk kalimat yang dapat dipahami"}
            if total_huruf >= 6 and (rasio_vokal < 0.18 or rasio_vokal > 0.82 or re.search(r"(.)\1{3,}", j)):
                return {"kategori": "GIBBERISH", "alasan": "Jawaban Anda hanya berupa tulisan acak yang tidak membentuk kalimat yang dapat dipahami"}
            if re.fullmatch(r"(h+m+|e+h+|a+h+|anu+|em+)[\s!?.]*", j):
                return {"kategori": "MENGELAK", "alasan": "Anda tidak memberikan jawaban yang dapat saya nilai"}

    # 5. Mengelak eksplisit
    frasa_elak_keras = [
        "no comment", "bukan ranah saya", "bukan di lana saya", "bukan bidang saya",
        "bukan urusan saya", "tidak mau jawab", "enggan menjawab", "skip aja",
        "lewati saja pertanyaannya", "ganti topik aja", "tidak perlu saya jawab",
    ]
    if any(f in j for f in frasa_elak_keras):
        return {"kategori": "MENGELAK", "alasan": "Anda mengelak dan tidak memberikan jawaban atas pertanyaan saya"}
    frasa_pasif = [
        "gak tau", "ga tau", "nggak tau", "tidak tahu", "ga tahu", "kurang tahu sih",
        "asal aja", "asal jawab", "ngasal aja", "terserah", "seadanya aja", "au ah",
        "entahlah", "dunno", "idk", "lupa semua", "tidak ingat sama sekali",
    ]
    if len(kata) <= 8 and any(f in j for f in frasa_pasif):
        return {"kategori": "MENGELAK", "alasan": "Anda mengelak dan tidak memberikan jawaban atas pertanyaan saya"}

    # 6. Sirkular / repetitif
    frasa_sirkular = ["karena ya itu itu", "itu itu dan ya", "ya karena ya itu", "karena itu itu itu", "seperti itulah pokoknya", "proseng yang tinggal"]
    if any(f in j for f in frasa_sirkular):
        return {"kategori": "SIRKULAR", "alasan": "Jawaban Anda berputar-putar tanpa isi yang dapat dinilai"}
    if len(kata) >= 8 and (len(set(kata)) / max(1, len(kata))) < 0.35:
        return {"kategori": "SIRKULAR", "alasan": "Jawaban Anda berputar-putar tanpa isi yang dapat dinilai"}
    if 8 <= len(kata) <= 24 and (len(set(kata)) / max(1, len(kata))) < 0.6:
        kata_pengisi = {"itu", "ya", "karena", "sih", "kayaknya", "anu", "jadi", "terus"}
        if any(kata.count(w) >= 4 for w in kata_pengisi if w in kata):
            return {"kategori": "SIRKULAR", "alasan": "Jawaban Anda berputar-putar tanpa isi yang dapat dinilai"}

    # 7. Karangan terverifikasi silang CV (memeriksa seluruh CV & mengabaikan konteks klien/vendor/tujuan)
    cv_low = _kumpulkan_teks_verifikasi_cv(ringkasan_cv, cv_data)
    if cv_low.strip() and "belum diisi lengkap" not in (ringkasan_cv or ""):
        for item_pt in _ekstrak_entitas_perusahaan_berawalan_pt(mentah):
            if _POLA_KONTEKS_EKSTERNAL_PT.search(item_pt["prefix"]):
                continue
            nama_pt = item_pt["nama"]
            if not _entitas_cocok_di_cv(nama_pt, cv_low):
                return {
                    "kategori": "KARANGAN",
                    "alasan": f"Anda menyebut PT {nama_pt} yang tidak tercantum di CV Anda",
                    "entitas": f"PT {nama_pt}",
                }

    return None


def hitung_eskalasi_ngasal(riwayat_chat: List[Dict[str, Any]]) -> int:
    """Menghitung berapa kali Bina sudah menegur keras di riwayat sesi ini (ID / EN)."""
    penanda_marah = [
        "merusak kredibilitas", "peringatan pertama", "peringatan kedua",
        "peringatan ketiga", "penilaian akhir", "bendera merah",
        "tidak akan saya nilai", "tidak akan menilai jawaban", "tidak dapat saya nilai",
        "belum menjawab pertanyaan", "belum menyentuh substansi",
        "final warning", "cannot evaluate it yet", "cannot score it",
        "does not directly address", "does not answer my question",
    ]
    hitungan = 0
    for msg in (riwayat_chat or []):
        if msg.get("pengirim") in ["pewawancara", "assistant"]:
            low = (msg.get("teks") or "").lower()
            if any(p in low for p in penanda_marah):
                hitungan += 1
    return hitungan


def _satu_pertanyaan(teks: str, target_role: str) -> str:
    """Mengambil tepat satu kalimat tanya terakhir dari teks sumber."""
    t = (teks or "").strip()
    if not t:
        return f"Ceritakan pengalaman kerja nyata Anda yang paling relevan untuk posisi {target_role}?"
    kalimat = re.split(r"(?<=[.!?])\s+", t)
    daftar_tanya = [k.strip() for k in kalimat if "?" in k]
    if daftar_tanya:
        terakhir = daftar_tanya[-1]
        return terakhir[: terakhir.index("?") + 1].strip()
    return t.rstrip(".! ") + "?"


def bangun_respon_marah_bina(
    deteksi: Dict[str, str],
    target_role: str,
    pertanyaan_terakhir: str,
    level: int = 1,
    mode: str = "teks",
) -> str:
    """Membangun respon marah profesional Bina secara deterministik (tanpa LLM)."""
    kategori = (deteksi or {}).get("kategori", "MENGELAK")
    alasan = (deteksi or {}).get("alasan", "Anda tidak memberikan jawaban atas pertanyaan saya")
    mode_norm = normalisasi_mode_respon(mode)
    if kategori in _ALASAN_PER_MODE:
        alasan = _ALASAN_PER_MODE[kategori][mode_norm]
    pertanyaan = _satu_pertanyaan(pertanyaan_terakhir, target_role)
    level = max(1, min(3, level))
    pertanyaan_bukti_cv = (
        "Ceritakan satu pengalaman kerja nyata yang tercantum dalam CV Anda "
        "beserta peran pribadi Anda di dalamnya?"
    )

    if kategori == "KARANGAN":
        entitas = (deteksi or {}).get("entitas", "perusahaan tersebut")
        if level >= 3:
            return (
                f"Ini adalah peringatan ketiga sekaligus yang terakhir untuk Anda. "
                f"Anda kembali menyebut {entitas} yang tidak tercantum dalam CV Anda, dan catatan peringatan ini akan saya masukkan ke dalam penilaian akhir Anda. "
                f"{pertanyaan_bukti_cv}"
            )
        nomor = "kedua" if level == 2 else "pertama"
        return (
            f"Anda menyebut {entitas}, padahal nama perusahaan tersebut tidak tercantum dalam CV Anda. "
            f"Saya tidak akan melanjutkan pembahasan berdasarkan cerita yang tidak dapat diverifikasi, karena mengarang pengalaman akan merusak kredibilitas Anda dalam wawancara yang sesungguhnya. "
            f"Ini adalah peringatan {nomor} untuk Anda. "
            f"Kapan tepatnya Anda bekerja di {entitas} dan mengapa pengalaman tersebut tidak tercantum dalam CV Anda?"
        )

    if level >= 3:
        return (
            f"Ini adalah peringatan ketiga sekaligus yang terakhir untuk Anda. "
            f"{alasan}. "
            f"Catatan peringatan ini akan saya masukkan ke dalam penilaian akhir Anda. "
            f"{pertanyaan_bukti_cv}"
        )
    if level == 2:
        return (
            f"Ini adalah peringatan kedua untuk Anda. "
            f"{alasan}. "
            f"Jawablah berdasarkan pengalaman nyata yang tercantum dalam CV Anda, bukan dengan cara menghindar atau mengarang. "
            f"{pertanyaan}"
        )
    return (
        f"{alasan}. "
        f"Ini adalah peringatan pertama untuk Anda: jawaban yang asal-asalan seperti ini tidak saya nilai dan akan merusak kredibilitas Anda dalam wawancara yang sesungguhnya. "
        f"{pertanyaan}"
    )


def heuristik_relevansi_lokal(jawaban: str, pertanyaan_terakhir: str, target_role: str) -> bool:
    """Penilai relevansi lokal cadangan (pengganti fail-open) saat LLM evaluator gagal."""
    j = (jawaban or "").strip().lower()
    kata = re.findall(r"[a-z0-9]+", j)
    if not kata:
        return False
    konteks = set(re.findall(r"[a-z0-9]+", f"{pertanyaan_terakhir} {target_role}".lower()))
    irisan = len(set(kata) & konteks)
    penanda_pengalaman = [
        "saya", "pernah", "bekerja", "proyek", "pengalaman", "bertanggung",
        "mengelola", "mengembangkan", "menganalisis", "memimpin", "membuat",
        "hasilnya", "meningkat", "perusahaan", "kantor", "magang", "kuliah",
        "built", "developed", "designed", "managed", "led", "project", "intern",
        "experience", "reduced", "improved", "team", "worked", "implemented",
        "optimized", "created", "handled", "company", "role", "dashboard", "api",
    ]
    ada_penanda = any(p in j for p in penanda_pengalaman)
    if len(kata) >= 8:
        return ada_penanda or irisan >= 1
    if len(kata) >= 4:
        return ada_penanda or irisan >= 2
    return False
