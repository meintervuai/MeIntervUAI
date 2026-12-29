# Pengujian regresi otomatis (OT-01) untuk:
# 1. Penjadwalan & isi ulang idempoten kuota gratis harian 100 token pukul 00:01 WIB (Opsi A).
# 2. Alur hapus akun permanen dilanjutkan login ulang via Google OAuth (JIT provisioning).

from datetime import datetime, timedelta, timezone
from types import SimpleNamespace
from fastapi.testclient import TestClient

from app.main import app
import app.routers.auth as router_auth
import app.routers.pengaturan as router_pengaturan
import app.services.supabase_service as supabase_service
import app.services.token_scheduler_service as token_scheduler

WIB = timezone(timedelta(hours=7))


def _cocok_like(nilai: str, pola: str) -> bool:
    if pola.startswith("%") and pola.endswith("%"):
        return pola[1:-1] in nilai
    if pola.endswith("%"):
        return nilai.startswith(pola[:-1])
    if pola.startswith("%"):
        return nilai.endswith(pola[1:])
    return nilai == pola


class FakeSupabaseQuery:
    def __init__(self, rows: list[dict], pk_col: str):
        self._rows = rows
        self._pk_col = pk_col
        self._mode = "select"
        self._payload = None
        self._eq_filters: list[tuple[str, object]] = []
        self._lt_filters: list[tuple[str, object]] = []
        self._like_filters: list[tuple[str, str]] = []
        self._order_col = None
        self._order_desc = False
        self._limit_val = None

    def select(self, *_args, **_kwargs):
        self._mode = "select"
        return self

    def eq(self, col: str, val: object):
        self._eq_filters.append((col, val))
        return self

    def lt(self, col: str, val: object):
        self._lt_filters.append((col, val))
        return self

    def like(self, col: str, pattern: str):
        self._like_filters.append((col, pattern))
        return self

    def order(self, col: str, desc: bool = False):
        self._order_col = col
        self._order_desc = desc
        return self

    def limit(self, n: int):
        self._limit_val = n
        return self

    def insert(self, payload: dict):
        self._mode = "insert"
        self._payload = dict(payload)
        return self

    def update(self, payload: dict):
        self._mode = "update"
        self._payload = dict(payload)
        return self

    def delete(self):
        self._mode = "delete"
        return self

    def _cocok(self, row: dict) -> bool:
        for col, val in self._eq_filters:
            if row.get(col) != val:
                return False
        for col, val in self._lt_filters:
            if not (row.get(col) is not None and row.get(col) < val):
                return False
        for col, pola in self._like_filters:
            if not _cocok_like(str(row.get(col, "")), pola):
                return False
        return True

    def execute(self):
        if self._mode == "insert":
            pk_val = self._payload.get(self._pk_col)
            if pk_val is not None and any(r.get(self._pk_col) == pk_val for r in self._rows):
                raise Exception(f'duplicate key value violates unique constraint "{self._pk_col}_pkey" (23505)')
            self._rows.append(self._payload)
            return SimpleNamespace(data=[self._payload])

        if self._mode == "update":
            updated = []
            for r in self._rows:
                if self._cocok(r):
                    r.update(self._payload)
                    updated.append(dict(r))
            return SimpleNamespace(data=updated)

        if self._mode == "delete":
            removed = [r for r in self._rows if self._cocok(r)]
            self._rows[:] = [r for r in self._rows if not self._cocok(r)]
            return SimpleNamespace(data=removed)

        hasil = [r for r in self._rows if self._cocok(r)]
        if self._order_col:
            hasil.sort(key=lambda r: str(r.get(self._order_col, "")), reverse=self._order_desc)
        if self._limit_val is not None:
            hasil = hasil[: self._limit_val]
        return SimpleNamespace(data=hasil)


class FakeSupabaseAuth:
    def __init__(self, google_user: dict | None = None):
        self._google_user = google_user

    def get_user(self, token: str):
        if self._google_user and token == "token-google-valid":
            return SimpleNamespace(user=SimpleNamespace(**self._google_user))
        raise Exception("Invalid JWT")


class FakeSupabaseClient:
    def __init__(self, google_user: dict | None = None):
        self.tables: dict[str, list[dict]] = {
            "pengguna": [],
            "profil_pengguna": [],
            "saldo_token": [],
            "transaksi_token": [],
            "sesi_wawancara": [],
            "evaluasi_wawancara": [],
            "cv_pengguna": [],
            "ulasan_aplikasi": [],
        }
        self.pk_map = {
            "pengguna": "pengguna_id",
            "profil_pengguna": "profil_id",
            "saldo_token": "saldo_id",
            "transaksi_token": "transaksi_id",
            "sesi_wawancara": "sesi_id",
            "evaluasi_wawancara": "evaluasi_id",
            "cv_pengguna": "cv_id",
            "ulasan_aplikasi": "ulasan_id",
        }
        self.auth = FakeSupabaseAuth(google_user=google_user)

    def table(self, name: str):
        return FakeSupabaseQuery(self.tables.setdefault(name, []), self.pk_map.get(name, "id"))


def _pasang_fake_supabase(monkeypatch, fake_sb: FakeSupabaseClient):
    token_scheduler._refill_harian_memori.clear()
    monkeypatch.setattr(token_scheduler, "get_supabase_client", lambda: fake_sb)
    monkeypatch.setattr(supabase_service, "get_supabase_client", lambda: fake_sb)
    monkeypatch.setattr(router_auth, "get_supabase_client", lambda: fake_sb)
    monkeypatch.setattr(router_pengaturan, "get_supabase_client", lambda: fake_sb)


def test_batas_siklus_wib_00_01():
    """Pukul 00:00:30 WIB masih siklus kemarin; pukul 00:01:00 WIB membuka siklus hari ini."""
    sebelum = datetime(2026, 12, 28, 0, 0, 30, tzinfo=WIB)
    sesudah = datetime(2026, 12, 28, 0, 1, 0, tzinfo=WIB)

    assert token_scheduler.tanggal_siklus_token_wib(sebelum) == "2026-12-27"
    assert token_scheduler.tanggal_siklus_token_wib(sesudah) == "2026-12-28"

    jadwal_berikut = token_scheduler.hitung_jadwal_refill_berikutnya_wib(sesudah)
    assert jadwal_berikut == datetime(2026, 12, 29, 0, 1, 0, tzinfo=WIB)


def test_refill_harian_idempoten_dan_jaga_saldo_di_atas_100(monkeypatch):
    """
    Memastikan:
    - Saldo 35 diisi ulang menjadi 100 (+65 bonus_harian) pada siklus 2026-12-28.
    - Pemakaian token di hari yang sama (saldo turun ke 75) TIDAK memicu refill ke-2
      meski cache memori dibersihkan (simulasi restart server).
    - Siklus hari berikutnya (2026-12-29 00:01 WIB) kembali mengisi 75 -> 100 (+25).
    - Saldo >= 100 (misal 315) tetap utuh tanpa dipotong atau ditambah ledger.
    """
    fake_sb = FakeSupabaseClient()
    fake_sb.tables["pengguna"].extend([
        {"pengguna_id": "peng202612280001", "email": "kandidat@contoh.id"},
        {"pengguna_id": "peng202612280002", "email": "admin@contoh.id"},
    ])
    fake_sb.tables["saldo_token"].extend([
        {"saldo_id": "sald202612280001", "pengguna_id": "peng202612280001", "jumlah_saldo": 35, "total_terpakai": 65},
        {"saldo_id": "sald202612280002", "pengguna_id": "peng202612280002", "jumlah_saldo": 315, "total_terpakai": 0},
    ])
    _pasang_fake_supabase(monkeypatch, fake_sb)

    hari_1 = datetime(2026, 12, 28, 0, 1, 5, tzinfo=WIB)
    saldo_kandidat = token_scheduler.pastikan_kuota_harian_pengguna("peng202612280001", sekarang=hari_1)
    assert saldo_kandidat == 100

    ledger_bonus = [
        r for r in fake_sb.tables["transaksi_token"]
        if r["pengguna_id"] == "peng202612280001" and r["jenis_transaksi"] == "bonus_harian"
    ]
    assert len(ledger_bonus) == 1
    assert ledger_bonus[0]["jumlah_token"] == 65
    assert "[siklus:2026-12-28]" in ledger_bonus[0]["keterangan"]

    # Simulasi user memakai 25 token di siang hari (saldo jadi 75) + restart server
    fake_sb.tables["saldo_token"][0]["jumlah_saldo"] = 75
    token_scheduler._refill_harian_memori.clear()

    siang_hari_1 = datetime(2026, 12, 28, 14, 30, 0, tzinfo=WIB)
    assert token_scheduler.pastikan_kuota_harian_pengguna("peng202612280001", sekarang=siang_hari_1) == 75
    assert len(fake_sb.tables["transaksi_token"]) == 1

    # Keesokan harinya tepat 00:01 WIB, saldo 75 kembali diisi menjadi 100 (+25)
    hari_2 = datetime(2026, 12, 29, 0, 1, 0, tzinfo=WIB)
    assert token_scheduler.pastikan_kuota_harian_pengguna("peng202612280001", sekarang=hari_2) == 100
    assert len(fake_sb.tables["transaksi_token"]) == 2
    assert fake_sb.tables["transaksi_token"][-1]["jumlah_token"] == 25

    # Akun dengan saldo >= 100 (315) tidak disentuh
    assert token_scheduler.pastikan_kuota_harian_pengguna("peng202612280002", sekarang=hari_1) == 315
    assert fake_sb.tables["saldo_token"][1]["jumlah_saldo"] == 315
    assert not any(r["pengguna_id"] == "peng202612280002" for r in fake_sb.tables["transaksi_token"])


def test_hapus_akun_lalu_login_ulang_google_oauth(monkeypatch):
    """
    Memastikan akun yang telah dihapus permanen (/api/pengaturan/hapus-akun)
    bisa langsung login kembali via Google OAuth (/api/auth/masuk dengan token_google)
    sebagai akun baru terverifikasi dengan 100 token tanpa terpental ke beranda awal.
    """
    google_user = {
        "id": "auth-google-uuid-123",
        "email": "r23agil@gmail.com",
        "user_metadata": {"full_name": "R Agil"},
    }
    fake_sb = FakeSupabaseClient(google_user=google_user)
    fake_sb.tables["pengguna"].append({
        "pengguna_id": "peng202610263154",
        "email": "r23agil@gmail.com",
        "nama_pengguna": "r23agil",
        "peran": "kandidat",
    })
    fake_sb.tables["profil_pengguna"].append({
        "profil_id": "prof202610260001",
        "pengguna_id": "peng202610263154",
        "nama_lengkap": "R Agil",
    })
    fake_sb.tables["saldo_token"].append({
        "saldo_id": "sald202610260001",
        "pengguna_id": "peng202610263154",
        "jumlah_saldo": 315,
        "total_terpakai": 0,
    })
    fake_sb.tables["cv_pengguna"].append({
        "cv_id": "cv202610260001",
        "pengguna_id": "peng202610263154",
    })
    _pasang_fake_supabase(monkeypatch, fake_sb)

    client = TestClient(app)

    res_hapus = client.post(
        "/api/pengaturan/hapus-akun",
        json={"pengguna_id": "peng202610263154", "konfirmasi": "r23agil@gmail.com"},
    )
    assert res_hapus.status_code == 200, res_hapus.text
    assert len(fake_sb.tables["pengguna"]) == 0
    assert len(fake_sb.tables["profil_pengguna"]) == 0
    assert len(fake_sb.tables["saldo_token"]) == 0
    assert len(fake_sb.tables["cv_pengguna"]) == 0

    res_masuk = client.post(
        "/api/auth/masuk",
        json={
            "email": "r23agil@gmail.com",
            "token_google": "token-google-valid",
        },
    )
    assert res_masuk.status_code == 200, res_masuk.text
    body = res_masuk.json()
    assert body["pengguna"]["email"] == "r23agil@gmail.com"
    assert body["pengguna"]["email_terverifikasi"] is True
    assert body["pengguna"]["saldo_token"] == 100
    assert len(fake_sb.tables["pengguna"]) == 1
    assert len(fake_sb.tables["profil_pengguna"]) == 1
    assert len(fake_sb.tables["saldo_token"]) == 1
    assert fake_sb.tables["saldo_token"][0]["jumlah_saldo"] == 100
