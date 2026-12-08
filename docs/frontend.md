# Standar Frontend: MeIntervUAI (FE-01 s.d FE-12)

Ruang lingkup: Struktur kode frontend, urutan render, pendekatan komponen OOP/DRY, sentralisasi token desain, modul dwibahasa i18n, standardisasi form input, pemisahan multi-device, skeleton loading, selector mode simulasi, hook visi MediaPipe, video room split-view, dan laporan evaluasi purna wawancara.

## Aturan

### FE-01: Prioritas Urutan Render (Konten Utama Terlebih Dahulu)
- Susun urutan rendering berdasarkan prioritas pengguna: **Konten halaman utama terlebih dahulu**, elemen sekunder (notifikasi toast, popover, drawer) setelahnya.
- Hindari komponen sekunder merender atau menghalangi tampilan halaman utama sebelum data inti siap.

### FE-02: OOP & Komponen Kering (DRY Component Reuse)
- Jangan menulis ulang komponen tombol, input, atau kartu dengan gaya yang berbeda di setiap halaman.
- Bangun komponen dasar di `src/components/ui/` (`Tombol`, `KotakInput`, `Kartu`, `DialogModal`, `IndikatorToken`) dan gunakan secara konsisten di seluruh halaman aplikasi.
- Dukung slot tambahan seperti `aksiKanan` pada `KotakInput` untuk tombol kontrol input (misalnya toggle password visibility) tanpa merusak konsistensi layout.

### FE-03: Sentralisasi Token Desain
- Dilarang memberi nilai warna, spasi, atau ukuran font sembarangan (*arbitrary hardcoding*) di setiap file.
- Seluruh variabel tema, skala ukuran, dan warna disentralisasi di `src/index.css` dan `tailwind.config.js`.

### FE-04: Sentralisasi Teks & Lokalisasi Dwibahasa (i18n ID/EN)
- Seluruh teks tampilan (UI copy, label form, error feedback, tombol, teks bantuan) dilarang di-hardcode di dalam komponen JSX/TSX.
- Gunakan struktur bahasa terpusat di `src/i18n/` (`types.ts`, `locales/id.ts`, `locales/en.ts`) dan konsumsi melalui hook `useBahasa()`.
- Sediakan switcher bahasa eksplisit `[ ID | EN ]` yang menyimpan preferensi pengguna di `localStorage`.

### FE-05: Standardisasi Form Input & Password Toggle Mobile-First
- Input formulir wajib menyertakan atribut semantik HTML5 (`type`, `autoComplete`, `required`).
- Form kata sandi pada antarmuka mobile wajib menyertakan toggle visibilitas (`Eye` / `EyeOff`) untuk mencegah salah ketik pada keyboard virtual layar sentuh.
- Hindari border bertumpuk atau gaya *side-tab border* tebal (`border-l-4`) serta dilarang membungkus teks status, kode bahasa, maupun notifikasi ke dalam kotak/pill berlatar warna pastel; gunakan permukaan putih bersih (`#FFFFFF`), bobot font, warna teks semantik, dan komponen mengambang `NotifikasiToast`.

### FE-06: Pemisahan Komponen Multi-Device Berdasarkan Form-Factor
- Komponen antarmuka yang kompleks atau memiliki layout yang sangat berbeda antara mobile dan desktop wajib dipisahkan menjadi sub-komponen terisolasi:
  - `*Mobile.tsx` untuk viewport `< 768px` (dioptimasi untuk sentuhan, drawer, dan gulir vertikal bebas horizontal scroll mulai 320px).
  - `*Desktop.tsx` untuk viewport `≥ 768px` (dioptimasi untuk grid lebar, multi-kolom, shortcut, dan hover interaction).
  - `index.tsx` / Wrapper Utama sebagai koordinator yang menyajikan varian yang tepat tanpa duplikasi logika bisnis.
- **Tujuan Arsitektur**: Memudahkan pemeliharaan (*maintainability*) dan isolasi galat, sehingga perbaikan tata letak di satu jenis perangkat tidak menyebabkan regresi tampilan pada perangkat lainnya.
 
### FE-07: Pemuatan Data & Transisi Menggunakan Skeleton Loading (Anti-Spinner Loop)
- Pemuatan data halaman awal dan transisi antar menu/tab dilarang menggunakan spinner memutar di tengah layar kosong.
- Gunakan kerangka *Skeleton Shimmer* (`animate-pulse`) yang mencerminkan struktur layout sebenarnya agar tidak memicu *layout shift*. Spinner putar (`animate-spin`) hanya diizinkan di dalam elemen mikro seperti tombol submit.
- Terapkan *Stale-While-Revalidate* dengan cache browser lokal (`localStorage`) untuk pemuatan instan (0 ms).

### FE-08: Form Persiapan Simulasi & Selector Mode Wawancara (Pre-Flight Balance Check)
Pada modul persiapan wawancara (`src/pages/simulasi/komponen/FormPersiapanSimulasi.tsx`):
- **3 Format Wawancara Terbuka Penuh**:
  1. *Teks Interaktif* (10 Token): Percakapan teks dinamis dengan umpan balik cepat.
  2. *Suara / Audio AI* (15 Token): Interaksi vokal binaural berbasis TTS Fish Audio / Edge-TTS.
  3. *Video & Postur* (25 Token): Simulasi tatap muka lengkap dengan evaluasi bahasa tubuh MediaPipe real-time.
- **Validasi Saldo Pra-Sesi (Pre-Flight Balance Check) & Anti-Redundansi**:
  - Komponen menerima prop saldo aktif pengguna (`saldoTokenPengguna`).
  - Menghitung kecukupan saldo: `saldoCukup = saldoTersedia >= biayaToken`.
  - Apabila saldo tidak mencukupi, tombol tindakan utama (*Primary CTA*) dinonaktifkan secara disable, dan peringatan teks bersih `{t.simulasiWawancara.saldoKurangPeringatan}` (tanpa kotak latar berwarna) ditampilkan di atas tombol.
  - Saldo token global cukup ditampilkan di `Navbar` melalui `IndikatorToken`; header halaman Simulasi dan footer form tidak mengulang pill saldo token agar bebas duplikasi.
  - Seluruh badge biaya token (`10`/`15`/`25 Token`), status analisis CV, dan jabatan Bina (`Head of Talent Acquisition`) dirender langsung di atas permukaan putih (`#FFFFFF`) tanpa pill/box berlatar warna pastel dan tanpa pemotongan `truncate`.
- **Ergonomi Sentuh & Aksesibilitas**:
  - Seluruh kartu mode, chip rekomendasi posisi, dan tombol tindakan memiliki target sentuh minimum 44px (`min-h-[44px]`).
- **Sentralisasi Bahasa Dwibahasa Simetris (FE-04)**:
  - Seluruh teks (judul format, badge biaya token, subjudul posisi, notifikasi saldo) dikonsumsi dari modul i18n (`src/i18n/locales/id.ts` dan `src/i18n/locales/en.ts`) tanpa string hardcoded mentah.

### FE-09: Hook Analisis Bahasa Tubuh Browser-Native (`usePostureAnalysis.ts` & MediaPipe Vision)
Pada modul telemetri visi real-time (`src/pages/simulasi/hooks/usePostureAnalysis.ts`):
- **100% Pemrosesan Klien Tanpa Beban Server**:
  - Mengintegrasikan `@mediapipe/tasks-vision` (`FaceLandmarker`, `PoseLandmarker`, `HandLandmarker`) yang berjalan penuh di browser pengguna melalui WebAssembly (WASM).
  - Pemuatan aset WASM dan model task secara non-blocking dari CDN resmi Google (`https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@latest/wasm`). Inisialisasi kamera tidak diblokir saat model diunduh.
- **Optimasi Performa & Throttling Loop (18 FPS)**:
  - Siklus inferensi dibatasi pada interval ~55ms (~18 FPS) menggunakan `requestAnimationFrame` dan `performance.now()`, menjaga beban CPU/GPU perangkat mobile dan laptop non-GPU tetap ringan (< 15% utilitas).
  - Penghitungan skor kontak mata menggunakan `hitungKontakMataIrisDanPose` berbasis standar MediaPipe FaceLandmarker 478-landmark: `outputFacialTransformationMatrixes` (3D Head Yaw/Pitch), rasio posisi *Iris Landmarks* (`468` & `473` terhadap sudut mata dan kelopak), serta *Blink Filter* (`eyeBlinkLeft/Right > 0.55`) dengan penghalusan *Exponential Moving Average* (EMA, alpha = 0.25).
- **4 Metrik Telemetri Bahasa Tubuh Real-Time**:
  1. *Kontak Mata*: Persentase fokus pandangan mata ke arah lensa kamera.
  2. *Postur*: Evaluasi kemiringan bahu dan kepala (`tegak` vs `miring`).
  3. *Bibir / Suara*: Analisis bukaan bibir saat bersuara (`jelas`, `kurang_terbuka`, `normal`).
  4. *Tangan*: Deteksi gestur tangan menyentuh wajah, menghalangi kamera, gestur jari tidak sopan/tidak serius (jari tengah, simbol metal/rock-on, shaka), dan gestur tangan berlebihan (`gestur_berlebihan`: mengangkat tangan tinggi di atas garis mata/dahi atau melambai-lambai) via `HandLandmarker`.
  5. *Ekspresi Wajah*: Klasifikasi dari blendshapes FaceLandmarker (`klasifikasiEkspresiWajah`) yang diperbarui live di setiap frame (tanpa menunggu PTT): `senyum` dan `serius` adalah ekspresi wajar; `mengejek`, `marah`, dan `konyol` (termasuk lidah menjulur `tongueOut > 0.15` atau rahang terbuka lebar sambil tersenyum) memicu koreksi HUD langsung (`koreksiEkspresiJudul` dan `alertEkspresi*` di i18n) dan penalti penilaian.
  6. *Gerakan Tangan Besar*: Jarak tempuh pergelangan tangan (HandLandmarker) diakumulasi per jendela 1 detik; melewati ambang 0,9 satuan ternormalisasi berarti tangan bergerak besar hampir terus-menerus, penanda kegelisahan/ketidakseriusan.
- **Live Mirrored Skeleton Overlay Canvas**:
  - Merender overlay kerangka visual langsung di atas elemen canvas panggung video utama kamera kandidat: kontur wajah cyan, mata biru, sambungan bahu emerald, dan landmark tangan amber.
- **Pencegahan Notifikasi Berulang (Alert Debouncing)**:
  - Peringatan kartu visi AI (*Inline Vision Alert Card*) dilengkapi jeda waktu cooldown 35 detik agar tidak membanjiri transkrip kandidat.
- **Perekaman Sampel Per Soal untuk Laporan (`onSampelTelemetri`)**:
  - Hook mengirim 1 sampel per detik (kontak mata EMA, postur, tangan, ekspresi dominan detik itu, gerakan tangan besar) hanya saat wajah terdeteksi dan kandidat sedang menjawab; tanpa wajah terdeteksi tidak ada sampel.
  - Sampel kini dikirim setiap detik selama kandidat menjawab, termasuk detik ketika wajah tidak terdeteksi (`wajahTerdeteksi: false`, `arahPandangan: 'tidak_terdeteksi'`, kontak mata `null`), agar fokus dan kehadiran tercatat. Arah pandangan (`klasifikasiArahPandangan`) dihitung dari posisi hidung relatif terhadap pipi dan garis mata yang dinormalisasi ukuran wajah: `kamera`, `kiri`, `kanan`, `atas`, `bawah`. Kontak mata per soal hanya dirata-rata dari detik wajah terdeteksi.
  - Dari sampel per soal, `hitungRingkasanKeseriusan` (di `evaluasiData.ts`) menghitung persentase ekspresi mengejek/marah/konyol, gerakan tangan besar, sentuhan wajah, gestur tidak sopan, dan postur miring terhadap detik wajah terdeteksi, serta fokus kamera, menatap sekitar (dengan arah dominan), wajah tidak terdeteksi, dan rangkaian terlama meninggalkan kamera terhadap seluruh detik menjawab. Penalti tambahan: menatap sekitar >= 55% (maksimum 8), wajah tidak terdeteksi >= 35% (maksimum 10), meninggalkan kamera >= 15 detik berturut-turut (5 poin) atau >= 30 detik (8 poin). Koreksi fokus/kehadiran juga muncul live di HUD (`koreksiFokusJudul`, `alertFokusMenatapSekitar`, `alertFokusTidakTerdeteksi`) setelah arah non-kamera yang sama bertahan 2 detik. `hitungPenaltiKeseriusan` mengubahnya menjadi penalti skor Bahasa Tubuh (kalibrasi longgar: ambang tinggi, total maksimum 25 per soal, dirata-rata antar soal yang terukur; perilaku sesekali di bawah ambang tidak dihukum) dan `bangunTemuanKeseriusan` menulis kalimat koreksi Bina per soal yang masuk ke area peningkatan laporan. Senyum dan ekspresi serius tidak pernah dihukum. Soal tanpa sampel tidak dihukum.
  - `SimulasiWawancara` mengelompokkan sampel per indeks jawaban kandidat dan merata-ratanya saat sesi berakhir, lalu meneruskannya sebagai `kontakMataPerSoal` ke `adaptasiRiwayatChatKeEvaluasi`. Soal tanpa sampel bernilai `null` (tidak diukur), bukan estimasi.
  - Rumus estimasi lama `75 + (index % 3) * 5` dan rata-rata cadangan 65 sudah dihapus dari `evaluasiData.ts`.

### FE-10: Arsitektur Video Room Dedicated & Laporan Evaluasi Wawancara (Scorecard)
- **Komponen `VideoRoomDedicated.tsx`**:
  - Mengimplementasikan tata letak split-view responsif desktop 50% : 50% (`md:col-span-6` : `md:col-span-6`, `h-[calc(100vh-168px)]`) dan stack vertikal terpadu mobile `< 768px` (`h-screen flex flex-col`).
  - Panel Kiri: Feed kamera real-time kandidat berukuran penuh sebagai panggung utama tanpa overlay yang menutupi wajah dengan kanvas kerangka MediaPipe, 4 pill telemetri berstatus solid (bebas animasi pulsing), serta tombol PTT oranye terakota (`min-h-[46px]`) dengan dukungan shortcut keyboard **Spacebar** (tahan Space untuk PTT, tekan Space untuk toggle Hands-Free).
  - Panel Kanan: Alur transkrip percakapan real-time dengan penghitung interaksi, kartu peringatan visi AI inline, dan tombol putar ulang audio Bina.
- **Komponen `LaporanEvaluasiWawancara.tsx` (Scorecard Purna Wawancara)**:
  - Dibangun modular di bawah direktori `src/pages/simulasi/komponen/evaluasi/` (terdiri atas `evaluasiTypes.ts`, `evaluasiI18n.ts`, `evaluasiData.ts`, `ScoreRingGauge.tsx`, `BentoSummaryGrid.tsx`, `QuestionAccordionItem.tsx`).
  - *Bento Grid 3 Kolom Ringkasan*:
    1. Pengukur Cincin SVG Circular (Skor 84/100, radius 54, status kesiapan kerja, dan persentil kandidat).
    2. Rincian 4 Pilar Metrik (Metode CAR: 88%, Komunikasi: 85%, Teknis: 82%, Bahasa Tubuh MediaPipe: 78%).
    3. Ringkasan Eksekutif Bina AI (Kutipan evaluasi tajam tanpa basa-basi klise, dan catatan gestur dominan).
  - *Accordion Evaluasi Per Pertanyaan*:
    - Menampilkan pertanyaan nyata, skor individual, badge kontak mata MediaPipe (khusus video), transkrip jawaban, dan pemutar audio simulasi frekuensi gelombang.
    - **Deduplikasi Pertanyaan Berulang**: Pertanyaan yang ditanyakan berulang kali oleh sistem digabungkan secara otomatis menjadi 1 kartu accordion yang memuat respon terbaru kandidat.
    - **Contoh Jawaban Konkret yang Benar (Benchmark STAR/CAR)**: Dilengkapi kotak hijau emerald yang menyajikan formula jawaban ideal riil lengkap dengan unsur Konteks (masalah/lingkup), Aksi (inisiatif mandiri & sistem), dan Hasil terukur (metrik/PSAK).
    - Komparasi 2 sisi: Kotak hijau kekuatan vs Kotak oranye perbaikan kritis beserta koreksi postur bertanda waktu (timestamped MediaPipe telemetry khusus mode video).
    - Rekomendasi jawaban ideal dari Bina dengan formula STAR/CAR yang dipoles.
  - *Adaptasi Mode Non-Video (Suara / Teks)*:
    - Jika `modeSimulasi !== 'video'`, seluruh elemen visual kamera dan bahasa tubuh MediaPipe disembunyikan.
    - Pilar ke-4 dialihkan menjadi "Artikulasi & Pacing Vokal" (pada mode suara) atau "Kepemimpinan & Tata Kelola" (pada mode teks), dan subjudul laporan secara adaptif tidak menyebutkan telemetri MediaPipe.
  - **Pemetaan Telemetri Per Soal, Siklus Kamera & Sinkronisasi Skor (`evaluasiData.ts`, `usePostureAnalysis.ts`, `VideoRoomDedicated.tsx`)**:
  - Penempelan `MediaStream` ke elemen `<video>` bersifat idempoten (cek `video.srcObject !== stream`, resolusi ideal `1280x720` dengan fallback `{ video: true }`, pelindung pembatalan *React StrictMode*, auto-hindari kamera virtual seperti OBS/DroidCam/IR, serta tombol `SwitchCamera` jika > 1 kamera terdeteksi).
  - Sampel telemetri MediaPipe (1 sampel/detik saat kandidat menjawab, termasuk ketidakhadiran wajah) dipetakan berdasarkan indeks jawaban asli sebelum deduplikasi pertanyaan agar tidak bergeser saat pertanyaan diulang.
  - Saat wajah tidak terdeteksi, EMA kontak mata berhenti naik ke default 90% dan state ekspresi direset ke `netral` agar alert HUD tidak tersangkut.
  - Bobot skor akhir frontend diselaraskan identik dengan backend (`teks` 85/15, `suara` 80/20, `video` 80/20, penalti peringatan -5 maks -15, peringatan ke-3 -> 0) dengan dukungan dwibahasa penuh ID/EN (`evaluasiI18n.ts`, `BentoSummaryGrid.tsx`, `QuestionAccordionItem.tsx`) serta mematuhi aturan Zero Colored Text Box.
- **Tindakan Multi-Device & Ekspor PDF**:
    - Tombol "Latih Ulang Sesi" dan "Unduh Laporan PDF" tersedia di header desktop dan floating bottom bar mobile.
    - Fungsi unduh PDF secara otomatis membuka seluruh accordion sebelum memanggil `window.print()` dengan stylesheet cetak bersih (`@media print`).

### FE-11: Halaman Lab Pengetesan AI Bina (`/bina-lab`)
Pada modul `src/pages/bina-lab/` (`BinaLab.tsx`, `BinaLabPersiapan.tsx`, `BinaLabRoom.tsx`):
- **Akses Pengembangan Tanpa Login**: Rute `/bina-lab` dapat diakses langsung untuk menguji perilaku Bina dalam mode Video + Skor Simulasi menggunakan ulang `VideoRoomDedicated` dan `LaporanEvaluasiWawancara`.
- **Panel Uji Cepat & Telemetri**: Menyediakan strip telemetri internal (fase, status relevan/OOT, tanya balik, guardrail, latensi ms), preset CV dummy, kotak `instruksi_tambahan`, tombol skenario uji cepat, dan daftar log dari folder lokal `backend/bina_test_logs/`.

### FE-12: Standar Halaman Pengaturan, Navbar, & IndikatorToken (Zero Colored Text Box & Full i18n)
Pada modul `src/pages/Pengaturan.tsx`, `src/components/tata_letak/Navbar.tsx`, dan `src/components/ui/IndikatorToken.tsx`:
- **Bebas Garis Samping & Kotak Teks Berwarna**: Item menu aktif sidebar desktop tidak menggunakan `border-l-4` maupun latar pastel `bg-orange-50`. Status karir kandidat, indikator bahasa `ID`/`EN`, tab navigasi aktif, dan tombol kredit `IndikatorToken` dirender bersih di atas latar putih/netral dengan bobot teks tegas dan ikon SVG `lucide-react` satu warna tanpa kotak pembungkus berwarna.
- **Aksesibilitas Keyboard & Popover**: Popover rincian saldo pada `IndikatorToken` mendukung penutupan via tombol `Escape` dan klik di luar area (*outside click*), serta seluruh elemen interaktif memiliki target sentuh minimum 44px (`min-h-[44px]`) dan `:focus-visible` yang kontras.
- **Lokalisasi Penuh (`FE-04`)**: Seluruh judul halaman, grup menu, deskripsi mobile/desktop, label form terkunci, serta rincian `IndikatorToken` terhubung ke kamus dwibahasa `src/i18n/` (`id.ts` dan `en.ts`) tanpa teks hardcoded maupun emoji dekoratif.



