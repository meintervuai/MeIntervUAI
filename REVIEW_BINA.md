# Review Pack: Perbaikan Bina (HR Interviewer)

Ringkasan seluruh pekerjaan Bina yang sudah di-commit **lokal saja** (belum di-push).
Dibuat 2026-12-04 malam untuk memudahkan review sebelum push ke GitHub.

## Status

- Branch: kerja lokal di `~/workspace/MeIntervUAI` (9 commit, belum push)
- Test backend: **160 passed**, 2 deselected (test live lama yang butuh server
  `127.0.0.1:8609` + Supabase asli, tidak terkait perubahan ini)
- Test frontend: `tsc --noEmit` lulus, `vite build` lulus, 17 asersi logika
  telemetri lulus (`/tmp/telemetri-test/cek.js`, sekali pakai di `/tmp`)
- Semua testing offline: API key LLM tidak dipakai/disimpan

## Daftar Commit

| Commit | Isi |
|---|---|
| `b8234d2` | Gerbang ngasal deterministik + respon marah bereskalasi, anti-karangan CV |
| `fbd45c7` | Bahasa respon marah ke Indonesia yang baik dan benar (tanpa "Stop.", tanpa "bendera merah") |
| `1ff92d0` | Respon ngasal disesuaikan mode teks / suara / video |
| `74f0b27` | Penilaian akhir dan skor disesuaikan dengan 3 mode |
| `1d6d4a6` | Rentang skor penilaian penuh 0-100 |
| `417c00c` | Hasil analisis CV disesuaikan dengan isi CV yang sebenarnya |
| `5cfa353` | Nama praktisi HR sungguhan tidak ditampilkan, semua atas nama Bina |
| `2306c16` | Verifikasi keaslian seluruh data CV saat analisis |
| `1b785ec` | Kontak mata per soal dari telemetri MediaPipe asli (lihat bagian 5) |

## Yang Berubah, Per Area

### 1. Respon Bina saat wawancara (`backend/app/services/bina_service.py`)

- `deteksi_jawaban_ngasal()`: gerbang deterministik tanpa LLM, 6 kategori
  (GIBBERISH, SAPAAN_MENGHINDAR, MENGELAK, SIRKULAR, OOT, KARANGAN).
  Jawaban ngasal tidak pernah sampai ke LLM (0 panggilan LLM di jalur ini).
- `bangun_respon_marah_bina()`: marah profesional bereskalasi dengan
  peringatan bernomor: pertama, kedua, ketiga sekaligus yang terakhir.
  Bahasa Indonesia formal lengkap, tanpa "Stop." dan tanpa "bendera merah".
- Karangan: perusahaan `PT ...` yang tidak ada di CV ditantang (kapan, di mana,
  mengapa tidak tercantum), tidak pernah diikuti alurnya.
- Pengecualian: permintaan mengulang pertanyaan dan klarifikasi istilah kerja
  (ROI, closing, dsb) tetap dijawab suportif, bukan dimarahi.
- Mode-aware: teks menyebut tulisan, suara menyebut ucapan, video menyebut
  ucapan di depan kamera. System prompt LLM juga menerima baris MODE INTERAKSI.
- `bina_colab_client.py` baru: file yang sebelumnya di-import tapi tidak ada
  di repo, sehingga clone bersih sempat crash saat import.

### 2. Penilaian akhir (`bina_service.py` + `frontend/.../evaluasi/`)

- Dimensi khusus per mode: teks = Komunikasi Tertulis, suara = Artikulasi
  dan Kejelasan Vokal (dari transkrip, ada penalti kata pengisi),
  video = Bahasa Tubuh dan Kontak Mata (hanya dari telemetri kamera nyata;
  tanpa telemetri, skornya kosong, bukan angka karangan).
- Bobot total: teks 85/15, suara 80/20, video 80/20 terhadap 4 pilar isi.
- Setiap peringatan Bina selama sesi memotong skor 5 poin (maks 15).
- Rentang penuh 0-100: seluruh jawaban ngasal atau peringatan ketiga
  berarti skor keseluruhan 0; jawaban sempurna dapat mencapai 100.
- Frontend: kontak mata dan durasi audio hanya dihitung di mode
  video/suara; pilar keempat laporan dihitung nyata per mode; skor
  cadangan karangan (78/75) di kartu ringkasan sudah dihapus.
- Laporan frontend sekarang mengenali penanda peringatan baru Bina
  sebagai jawaban gagal (sebelumnya hanya mengenali frasa lama).

### 3. Analisis CV (`backend/app/routers/cv.py` + `bina_service.py`)

- Kata kunci terdeteksi/hilang dicocokkan ke teks utuh CV; skor relevansi
  role dihitung dari rasio kata kunci yang benar-benar ditemukan.
- Nama keahlian dinormalisasi dari dict `nama_keahlian` (sebelumnya tampil
  sebagai dict mentah di pertanyaan jebakan).
- Rewrite Before/After memakai kalimat nyata kandidat dan tidak pernah
  mengarang angka hasil; kalimat tanpa metrik diberi penanda tempat metrik.
- `verifikasi_keaslian_data_cv()`: memeriksa kampus, perusahaan, IPK
  (skala 0-4), garis waktu, duplikasi, dan kontak. Status Konsisten /
  Perlu Verifikasi / Terindikasi Mengarang. Data yang tidak dikenal
  sistem hanya "belum terverifikasi", bukan divonis karangan.

### 4. Atribusi (nama praktisi HR sungguhan)

- Nama praktisi (Vina Muliana, Eza Hazami, Yova Beltz, Ridha Poetri,
  Apri Rokhyadi, Samuel Ray, HRDBacot, Jev) tidak ditampilkan di permukaan
  mana pun: label UI, analisis CV, evaluasi, ucapan Bina. Semua atas nama Bina.
- System prompt Bina memuat aturan IDENTITAS SUMBER PENILAIAN.
- Kunci JSON internal `audit_persona` dipertahankan demi kompatibilitas
  data tersimpan; yang berubah hanya label tampil.

## Cara Memverifikasi Sendiri

```bash
cd ~/workspace/MeIntervUAI/backend
# Suite penuh (tanpa API key LLM)
/tmp/bina-venv/bin/python -m pytest tests/ -q -p no:cacheprovider \
  --deselect tests/test_challenger_m1.py::test_challenge_live_profile_saldo_1000 \
  --deselect tests/test_challenger_m1.py::test_challenge_live_backend_nonexistent_user_insufficient_balance

# Hanya test Bina + analisis CV
/tmp/bina-venv/bin/python -m pytest tests/test_bina_ngasal.py tests/test_cv_analisis.py tests/test_atribusi_bina.py -q -p no:cacheprovider
```

Demo interaktif (script sekali pakai di `/tmp`, bukan bagian repo):

- `/tmp/review_mode.py` - respon marah di 3 mode lewat endpoint asli
- `/tmp/demo_penilai.py` - tabel skor per mode dan per skenario
- `/tmp/review_bina.py`, `/tmp/smoke_bina.py` - dari sesi sebelumnya

## Sisa Pekerjaan yang Diketahui (belum dikerjakan)

1. **Verifikasi kampus ke sumber resmi**: pemeriksaan keaslian data CV saat
   ini deterministik dari pola dan konsistensi internal; belum terhubung ke
   PDDikti atau basis data resmi lain.
2. **Push ke GitHub**: menunggu persetujuan eksplisit.

## 5. Telemetri MediaPipe ke laporan video (selesai, commit `1b785ec`)

Masalah lama: kontak mata per soal di laporan mode video memakai rumus
estimasi `75 + (index % 3) * 5` (hasilnya 75/80/85 berulang) dan rata-rata
cadangan 65 bila tidak ada data, tanpa pernah melihat kamera.

Sekarang:
- `usePostureAnalysis` mengirim 1 sampel per detik hanya saat wajah
  terdeteksi dan kandidat sedang menjawab (`onSampelTelemetri`).
- `SimulasiWawancara` merekam sampel per soal (indeks jawaban kandidat)
  dan merata-ratanya saat sesi berakhir; soal tanpa sampel bernilai null.
- `adaptasiRiwayatChatKeEvaluasi(riwayat, bahasa, mode, kontakMataPerSoal)`
  memakai angka itu apa adanya; rumus estimasi dihapus.
- `hitungMetrikTelemetri`: rata-rata hanya dari soal terukur; video tanpa
  telemetri mendapat pilar Bahasa Tubuh "Tidak diukur" (ID/EN) dan skor
  keseluruhan memakai rata-rata substansi saja, supaya kandidat tidak
  dihukum karena kameranya mati. Catatan laporan menyatakan terus terang
  bahwa bahasa tubuh tidak dinilai pada sesi itu.
- Laporan yang dibuka ulang memakai daftar soal tersimpan
  (`daftarPertanyaanTersimpan`), jadi angka nyata tidak tertimpa estimasi
  saat laporan dihitung ulang dari chat.
- Badge kontak mata per soal disembunyikan bila soal itu tidak terukur.

Batasan yang masih ada: daftar contoh bawaan (`getDaftarPertanyaanEvaluasiDefault`,
hanya tampil bila tidak ada riwayat chat sama sekali) masih memakai angka
contoh 84/78/85/72 beserta koreksi postur contoh, karena itu data demo
fiktif, bukan sesi pengguna. Bila laporan kosong itu dibuka, angkanya
adalah angka contoh, bukan hasil pengukuran sesi.

## File yang Berubah (20 file, +2144 / -125)

Backend: `bina_service.py`, `bina_colab_client.py` (baru),
`routers/cv.py`, `routers/simulasi.py`, `requirements.txt`,
`tests/test_bina_ngasal.py`, `tests/test_cv_analisis.py` (baru),
`tests/test_atribusi_bina.py` (baru), `tests/test_challenger_stress.py`
(1 asersi lama). Frontend: `evaluasiData.ts`, `BentoSummaryGrid.tsx`,
`LaporanEvaluasiWawancara.tsx`, `SimulasiWawancara.tsx`, `api.ts`,
`i18n/locales/id.ts`, `i18n/locales/en.ts`. Dokumen: `docs/backend.md`,
`docs/research/karakter-bina.md`,
`docs/research/panduan-dialog-wawancara-adaptif.md`.

## 6. Deteksi keseriusan live mode video (selesai, commit menyusul di riwayat git)

Bina kini menilai keseriusan kandidat selama sesi video dari telemetri
MediaPipe yang sama: ekspresi wajah diklasifikasikan dari blendshapes
FaceLandmarker (senyum/serius wajar; mengejek, marah, konyol dikoreksi),
dan gerakan tangan besar diukur dari jarak tempuh pergelangan tangan per
detik. Koreksi muncul langsung di layar (HUD) saat sesi berjalan dan
menjadi penalti skor Bahasa Tubuh plus temuan tertulis per soal di
laporan. Backend menerapkan tabel penalti yang sama untuk telemetri sesi
yang dikirim ke evaluasi 4 pilar. Verifikasi: 20 asersi logika frontend
lulus, tsc dan vite build lulus, suite backend 159 passed.

## 7. Fokus muka dan kehadiran di kamera (selesai, commit menyusul di riwayat git)

Pandangan kandidat dan kehadirannya kini ikut dinilai di mode video.
Sampel telemetri dikirim setiap detik selama menjawab, termasuk detik
ketika wajah tidak terdeteksi, sehingga kandidat yang menatap ke kiri,
kanan, atas, atau bawah, atau bahkan meninggalkan kamera, tercatat
dengan persentase dan durasi kepergian terlamanya. Koreksi muncul live
di HUD setelah arah non-kamera yang sama bertahan 2 detik, dan penalti
masuk ke skor Bahasa Tubuh (menatap sekitar maksimum 15, tidak
terdeteksi maksimum 20, pergi >= 20 detik berturut-turut 15 poin) dengan
temuan tertulis per soal. Kontak mata tetap hanya dirata-rata dari
detik wajah benar-benar terdeteksi. Verifikasi: 36 asersi logika
frontend lulus, tsc dan vite build lulus, suite backend 160 passed.

## 8. Kalibrasi ulang penalti keseriusan dan fokus (selesai, commit menyusul di riwayat git)

Masukan Raihan setelah mencoba: penalti kalibrasi awal terlalu keras,
skor langsung jatuh. Tabel ditulis ulang dengan prinsip longgar di
frontend dan backend: perilaku sesekali di bawah ambang tidak dihukum
sama sekali (mengejek/marah/konyol mulai 25% waktu, menatap sekitar
mulai 55%, wajah tidak terdeteksi mulai 35%, tangan besar mulai 70%,
pergi mulai 15 detik berturut-turut), besaran penalti dipotong besar
(mengejek 40% kini mengurangi 6 poin, bukan 25), dan total pengurangan
per soal dibatasi maksimum 25 (sebelumnya 60). Koreksi live di layar
tetap tampil sebagai pengingat, tetapi tidak lagi otomatis berarti
skor besar hilang. Verifikasi: 38 asersi logika frontend lulus, tsc
lulus, suite backend 160 passed.
