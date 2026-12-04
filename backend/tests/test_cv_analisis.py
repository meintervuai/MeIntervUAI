"""
Test Analisis CV (POST /api/cv/analisis) dan analisis_cv_4pilar Bina.

Prinsip yang dijaga: hasil analisis WAJIB cocok dengan isi CV yang sebenarnya.
Kata kunci terdeteksi harus benar-benar ada di teks CV, nama keahlian tidak
boleh tampil sebagai dict mentah, dan contoh rewrite tidak boleh mengarang
angka hasil yang tidak pernah ditulis kandidat.
"""
from unittest.mock import patch

from fastapi.testclient import TestClient

from app.main import app
from app.services.bina_service import analisis_cv_4pilar

client = TestClient(app)


class _Hasil:
    def __init__(self, data):
        self.data = data


class _Query:
    def __init__(self, db, tabel):
        self.db = db
        self.tabel = tabel
        self._filter = {}
        self._limit = None
        self._mode = "select"
        self._payload = None

    def select(self, *args, **kwargs):
        self._mode = "select"
        return self

    def eq(self, kolom, nilai):
        self._filter[kolom] = nilai
        return self

    def limit(self, n):
        self._limit = n
        return self

    def update(self, payload):
        self._mode = "update"
        self._payload = payload
        return self

    def insert(self, payload):
        self._mode = "insert"
        self._payload = payload
        return self

    def execute(self):
        rows = self.db.setdefault(self.tabel, [])
        if self._mode == "insert":
            rows.append(dict(self._payload))
            return _Hasil([self._payload])
        cocok = [r for r in rows if all(r.get(k) == v for k, v in self._filter.items())]
        if self._mode == "update":
            for r in cocok:
                r.update(self._payload)
            return _Hasil(cocok)
        if self._limit:
            cocok = cocok[: self._limit]
        return _Hasil(cocok)


class _SupabasePalsu:
    def __init__(self, db):
        self.db = db

    def table(self, nama):
        return _Query(self.db, nama)


CV_BUDI = {
    "data_kontak": {
        "nama_lengkap": "Budi Pratama",
        "email": "budi@example.com",
        "telepon": "08123456789",
        "github": "https://github.com/budipratama",
    },
    "ringkasan_eksekutif": "Backend Engineer berpengalaman membangun layanan pembayaran dan API berskala besar dengan Python.",
    "pengalaman_kerja": [
        {
            "posisi": "Backend Engineer",
            "perusahaan": "Fintech Nusantara",
            "periode_mulai": "2022",
            "periode_selesai": "2025",
            "deskripsi": "Mengembangkan API pembayaran dengan Python dan FastAPI. Mengelola database PostgreSQL untuk layanan transaksi harian.",
        }
    ],
    "proyek_portofolio": [
        {"nama_proyek": "API Gateway", "tech_stack": "Python, FastAPI", "peran": "Lead", "deskripsi": "Membangun gateway internal."}
    ],
    "keahlian": [
        {"nama_keahlian": "Python"},
        {"nama_keahlian": "FastAPI"},
        {"nama_keahlian": "PostgreSQL"},
        {"nama_keahlian": "Kafka"},
    ],
}


def _buat_db(konten=None, target_role="Backend Engineer"):
    return {
        "saldo_token": [{"saldo_id": "s1", "pengguna_id": "user202610290001", "jumlah_saldo": 100, "total_terpakai": 0}],
        "cv_pengguna": [{
            "cv_id": "cvvv202610290001",
            "pengguna_id": "user202610290001",
            "target_role": target_role,
            "konten_json": konten if konten is not None else CV_BUDI,
        }],
        "transaksi_token": [],
    }


def _analisis(db):
    with patch("app.routers.cv.get_supabase_client", return_value=_SupabasePalsu(db)), \
         patch("app.routers.cv.buat_id_terstruktur", return_value="tran202610290001"):
        return client.post("/api/cv/analisis", json={"pengguna_id": "user202610290001"})


class TestAnalisisCVCocokDenganIsiCV:
    def test_kata_kunci_terdeteksi_harus_benar_benar_ada_di_cv(self):
        db = _buat_db()
        res = _analisis(db)
        assert res.status_code == 200
        kw = res.json()["rekomendasi_ai"]["analisis_kata_kunci"]
        # Yang memang ada di CV Budi
        assert "Python" in kw["terdeteksi"]
        assert "FastAPI" in kw["terdeteksi"]
        assert "PostgreSQL" in kw["terdeteksi"]
        # Yang TIDAK ada di CV Budi tidak boleh diklaim terdeteksi
        assert "Docker" not in kw["terdeteksi"]
        assert "Docker" in kw["hilang"]
        assert "Microservices" in kw["hilang"]
        assert "Redis Caching" in kw["hilang"]
        assert "CI/CD Pipeline" in kw["hilang"]

    def test_nama_keahlian_tidak_tampil_sebagai_dict(self):
        db = _buat_db()
        data = _analisis(db).json()
        jebakan = data["rekomendasi_ai"]["pertanyaan_jebakan"]
        assert "Python" in jebakan
        assert "{" not in jebakan and "nama_keahlian" not in jebakan
        assert data["rekomendasi_ai"]["audit_persona"]["yova_ridha"]["keahlian_diuji"] == "Python"

    def test_rewrite_tidak_mengarang_angka(self):
        db = _buat_db()
        rw = _analisis(db).json()["rekomendasi_ai"]["audit_persona"]["vina_muliana"]["ai_rewrite"]
        assert rw["sebelum"] == "Mengembangkan API pembayaran dengan Python dan FastAPI."
        assert "20%" not in rw["sesudah"]
        assert "15%" not in rw["sesudah"]
        assert "tambahkan hasil terukur" in rw["sesudah"]

    def test_rewrite_kalimat_bermetrik_dipertahankan(self):
        konten = dict(CV_BUDI)
        konten["pengalaman_kerja"] = [{
            "posisi": "Backend Engineer", "perusahaan": "Fintech Nusantara",
            "periode_mulai": "2022", "periode_selesai": "2025",
            "deskripsi": "Meningkatkan throughput API sebesar 300 persen melalui optimasi query PostgreSQL.",
        }]
        db = _buat_db(konten=konten)
        rw = _analisis(db).json()["rekomendasi_ai"]["audit_persona"]["vina_muliana"]["ai_rewrite"]
        assert rw["sebelum"].startswith("Meningkatkan throughput API sebesar 300 persen")
        assert rw["sesudah"] == rw["sebelum"]

    def test_keterangan_tidak_mengarang_waktu_skimming(self):
        db = _buat_db()
        ket = _analisis(db).json()["rekomendasi_ai"]["kriteria_jev"]["skimmability"]["keterangan"]
        assert "7.2" not in ket
        assert "Kontak lengkap" in ket or "kontak lengkap" in ket

    def test_skor_tersimpan_dan_saldo_terpotong(self):
        db = _buat_db()
        data = _analisis(db).json()
        assert data["saldo_token"] == 90
        assert db["cv_pengguna"][0]["skor_ats"] == data["skor_ats"]
        assert db["cv_pengguna"][0]["rekomendasi_ai"]["analisis_kata_kunci"]["terdeteksi"]


class TestAnalisisCV4PilarFaktual:
    def test_temuan_sesuai_isi_cv(self):
        hasil = analisis_cv_4pilar(CV_BUDI, "Backend Engineer")
        fakta = hasil["fakta_cv"]
        assert fakta["nama"] == "Budi Pratama"
        assert fakta["jumlah_pengalaman"] == 1
        assert fakta["jumlah_keahlian"] == 4
        assert fakta["kontak_lengkap"] is True
        assert fakta["ada_tautan_portofolio"] is True
        # Kafka dicantumkan sebagai keahlian tetapi tidak muncul di deskripsi
        # pengalaman maupun tech stack proyek, jadi harus disebut tanpa bukti
        assert "Kafka" in hasil["temuan_yova"]
        assert "Backend Engineer" in hasil["temuan_apri"]
        assert "Fintech Nusantara" in hasil["temuan_apri"]
