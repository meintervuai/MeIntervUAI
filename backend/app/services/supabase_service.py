# Layanan integrasi database Supabase dan generator ID terstruktur (DB-05).
# Menyediakan koneksi client Supabase dan helper pembentukan identitas unik.

import random
from datetime import datetime
from supabase import create_client, Client
from app.config import settings

# Inisialisasi client Supabase
supabase: Client = None

def get_supabase_client() -> Client:
    global supabase
    if supabase is None:
        if not settings.SUPABASE_URL or not settings.SUPABASE_KEY:
            raise ValueError("Kredensial SUPABASE_URL dan SUPABASE_KEY wajib dikonfigurasi di .env")
        supabase = create_client(settings.SUPABASE_URL, settings.SUPABASE_KEY)
    return supabase

# Pemetaan otomatis prefix ID ke nama tabel dan kolom kunci primer (DB-05)
PETA_TABEL_PREFIX = {
    "user": ("pengguna", "pengguna_id"),
    "peng": ("pengguna", "pengguna_id"),
    "prof": ("profil_pengguna", "profil_id"),
    "sald": ("saldo_token", "saldo_id"),
    "tran": ("transaksi_token", "transaksi_id"),
    "tikt": ("tiket_bantuan_csm", "tiket_id"),
    "ulas": ("ulasan_aplikasi", "ulasan_id"),
    "cvvv": ("cv_pengguna", "cv_id"),
    "sesi": ("sesi_wawancara", "sesi_id"),
    "eval": ("evaluasi_wawancara", "evaluasi_id"),
}

def buat_id_terstruktur(prefix: str, table_name: str = None, id_column: str = None) -> str:
    """
    Format ID Terstruktur Urut (DB-05): <prefix><YYYYMMDD><4 digit urut dari 0000>
    Contoh: ulas202612040000, ulas202612040001, ulas202612040002
    Otomatis memetakan prefix entitas resmi ke tabel tujuan bila table_name tidak diberikan.
    """
    tanggal = datetime.now().strftime("%Y%m%d")
    prefix_hari_ini = f"{prefix}{tanggal}"

    if (not table_name or not id_column) and prefix in PETA_TABEL_PREFIX:
        table_name, id_column = PETA_TABEL_PREFIX[prefix]

    if table_name and id_column:
        try:
            sb = get_supabase_client()
            # Ambil ID terakhir hari ini dengan prefix tersebut
            hasil = (
                sb.table(table_name)
                .select(id_column)
                .like(id_column, f"{prefix_hari_ini}%")
                .order(id_column, desc=True)
                .limit(1)
                .execute()
            )
            if hasil.data and len(hasil.data) > 0:
                id_terakhir = str(hasil.data[0].get(id_column, ""))
                suffix_angka = id_terakhir[len(prefix_hari_ini):]
                if suffix_angka.isdigit():
                    nomor_selanjutnya = int(suffix_angka) + 1
                    return f"{prefix_hari_ini}{nomor_selanjutnya:04d}"
            return f"{prefix_hari_ini}0000"
        except Exception:
            return f"{prefix_hari_ini}{random.randint(0, 9999):04d}"

    return f"{prefix_hari_ini}{random.randint(0, 9999):04d}"
