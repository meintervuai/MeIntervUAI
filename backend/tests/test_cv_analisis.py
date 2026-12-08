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
from app.services.bina_service import analisis_cv_4pilar, verifikasi_keaslian_data_cv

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


CV_KARANGAN = {
    "data_kontak": {"nama_lengkap": "Andi Karangan", "email": "andi@example.com", "telepon": "0812"},
    "ringkasan_eksekutif": "Profesional berpengalaman di banyak bidang sekaligus.",
    "riwayat_edukasi": [
        {"institusi": "Universitas Palsu Indonesia", "jurusan": "Informatika", "gelar": "S1", "tahun": "2019 - 2023", "ipk": "4.9"}
    ],
    "pengalaman_kerja": [
        {"perusahaan": "PT Karya Palsu Sejahtera", "posisi": "Senior Manager", "periode": "2025 - 2022", "deskripsi": "Memimpin semua hal."}
    ],
    "keahlian": [{"nama_keahlian": "Python"}],
}

CV_BERSIH = {
    "data_kontak": {"nama_lengkap": "Budi Pratama", "email": "budi.pratama@gmail.com", "telepon": "081234567890", "linkedin": "https://linkedin.com/in/budi"},
    "ringkasan_eksekutif": "Backend Engineer berpengalaman membangun layanan pembayaran dengan Python.",
    "riwayat_edukasi": [
        {"institusi": "Universitas Gadjah Mada", "jurusan": "Informatika", "gelar": "S1", "tahun": "2018 - 2022", "ipk": "3.75"}
    ],
    "pengalaman_kerja": [
        {"perusahaan": "Gojek", "posisi": "Backend Engineer", "periode": "2022 - Sekarang", "deskripsi": "Mengembangkan API pembayaran."}
    ],
    "keahlian": [{"nama_keahlian": "Python"}],
}

CV_TIDAK_DIKENAL_TAPI_WAJAR = {
    "data_kontak": {"nama_lengkap": "Citra Lestari", "email": "citra.lestari@gmail.com", "telepon": "081298765432"},
    "riwayat_edukasi": [
        {"institusi": "Universitas Pendidikan Nusantara", "jurusan": "Pendidikan Matematika", "gelar": "S1", "tahun": "2017 - 2021", "ipk": "3.50"}
    ],
    "pengalaman_kerja": [
        {"perusahaan": "PT Sumber Jaya Abadi", "posisi": "Staff Administrasi", "periode": "2021 - 2024", "deskripsi": "Mengelola administrasi kantor."}
    ],
    "keahlian": [{"nama_keahlian": "Microsoft Excel"}],
}


class TestVerifikasiKeaslianData:
    def test_cv_karangan_terindikasi_mengarang(self):
        hasil = verifikasi_keaslian_data_cv(CV_KARANGAN)
        assert hasil["status_keaslian"] == "Terindikasi Mengarang"
        assert hasil["skor_keaslian_data"] <= 25
        pesan_gabung = " ".join(t["pesan"] for t in hasil["temuan"])
        assert "Universitas Palsu Indonesia" in pesan_gabung
        assert "IPK 4.9" in pesan_gabung
        assert "PT Karya Palsu Sejahtera" in pesan_gabung
        assert "sebelum dimulai" in pesan_gabung
        assert any(t["tingkat"] == "kuat" for t in hasil["temuan"])

    def test_cv_bersih_konsisten(self):
        hasil = verifikasi_keaslian_data_cv(CV_BERSIH)
        assert hasil["status_keaslian"] == "Konsisten"
        assert hasil["skor_keaslian_data"] == 100
        assert hasil["temuan"] == []
        assert hasil["jumlah_data_dikenal"] >= 2

    def test_cv_tidak_dikenal_tapi_wajar_tidak_divonis_karangan(self):
        hasil = verifikasi_keaslian_data_cv(CV_TIDAK_DIKENAL_TAPI_WAJAR)
        assert hasil["status_keaslian"] != "Terindikasi Mengarang"
        assert not any(t["tingkat"] == "kuat" for t in hasil["temuan"])
        assert hasil["jumlah_data_belum_terverifikasi"] >= 1

    def test_gelar_sarjana_dari_sma_terindikasi(self):
        cv = dict(CV_BERSIH)
        cv["riwayat_edukasi"] = [
            {"institusi": "SMA Negeri 1 Jakarta", "jurusan": "IPA", "gelar": "S1 Sarjana", "tahun": "2015 - 2018", "ipk": ""}
        ]
        hasil = verifikasi_keaslian_data_cv(cv)
        assert any(t["tingkat"] == "kuat" and "SMA" in t["pesan"] for t in hasil["temuan"])

    def test_duplikasi_pekerjaan_terdeteksi(self):
        cv = dict(CV_BERSIH)
        item = {"perusahaan": "Gojek", "posisi": "Backend Engineer", "periode": "2022 - 2024", "deskripsi": "Mengembangkan API."}
        cv["pengalaman_kerja"] = [item, dict(item)]
        hasil = verifikasi_keaslian_data_cv(cv)
        assert any("duplikasi" in t["pesan"] for t in hasil["temuan"])

    def test_analisis_endpoint_memuat_verifikasi(self):
        db = _buat_db(konten=CV_KARANGAN)
        data = _analisis(db).json()
        ver = data["rekomendasi_ai"]["verifikasi_keaslian"]
        assert ver["status_keaslian"] == "Terindikasi Mengarang"
        assert any(p.startswith("Keaslian data:") for p in data["rekomendasi_ai"]["poin_perbaikan"])

    def test_analisis_4pilar_memuat_temuan_keaslian(self):
        hasil = analisis_cv_4pilar(CV_KARANGAN, "Backend Engineer")
        assert hasil["verifikasi_keaslian"]["status_keaslian"] == "Terindikasi Mengarang"
        assert "Universitas Palsu Indonesia" in hasil["temuan_keaslian"]

    def test_nilai_sma_skala_100_tidak_divonis_karangan(self):
        cv = dict(CV_BERSIH)
        cv["riwayat_edukasi"] = [
            {"institusi": "SMA Negeri 8 Jakarta", "jurusan": "IPA", "gelar": "SMA", "tahun": "2015 - 2018", "ipk": "89.5"}
        ]
        hasil = verifikasi_keaslian_data_cv(cv)
        assert hasil["status_keaslian"] != "Terindikasi Mengarang"
        assert not any(t["tingkat"] == "kuat" for t in hasil["temuan"])

    def test_tumpang_tindih_kerja_dengan_freelance_diizinkan(self):
        cv = dict(CV_BERSIH)
        cv["pengalaman_kerja"] = [
            {"perusahaan": "Gojek", "posisi": "Backend Engineer", "periode": "2021 - 2025", "deskripsi": "Membangun API."},
            {"perusahaan": "Klien Mandiri", "posisi": "Freelance Backend Consultant", "periode": "2022 - 2025", "deskripsi": "Konsultasi sistem."},
        ]
        hasil = verifikasi_keaslian_data_cv(cv)
        assert not any("bersamaan" in t["pesan"] for t in hasil["temuan"])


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
