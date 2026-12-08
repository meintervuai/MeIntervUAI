# Modul Verifikasi Keaslian Data CV & Analisis 4 Pilar (bina_cv_verifier.py)
# Pemeriksaan deterministik konsistensi internal CV (institusi, perusahaan, IPK/nilai,
# garis waktu, duplikasi, tumpang tindih non-paruh-waktu, sertifikasi, dan kontak).

import re
from datetime import datetime
from typing import Any, Callable, Dict, List, Optional

_KATA_PENANDA_KARANGAN = [
    "palsu", "fiktif", "abal", "karangan", "ngasal", "dummy", "contoh",
    "sample", "testing", "asdf", "qwerty", "zxcv", "xyz corp", "test corp",
]

_INSTITUSI_DIKENAL = [
    "universitas indonesia", "universitas gadjah mada", "institut teknologi bandung",
    "ipb university", "universitas padjadjaran", "universitas diponegoro",
    "universitas airlangga", "institut teknologi sepuluh nopember", "universitas brawijaya",
    "universitas hasanuddin", "universitas sumatera utara", "universitas sebelas maret",
    "universitas negeri yogyakarta", "universitas negeri malang", "universitas negeri semarang",
    "universitas pendidikan indonesia", "universitas bina nusantara", "binus university",
    "telkom university", "universitas gunadarma", "universitas trisakti",
    "universitas katolik indonesia atma jaya", "universitas pelita harapan",
    "universitas prasetiya mulya", "universitas multimedia nusantara", "universitas tarumanagara",
    "universitas islam indonesia", "universitas muhammadiyah yogyakarta",
    "universitas muhammadiyah surakarta", "universitas negeri jakarta",
    "universitas sultan ageng tirtayasa", "universitas lampung", "universitas andalas",
    "universitas riau", "universitas jember", "universitas udayana",
    "universitas sam ratulangi", "universitas tanjungpura", "universitas lambung mangkurat",
    "universitas negeri surabaya", "universitas negeri makassar", "universitas cenderawasih",
    "universitas pattimura", "universitas terbuka",
    "politeknik negeri jakarta", "politeknik negeri bandung", "politeknik elektronika negeri surabaya",
    "sekolah tinggi akuntansi negara", "stan", "institut pemerintahan dalam negeri",
    "universitas negeri padang", "universitas sriwijaya", "universitas syiah kuala",
    "universitas mataram", "universitas nusa cendana", "universitas halu oleo",
    "universitas tadulako", "universitas mulawarman", "universitas borneo tarakan",
    "universitas negeri gorontalo", "universitas negeri manado", "universitas papua",
    "institut teknologi kalimantan", "institut teknologi sumatera",
    "universitas pembangunan nasional", "upn veteran", "universitas negeri medan",
    "universitas islam negeri", "uin syarif hidayatullah", "uin sunan kalijaga",
    "uin alauddin", "universitas ahmad dahlan", "universitas sanata dharma",
    "universitas kristen petra", "universitas kristen duta wacana",
    "universitas parahyangan", "universitas katolik parahyangan",
    "universitas esa unggul", "universitas mercu buana", "universitas pamulang",
    "universitas budi luhur", "universitas pancasila", "universitas nasional",
    "president university", "swiss german university", "universitas ciputra",
    "universitas widyatama", "universitas komputer indonesia", "unikom",
    "universitas pasundan", "universitas islam bandung", "universitas jenderal soedirman",
    "unsoed", "universitas negeri solo", "universitas tidar", "universitas negeri bengkulu",
    "universitas jambi", "universitas bangka belitung", "universitas maritim raja ali haji",
]

_POLA_INSTITUSI = (
    "universitas", "institut", "sekolah tinggi", "politeknik", "akademi",
    "university", "college", "institute", "sma", "smk", "man ", "stm", "madrasah",
)

_PERUSAHAAN_DIKENAL = [
    "gojek", "goto", "tokopedia", "shopee", "bukalapak", "traveloka", "ovo", "dana",
    "telkom", "telkomsel", "indosat", "xl axiata", "bank central asia", "bca",
    "bank rakyat indonesia", "bri", "bank mandiri", "bank negara indonesia", "bni",
    "pertamina", "pln", "astra", "unilever", "indofood", "gudang garam", "sampoerna",
    "google", "microsoft", "amazon", "meta", "apple", "netflix", "grab", "blibli",
    "tiket.com", "ruangguru", "halodoc", "kopi kenangan", "jenius", "bsi",
    "bank syariah indonesia", "pegadaian", "pos indonesia", "garuda indonesia",
    "lion air", "kai", "kereta api indonesia", "wika", "wijaya karya",
    "adhi karya", "pp persero", "hutama karya", "antam", "bukit asam", "timah",
    "semen indonesia", "kimia farma", "bio farma", "inka", "pindad", "len industri",
    "accenture", "deloitte", "pwc", "ey", "kpmg", "mckinsey", "bcg",
    "samsung", "lg", "toyota", "honda", "daihatsu", "nestle", "danone", "wings",
    "mayora", "kalbe", "sidomuncul", "paragon", "wardah", "erajaya", "ace hardware",
]

_PENANDA_PARUH_WAKTU = (
    "freelance", "part-time", "part time", "paruh waktu", "konsultan", "consultant",
    "mentor", "dosen", "pengajar", "kontributor", "volunteer", "relawan",
    "owner", "founder", "wirausaha", "asisten", "magang", "intern",
)


def _mengandung_penanda_karangan(teks: str) -> bool:
    rendah = (teks or "").lower()
    return any(kata in rendah for kata in _KATA_PENANDA_KARANGAN)


def _ekstrak_semua_tahun(teks: str) -> List[int]:
    return [int(t) for t in re.findall(r"(19\d{2}|20\d{2})", str(teks or ""))]


def _parse_ipk(nilai: Any) -> Optional[float]:
    if nilai is None:
        return None
    teks = str(nilai).strip().replace(",", ".")
    m = re.search(r"-?\d+(?:\.\d+)?", teks)
    if not m:
        return None
    try:
        return float(m.group(0))
    except ValueError:
        return None


def _adalah_sekolah_menengah(nama_institusi_rendah: str) -> bool:
    return bool(re.search(r"\b(sma|smk|stm|man|madrasah aliyah)\b|sekolah menengah", nama_institusi_rendah))


def _adalah_peran_sampingan(posisi: str, perusahaan: str) -> bool:
    gabung = f"{posisi} {perusahaan}".lower()
    return any(p in gabung for p in _PENANDA_PARUH_WAKTU)


def verifikasi_keaslian_data_cv(konten_json: Dict[str, Any]) -> Dict[str, Any]:
    """
    Memeriksa keaslian dan konsistensi seluruh data CV kandidat secara deterministik:
    institusi pendidikan, perusahaan, IPK/nilai rata-rata, garis waktu, duplikasi,
    tumpang tindih kerja penuh waktu, sertifikasi, dan kontak.
    """
    tahun_ini = datetime.now().year
    konten = konten_json or {}
    kontak = konten.get("data_kontak", {}) or {}
    edukasi = [e for e in (konten.get("riwayat_edukasi", []) or []) if isinstance(e, dict)]
    pengalaman = [p for p in (konten.get("pengalaman_kerja", []) or []) if isinstance(p, dict)]
    sertifikasi = [s for s in (konten.get("sertifikasi", []) or []) if isinstance(s, dict)]

    temuan: List[Dict[str, str]] = []

    def tambah(bidang: str, nilai: str, tingkat: str, pesan: str):
        temuan.append({"bidang": bidang, "nilai": nilai, "tingkat": tingkat, "pesan": pesan})

    jumlah_dikenal = 0
    jumlah_tidak_dikenal = 0

    # --- 1. Institusi pendidikan & IPK/nilai ---
    for e in edukasi:
        institusi = str(e.get("institusi", "")).strip()
        gelar = str(e.get("gelar", "")).strip()
        if not institusi:
            tambah("pendidikan", "", "sedang", "Ada riwayat pendidikan tanpa nama institusi.")
            continue
        rendah = institusi.lower()
        sekolah_menengah = _adalah_sekolah_menengah(rendah)

        if _mengandung_penanda_karangan(institusi):
            tambah("pendidikan", institusi, "kuat",
                   f"Nama institusi '{institusi}' mengandung kata penanda karangan dan tidak dapat diterima sebagai data asli.")
        elif any(nama in rendah for nama in _INSTITUSI_DIKENAL):
            jumlah_dikenal += 1
        elif any(pola in rendah for pola in _POLA_INSTITUSI):
            jumlah_tidak_dikenal += 1
        else:
            jumlah_tidak_dikenal += 1
            tambah("pendidikan", institusi, "ringan",
                   f"Nama institusi '{institusi}' tidak mengikuti pola nama lembaga pendidikan yang lazim dan belum terverifikasi.")

        if sekolah_menengah and re.search(r"(sarjana|s1|s2|s3|magister|doktor|bachelor|master)", gelar, re.IGNORECASE):
            tambah("pendidikan", institusi, "kuat",
                   f"Gelar '{gelar}' tidak mungkin diterbitkan oleh institusi setingkat SMA/SMK '{institusi}'.")

        ipk = _parse_ipk(e.get("ipk"))
        if e.get("ipk") not in (None, "") and ipk is None:
            tambah("pendidikan", institusi, "sedang",
                   f"Nilai IPK pada '{institusi}' tidak terbaca sebagai angka.")
        elif ipk is not None:
            if sekolah_menengah:
                if ipk < 0 or ipk > 100:
                    tambah("pendidikan", institusi, "kuat",
                           f"Nilai {ipk} pada '{institusi}' berada di luar skala 0 sampai 100 yang berlaku, sehingga data ini terindikasi karangan.")
            elif ipk > 4.0 or ipk < 0:
                tambah("pendidikan", institusi, "kuat",
                       f"IPK {ipk} pada '{institusi}' berada di luar skala 0,00 sampai 4,00 yang berlaku, sehingga data ini terindikasi karangan.")

        tahun_teks = str(e.get("tahun", "") or "")
        tahun_list = _ekstrak_semua_tahun(
            tahun_teks or f"{e.get('tahun_mulai', '')} {e.get('tahun_selesai', '') or e.get('tahun_lulus', '')}"
        )
        if len(tahun_list) >= 2:
            mulai_e, selesai_e = min(tahun_list), max(tahun_list)
            if _ekstrak_semua_tahun(tahun_teks) and tahun_list[0] > tahun_list[-1]:
                tambah("pendidikan", institusi, "kuat",
                       f"Tahun selesai pendidikan di '{institusi}' lebih awal daripada tahun masuknya.")
            if selesai_e - mulai_e > 8:
                tambah("pendidikan", institusi, "ringan",
                       f"Durasi pendidikan di '{institusi}' tercatat {selesai_e - mulai_e} tahun, jauh di atas durasi lazim.")
        elif len(tahun_list) == 1 and tahun_list[0] > tahun_ini + 1:
            tambah("pendidikan", institusi, "sedang",
                   f"Tahun kelulusan di '{institusi}' tercatat di masa depan ({tahun_list[0]}).")

    # --- 2. Perusahaan & garis waktu pekerjaan ---
    rentang_kerja: List[tuple] = []
    kunci_duplikat: Dict[str, int] = {}
    tahun_kerja_terawal: Optional[int] = None
    ada_posisi_senior = False
    for p in pengalaman:
        perusahaan = str(p.get("perusahaan", "")).strip()
        posisi = str(p.get("posisi", "")).strip()
        if not perusahaan:
            tambah("pekerjaan", posisi, "sedang", "Ada pengalaman kerja tanpa nama perusahaan.")
            continue
        rendah = perusahaan.lower()
        if _mengandung_penanda_karangan(perusahaan):
            tambah("pekerjaan", perusahaan, "kuat",
                   f"Nama perusahaan '{perusahaan}' mengandung kata penanda karangan dan tidak dapat diverifikasi keberadaannya.")
        elif any(nama in rendah for nama in _PERUSAHAAN_DIKENAL):
            jumlah_dikenal += 1
        else:
            jumlah_tidak_dikenal += 1

        kunci = f"{rendah}|{posisi.lower()}"
        kunci_duplikat[kunci] = kunci_duplikat.get(kunci, 0) + 1
        if re.search(r"(senior|lead|manager|manajer|director|direktur|head|vp|chief|principal)", posisi, re.IGNORECASE):
            ada_posisi_senior = True

        periode_teks = str(p.get("periode", "") or "")
        tahun_list = _ekstrak_semua_tahun(
            periode_teks or f"{p.get('periode_mulai', '')} {p.get('periode_selesai', '')}"
        )
        berjalan = bool(re.search(r"(sekarang|present|saat ini|kini)", periode_teks, re.IGNORECASE)) or str(p.get("periode_selesai", "")).lower() in ["sekarang", "present"]
        if tahun_list:
            mulai_k = tahun_list[0]
            selesai_k = tahun_list[-1] if len(tahun_list) >= 2 else (tahun_ini if berjalan else tahun_list[0])
            if len(tahun_list) >= 2 and tahun_list[-1] < tahun_list[0]:
                tambah("pekerjaan", perusahaan, "kuat",
                       f"Periode kerja di '{perusahaan}' berakhir ({tahun_list[-1]}) sebelum dimulai ({tahun_list[0]}).")
            if mulai_k > tahun_ini:
                tambah("pekerjaan", perusahaan, "sedang",
                       f"Pekerjaan di '{perusahaan}' tercatat dimulai di masa depan ({mulai_k}).")
            rentang_kerja.append((mulai_k, selesai_k, perusahaan, _adalah_peran_sampingan(posisi, perusahaan)))
            if tahun_kerja_terawal is None or mulai_k < tahun_kerja_terawal:
                tahun_kerja_terawal = mulai_k

    for kunci, jumlah in kunci_duplikat.items():
        if jumlah > 1:
            nama_perusahaan = kunci.split("|")[0]
            tambah("pekerjaan", nama_perusahaan, "sedang",
                   f"Posisi yang sama di '{nama_perusahaan}' tercatat {jumlah} kali persis sama, terindikasi duplikasi data.")

    for i in range(len(rentang_kerja)):
        for j in range(i + 1, len(rentang_kerja)):
            mulai_a, selesai_a, nama_a, sampingan_a = rentang_kerja[i]
            mulai_b, selesai_b, nama_b, sampingan_b = rentang_kerja[j]
            if sampingan_a or sampingan_b:
                continue
            tumpang = min(selesai_a, selesai_b) - max(mulai_a, mulai_b)
            if tumpang >= 2:
                tambah("pekerjaan", f"{nama_a} / {nama_b}", "sedang",
                       f"Pekerjaan penuh waktu di '{nama_a}' dan '{nama_b}' tercatat berjalan bersamaan selama sekitar {tumpang} tahun.")

    if ada_posisi_senior and tahun_kerja_terawal is not None and (tahun_ini - tahun_kerja_terawal) < 1:
        tambah("pekerjaan", "", "sedang",
               "Terdapat posisi tingkat senior/lead/manager, tetapi total riwayat kerja yang tercatat kurang dari 1 tahun.")

    # --- 3. Sertifikasi & Kontak ---
    for s in sertifikasi:
        nama_sert = str(s.get("nama_sertifikasi", "")).strip()
        if nama_sert and _mengandung_penanda_karangan(nama_sert):
            tambah("sertifikasi", nama_sert, "sedang",
                   f"Nama sertifikasi '{nama_sert}' mengandung kata penanda karangan.")

    email = str(kontak.get("email", "")).strip()
    if email:
        if not re.match(r"^[^@\s]+@[^@\s]+\.[^@\s]+$", email):
            tambah("kontak", email, "sedang", f"Format alamat email '{email}' tidak valid.")
        elif any(d in email.lower() for d in ["example.com", "example.org", "test.com", "mailinator", "tempmail"]):
            tambah("kontak", email, "sedang", f"Alamat email '{email}' memakai domain contoh/sementara, bukan email asli.")
    telepon = re.sub(r"\D", "", str(kontak.get("telepon", "") or ""))
    if kontak.get("telepon") and (len(telepon) < 9 or len(telepon) > 15):
        tambah("kontak", str(kontak.get("telepon")), "ringan",
               "Nomor telepon yang dicantumkan memiliki panjang digit yang tidak lazim.")
    for kunci_tautan in ["linkedin", "github", "portofolio"]:
        tautan = str(kontak.get(kunci_tautan, "") or "").strip()
        if tautan and "." not in tautan:
            tambah("kontak", tautan, "ringan",
                   f"Tautan {kunci_tautan} '{tautan}' tidak berbentuk alamat web yang valid.")

    jumlah_kuat = sum(1 for t in temuan if t["tingkat"] == "kuat")
    jumlah_sedang = sum(1 for t in temuan if t["tingkat"] == "sedang")
    jumlah_ringan = sum(1 for t in temuan if t["tingkat"] == "ringan")
    skor = max(0, 100 - (jumlah_kuat * 25) - (jumlah_sedang * 12) - (jumlah_ringan * 5))
    status = "Terindikasi Mengarang" if jumlah_kuat > 0 else ("Konsisten" if skor >= 85 else "Perlu Verifikasi")

    return {
        "skor_keaslian_data": skor,
        "status_keaslian": status,
        "jumlah_data_dikenal": jumlah_dikenal,
        "jumlah_data_belum_terverifikasi": jumlah_tidak_dikenal,
        "temuan": temuan,
    }


def analisis_cv_4pilar_inti(
    konten_json: Dict[str, Any],
    target_role: str,
    ekstraksi_fn: Callable[[Dict[str, Any], str], str],
) -> Dict[str, Any]:
    """Membedah CV kandidat secara faktual berdasarkan 4 pilar evaluasi Bina."""
    dossier = ekstraksi_fn(konten_json, target_role)
    konten = konten_json or {}
    kontak = konten.get("data_kontak", {}) or {}
    ringkasan = str(konten.get("ringkasan_eksekutif", "") or "").strip()
    pengalaman = [p for p in (konten.get("pengalaman_kerja", []) or []) if isinstance(p, dict)]
    proyek = [p for p in (konten.get("proyek_portofolio", []) or []) if isinstance(p, dict)]
    daftar_nama_keahlian = [
        (str(k.get("nama_keahlian", "")).strip() if isinstance(k, dict) else str(k).strip())
        for k in (konten.get("keahlian", []) or [])
    ]
    daftar_nama_keahlian = [n for n in daftar_nama_keahlian if n]

    daftar_deskripsi = [str(p.get("deskripsi", "")) for p in pengalaman] + [str(p.get("deskripsi", "")) for p in proyek]
    total_poin = len(daftar_deskripsi)
    poin_bermetrik = sum(1 for d in daftar_deskripsi if re.search(r"\d+%|\b\d+\b", d))
    kontak_lengkap = bool(kontak.get("nama_lengkap") and (kontak.get("email") or kontak.get("telepon")))
    ada_tautan = bool(kontak.get("linkedin") or kontak.get("github") or kontak.get("portofolio"))
    teks_bukti = " ".join(daftar_deskripsi).lower() + " " + " ".join(str(p.get("tech_stack", "")) for p in proyek).lower()
    keahlian_tanpa_bukti = [s for s in daftar_nama_keahlian if s.lower() not in teks_bukti]
    posisi_terakhir = pengalaman[0].get("posisi", "") if pengalaman else ""
    perusahaan_terakhir = pengalaman[0].get("perusahaan", "") if pengalaman else ""

    verifikasi = verifikasi_keaslian_data_cv(konten)
    temuan_kuat_sedang = [t for t in verifikasi["temuan"] if t["tingkat"] in ["kuat", "sedang"]]
    temuan_keaslian = (
        "Pemeriksaan keaslian data menemukan hal yang harus diklarifikasi kandidat: " + " ".join(t["pesan"] for t in temuan_kuat_sedang[:3])
        if temuan_kuat_sedang
        else f"Seluruh data CV lolos pemeriksaan konsistensi dan keaslian dasar dengan status {verifikasi['status_keaslian']} (skor {verifikasi['skor_keaslian_data']})."
    )

    return {
        "target_role": target_role,
        "dossier_teks": dossier,
        "lensa_vina": "Audit metode CAR & kuantifikasi hasil kerja.",
        "lensa_eza": "Uji skimming 6-9 detik & kelengkapan kontak.",
        "lensa_yova": "Verifikasi keaslian keahlian teknis vs portofolio.",
        "lensa_apri": "Validasi benang merah karier & integritas riwayat.",
        "fakta_cv": {
            "nama": kontak.get("nama_lengkap", ""),
            "jumlah_pengalaman": len(pengalaman),
            "jumlah_proyek": len(proyek),
            "jumlah_keahlian": len(daftar_nama_keahlian),
            "poin_bermetrik": poin_bermetrik,
            "total_poin_pengalaman": total_poin,
            "kontak_lengkap": kontak_lengkap,
            "ada_tautan_portofolio": ada_tautan,
        },
        "temuan_vina": (
            f"{poin_bermetrik} dari {total_poin} poin pengalaman dan proyek memiliki metrik angka konkret."
            if total_poin > 0 else "Belum ada poin pengalaman atau proyek yang dapat diaudit dengan metode CAR."
        ),
        "temuan_eza": (
            f"Kontak {'lengkap' if kontak_lengkap else 'belum lengkap'}, ringkasan profil {'sudah terisi' if len(ringkasan) >= 30 else 'belum terisi memadai'}, "
            f"tautan portofolio {'tersedia' if ada_tautan else 'belum dicantumkan'}."
        ),
        "temuan_yova": (
            f"Keahlian yang belum memiliki bukti di deskripsi pengalaman atau proyek: {', '.join(keahlian_tanpa_bukti)}."
            if keahlian_tanpa_bukti else "Seluruh keahlian yang dicantumkan memiliki bukti penyebutan di deskripsi pengalaman atau proyek."
        ),
        "temuan_apri": (
            f"Pengalaman terakhir tercatat sebagai {posisi_terakhir} di {perusahaan_terakhir}; kesesuaiannya dengan target {target_role or 'posisi yang dilamar'} akan diuji lewat benang merah karier."
            if pengalaman else "Belum ada riwayat pengalaman kerja untuk divalidasi benang merah kariernya."
        ),
        "verifikasi_keaslian": verifikasi,
        "temuan_keaslian": temuan_keaslian,
    }
