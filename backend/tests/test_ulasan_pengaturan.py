# Pengujian regresi otomatis (OT-01) untuk endpoint penyimpanan ulasan aplikasi (/api/pengaturan/ulasan)
# dan pembentukan ID terstruktur bebas duplikasi Primary Key (23505) pada hari yang sama.

from types import SimpleNamespace
from fastapi.testclient import TestClient
from app.main import app
import app.routers.pengaturan as router_pengaturan
import app.services.supabase_service as supabase_service


class FakeSupabaseQuery:
    def __init__(self, rows: list[dict], pk_col: str):
        self._rows = rows
        self._pk_col = pk_col
        self._mode = "select"
        self._insert_payload = None
        self._like_col = None
        self._like_prefix = None
        self._order_col = None
        self._order_desc = False
        self._limit_val = None

    def select(self, *_args, **_kwargs):
        self._mode = "select"
        return self

    def like(self, col: str, pattern: str):
        self._like_col = col
        self._like_prefix = pattern.rstrip("%")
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
        self._insert_payload = dict(payload)
        return self

    def execute(self):
        if self._mode == "insert":
            pk_val = self._insert_payload.get(self._pk_col)
            if any(r.get(self._pk_col) == pk_val for r in self._rows):
                raise Exception(
                    {
                        "message": f'duplicate key value violates unique constraint "{self._pk_col}_pkey"',
                        "code": "23505",
                        "details": f"Key ({self._pk_col})=({pk_val}) already exists.",
                    }
                )
            self._rows.append(self._insert_payload)
            return SimpleNamespace(data=[self._insert_payload])

        hasil = list(self._rows)
        if self._like_col and self._like_prefix is not None:
            hasil = [
                r for r in hasil if str(r.get(self._like_col, "")).startswith(self._like_prefix)
            ]
        if self._order_col:
            hasil.sort(key=lambda r: str(r.get(self._order_col, "")), reverse=self._order_desc)
        if self._limit_val is not None:
            hasil = hasil[: self._limit_val]
        return SimpleNamespace(data=hasil)


class FakeSupabaseClient:
    def __init__(self, initial_ulasan: list[dict] | None = None):
        self.tables = {
            "ulasan_aplikasi": list(initial_ulasan or []),
            "tiket_bantuan_csm": [],
            "profil_pengguna": [],
        }
        self.pk_map = {
            "ulasan_aplikasi": "ulasan_id",
            "tiket_bantuan_csm": "tiket_id",
            "profil_pengguna": "profil_id",
        }

    def table(self, name: str):
        return FakeSupabaseQuery(self.tables.setdefault(name, []), self.pk_map.get(name, "id"))


def test_kirim_ulasan_berulang_hari_sama_tidak_duplikat_pk(monkeypatch):
    """
    Memastikan pengiriman ulasan ke-2 dan ke-3 pada hari yang sama menghasilkan ulasan_id
    urut unik (0000 -> 0001 -> 0002) dan tersimpan tanpa error HTTP 400 duplicate key (23505).
    """
    fake_sb = FakeSupabaseClient()
    monkeypatch.setattr(router_pengaturan, "get_supabase_client", lambda: fake_sb)
    monkeypatch.setattr(supabase_service, "get_supabase_client", lambda: fake_sb)

    client = TestClient(app)

    r1 = client.post(
        "/api/pengaturan/ulasan",
        json={
            "pengguna_id": "peng202610263154",
            "bintang_rating": 4,
            "isi_ulasan": "Simulasi suara sangat membantu.",
        },
    )
    assert r1.status_code == 200, r1.text

    r2 = client.post(
        "/api/pengaturan/ulasan",
        json={
            "pengguna_id": "peng202610263154",
            "bintang_rating": 5,
            "isi_ulasan": "Tampilan pengaturan sudah bersih.",
        },
    )
    assert r2.status_code == 200, r2.text

    id_1 = r1.json()["ulasan_id"]
    id_2 = r2.json()["ulasan_id"]
    assert id_1 != id_2
    assert id_1.endswith("0000")
    assert id_2.endswith("0001")
    assert len(fake_sb.tables["ulasan_aplikasi"]) == 2


def test_validasi_rating_ulasan_diluar_batas(monkeypatch):
    """Memastikan rating di luar rentang 1-5 ditolak dengan HTTP 400."""
    fake_sb = FakeSupabaseClient()
    monkeypatch.setattr(router_pengaturan, "get_supabase_client", lambda: fake_sb)
    monkeypatch.setattr(supabase_service, "get_supabase_client", lambda: fake_sb)

    client = TestClient(app)
    res = client.post(
        "/api/pengaturan/ulasan",
        json={
            "pengguna_id": "peng202610263154",
            "bintang_rating": 6,
            "isi_ulasan": "Tes batas rating",
        },
    )
    assert res.status_code == 400
    assert len(fake_sb.tables["ulasan_aplikasi"]) == 0
