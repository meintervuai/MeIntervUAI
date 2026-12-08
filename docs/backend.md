# Standar Backend: MeIntervUAI (BE-01 s.d BE-06)

Ruang lingkup: API, layanan, autentikasi, validasi input, keamanan, batas laju (rate limiting), engine adaptif Bina, modul audio, dan tarif transaksi token.

## Aturan

### BE-01: Batas Laju Permintaan (Rate Limit per User & IP)
Setiap endpoint wajib memiliki batasan kuota konkret untuk mencegah banjir bot dan pembengkakan biaya API:
- Endpoint Autentikasi (`/api/auth/*`): **5 percakapan/menit per IP**.
- Endpoint Umum (`/api/profil`, `/api/csm`, `/api/pengaturan`): **60 request/menit per user** (atau 100/menit per IP tanpa login). Endpoint `/api/pengaturan/ulasan` menghasilkan `ulasan_id` terstruktur urut harian dari tabel `ulasan_aplikasi` dengan mekanisme retry anti-benturan kunci primer (`23505`).
- Endpoint Berat AI (`/api/cv/analisis`, `/api/simulasi/*`): **10-20 request/menit per user** + verifikasi saldo token.
- Saat kuota terlampaui: Mengembalikan kode status **HTTP 429 Too Many Requests** beserta header `Retry-After`.

### BE-02: Pencegahan Injeksi SQL, Sanitasi Input & Integritas ID Entitas
- Gunakan kueri berparameter (*parameterized query*) melalui client Supabase; dilarang menggabungkan string kueri secara langsung (*string concatenation*).
- Validasi seluruh skema input request menggunakan model **Pydantic v2** yang ketat.
- Lindungi keluaran terhadap serangan Cross-Site Scripting (XSS).
- Batasi ukuran body request dan gunakan timeout pada setiap pemanggilan layanan pihak ketiga.
- Pada endpoint mutasi entitas (`POST /api/pengaturan/ulasan`, `PUT /api/pengaturan/identitas`, `POST /api/csm/tiket-publik`), wajib membentuk kunci primer urut melalui `buat_id_terstruktur(prefix, table_name, id_column)` dengan perlindungan percobaan ulang (*retry*) terhadap galat kunci ganda PostgreSQL `23505`.
- Setiap operasi `insert` entitas baru (seperti `POST /api/pengaturan/ulasan` ke `ulasan_aplikasi` dan `POST /api/csm/tiket-publik` ke `tiket_bantuan_csm`) wajib memanggil `buat_id_terstruktur(prefix, table_name, id_column)` beserta penanganan *retry* terhadap potensi tabrakan kunci primer konkuren (`23505`).

### BE-03: Single Dynamic Cognitive HR Engine (CV Grounding, Multi-LLM Fallback & Anti-Jailbreak)
Pada modul simulasi wawancara adaptif (`/api/simulasi/mulai`, `/api/simulasi/jawab`, `/api/simulasi/suara/proses`, dan `backend/app/services/bina_service.py`):
- **Sintesis 6 Rujukan Praktisi HR & Pola Repo Open-Source**:
  - Memadukan Vina Muliana, Eza Hazami, Yova Beltz & Ridha Poetri, Apri Rokhyadi, serta Samuel Ray & HRDBacot (`docs/research/hr-samuel-ray-hrdbacot.md`).
  - Mengadopsi **State Ledger & Progresi Fase Substantif** (`tentukan_fase_wawancara`, `bangun_state_ledger_bina`) sehingga fase tidak melompat saat kandidat OOT atau meminta klarifikasi, **Shadow Signal Branching** (`analisis_sinyal_jawaban` untuk sinyal `DOMINAN_KAMI`, `KLISE_TEMPLATE`, `BLAMING`, `ELAK_RANAH`, `PASIF_BUNTU`, `RESIGN_EMOSI`), **Batas 3x OOT Ganti Pertanyaan** (`hitung_oot_beruntun`), serta **Isolasi Prefix Statis** pada `bangun_system_prompt_bina` agar ramah *Prompt Caching*.
- **Sintesis 4 Matriks Fungsi Kerja Praktisi HR (Analisis CV, Buat Pertanyaan, Tanggapi Jawaban, Menilai)**:
  1. **Menganalisis CV (`analisis_cv_4pilar`)**: Membedah CV dari kacamata CAR Vina Muliana, uji skimming 6-9s & link hygiene Eza Hazami, anti-overclaiming Yova Beltz & Ridha Poetri, dan benang merah karier Apri Rokhyadi. Fungsi ini mengembalikan temuan faktual per lensa (`fakta_cv`, `temuan_vina`, `temuan_eza`, `temuan_yova`, `temuan_apri`) yang dihitung dari isi CV sebenarnya, termasuk keahlian yang belum memiliki bukti di deskripsi pengalaman/proyek.
  - **Verifikasi Keaslian Data CV (`verifikasi_keaslian_data_cv`)**: Setiap analisis menjalankan pemeriksaan keaslian atas seluruh data CV: nama institusi pendidikan dan perusahaan (penanda karangan eksplisit, daftar institusi/perusahaan dikenal, pola nama lazim), IPK di luar skala 0,00-4,00, gelar yang mustahil untuk jenjang institusinya, garis waktu terbalik atau di masa depan, duplikasi pengalaman persis, tumpang tindih pekerjaan bertahun-tahun, posisi senior tanpa riwayat memadai, serta validitas email/telepon/tautan. Hasilnya `skor_keaslian_data` 0-100, status Konsisten / Perlu Verifikasi / Terindikasi Mengarang, dan temuan bertingkat kuat/sedang/ringan. Data yang tidak dikenal sistem hanya berstatus belum terverifikasi, tidak divonis karangan. Hasil tersedia di `verifikasi_keaslian` pada respon `POST /api/cv/analisis` dan `analisis_cv_4pilar`; temuan tingkat kuat masuk ke `poin_perbaikan` dengan awalan "Keaslian data:".
  - **Atribusi Analisis**: Label persona pada hasil analisis CV di UI seluruhnya atas nama Bina (lokalisasi `tipsVinaLabel` dan sejenisnya di `frontend/src/i18n/locales/`), bukan nama praktisi HR sungguhan; kunci JSON internal `audit_persona` dipertahankan hanya demi kompatibilitas data tersimpan.
  - **Kejujuran Analisis CV (`POST /api/cv/analisis`)**: Seluruh hasil audit wajib cocok dengan isi CV kandidat. Kata kunci `terdeteksi`/`hilang` dihitung dengan mencocokkan pool kata kunci role ke teks utuh CV (ringkasan, deskripsi, keahlian, tech stack, posisi), bukan daftar tetap; skor relevansi role diturunkan dari rasio kata kunci yang benar-benar ditemukan. Nama keahlian dinormalisasi dari dict `nama_keahlian` sebelum ditampilkan. Contoh rewrite Before/After memakai kalimat nyata kandidat dan tidak pernah mengarang angka hasil: kalimat tanpa metrik diberi penanda tempat metrik yang harus diisi kandidat, dan keterangan kriteria menyebut fakta CV yang terverifikasi, bukan angka estimasi karangan.
  2. **Membuat Pertanyaan (`buat_pertanyaan_fase`)**: Memetakan pertanyaan wawancara secara adaptif ke dalam 6 fase dialog terarah:
     - *Fase 1 (Turn 1)*: Pembuka, Motivasi Posisi & Benang Merah (Eza Hazami & Vina Muliana).
     - *Fase 2 (Turn 2-3)*: Eksplorasi Riwayat Kerja & Proyek Terakhir di CV (Eza & Vina).
     - *Fase 3 (Turn 4-5)*: Deep Probing CAR/STAR & Pembuktian Metrik Mandiri (Vina Muliana).
     - *Fase 4 (Turn 6-7)*: Simulasi Krisis Operasional BUMN & Integritas (Apri Rokhyadi).
     - *Fase 5 (Turn 8-9)*: Verifikasi Klaim Keahlian, Tools & Konsistensi CV (Yova Beltz & Ridha Poetri).
     - *Fase 6 (Turn 10+)*: Sintesis Evaluasi, Reverse Inquiry & Penutupan Reflektif (Vina Muliana).
  3. **Menanggapi Jawaban (`tanggapi_jawaban_kandidat` / `hasilkan_respon_bina`)**:
     - *Human-Like Mentorship (Klarifikasi Pertanyaan Kandidat)*: Menggunakan fungsi semantik `deteksi_pertanyaan_klarifikasi_kandidat` untuk mendeteksi pertanyaan balik atau permintaan penjelasan proses/istilah dari kandidat. Bina menjawab/menjelaskan konsep tersebut secara ringkas dan lugas (1-2 kalimat), lalu melakukan *bridging* elegan ke pertanyaan lanjutan posisi yang dilamar.
     - *Anti-Echo Tanda Kurung & Meta-Deskripsi*: Menyaring pesan awalan kurung `(Suara...)` agar tidak mencemari memori LLM, dan menghapus secara tuntas teks kurung atau meta-komentar pada output teks respons.
     - *Anti-Klise Lanjutan*: Menghilangkan kalimat klise robotik seperti *"Tentu saja, mari kita lanjutkan..."* atau *"Telah sharing..."*.
     - *Penegasan Ulang Pertanyaan*: Jika kandidat mengelak (*"no comment"*, *"bukan ranah saya"*, berputar-putar), Bina langsung menegur lugas dan membacakan / menegaskan kembali pertanyaan inti posisi yang dilamar.
     - *Gerbang Ngasal Deterministik & Respon Marah Bereskalasi (`deteksi_jawaban_ngasal`, `bangun_respon_marah_bina`, `hitung_eskalasi_ngasal`)*: Sebelum LLM dipanggil, jawaban kandidat disaring lokal (0 token) ke kategori `GIBBERISH` (tulisan acak), `SAPAAN_MENGHINDAR`, `MENGELAK`, `SIRKULAR` (berputar/repetitif), `OOT` (trivia/perintah di luar wawancara, pertanyaan identitas model), dan `KARANGAN` (menyebut perusahaan `PT ...` yang tidak tercantum di dossier CV). Kandidat yang masuk kategori ini TIDAK diteruskan ke LLM: Bina merespon deterministik dengan marah profesional (memotong, menyebut alasan spesifik dan konsekuensi kredibilitas, lalu mengulang hanya kalimat tanya terakhir). Eskalasi dinyatakan dengan bilangan peringatan: peringatan pertama (teguran tegas), peringatan kedua, dan peringatan ketiga sekaligus yang terakhir (dicatat dan dimasukkan ke dalam penilaian akhir) dan topik dipindah ke bukti yang tercantum di CV. Untuk `KARANGAN`, Bina menantang verifikasi (kapan bekerja di sana, mengapa tidak di CV) dan dilarang membuat pertanyaan lanjutan yang mengasumsikan karangan sebagai fakta. Pengecualian manusiawi tetap berlaku: permintaan mengulang pertanyaan dan klarifikasi istilah kerja (misal ROI, closing) bukan ngasal. Router mengembalikan kategori ini sebagai `kategori_guardrail: NGASAL_<KATEGORI>` pada `/api/simulasi/jawab` dan `/api/simulasi/suara/proses`. Respon disesuaikan dengan mode interaksi (`mode` diteruskan dari frontend: field JSON pada `/jawab`, field form pada `/suara/proses` untuk membedakan suara dan video): mode teks menyebut tulisan/jawaban tertulis, mode suara menyebut ucapan yang didengar, dan mode video menyebut ucapan di depan kamera (peta frasa `_ALASAN_PER_MODE` dan `normalisasi_mode_respon` di `bina_service.py`; konteks mode yang sama juga disuntikkan ke system prompt LLM melalui baris `MODE INTERAKSI`). Cakupan uji: `backend/tests/test_bina_ngasal.py`.
  4. **Menilai / Scoring (`evaluasi_skor_wawancara_4pilar`)**: Menyajikan skor 4 dimensi: *Skor Dampak CAR* (Vina), *Skor Keaslian & Sikap Taktis* (Eza), *Skor Validitas Teknis & Resiliensi* (Yova & Ridha), dan *Skor Kepemimpinan Operasional* (Apri). Penilaian disesuaikan dengan mode interaksi (`mode`, `telemetri`): setiap mode memiliki dimensi khusus dari `_skor_dimensi_mode` (teks: Komunikasi Tertulis, bobot total 85% pilar + 15% dimensi; suara: Artikulasi dan Kejelasan Vokal dari transkrip, 80% + 20%; video: Bahasa Tubuh dan Kontak Mata, 80% + 20%, dan hanya dihitung jika telemetri kamera benar-benar diberikan, jika tidak `skor_dimensi_mode: null`). Setiap peringatan Bina selama sesi mengurangi skor keseluruhan 5 poin (maksimal 15). Khusus mode video, telemetri sesi dapat membawa persentase keseriusan (`persen_mengejek`, `persen_marah`, `persen_konyol`, `persen_gestur_tidak_sopan`, `persen_gerakan_tangan_besar`, `persen_menyentuh_wajah`) serta fokus dan kehadiran (`persen_menatap_sekitar`, `persen_wajah_tidak_terdeteksi`, `detik_terlama_pergi`); `_penalti_keseriusan_telemetri` menghitung penaltinya dengan tabel yang sama seperti frontend (kalibrasi longgar, maksimum 25) dan menguranginya dari skor dimensi video, sementara temuan utamanya disebut dalam `kutipan_bina`. Rentang skor penuh 0-100: seluruh jawaban ngasal atau peringatan mencapai yang ketiga membuat skor keseluruhan menjadi 0, sedangkan jawaban sempurna pada semua pilar dan dimensi mode dapat mencapai 100. Di frontend, `hitungMetrikTelemetri(daftarSoal, input, mode)` dan `adaptasiRiwayatChatKeEvaluasi(riwayat, bahasa, mode)` menerapkan aturan yang sama: kontak mata dan durasi audio hanya ada di mode video/suara, pilar keempat laporan mengikuti mode (video: bahasa tubuh, suara: artikulasi vokal, teks: kepemimpinan), dan respon peringatan Bina dikenali sebagai penanda jawaban gagal.
- **CV Grounding & Ekstraksi Dossier Terstruktur**:
  - Fungsi `ekstraksi_ringkasan_cv_untuk_bina` mengekstrak intisari data kandidat (kontak, ringkasan eksekutif, riwayat edukasi, pengalaman kerja, portofolio proyek, tech stack, metrik, keahlian, sertifikasi) dari `cv_pengguna.konten_json`.
  - Disuntikkan langsung ke dalam system prompt Bina sehingga seluruh pertanyaan merujuk data konkret di CV kandidat.
- **Sapaan Awal Personal Berbasis CV**:
  - `bangun_sapaan_awal_bina` menyerap nama lengkap dan riwayat kerja/studi kandidat (misal: "rekam jejak Anda sebagai Tech Lead di Fintech Nusantara") saat membuka sesi simulasi di `/api/simulasi/mulai`.
- **Arsitektur Modular Engine Bina (`backend/app/services/bina_*.py`)**:
  - `bina_service.py`: Fasad utama, ekstraksi dossier CV, progresi 6 fase, system prompt, post-processing anti-slop, dan re-export kompatibilitas.
  - `bina_guardrail.py`: Detektor ngasal deterministik (0 LLM call, berjalan SEBELUM `evaluasi_biner_relevansi_kerja` di `/api/simulasi/jawab` dan `/api/simulasi/suara/proses`), pengecualian klarifikasi/klien/singkatan CV/cek mic suara, dan respon tegas bereskalasi 1-3.
  - `bina_cv_verifier.py`: Verifikasi keaslian data CV deterministik (mendukung skala nilai 0-100 untuk SMA/SMK dan pengecualian overlap peran paruh waktu/freelance) serta analisis 4 pilar faktual.
  - `bina_scoring.py`: Penilaian 4 pilar + dimensi mode (`teks` 85/15, `suara` 80/20, `video` 80/20), penalti peringatan & keseriusan video, rentang penuh 0-100 (pesan kosong / peringatan ke-3 -> 0), terpapar lewat `POST /api/simulasi/evaluasi/hitung`.
  - `bina_llm_client.py` & `bina_colab_client.py`: Klien HTTP terkelola (`httpx.Client`, validasi skema `http/https`) yang dieksekusi non-blocking melalui `asyncio.to_thread` di router async FastAPI.
- **Arsitektur Multi-LLM Resilient (Zero Downtime / Anti Rate-Limit)**:
  - **Model Fine-Tuned Opsional**: `backend/app/services/bina_colab_client.py` memanggil model Bina di Google Colab hanya jika env `BINA_COLAB_URL` diisi; tanpa env itu client mengembalikan string kosong dan tidak pernah melempar error, sehingga rantai fallback di bawah tetap berjalan.
  - **Primary Provider**: Cohere Command-R7B (dengan fallback otomatis antar endpoint v2 dan v1; payload v2 dan v1 sama-sama mengirim `temperature` dan `max_tokens` sesuai budget respon Bina).
  - **Secondary Fallback**: Google Gemini 3.1 Flash Lite (`GEMINI_API_KEY` / `GOOGLE_API_KEY_1`) aktif seketika apabila Cohere kehabisan kuota, limit rate (HTTP 429), atau mengalami kendala koneksi.
  - **Tertiary Safety**: Fallback respons HR dinamis kontekstual berbasis fase wawancara dan target role kandidat.
- **Universal Relevance Evaluator (Biner) & Fast-Path Deteksi Pengelak**:
  - Input pengguna diverifikasi melalui fast-path deterministik dan model evaluasi semantik biner untuk membedakan antara penjelasan kerja nyata vs jawaban mengelak (*no comment*, berputar-putar, bukan ranah saya).
  - Gerbang deterministik `deteksi_jawaban_ngasal` berjalan lebih dulu di dalam evaluator: kategori ngasal selalu dinilai tidak relevan. Jika Cohere dan Gemini sama-sama tidak menjawab, evaluator TIDAK lagi fail-open (`return True`), melainkan memakai `heuristik_relevansi_lokal` (penanda pengalaman nyata / irisan topik dengan pertanyaan dan posisi target).
- **Post-Processing Anti-Slop & Enforcer 1 Pertanyaan Tunggal**:
  - Pembersihan otomatis label struktural (`Tanggapan:`, `Pertanyaan:`).
  - Pembersihan ucapan klise dan basa-basi robotik ("terima kasih sudah sharing...", "jawaban yang luar biasa...", "tentu saja...", "senang mendengarnya...").
  - Penghapusan daftar bernomor dan bullet points markdown (*, -, 1., 2.).
  - Enforcer single-question: memangkas pertanyaan kedua jika model mengajukan lebih dari 1 pertanyaan, serta menyematkan pertanyaan tajam jika model lupa menyertakan tanda tanya.
  - Eliminasi karakter em-dash strip panjang menjadi strip (-) sesuai standar UX-02 AGENTS.md.
  - Sanitasi artifak token prompt (`=true`, `=false`) dan kebocoran identitas bot AI.

### BE-04: Standar Akses Kelayakan Simulasi (CV Gate & Dynamic Role Extraction)
Pada modul persiapan wawancara (`/api/simulasi/kelayakan/{pengguna_id}`):
- **Syarat Mutlak Kelayakan (CV Gate)**:
  - Menu simulasi hanya dapat diakses jika pengguna telah mengisi minimal data **Kontak** (nama & email/telepon) dan minimal 1 riwayat **Edukasi** di CV.
  - Jika belum lengkap, endpoint mengembalikan `bisa_simulasi: false` beserta rincian kekurangan untuk mencegah AI mewawancarai profil kosong tanpa konteks.
- **Zero Hardcode (Rekomendasi Murni dari Basis Data)**:
  - Dilarang keras menaruh daftar posisi acak statis di antarmuka frontend.
  - Seluruh posisi rekomendasi diekstrak dinamis dari database pengguna:
    1. `target_role` dari dokumen CV utama (`cv_pengguna.target_role`).
    2. Rekomendasi peran hasil audit AI sebelumnya (`cv_pengguna.rekomendasi_ai.target_role`).
    3. Jabatan dari riwayat pengalaman kerja kandidat (`pengalaman_kerja[].posisi`).
    4. Target karir yang diisi pada onboarding profil (`profil_pengguna.role_impian`).
- **Efisiensi Token (Tanpa Analisis Ulang Otomatis)**:
  - Pembukaan menu simulasi hanya membaca data yang tersimpan di database (`cv_teranalisis: true/false`).
  - Tidak memotong token pengguna secara otomatis saat membuka menu simulasi. Pengguna mengendalikan sendiri analisis CV secara mandiri di kartu Beranda.

### BE-05: Modul Audio Interaktif & Multi-Language Voice Mode (Voice Mode Bina)
Pada modul suara simulasi (`/api/simulasi/suara/proses`, `/api/simulasi/tts`, dan `backend/app/services/audio_service.py`):
- **Pemisahan Modular Service Audio**: Logika Text-To-Speech dan Speech-To-Text diisolasi mandiri pada `backend/app/services/audio_service.py`.
- **Text-To-Speech (TTS) Anti-Robot dengan Arahan Gaya Baca**:
  - **Engine Utama**: Google Gemini 3.8 Flash TTS (`gemini-3.8-flash-tts`) via Interactions API dengan anotasi `speech_metadata.style` layaknya mengarahkan aktor (siapa berbicara, tempo, jeda, emosi, dan pelafalan istilah asing seperti `MeIntervUAI` dan `CV`), menghasilkan audio WAV ekspresif.
  - **Fallback Otomatis**: Microsoft Neural Multilingual `en-US-BrianMultilingualNeural` via `edge-tts` dengan normalisasi fonetik `KAMUS_FONETIK_INGGRIS_INDONESIA` jika Gemini TTS tidak tersedia atau limit.
  - Format Output: Base64 Data URL (`data:audio/wav;base64,...` atau `data:audio/mp3;base64,...`) siap putar di browser.
- **Speech-To-Text (STT) Zero-Latency & Resilient Whisper**:
  - **Jalur Utama**: Browser Web Speech API (`live_transcript`) yang dikirim langsung saat kandidat menyelesaikan rekaman (zero-latency STT, ~0 ms).
  - **Jalur Cadangan**: Groq API model `whisper-large-v3-turbo` (`language="id"` / ~300ms) untuk transkripsi audio biner raw.

### BE-06: Tarif Token Simulasi, Normalisasi Mode & Audit Buku Besar Mutasi
Pada modul simulasi wawancara (`backend/app/routers/simulasi.py`):
- **Struktur Tarif Token Berdasarkan Format Wawancara**:
  - **Mode Teks Interaktif**: 10 token per sesi.
  - **Mode Suara / Audio AI**: 15 token per sesi.
  - **Mode Video & Postur MediaPipe**: 25 token per sesi.
- **Fungsi Normalisasi Mode (`normalisasi_mode_simulasi`)**:
  - Menerima parameter mode mentah dari frontend atau klien eksternal.
  - Melakukan pembersihan whitespace dan lowercase secara deterministik.
  - Pemetaan alias: `["suara", "audio", "voice"]` dipetakan ke `suara`; `["video", "vid"]` dipetakan ke `video`; fallback atau format lain dipetakan ke `teks`.
- **Protokol Transaksi Aman & Bebas Orphan Deduction**:
  1. **Pengecekan Saldo Awal**: Membaca record `saldo_token`. Jika `jumlah_saldo < biaya_token`, request langsung ditolak dengan HTTP 400 Bad Request (`detail="Saldo token tidak mencukupi untuk memulai simulasi mode {mode}. Diperlukan {biaya_token} token."`).
  2. **Ekstraksi CV Sebelum Pemotongan**: Data `konten_json` dari tabel `cv_pengguna` diambil dan disiapkan sebelum token dipotong. Apabila kueri atau parsing CV terkendala, saldo pengguna tidak berkurang sama sekali.
  3. **Penyusunan Sapaan Awal & Sintesis Audio**: Sapaan personal dibuat melalui `bangun_sapaan_awal_bina`. Jika mode adalah `suara` atau `video`, sintesis audio TTS langsung dijalankan.
  4. **Pemotongan Saldo & Pencatatan Ledger Transaksi**:
     - Tabel `saldo_token` diperbarui (`jumlah_saldo = jumlah_saldo - biaya_token`, `total_terpakai = total_terpakai + biaya_token`).
     - Tabel `transaksi_token` mencatat baris mutasi lengkap dengan `jenis_transaksi = f"simulasi_{mode_standar}"`, `jumlah_token = -biaya_token`, `saldo_sebelum`, `saldo_sesudah`, dan deskripsi transaksi.
- **Sinkronisasi Routing Percakapan Lanjutan**:
  - Endpoint `/api/simulasi/jawab`: Mengambil data CV dari database dan menyuntikkannya ke `hasilkan_respon_bina(..., cv_data=konten_cv)`.
  - Endpoint `/api/simulasi/suara/proses`: Meneruskan transkripsi audio dan data CV ke `hasilkan_respon_bina(..., cv_data=konten_cv)` untuk menjaga konsistensi konteks wawancara.

### BE-07: Sandbox Pengujian AI Bina (`/api/bina-lab/*`, Mode Dev Tanpa DB)
Pada router `backend/app/routers/bina_lab.py`:
- **Isolasi Pengembangan**: Endpoint `/api/bina-lab/mulai`, `/api/bina-lab/jawab`, `/api/bina-lab/suara/proses`, `/api/bina-lab/evaluasi/simpan`, dan `/api/bina-lab/logs` berjalan tanpa autentikasi, tanpa pemotongan saldo token, dan tanpa menulis ke database Supabase.
- **Telemetri & Tuning Prompt**: Mengembalikan metadata internal (`fase`, `giliran`, `is_relevan`, `is_inquiry`, `kategori_guardrail`, `durasi_ms`) serta mendukung parameter opsional `instruksi_tambahan` pada `hasilkan_respon_bina`.
- **Penyimpanan Folder Lokal**: Seluruh log hasil uji dan skor 4 pilar disimpan sebagai file JSON di `backend/bina_test_logs/` dengan validasi nama file anti path-traversal.

### BE-08: Penjadwalan Otomatis Katalog Lowongan (`03:00` & `10:00` WIB)
Pada layanan `backend/app/services/lowongan_scheduler_service.py` dan router `backend/app/routers/lowongan.py`:
- **Jadwal Harian Tetap**: Background task FastAPI (`lifespan` di `app/main.py`) menjalankan sinkronisasi otomatis setiap hari pukul **03:00 WIB** dan **10:00 WIB** (`Asia/Jakarta`), disertai *initial backfill* otomatis saat startup bila katalog masih kosong.
- **Pembacaan Instan**: Endpoint `/api/lowongan/cari` dan `/api/lowongan/rekomendasi/{pengguna_id}` membaca langsung dari tabel `lowongan_kerja` di Supabase atau fallback cache lokal `backend/data/lowongan_cache.json` tanpa memblokir request dengan *live scraping*.
- **Kontrol Manual**: Endpoint `GET /api/lowongan/status-sinkronisasi` dan `POST /api/lowongan/sinkronkan` dilengkapi `asyncio.Lock` untuk mencegah eksekusi ganda secara bersamaan.



