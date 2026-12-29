# Standar Frontend: MeIntervUAI (FE-01 s.d FE-14)

Ruang lingkup: Struktur kode frontend, urutan render, pendekatan komponen OOP/DRY, sentralisasi token desain, modul dwibahasa i18n, standardisasi form input, pemisahan multi-device, skeleton loading, selector mode simulasi, hook visi MediaPipe, video room split-view, dan laporan evaluasi purna wawancara.

## Aturan

### FE-01: Prioritas Urutan Render (Konten Utama Terlebih Dahulu)
- Susun urutan rendering berdasarkan prioritas pengguna: **Konten halaman utama terlebih dahulu**, elemen sekunder (notifikasi toast, popover, drawer) setelahnya.
- Hindari komponen sekunder merender atau menghalangi tampilan halaman utama sebelum data inti siap.

### FE-02: OOP & Komponen Kering (DRY Component Reuse)
- Jangan menulis ulang komponen tombol, input, atau kartu dengan gaya yang berbeda di setiap halaman.
- Bangun komponen dasar di `src/components/ui/` (`Tombol`, `KotakInput`, `Kartu`, `DialogModal`, `IndikatorToken`) dan gunakan secara konsisten di seluruh halaman aplikasi.
- Dukung slot tambahan seperti `aksiKanan` pada `KotakInput` untuk tombol kontrol input (misalnya toggle password visibility) tanpa merusak konsistensi layout.

### FE-03: Sentralisasi Token Desain & Skala Tipografi Desktop Standar Web
- Dilarang memberi nilai warna, spasi, atau ukuran font sembarangan (*arbitrary hardcoding*) di setiap file.
- Seluruh variabel tema, skala ukuran, dan warna disentralisasi di `src/index.css` dan `tailwind.config.js`.
- **Standar Skala Tipografi Desktop (`>= 768px` / `>= 1024px`)**: Seluruh halaman antarmuka utama (`Navbar`, `App` footer, `Beranda`, `Pengaturan`, `PanelHapusAkun`, `SimulasiWawancara` beserta ruang chat/suara/video dan `LaporanEvaluasiWawancara`, `LowonganKerja`, serta form editor `CVBuilder`) wajib memakai skala **Standar Nyaman**:
  - Navigasi, sidebar, label form, isi deskripsi, kartu ringkasan, dan tombol: `14px` (`text-sm`, atau `text-sm lg:text-[15px]` pada menu utama `Navbar`).
  - Input formulir, textarea, serta paragraf/pesan utama: `15px` (`text-base sm:text-[15px]`, menjaga `>= 16px` di layar mobile untuk mencegah auto-zoom iOS Safari).
  - Judul kartu & sub-bagian: `16px-20px` (`text-base sm:text-lg` / `text-lg lg:text-xl`).
  - Judul halaman (`<h1>`): `28px-30px` (`text-2xl sm:text-3xl`).
  - Ukuran `12px` (`text-xs`) hanya dipakai untuk metadata mikro (tanggal, kicker grup huruf besar, catatan kaki hak cipta/auto-refund). Dilarang menyusutkan teks menu/label desktop ke `lg:text-xs` atau `text-[10px]`/`text-[11px]`.
- **Isolasi Cetak CV ATS**: Dilarang mengubah `html { font-size }` secara global dan dilarang mengubah tipografi cetak di dalam `src/pages/cv/komponen/PratinjauKertasATS.tsx` agar skala kertas A4/US Letter dan ekspor PDF 1:1 tidak terpengaruh.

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
 
### FE-07: Pemuatan Data, Gambar & Transisi Menggunakan Skeleton Loading (Anti-Spinner Loop)
- Pemuatan data halaman awal dan transisi antar menu/tab dilarang menggunakan spinner memutar di tengah layar kosong.
- Gunakan kerangka *Skeleton Shimmer* (`animate-pulse`) yang mencerminkan struktur layout sebenarnya agar tidak memicu *layout shift* (termasuk komponen `FormPersiapanSimulasi` dan `HistoriSimulasiList`). Spinner putar (`animate-spin`) hanya diizinkan di dalam elemen mikro seperti tombol submit.
- Seluruh elemen gambar antarmuka (`Pengaturan`, `LowonganKerja`, `FormKontakCV`, `Beranda`, `Simulasi`, `CSMPublik`, `Auth`, `DataAwal`) wajib menggunakan komponen reusable `GambarSkeleton` (`src/components/ui/GambarSkeleton.tsx`) yang dilengkapi cache memori URL dan render instan 0 ms untuk aset `data:` URI (ilustrasi SVG inti di `src/assets/ilustrasi.ts` di-inline penuh via `?raw` Data URI sehingga 0 HTTP request bahkan di bukaan pertama), disertai *route-level code splitting* (`React.lazy` + `Suspense` skeleton di `App.tsx` & `SimulasiWawancara.tsx`) serta `manualChunks` vendor + header cache dev `/illustrations/` di `vite.config.ts`.
- Khusus pemuatan awal ruang wawancara (`sedangMemuatMulai`) dan penyusunan laporan evaluasi akhir (`sedangMenyusunEvaluasi`), gunakan panggung loading kustom `LayarPersiapanSimulasi` (`src/pages/simulasi/komponen/LayarPersiapanSimulasi.tsx`, `varian="persiapan" | "evaluasi"`) dengan tinggi penuh adaptif (`min-h-[calc(100dvh-148px)] md:min-h-[calc(100vh-196px)]`), 8 ilustrasi vektor SVG lokal bergantian (*cross-fade* tiap 1,6 detik dan saat tahap berpindah), progres 60 FPS berbasis `requestAnimationFrame` yang disinkronkan dengan tahap nyata backend (`tahapProgres` 1 -> 2 -> 3) serta *preload* paralel lazy-chunk tampilan (`LaporanEvaluasiWawancara` & ruang simulasi) dengan kurva **lambat di awal lalu cepat akseleratif (*ease-in* `t^2.2`) di akhir** menuju 100% agar langsung tampil 0 ms tanpa kedipan `Suspense` maupun layar pilih mode. Saat sesi diakhiri, `setSedangMenyusunEvaluasi(true)` dijalankan secara atomik bersamaan dengan `setSesiAktif(false)` sebelum `await api.selesaikanSimulasi(...)`.
- Pada ruang wawancara mode teks (`TextRoomChat.tsx`), pisahkan varian mobile-native ke `TextRoomChatMobile.tsx` (`< 768px`) yang berjalan pada lapisan penuh `fixed inset-0 z-[60] h-[100dvh]` (menyembunyikan Top Header & Bottom Navigation Bar selama sesi aktif) bergaya ruang obrolan WhatsApp dengan palet warna MeIntervUAI (`#fdfbf7` header/bar input, `#F5F1EB` kanvas obrolan, bubble putih `#FFFFFF` vs oranye terakota `bg-orange-700`, textarea auto-grow `16px`, dan tombol kirim bulat), sementara varian desktop (`>= 768px`) memakai panel chat lega `md:h-[calc(100vh-210px)]`.
- Terapkan *Stale-While-Revalidate* dengan cache browser lokal (`localStorage`) dan hidrasi atomik (termasuk `targetRole` pada `SimulasiWawancara.tsx`) untuk pemuatan instan (0 ms) tanpa kedipan *partial state*.

### FE-08: Form Persiapan Simulasi & Selector Mode Wawancara (Pre-Flight Balance Check)
Pada modul persiapan wawancara (`src/pages/simulasi/komponen/FormPersiapanSimulasi.tsx`):
- **3 Format Wawancara Terbuka Penuh (Bebas Batas Pertanyaan + Auto-Refund)**:
  1. *Teks Interaktif* (10 Token): Percakapan teks dinamis dengan umpan balik cepat.
  2. *Suara / Audio AI* (20 Token): Interaksi vokal berbasis Gemini 3.8 Flash TTS & Groq Whisper.
  3. *Video & Postur* (24 Token): Simulasi tatap muka lengkap dengan evaluasi bahasa tubuh MediaPipe real-time.
- **Validasi Saldo Pra-Sesi (Pre-Flight Balance Check) & Anti-Redundansi**:
  - Komponen menerima prop saldo aktif pengguna (`saldoTokenPengguna`).
  - Menghitung kecukupan saldo: `saldoCukup = saldoTersedia >= biayaToken`.
  - Apabila saldo tidak mencukupi, tombol tindakan utama (*Primary CTA*) dinonaktifkan secara disable, dan peringatan teks bersih `{t.simulasiWawancara.saldoKurangPeringatan}` (tanpa kotak latar berwarna) ditampilkan di atas tombol.
  - Saldo token global cukup ditampilkan di `Navbar` melalui `IndikatorToken` (`w-80 max-w-[calc(100vw-2rem)] whitespace-normal` agar bebas overflow teks di sisi kanan); header halaman Simulasi dan footer form tidak mengulang pill saldo token agar bebas duplikasi.
  - Seluruh badge biaya token (`10`/`20`/`24 Token`), status analisis CV, dan jabatan Bina (`Head of Talent Acquisition`) dirender langsung di atas permukaan putih (`#FFFFFF`) tanpa pill/box berlatar warna pastel dan tanpa pemotongan `truncate`. Di bawah tombol CTA tercantum keterangan singkat aturan pengembalian token otomatis (0 jawaban kembali 100%, sesi singkat 1-8 jawaban kembali 50%).
- **Ergonomi Sentuh, Keseragaman Margin & Ilustrasi State Kosong/Terkunci**:
  - Seluruh halaman menu utama (`Beranda`, `CVBuilder`, `SimulasiWawancara`, `LowonganKerja`, `Pengaturan`) wajib menyertakan `w-full` pada kontainer `max-w-[1440px] w-full mx-auto px-4 sm:px-6 lg:px-8` agar tidak menyusut (*shrink-to-fit*) di dalam `<main className="flex-1 flex flex-col">`.
  - State terkunci CV (`FormPersiapanSimulasi`) dan histori kosong (`HistoriSimulasiList`) ditampilkan dalam kartu putih penuh (`#FFFFFF`, `border-[#E5DDD5]`, `lg:min-h-[calc(100vh-248px)]`) berlayout 2 kolom desktop (`5:7`) dengan ilustrasi vektor lokal terakota `#c2410c` (`simulasi-cv-terkunci.svg` dan `simulasi-histori-kosong.svg` via `GambarSkeleton`), serta pratinjau ilustrasi mode dinamis (`simulasi-teks.svg`, `simulasi-suara.svg`, `simulasi-video.svg`) saat form persiapan terbuka. Daftar riwayat terisi di `HistoriSimulasiList` memakai tab filter mode (`Semua | Teks | Suara | Video`) dan grid 2 kolom desktop (`grid-cols-1 md:grid-cols-2`) dengan ikon & label mode eksplisit serta gaya monokromatik Stone + Oranye Terakota.
  - Seluruh kartu mode, chip rekomendasi posisi, dan tombol tindakan memiliki target sentuh minimum 44px (`min-h-[44px]`).
- **Sentralisasi Bahasa Dwibahasa Simetris (FE-04)**:
  - Seluruh teks (judul format, badge biaya token, subjudul posisi, notifikasi saldo, footer `App.tsx`, judul bar sesi aktif `SimulasiWawancara.tsx`, label mode `HistoriSimulasiList.tsx`, serta notifikasi `Pengaturan.tsx`) dikonsumsi dari modul i18n (`src/i18n/locales/id.ts` dan `src/i18n/locales/en.ts`) tanpa string hardcoded mentah.
  - Di `Pengaturan.tsx`, pemuatan `api.getProfil()` hanya bergantung pada `pengguna?.pengguna_id` (bukan referensi objek `pengguna`) dan tidak menimpa `localStorage.intervu_locale` yang sudah dipilih pengguna; perubahan bahasa disimpan melalui handler atomik `simpanBahasa`.
  - Seluruh 3 mode simulasi (`SimulasiWawancara.tsx`) meneruskan `bahasa` aktif ke Bina LLM, TTS, Groq Whisper, dan `SpeechRecognition.lang` (`id-ID` / `en-US`); `PanelDetailAuditCV.tsx` membaca `rekomendasiAi.dwibahasa[bahasa]`, dan `LaporanEvaluasiWawancara.tsx` (termasuk `ScoreRingGauge.tsx`) menerjemahkan narasi riwayat evaluasi secara on-demand dengan cache `localStorage`.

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
- **Kartu Sidebar Oranye & Panel Kanan Setinggi Seragam (`lg:min-h-[560px]`)**: Halaman `Pengaturan.tsx` menggunakan kanvas `#F5F1EB`, kontainer seragam `max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8`, dan footer global penuh (`App.tsx`). Di Desktop (`>= 1024px`), kartu sidebar kiri (`lg:col-span-3`, `from-orange-700` ke `to-orange-800`) dan panel form kanan (`lg:col-span-9`) berbagi tinggi seragam (`lg:items-stretch lg:min-h-[560px]`) mengikuti tinggi tab terpanjang (`Hapus Akun`), sehingga tinggi kiri-kanan selalu rata dan tidak pernah berubah saat berpindah antar seluruh 6 tab. Item aktif memakai permukaan putih bersih (`#FFFFFF`) tanpa `border-l-4` maupun latar pastel `bg-orange-50`. Di Mobile (`< 1024px`), kartu profil atas memakai gradasi oranye resmi di atas *Grouped List Hub* dan *drill-down* yang tetap utuh, sedangkan *Hapus Akun* berdiri sebagai tab mandiri di bawah grup `Pengaturan Akun` (`src/pages/pengaturan/PanelHapusAkun.tsx`) lengkap dengan daftar 4 kategori data & saldo token aktif (termasuk keterangan kuota gratis 100 token/hari tiap `00:01 WIB`) serta pengaman **3 lapis**: checkbox persetujuan, ketik ulang email/nama akun, dan pop-up modal konfirmasi akhir `Ya / Tidak` sebelum eksekusi penghapusan permanen.
- **Sinkronisasi Login Ulang Google OAuth, Anti-Flash Callback, & Mutex Logout Deterministik**: Pada `src/App.tsx` dan `src/services/supabase.ts`, sesi Google OAuth yang belum/tidak lagi memiliki baris di tabel `pengguna` (misal setelah hapus akun) otomatis disinkronkan melalui `api.masuk(email, undefined, session.access_token)` agar langsung membuat akun baru terverifikasi tanpa terpental ke landing page. Selama callback OAuth diproses (`sedangMemprosesOAuth`), rute `/` merender `SkeletonTransisiRute` alih-alih mengedipkan `CSMPublik`. Fungsi `authSupabase.keluar()` menjalankan `supabase.auth.signOut({ scope: 'local' })` di dalam mutex tunggal `prosesKeluarAktif` sebelum pembersihan `sb-*-auth-token`, dan `perbaruiPengguna` di `App.tsx` dipagari terhadap *stale async response* agar sesi tidak pernah hidup kembali setelah klik Keluar.
- **Aksesibilitas Keyboard & Popover**: Popover rincian saldo pada `IndikatorToken` menampilkan informasi isi ulang gratis ke `100 Token` tiap pukul `00:01 WIB`, mendukung penutupan via tombol `Escape` dan klik di luar area (*outside click*), serta seluruh elemen interaktif memiliki target sentuh minimum 44px (`min-h-[44px]`) dan `:focus-visible` yang kontras.
- **Lokalisasi Penuh (`FE-04`) & Explicit Apply Dirty-State**: Seluruh judul halaman, grup menu, deskripsi mobile/desktop, label form terkunci, serta rincian `IndikatorToken` terhubung ke kamus dwibahasa `src/i18n/` (`id.ts` dan `en.ts`) tanpa teks hardcoded maupun emoji dekoratif. Pemilihan opsi pada tab `Bahasa Aplikasi` tidak mengubah bahasa secara otomatis sebelum pengguna menekan tombol `Terapkan Pilihan Bahasa`, dan seluruh tombol simpan/terapkan di `Pengaturan.tsx` tampil abu-abu nonaktif (`bg-stone-200 text-stone-500`) selama belum ada perubahan data dari nilai tersimpan.

### FE-13: Pratinjau Multi-Halaman & Ekspor PDF CV Vektor 1:1 (`PratinjauKertasATS.tsx` & `eksporPdfCV.ts`)
- **Sinkronisasi Margin & Multi-Halaman**: `PratinjauKertasATS.tsx` menggunakan sudut kertas kotak tajam (`rounded-none`), padding fisik eksak (`12mm` / `18mm` / `24mm` untuk template 1-kolom, `0mm` untuk `modern_ats`), pendorongan blok otomatis lintas halaman dengan margin bawah-atas + pita pemisah kertas via `useLayoutEffect` & `ResizeObserver`, konversi baris baru (`Enter`) pada deskripsi pengalaman & proyek menjadi daftar poin `<ul><li>`, serta penyaringan item kosong agar tidak merender placeholder mentah di kertas CV.
- **Ekspor PDF 1:1 Terisolasi & Anti-Spam**: Modul `frontend/src/pages/cv/eksporPdfCV.ts` mengumpulkan CSS aktif halaman, menghapus spasi dorong khusus pratinjau (`data-cv-preview-pushed`), dan meng-inline pasfoto lalu memanggil `POST /api/cv/ekspor-pdf` (Headless Chrome) agar 1-klik langsung mengunduh PDF vektor asli yang identik dengan pratinjau (dengan fallback otomatis ke Native Browser Print Iframe jika HTTP `503`). Tombol `Simpan Draf CV` dan `Unduh PDF` di `CVBuilder.tsx` dilengkapi kunci sinkron `useRef` serta cooldown 3 detik / 5 detik (dan tombol Simpan otomatis nonaktif saat tidak ada perubahan).
- **Urutan Draf Baru, Kategori Dinamis & Pengunci Tambah Item**: Pada `FormEdukasiCV.tsx`, `FormPengalamanCV.tsx`, dan `FormProyekCV.tsx`, item baru ditambahkan di akhir array agar nomor urut tetap berlanjut, dipin sementara di posisi paling atas saat diisi, otomatis kembali ke urutan bawah saat seluruh kolom wajib terisi dan fokus keluar (`onBlur`), serta tombol `+ Tambah` dinonaktifkan selama masih ada item belum lengkap. Item Pengalaman (`kerja`, `magang`, `freelance`, `organisasi`, `kepanitiaan`, atau `kustom` dengan `kategoriKustom` tulis sendiri) dan Proyek (`portofolio`, `akademik`, `kompetisi`, `publikasi`, atau `kustom` dengan `kategoriKustom` tulis sendiri) mendukung pemilihan kategori dinamis yang otomatis dikelompokkan sebagai section ber-heading tersendiri di `PratinjauKertasATS.tsx` dan PDF.

### FE-14: Arsitektur Beranda Padat (Terracotta Career Hub: `Beranda.tsx` & Sub-Komponen)
Pada modul `src/pages/beranda/` (`Beranda.tsx`, `AuditKualitasCVCard.tsx`, serta `komponen/HeroBinaBeranda.tsx`, `PanelSimulasiBeranda.tsx`, `PanelWawancaraBeranda.tsx`, `GrafikTrenWawancara.tsx`, `PanelLowonganBeranda.tsx`, `PanelDetailAuditCV.tsx`):
- **Tata Letak 3-State Lega & Bebas Teks Terpotong (`...`)**:
  - **Desktop & Tablet (`>= 768px`)**: 3 baris proporsional di atas kanvas hangat `#F5F1EB` dengan kartu putih bersih `#FFFFFF` (`border-[#E5DDD5]`). Baris 1 (`7:5`): Hero Terakota Bina + 3 metrik nyata (`CV ATS`, `Wawancara`, `Lowongan`) sejajar dengan Progres & Riwayat Wawancara. Baris 2 (`6:6`): Studio Simulasi (`10T / 20T / 24T`) dilengkapi ilustrasi vektor lokal terakota dinamis per mode (`simulasi-teks.svg`, `simulasi-suara.svg`, `simulasi-video.svg` via `GambarSkeleton`) sejajar lega dengan 3 Rekomendasi Lowongan nyata. Baris 3 (`12 col` penuh): Audit Kualitas CV ATS horizontal (2 radial gauge utuh tanpa `truncate` + 3 bar Jev + tombol aksi), dilengkapi panel `PanelDetailAuditCV` 3 tab yang **tersembunyi secara default dan mengembang inline** langsung di dalam kartu saat tombol *Detail 3 Tab* diklik (bukan pop-up modal).
  - **Mobile (`< 768px`)**: Hero ringkas + Studio Simulasi langsung di atas lipatan kedua + **1 kartu terpadu 3-tab (`Wawancara` | `Audit CV` | `Lowongan`, `min-h-[44px]`)** dengan panel detail 3 tab Audit CV tetap mengembang inline di dalam tab.
- **Data 100% Nyata, Footer Ramping & Cache Instan**: Memuat paralel `getProfil`, `ambilStatusCV`, `ambilHistoriSimulasi`, dan `ambilRekomendasiLowongan` dengan cache lokal (`0 ms` SWR), skeleton shimmer proporsional 3 baris, *empty state* jujur, bebas kelas `truncate` pemotong teks di kartu Beranda, serta footer global ramping 1 baris (`py-3`, `max-w-[1440px]`) di `App.tsx`.
- **Halaman Lowongan Bebas Elipsis, Detail Portal On-Demand & Wawancara Spesifik Perusahaan (`LowonganKerja.tsx`, `ModalDetailLowongan.tsx`, `FormPersiapanSimulasi.tsx`, `ComboboxLowonganSimulasi.tsx`)**: Kartu lowongan hanya menampilkan baris gaji apabila tersedia nominal asli (tanpa placeholder `"Kompetitif (...)"`), waktu tayang diformat dwibahasa dua arah ID/EN, dan `ModalDetailLowongan` memuat deskripsi serta kebutuhan asli dari portal melalui `POST /api/lowongan/detail` dengan skeleton shimmer. Tombol **"Latih Wawancara Posisi Ini"** meneruskan konteks perusahaan & kebutuhan ke `/simulasi`; di `FormPersiapanSimulasi`, `ComboboxLowonganSimulasi` menyediakan pemilih pencarian lowongan langsung dari katalog Jobs (otomatis mengisi posisi, perusahaan, dan menarik JD asli) sekaligus opsi input manual dan aksi **Lepas/Clear** yang ikut membersihkan parameter URL `?role` & `?dari_lowongan`.



