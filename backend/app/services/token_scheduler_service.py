# Layanan Penjadwalan & Isi Ulang Kuota Gratis Harian 100 Token (00:01 WIB / Opsi A)
# Mengisi ulang saldo pengguna yang berada di bawah 100 token kembali menjadi 100 token
# tepat pukul 00:01 WIB secara idempoten (maksimal 1x per hari siklus WIB), sambil menjaga
# saldo >= 100 (misal bonus admin) tetap utuh.

import asyncio
from datetime import datetime, timedelta, timezone
from typing import Any, Dict, Optional

try:
    from zoneinfo import ZoneInfo
    WIB_TZ = ZoneInfo("Asia/Jakarta")
except Exception:
    WIB_TZ = timezone(timedelta(hours=7))

from app.services.supabase_service import get_supabase_client, buat_id_terstruktur

KUOTA_HARIAN_GRATIS = 100
JADWAL_REFILL_WIB = (0, 1)  # 00:01 WIB
BATAS_CACHE_MEMORI = 5000

_lock_refill = asyncio.Lock()
_refill_harian_memori: Dict[str, str] = {}


def _simpan_cache_refill(pengguna_id: str, siklus: str) -> None:
    if len(_refill_harian_memori) >= BATAS_CACHE_MEMORI and pengguna_id not in _refill_harian_memori:
        _refill_harian_memori.clear()
    _refill_harian_memori[pengguna_id] = siklus


def hapus_cache_refill_pengguna(pengguna_id: str) -> None:
    """Menghapus cache siklus refill pengguna (dipanggil saat akun dihapus)."""
    pid = (pengguna_id or "").strip()
    if pid in _refill_harian_memori:
        del _refill_harian_memori[pid]


def tanggal_siklus_token_wib(sekarang: Optional[datetime] = None) -> str:
    """
    Menentukan tanggal siklus kuota harian WIB dengan batas pergantian pukul 00:01 WIB.
    Pukul 00:00:00 - 00:00:59 WIB masih termasuk siklus hari sebelumnya;
    pukul >= 00:01:00 WIB memulai siklus hari berjalan (YYYY-MM-DD).
    """
    now = sekarang.astimezone(WIB_TZ) if sekarang else datetime.now(WIB_TZ)
    efektif = now - timedelta(minutes=1)
    return efektif.strftime("%Y-%m-%d")


def hitung_jadwal_refill_berikutnya_wib(sekarang: Optional[datetime] = None) -> datetime:
    """Menghitung waktu eksekusi terdekat berikutnya pada pukul 00:01:00 WIB."""
    now = sekarang.astimezone(WIB_TZ) if sekarang else datetime.now(WIB_TZ)
    jam, menit = JADWAL_REFILL_WIB
    target = now.replace(hour=jam, minute=menit, second=0, microsecond=0)
    if target <= now:
        target = target + timedelta(days=1)
    return target


def _sudah_refill_siklus_di_db(sb: Any, pengguna_id: str, siklus: str) -> bool:
    """Mengecek buku besar transaksi_token agar restart server tidak memicu refill ganda di hari yang sama."""
    try:
        res = (
            sb.table("transaksi_token")
            .select("transaksi_id")
            .eq("pengguna_id", pengguna_id)
            .eq("jenis_transaksi", "bonus_harian")
            .like("keterangan", f"%[siklus:{siklus}]%")
            .limit(1)
            .execute()
        )
        return bool(res.data)
    except Exception:
        return False


def _catat_ledger_bonus_harian(
    sb: Any,
    pengguna_id: str,
    saldo_lama: int,
    selisih: int,
    siklus: str,
) -> None:
    keterangan = f"Isi ulang kuota gratis harian ke {KUOTA_HARIAN_GRATIS} token (00:01 WIB) [siklus:{siklus}]"
    for percobaan in range(3):
        transaksi_id = buat_id_terstruktur("tran", "transaksi_token", "transaksi_id")
        if percobaan > 0 and transaksi_id[-4:].isdigit():
            transaksi_id = f"{transaksi_id[:-4]}{int(transaksi_id[-4:]) + percobaan:04d}"
        try:
            sb.table("transaksi_token").insert({
                "transaksi_id": transaksi_id,
                "pengguna_id": pengguna_id,
                "jenis_transaksi": "bonus_harian",
                "jumlah_token": selisih,
                "saldo_sebelum": saldo_lama,
                "saldo_sesudah": KUOTA_HARIAN_GRATIS,
                "keterangan": keterangan,
            }).execute()
            return
        except Exception as err:
            pesan = str(err)
            if ("23505" in pesan or "duplicate key" in pesan.lower()) and percobaan < 2:
                continue
            print("[TokenScheduler] Gagal mencatat ledger bonus_harian:", err)
            return


def pastikan_kuota_harian_pengguna(
    pengguna_id: str,
    sekarang: Optional[datetime] = None,
) -> Optional[int]:
    """
    Memastikan pengguna telah menerima isi ulang kuota gratis harian ke 100 token
    untuk siklus tanggal WIB aktif (setelah 00:01 WIB).
    - Jika saldo >= 100: dipertahankan utuh (tidak dipotong).
    - Jika saldo < 100 dan belum refill pada siklus ini: diisi ulang tepat ke 100.
    - Idempoten penuh: pemakaian token di hari yang sama tidak memicu refill kedua.
    """
    pid = (pengguna_id or "").strip()
    if not pid:
        return None

    siklus = tanggal_siklus_token_wib(sekarang)
    sb = get_supabase_client()

    res_saldo = (
        sb.table("saldo_token")
        .select("saldo_id, jumlah_saldo, total_terpakai")
        .eq("pengguna_id", pid)
        .limit(1)
        .execute()
    )

    if not res_saldo.data:
        cek_user = sb.table("pengguna").select("pengguna_id").eq("pengguna_id", pid).limit(1).execute()
        if not cek_user.data:
            return None
        sb.table("saldo_token").insert({
            "saldo_id": buat_id_terstruktur("sald", "saldo_token", "saldo_id"),
            "pengguna_id": pid,
            "jumlah_saldo": KUOTA_HARIAN_GRATIS,
            "total_terpakai": 0,
        }).execute()
        _simpan_cache_refill(pid, siklus)
        return KUOTA_HARIAN_GRATIS

    saldo_lama = int(res_saldo.data[0].get("jumlah_saldo") or 0)
    if saldo_lama >= KUOTA_HARIAN_GRATIS:
        _simpan_cache_refill(pid, siklus)
        return saldo_lama

    if _refill_harian_memori.get(pid) == siklus:
        return saldo_lama

    if _sudah_refill_siklus_di_db(sb, pid, siklus):
        _simpan_cache_refill(pid, siklus)
        return saldo_lama

    selisih = KUOTA_HARIAN_GRATIS - saldo_lama
    sb.table("saldo_token").update({
        "jumlah_saldo": KUOTA_HARIAN_GRATIS,
        "terakhir_diperbarui": datetime.now(timezone.utc).isoformat(),
    }).eq("pengguna_id", pid).execute()

    _catat_ledger_bonus_harian(sb, pid, saldo_lama, selisih, siklus)
    _simpan_cache_refill(pid, siklus)
    return KUOTA_HARIAN_GRATIS


def sinkronkan_kuota_harian_semua_pengguna(sekarang: Optional[datetime] = None) -> Dict[str, Any]:
    """Mengisi ulang massal seluruh akun dengan saldo < 100 token pada siklus 00:01 WIB."""
    siklus = tanggal_siklus_token_wib(sekarang)
    diperiksa = 0
    diisi_ulang = 0
    try:
        sb = get_supabase_client()
        res = (
            sb.table("saldo_token")
            .select("pengguna_id, jumlah_saldo")
            .lt("jumlah_saldo", KUOTA_HARIAN_GRATIS)
            .limit(1000)
            .execute()
        )
        for row in res.data or []:
            pid = (row.get("pengguna_id") or "").strip()
            if not pid:
                continue
            diperiksa += 1
            saldo_awal = int(row.get("jumlah_saldo") or 0)
            try:
                saldo_baru = pastikan_kuota_harian_pengguna(pid, sekarang=sekarang)
                if saldo_baru is not None and saldo_baru > saldo_awal:
                    diisi_ulang += 1
            except Exception as err_user:
                print(f"[TokenScheduler] Gagal isi ulang pengguna {pid}:", err_user)
    except Exception as err:
        print("[TokenScheduler] Gagal menjalankan sinkronisasi kuota harian:", err)

    return {
        "siklus": siklus,
        "diperiksa": diperiksa,
        "diisi_ulang": diisi_ulang,
    }


async def loop_penjadwal_token_harian() -> None:
    """Loop background FastAPI: catch-up awal saat boot lalu eksekusi rutin tiap 00:01 WIB."""
    try:
        async with _lock_refill:
            hasil_awal = await asyncio.to_thread(sinkronkan_kuota_harian_semua_pengguna)
            if hasil_awal.get("diisi_ulang", 0) > 0:
                print(f"[TokenScheduler] Catch-up awal siklus {hasil_awal['siklus']}: {hasil_awal['diisi_ulang']} akun diisi ulang ke {KUOTA_HARIAN_GRATIS} token.")
    except asyncio.CancelledError:
        return
    except Exception as err:
        print("[TokenScheduler] Catch-up awal dilewati:", err)

    while True:
        try:
            jadwal_berikut = hitung_jadwal_refill_berikutnya_wib()
            sekarang = datetime.now(WIB_TZ)
            detik_tunggu = max(5.0, (jadwal_berikut - sekarang).total_seconds())
            await asyncio.sleep(detik_tunggu)
            async with _lock_refill:
                hasil = await asyncio.to_thread(sinkronkan_kuota_harian_semua_pengguna)
                print(f"[TokenScheduler] Siklus {hasil['siklus']} (00:01 WIB): {hasil['diisi_ulang']}/{hasil['diperiksa']} akun diisi ulang.")
        except asyncio.CancelledError:
            break
        except Exception as err:
            print("[TokenScheduler] Kesalahan pada loop penjadwal token:", err)
            await asyncio.sleep(60)
