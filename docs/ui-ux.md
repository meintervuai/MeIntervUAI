# Standar UI/UX, Multi-Device & Studio Vision: MeIntervUAI (UX-01 s.d UX-23)

Ruang lingkup: Kualitas visual premium, responsivitas semua perangkat (320px–1920px), ketahanan rotasi layar, aksesibilitas kontras, voice controller, video studio split-view, telemetri bahasa tubuh MediaPipe, dan laporan evaluasi purna wawancara (Scorecard).

## Aturan Utama

### UX-01: Sebutkan Nama Teknis Elemen
Saat membahas atau memperbaiki antarmuka, sebutkan nama komponennya secara teknis (misal: *pagination*, *toast*, *modal dialog*, *card*).

### UX-02: Desain Premium, Bukan Slop AI
- Maksimal **1 warna dominan netral + 1 warna aksen terarah** (total corak warna ≤ 3).
- Dilarang: *glassmorphism* berat yang bertumpuk, gradien pelangi lebih dari 2 warna, bayangan melayang berlebihan, dan border neon acak.
- **Larangan Ikon Sparkles / Bintang AI**: Dilarang keras menggunakan ikon `Sparkles` (`<path d="m12 3-1.912 5.813..."/>`) atau bintang 4 sudut khas AI generik. Gunakan ikon semantik konkret (misal `FileText`, `CheckCircle2`, `Target`, `Briefcase`).
- **Larangan Titik Berdenyut (Pulsing Dot)**: Dilarang menggunakan indikator bulat `animate-pulse` di dalam button atau badge.

### UX-03: Warna Status Terstandarisasi
- Merah: Error / Kuota Habis (`rose-600`)
- Kuning: Peringatan (`amber-500`)
- Hijau: Sukses / Saldo Terisi (`emerald-600`)
- Biru: Informasi (`sky-600`)

### UX-04: Ikon Terverifikasi (Bukan Emoji Keyboard)
- Dilarang menggunakan emoji keyboard (🔥, 🚀) sebagai ikon navigasi.
- Gunakan pustaka resmi seperti `lucide-react` dengan ukuran konsisten.

### UX-05: Konsistensi Antarhalaman & Margin Kontainer Seragam
Halaman baru wajib menyesuaikan ukuran tajuk, jarak spasi, gaya kartu, dan lebar kontainer seragam (`max-w-[1440px] w-full mx-auto px-4 sm:px-6 lg:px-8`) agar batas kiri-kanan seluruh menu (`Beranda`, `CV ATS`, `Simulasi`, `Lowongan`, `Pengaturan`) selalu sejajar presisi dengan Navbar, termasuk pada *locked state* dan *empty state* yang dibingkai kartu putih 2-kolom berilustrasi terakota (`#c2410c`).

### UX-06: Rasio Komponen Terukur
Gunakan rasio aspek proporsional untuk kartu dan gambar: `1:1`, `4:3`, `3:4`, `16:9`.

### UX-07: Skala Ukuran Kelipatan 4
Gunakan kelipatan 4px untuk padding, margin, dan radius: **4px, 8px, 12px, 16px, 24px, 32px, 48px**.

### UX-08: Skala Warna Bertahap (Shade Ramp)
Setiap warna memiliki turunan bertahap minimal 5 langkah (misal: `brand-900` s.d `brand-100`).

### UX-09: Kontras Teks Aman (WCAG AA)
- Teks normal: Rasio kontras minimum **≥ 4.5:1** terhadap latar belakang.
- Teks besar (≥ 24px atau ≥ 18px tebal) & ikon: Rasio kontras **≥ 3:1**.

### UX-10: Pendekatan Mobile-First
Desain dibangun dari layar terkecil terlebih dahulu, kemudian ditingkatkan ke layar yang lebih besar. Tidak boleh ada *horizontal scroll* pada perangkat seluler.

### UX-11: Seluruh Ukuran Perangkat (320px s.d 1920px)
Tata letak wajib diuji dan bertahan pada seluruh ukuran standar:
- **320px**: Ponsel kecil (iPhone SE 1).
- **480px**: Ponsel layar sedang.
- **768px**: Tablet portrait.
- **1024px**: Tablet landscape / Laptop kecil.
- **1280px**: Laptop standar.
- **1440px - 1920px**: Layar monitor desktop besar & ultrawide.
- Gunakan **Tipografi Cair (*Fluid Typography*)** via CSS `clamp()` untuk transisi ukuran teks yang halus.
- Elemen sentuh (tombol dan kontrol form) wajib memiliki **target sentuh minimum 44px** (`min-h-[44px]`).

### UX-12: Ketahanan Rotasi Layar (Portrait ↔ Landscape)
- Saat ponsel atau tablet diputar ke posisi landscape, tinggi viewport berkurang tajam (seringkali hanya 320px–420px).
- Modal dialog dan halaman form independen wajib memiliki pembungkus dengan `min-h-screen overflow-y-auto` dan `max-h-[90vh]` pada popup dialog agar formulir dan tombol konfirmasi tetap dapat digulir dan tidak terpotong.
- Terapkan `viewport-fit=cover` dan padding lingkungan `env(safe-area-inset-*)` untuk mencegah konten tertutup oleh poni kamera (notch).

### UX-13: Standardisasi Formulir & Pengalaman Layar Sentuh Mobile
- **Target Sentuh Ergonomis**: Seluruh tombol, tab selector, checkbox, dan toggle visibilitas wajib memiliki target sentuh minimum 44px (`min-h-[44px]` dan `min-w-[44px]`).
- **Pencegahan Saltik (Fat-Finger Prevention)**: Kolom kata sandi pada formulir autentikasi wajib menyediakan toggle mata (`Eye` / `EyeOff`) agar pengguna dapat memeriksa teks sebelum submit.
- **Pencegahan Slop Side-Tab & Kotak Teks Berwarna**: Dilarang menggunakan border tebal sepihak (`border-l-2`, `border-l-4`) pada item navigasi, kartu, maupun alert. Dilarang pula membungkus teks non-tombol (status karir, kode bahasa `ID`/`EN`, kredit token, atau label) di dalam kotak/pill berlatar warna pastel (`bg-orange-50`, `bg-amber-50`, `bg-rose-50`, `bg-emerald-50`). Tampilkan teks secara bersih langsung di atas latar putih (`#FFFFFF`) atau kanvas netral melalui bobot font, warna teks semantik berasio kontras WCAG AA, dan ikon SVG `lucide-react` satu warna.
- **Dwibahasa Terpadu**: Di halaman alur mandiri (seperti autentikasi), sediakan pemilih bahasa cepat (`[ ID | EN ]`) di bagian header atas agar pengguna dapat memilih bahasa sebelum berinteraksi dengan input.

### UX-14: Pola Autentikasi Adaptif (Desktop 40/60 Studio Focus & Mobile Terracotta Sheet)
- **Struktur Grid 2-Kolom Desktop (`lg:grid lg:grid-cols-12`, rasio 5:7)**:
  - **Kolom Kiri (`lg:col-span-5`, Sidebar Terakota Tipografis)**: Panel latar gradasi oranye terakota (`from-orange-800 via-[#9a3412] to-[#7c2d12]`) memuat logo brand klik-ke-beranda (`Link to="/"`), tajuk & deskripsi singkat, 3 poin nilai dengan ikon centang bersih (tanpa kotak gambar berat), serta kutipan kandidat (`blockquote`).
  - **Kolom Kanan (`lg:col-span-7`, Formulir Putih Lega)**: Permukaan `#FFFFFF` bersih dengan baris atas penuh (`← Kembali ke Menu Utama` di kiri + `[ ID | EN ]` di kanan), formulir terpusat vertikal (`max-w-[400px]`), segmented tab switcher, Google OAuth resmi, pembatas `atau` simetris kiri-kanan, input semantik, toggle password, dan *terms & privacy notice* di bawah tanpa scrollbar (`lg:h-screen lg:overflow-hidden`).
- **Pengalaman Layar Seluler (`< 1024px`, Terracotta Header Sheet)**: Header atas bergradasi oranye (`from-orange-700 via-[#b43a0c] to-orange-800`) memuat tombol `←` + logo `MeIntervUAI` (klik ke `/`), switcher `[ ID | EN ]`, serta tagline ringkas di atas lembar form putih melengkung (`bg-white rounded-t-3xl -mt-4`) sehingga identitas brand tetap kuat tanpa ruang kosong mati.
- **Zero AI-Slop & Zero Nested Cards**: Dilarang membuat kartu bertumpuk di dalam kartu, bayangan melayang berlebihan (*wide shadow*), maupun *kicker eyebrow* di atas judul. Heading harus tampil kuat, mandiri, dan berbobot.

### UX-15: Standar Onboarding Profil & Personalisasi Studio (Pola Interaktif & Humanis)
- **Zero Friction & Human Tone**: Hindari istilah intimidatif seperti kewajiban administratif. Gunakan penjelasan humanis tentang bagaimana AI menyesuaikan gaya pertanyaan dan rubrik STAR berdasarkan tahapan karir pengguna.
- **Visual Micro-Hierarchy**: Gunakan icon visual (`Sparkles`, `User`, `GraduationCap`, `Briefcase`) untuk memperjelas konteks setiap bagian input secara intuitif.
- **Fleksibilitas Role & Quick-Fill Chips**: Input posisi/role impian bersifat opsional dan dilengkapi chip pilihan rekomendasi cepat (misal: Frontend Developer, Backend Engineer, UI/UX Designer, Product Manager, Data Analyst, Customer Success).
- **Aksesibilitas & Kontras**: Seluruh label input, tombol pilihan, dan deskripsi wajib memenuhi WCAG AA ($\ge 4.5:1$ untuk teks normal) dengan target sentuh ergonomis $\ge 44\text{px}$.

### UX-16: Riset Ergonomi Mobile-Native, Tipografi & Elemen Khusus Ponsel (Anti Desktop-Shrink)
- **Dilarang Sekadar Menyusutkan Tampilan Desktop (*No Mere Scaling Down*)**:
  - Tampilan mobile bukan miniatur desktop. Dilarang sekadar memperkecil font atau memadatkan tabel desktop ke layar 360px–420px hingga tidak terbaca.
  - Setiap komponen mobile (`*Mobile.tsx`) wajib dirancang berdasarkan **riset ergonomi penggunaan satu tangan (*thumb-driven navigation*)**.
- **Standar Tipografi & Skala Teks Mobile**:
  - **Body Text**: Minimal `14px` (`text-sm`), dilarang menggunakan teks di bawah `12px` (`text-[10px]` dilarang untuk teks instruksi/konten).
  - **Heading Mobile**: Menggunakan skala proporsional yang ringkas (H1 mobile: `20px–24px`, bukan `36px–48px` yang memakan setengah layar ponsel).
  - **Tinggi Baris (Line Height)**: Gunakan `leading-relaxed` atau `leading-normal` agar paragraf tidak menumpuk saat dibaca sambil berjalan/bergerak.
- **Pola Komponen Khusus Mobile (*Mobile-Native Patterns*)**:
  - **Jangkauan Ibu Jari (*Thumb Zone*)**: Tombol tindakan utama (*Primary CTA*) diletakkan di bagian bawah layar (*sticky bottom bar* atau *floating footer* dengan padding aman `env(safe-area-inset-bottom)`), bukan di sudut atas yang sulit dijangkau.
  - **Bottom Sheet vs Modal Tengah**: Ganti pop-up tengah layar dengan *Bottom Sheet* atau drawer geser dari bawah yang mudah ditutup dengan swipe jempol.
  - **Segmented Control & Pill Carousel**: Ganti deretan tombol horizontal panjang dengan *horizontal scrollable chips/pills* dengan snapping yang mulus.
  - **Input Friendly**: Input form harus mencegah zoom otomatis di iOS Safari (`font-size >= 16px` pada input field mobile).

### UX-17: Standar Skeleton Shimmer Loading, GambarSkeleton & Panggung Persiapan Simulasi (Zero CLS)
- Pemuatan data halaman awal dan transisi antar menu/tab dilarang menggunakan spinner memutar di tengah layar kosong.
- Gunakan kerangka Skeleton Shimmer (`animate-pulse`) yang mencerminkan geometri layout sebenarnya (header, kartu form, daftar histori, tab pills, dan tombol), serta komponen `GambarSkeleton` untuk seluruh gambar profil, logo perusahaan, avatar, dan ilustrasi di seluruh halaman agar tidak muncul bingkai kosong saat gambar belum selesai diunduh.
- Saat memulai sesi simulasi wawancara (`POST /api/simulasi/mulai`) maupun menyusun laporan evaluasi akhir, tampilkan panggung pemuatan khusus `LayarPersiapanSimulasi` bertinggi penuh di mobile maupun desktop (`min-h-[calc(100dvh-148px)] md:min-h-[calc(100vh-196px)]`) berisi 8 ilustrasi SVG bergantian secara *cross-fade*, progres 4 tahap, serta narasi kontekstual dalam Light Mode bersih tanpa kotak teks pastel atau *pulsing dot*.
- Pada ruang wawancara mode teks mobile (`< 768px`, `TextRoomChatMobile.tsx`), sembunyikan navigasi global (`fixed inset-0 z-[60] h-[100dvh]`) dan gunakan tata letak ruang obrolan penuh bergaya WhatsApp dengan warna MeIntervUAI (header profil Bina + status mengetik + tombol Akhiri, kanvas chat `#F5F1EB`, bubble putih vs oranye terakota dengan stempel waktu, serta bar input *safe-area* di dasar layar).
- Menghasilkan pengalaman pengguna instan tanpa kedipan visual atau pergeseran tata letak (*Cumulative Layout Shift* / CLS).

### UX-18: Standar Studio Wawancara Split-View & Voice Controller
- **Two-Column Desktop Proporsional `4:8` (`md:grid md:grid-cols-12 h-[calc(100vh-168px)]`)**:
  - Kolom Kiri (33% / `md:col-span-4`): *Voice Control Sidebar* dark charcoal (`#18181B`) yang ringkas dan padat berisi posisi target, tombol mute speaker, switch mode `Ketuk`/`Tahan (PTT)`, avatar eksekutif pria HR Indonesia (Bina) dengan concentric audio rings, status vokal real-time dwibahasa, serta tombol Mic oranye terakota (`#EA580C`) dengan shortcut keyboard **`Space`** (tekan sekali untuk toggle pada mode Hands-Free, tahan-lepas pada mode PTT). Apabila suara tidak tertangkap jelas, Bina cukup meminta kandidat mengulang jawaban secara singkat dwibahasa tanpa mengulang seluruh pertanyaan sebelumnya.
  - Kolom Kanan (67% / `md:col-span-8`): Panel transkrip putih bersih (`#FFFFFF`) yang lega dengan border halus (`#E5E7EB`) bebas kotak/pill warna pastel di header, bubble chat terpisah (Bina di kiri dengan avatar, Kandidat di kanan), scrollable independen dengan auto-scroll ke interaksi terbaru.
- **Google Gemini Live Audio-Stage Mobile (`< 768px`)**:
  - Ruang sesi aktif menggunakan lapisan *Focus Mode* edge-to-edge (`fixed inset-0 top-14 z-[60] flex flex-col bg-[#111113] overflow-hidden`) yang menutup sementara *Bottom Navigation Bar* agar studio bebas distraksi dan bebas margin putih.
  - Terdiri atas bar atas ringkas (`LIVE AUDIO`, posisi target, switch mode `Ketuk`/`Tahan`, serta tombol merah ikon pintu keluar `LogOut` di pojok kanan atas jauh dari thumb zone), panggung tengah avatar Bina dengan concentric rings responsif, kartu subtitle aktif (dengan tombol Putar Ulang dan tautan Transkrip), *Circular Call-Control Dock* 3 tombol aman dan simetris (`[Speaker] [MIC/STOP 60px] [Transkrip+badge]`) menggunakan *Pointer Events* tunggal anti-stuck serta `env(safe-area-inset-bottom)`, *Bottom Sheet* transkrip lengkap (`z-[75]`), dan **Modal/Bottom Sheet Konfirmasi Keluar** (`z-[80]`) dengan pilihan **Lanjutkan Wawancara** vs **Ya, Selesaikan Sesi** untuk mencegah keluar tidak sengaja.

### UX-19: Standar Studio Video & Telemetri Bahasa Tubuh Real-Time
Berdasarkan spesifikasi desain mockup resmi:
- **Layout Split-View Desktop (`h-[calc(100vh-168px)]`)**:
  - **Panel Kiri (50%)**:
    * Panggung Video Utama: Menampilkan feed kamera real-time kandidat berukuran penuh (`1280x720` ideal, mirrored) secara bersih tanpa subtitle yang menutupi wajah, dilengkapi kanvas overlay skeleton MediaPipe (Face mesh cyan, Pose bahu emerald, Hand landmarks amber) dan status AI di sudut kiri atas; transkrip ucapan Bina tampil di panel kanan.
    * 4 Indikator Telemetri Bahasa Tubuh: Ditampilkan sebagai status pills dengan dot indikator solid statis:
      1. Kontak Mata: Persentase fokus pandangan mata ke lensa.
      2. Postur: Status tegak vs miring.
      3. Bibir / Suara: Status bukaan artikulasi (Jelas / Normal / Kurang Terbuka).
      4. Tangan: Status gestur (Normal vs Menyentuh Wajah).
    * Kontrol Bawah: Tombol utama PTT (Push-To-Talk) oranye terakota (`bg-amber-700 hover:bg-amber-800`, `min-h-[46px]`) dengan shortcut keyboard **Spacebar**, switch mode PTT / Hands-Free, serta toggle kamera dan audio.
  - **Panel Kanan (50%)**:
    * Transkrip Percakapan Real-Time: Alur riwayat tanya jawab terstruktur dengan penghitung interaksi.
    * Inline AI Vision Alert Card: Kartu peringatan visual kontekstual (`bg-amber-50/90 border border-amber-300`) yang muncul otomatis ketika postur miring atau tangan menyentuh wajah terdeteksi secara berulang.
    * Pemutar Ulang Audio: Tombol interaktif untuk memutar kembali suara pertanyaan Bina.
- **Pengalaman Layar Seluler Google Gemini Live Call-Stage (`< 768px`)**:
  - Berjalan di atas lapisan *Focus Mode* edge-to-edge (`fixed inset-0 top-14 z-[60] flex flex-col bg-[#111113] overflow-hidden`) yang menutup sementara *Bottom Navigation Bar* selama sesi live berlangsung.
  - Terdiri atas bar atas ringkas (`LIVE`, `AI Active`, posisi target, `SwitchCamera`, toggle mode `Ketuk`/`Tahan`, serta tombol merah ikon pintu keluar `LogOut` di pojok kanan atas jauh dari thumb zone), frame kamera proporsional anti-zoom (`object-contain` yang menyatu dengan latar `#111113` serta constraint resolusi adaptif portrait/landscape agar wajah, bahu, dan tangan tampil utuh 1:1 dengan overlay MediaPipe) disertai banner koreksi postur/gestur melayang di sisi atas bingkai kamera (`position: absolute`, *Zero Layout Shift* sehingga posisi kamera tidak pernah berubah-ubah saat peringatan muncul/hilang), panel bawah di luar frame kamera berisi **grid telemetri 2x2** untuk menjamin nol pemotongan horizontal di 320px-430px dan kartu subtitle aktif ucapan Bina/transkrip live dengan tombol Putar Ulang, *Circular Call-Control Dock* 4 tombol aman (`[Kamera] [Speaker] [MIC/STOP 60px] [Transkrip+badge]`) berbasis *Pointer Events* tunggal dengan *state-guard* anti-stuck serta `env(safe-area-inset-bottom)`, *Bottom Sheet* transkrip penuh (`z-[75]`), dan **Modal/Bottom Sheet Konfirmasi Keluar** (`z-[80]`).
- **Standar Anti-Slop Visual & Deteksi Keseriusan Live**:
  - Koreksi ekspresi tidak profesional (`mengejek`, `marah`, `konyol`) dan fokus pandangan (`menatap sekitar` bertahan >= 2 detik, `tidak_terdeteksi`) ditampilkan di HUD live secara non-intrusif; senyum dan ekspresi serius wajar tidak pernah dihukum.
  - Dilarang keras menggunakan pill atau titik berkedip AI (`animate-pulse` pada status dot) maupun kotak/pill teks berwarna pada laporan evaluasi (skor, kontak mata, status pilar "Tidak diukur" tampil bersih di atas `#FFFFFF`).
  - Dilarang keras menggunakan karakter em-dash (garis pisah panjang); gunakan tanda hubung biasa `-` atau titik dua `:`.

### UX-20: Standar Laporan Evaluasi Wawancara (Split 4:8 Sticky Desktop & Compact 2-Tab Mobile)
Pada modul laporan evaluasi purna wawancara (`src/pages/simulasi/komponen/LaporanEvaluasiWawancara.tsx` & `src/pages/simulasi/komponen/evaluasi/LaporanEvaluasiMobile.tsx`):
- **Gabungan UI Oranye Terakota Brand (`bg-orange-700`) + UX Split Workspace**:
  - **Desktop (`>= 768px`)**: Menggunakan tata letak **Split 4:8 Sticky** (`lg:col-span-4 lg:sticky lg:top-20` di kiri untuk kartu skor oranye terakota `bg-orange-700` + 4 pilar kompetensi putih, dan `lg:col-span-8` di kanan untuk Ringkasan Eksekutif Bina + daftar Evaluasi Mendalam Per Pertanyaan).
  - **Mobile (`< 768px`)**: Menggunakan komponen terpisah `LaporanEvaluasiMobile.tsx` dengan bar utilitas atas 1 baris (`Studio`, `Ulang`, `PDF` - bebas tabrak Bottom Navigation Bar), kartu skor ringkas oranye terakota `bg-orange-700`, dan **2 Tab Segmented (`Ringkasan & Pilar` | `Detail Soal`)** sehingga menghemat ~65% gulir vertikal dan bebas dari kotak teks pastel.
- **Palet Warna & Hirarki Visual Terakreditasi**:
  - Latar Halaman: `#FAF8F5` (warm ivory stone).
  - Kartu & Kontainer: `#FFFFFF` dengan border halus `#E5E7EB`.
  - Warna Aksen Utama: `#EA580C` (oranye terakota) & soft amber (`#FFFBEB`, `#FEF3C7`).
  - Kekuatan / Skor Tinggi: `#16A34A` (emerald) & soft green (`#F0FDF4`, `#DCFCE7`).
  - Teks Utama: `#18181B` (zinc-900) dengan rasio kontras WCAG AA (>= 4.5:1).
- **Header Laporan**:
  - Tombol kembali ke Studio Wawancara, Judul Laporan Evaluasi, Metadata sesi (Posisi, Mode, Durasi), serta tombol tindakan "Latih Ulang Sesi" dan "Unduh Laporan PDF".
- **Bento Grid 3 Kolom Ringkasan**:
  1. *Skor Keseluruhan*: Circular SVG ring gauge (`0-100`, radius 54, circumference ~339.29, status kelayakan dinamis termasuk status khusus *"Belum Ada Jawaban"* saat `0` jawaban tanpa menampilkan tag `Top X%` atau dummy 87%), dan tag persentil dinamis sesuai `targetRole` (bebas hardcode `"Finansial"`).
  2. *Rincian 4 Pilar Metrik*: Progres bar terpisah hasil **AI Evaluator Hybrid + Guardrail Ketat** (`POST /api/simulasi/evaluasi/hitung`) untuk Metode CAR, Artikulasi & Kejelasan, Penguasaan Teknis & Bidang (netral lintas profesi), dan pilar ke-4 adaptif mode (`Bahasa Tubuh & Postur MediaPipe` untuk Video, `Artikulasi & Pacing Vokal` terkalibrasi anti-inflasi untuk Suara, `Kepemimpinan & Tata Kelola` untuk Teks).
  3. *Ringkasan Eksekutif Bina AI*: Avatar resmi Bina, kutipan evaluasi tajam kontekstual sesuai jawaban nyata kandidat, dan catatan gestur MediaPipe / artikulasi vokal.
- **Kebijakan Zero Dummy & Sesi 0 Jawaban**:
  - Jika kandidat mengakhiri sesi tanpa menjawab satu pun pertanyaan (`0 jawaban`), sistem dilarang menampilkan jawaban dummy: seluruh skor pilar bernilai `0`, durasi tercatat aktual (`mm:ss`), bagian accordion menampilkan *empty state* bersih, dan sesi kosong tersebut **tidak disimpan** ke tab Histori Simulasi.
  - Saat menyusun laporan untuk sesi `>= 1` jawaban, antarmuka menyajikan **Skeleton Shimmer** proporsional 3 kartu Bento + 2 baris Accordion (zero spinner tengah layar) selama evaluasi AI hybrid diproses.
- **Accordion Evaluasi Per Pertanyaan**:
  - Header Accordion: Pertanyaan nyata posisi profesional, skor numerik individual hasil AI + guardrail, indikator kontak mata MediaPipe nyata (hanya pada mode video saat terukur), dan chevron pembuka.
  - **Deduplikasi Pertanyaan Berulang**: Menyatukan pertanyaan dengan substansi serupa ke dalam 1 entitas accordion dengan jawaban kandidat paling relevan/terakhir agar tidak redundan.
  - Body Accordion:
    * Transkrip jawaban kandidat (mendukung pemutar audio jika URL audio tersedia).
    * Grid Komparasi 2 Sisi: Kekuatan & bukti CAR nyata vs Area peningkatan & daftar `koreksiPosturMediaPipe` nyata bertimestamp `mm:ss` dari sampel MediaPipe sesi (khusus mode video).
    * Rekomendasi Jawaban Ideal dari Bina serta **Contoh Jawaban Konkret (Benchmark STAR/CAR)** yang disesuaikan langsung dengan `targetRole` kandidat.
- **Adaptasi Mode Non-Video (Mode Suara & Teks)**:
  - Pada mode suara, pilar ke-4 dialihkan dari "Bahasa Tubuh MediaPipe" menjadi "Artikulasi & Pacing Vokal" (analisis kejelasan lafal, tempo bicara, dan ketegasan suara melalui rekaman mikrofon), sedangkan pada mode teks menjadi "Kepemimpinan & Tata Kelola".
  - Catatan gestur visual dominan dan badge kontak mata otomatis ditiadakan demi menjaga relevansi konteks interaksi audio.
- **Responsivitas Mobile (< 768px)**:
  - Bento kartu 3-kolom bertransformasi menjadi susunan vertikal 1-kolom.
  - Komparasi 2-sisi bertumpuk rapi secara vertikal tanpa pergeseran horizontal.
  - Tombol tindakan utama disajikan dalam format sticky footer bar bawah dengan target sentuh ergonomis minimum 44px (`min-h-[44px]`).
  - Mode cetak PDF (`window.print()`) otomatis mengekspansi seluruh accordion agar dokumen tercetak utuh dan menyembunyikan navigasi interaktif melalui stylesheet `@media print`.

### UX-21: Standar Halaman Pengaturan, Navbar, & IndikatorToken Bebas Kotak Teks Berwarna
Pada halaman Pengaturan (`src/pages/Pengaturan.tsx`), bilah navigasi utama (`src/components/tata_letak/Navbar.tsx`), dan indikator saldo (`src/components/ui/IndikatorToken.tsx`):
- **Kartu Sidebar Oranye & Panel Kanan Setinggi Seragam (`lg:min-h-[560px]`)**: Halaman Pengaturan berada di atas kanvas hangat `#F5F1EB` (seragam dengan Beranda) dalam kontainer `max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8` dan footer global penuh. Di Desktop (`>= 1024px`), kartu sidebar oranye (`lg:col-span-3`, `from-orange-700 via-[#b43a0c] to-orange-800`) dan panel form putih kanan (`lg:col-span-9`) keduanya memakai `lg:items-stretch` dan `lg:min-h-[560px]` mengikuti tinggi tab terpanjang (`Hapus Akun`), sehingga tinggi kiri dan kanan selalu identik dan rata pada seluruh 6 tab tanpa loncatan vertikal (*zero height jump*), dengan grup `Lainnya` menempel rapi di dasar kartu oranye (`lg:mt-auto`). Di Mobile (`< 1024px`), struktur *Grouped Native Hub* dan *drill-down* tetap utuh dengan kartu profil atas berlatar gradasi oranye resmi sebagai jangkar brand lintas perangkat. Aksi *Hapus Akun* disajikan sebagai tab mandiri di bawah grup `Pengaturan Akun` (`src/pages/pengaturan/PanelHapusAkun.tsx`) yang memuat daftar faktual 4 kategori data & saldo token aktif (termasuk info kuota gratis 100 token/hari tiap `00:01 WIB`) beserta pengaman **3 lapis**: checkbox persetujuan, ketik ulang email/nama akun (tombol abu-abu nonaktif sampai keduanya terpenuhi), dan pop-up modal konfirmasi akhir `Tidak, Batalkan` / `Ya, Hapus Permanen`.
- **Zero Teks dalam Pill/Box Berwarna**:
  - Label tahap karir kandidat di kartu profil mobile ditampilkan langsung sebagai teks semantik `text-xs font-semibold text-orange-800` beserta ikon `Briefcase` satu warna di atas kartu `#FFFFFF` tanpa pill berlatar warna.
  - Indikator kode bahasa (`ID` / `EN`) pada baris menu dan kartu pemilih bahasa ditampilkan murni sebagai teks kontras tinggi dengan ikon `Globe` dan `CheckCircle2` resmi (bebas emoji bendera dan bebas kotak latar berwarna).
  - Tab aktif pada `Navbar` desktop serta pemicu `IndikatorToken` di header atas tampil langsung di atas permukaan header netral tanpa latar kotak/pill berwarna (`bg-orange-100` / `bg-amber-50` dihapus), mengandalkan garis indikator bawah tipis (`2px`) pada tab aktif dan tipografi monospasi tebal untuk angka saldo token.
- **Anti Nested Card pada Area Foto Profil**: Area unggah foto profil di bagian atas form Informasi Pribadi ditempatkan langsung di atas kanvas kartu putih `#FFFFFF` dengan pemisah `border-b border-stone-200`, tanpa kartu abu-abu bersarang (*zero box-in-box*).
- **Scrollbar Tersembunyi Global (`frontend/src/index.css`)**: Seluruh halaman dan kontainer scrollable di semua menu menyembunyikan batang scrollbar visual lintas-browser (`scrollbar-width: none`, `-ms-overflow-style: none`, `::-webkit-scrollbar { display: none; width: 0; height: 0; }`) agar tampilan bersih bebas *layout shift*, sembari tetap dapat digulir penuh dengan mouse wheel, trackpad, sentuhan layar, dan keyboard.

### UX-22: Standar Beranda Padat (Terracotta Career Hub & Anti-Boros Halaman)
Pada halaman Beranda (`src/pages/beranda/Beranda.tsx` beserta sub-komponen di `komponen/`):
- **Kontras Permukaan Berlapis**: Kanvas hangat `#F5F1EB` membingkai kartu putih bersih `#FFFFFF` (`border-[#E5DDD5]`) sehingga seluruh panel interaktif memiliki pemisahan elevasi jelas tanpa kartu krem kusam (`#F4EFEA`) dan tanpa kotak/pill teks berwarna pastel.
- **Kepadatan Terkalibrasi 3-State & Bebas Pemotongan Teks (`...`)**:
  - **Desktop & Tablet (`>= 768px`)**: Baris 1 (`7:5`) Hero Terakota Bina + Progres Wawancara; Baris 2 (`6:6`) Studio Simulasi Wawancara (dilengkapi ilustrasi vektor lokal beraksen `#c2410c` yang berganti otomatis sesuai mode terpilih di sisi kiri deskripsi) + Lowongan Cocok yang lega; Baris 3 (`12 col` penuh) Audit Kualitas CV ATS dalam susunan horizontal (2 radial gauge utuh tanpa `truncate` + 3 bar Jev + tombol aksi) dengan `PanelDetailAuditCV` 3 tab yang **tersembunyi secara default dan mengembang inline** langsung di dalam kartu saat tombol *Detail 3 Tab* diklik (bukan pop-up modal).
  - **Mobile (`< 768px`)**: Hero Bina ringkas + Studio Simulasi langsung terjangkau jempol + 1 kartu terpadu 3-tab (`Wawancara` | `Audit CV` | `Lowongan`, `min-h-[44px]`) dengan detail 3 tab Audit CV mengembang inline tanpa modal.
  - **Anti-Ellipsis & Footer Ramping**: Seluruh label kartu, judul lowongan, dan metrik di Beranda dilarang memakai `truncate` agar tidak terpotong `...`. Footer global desktop di `App.tsx` dibuat ramping 1 baris (`py-3`, kontainer `max-w-[1440px]`, ~42px) agar tidak memakan ruang vertikal layar.
- **Kepatuhan Kontras WCAG AA**: Gradasi Hero Terakota (`orange-700` `#c2410c` -> `orange-800` `#9a3412`) selaras penuh dengan token tombol primer aplikasi (`bg-orange-700 hover:bg-orange-800`), memenuhi rasio kontras WCAG AA (`>= 4.57:1` untuk teks `#FFEDD5` dan `>= 5.18:1` untuk `#FFFFFF`), serta bebas eyebrow/kicker dekoratif di atas heading utama `<h1>`.

### UX-23: Standar Skala Tipografi Desktop Proporsional (Anti-Micro Text)
- **Skala Baca Nyaman Web Modern (`>= 768px` / `>= 1024px`)**:
  - Menu navigasi, sidebar, label input, deskripsi kartu, dan tombol aksi wajib tampil pada `14px` (`text-sm`, dan `15px` untuk tautan utama `Navbar`), bukan `12px` (`lg:text-xs` / `text-xs`) yang terlalu kecil pada monitor desktop.
  - Kolom isian form (`input`, `select`, `textarea`), teks dialog percakapan, serta paragraf bacaan utama memakai `15px` di desktop (`text-base sm:text-[15px]`) sambil tetap mempertahankan `16px` (`text-base`) di mobile agar bebas *auto-zoom* Safari.
  - Judul kartu dan seksi memakai `16px-20px` (`text-base sm:text-lg` hingga `text-lg lg:text-xl`), dan judul utama halaman (`<h1>`) memakai `28px-30px`.
  - Ukuran `12px` (`text-xs`) dibatasi khusus untuk metadata sekunder (timestamp, label grup uppercase, hashtag ringkas, dan catatan kaki). Ukuran `10px-11px` tidak lagi digunakan untuk teks konten yang harus dibaca pengguna.
- **Pelestarian Pratinjau Cetak CV**: Penyesuaian tipografi antarmuka diterapkan khusus per komponen UI tanpa mengubah skala `root` (`html { font-size }`) dan tanpa menyentuh `PratinjauKertasATS.tsx` sehingga presisi tata letak PDF CV 1:1 terjaga penuh.

### UX-24: Standar Halaman Utama Publik (`CSMPublik.tsx` - Editorial Centered & Interactive Preview)
- **Header 1 Baris Rapi (`max-w-[1440px] w-full`)**: Logo `MI MeIntervUAI` bersih tanpa subjudul terpotong, tautan anchor desktop (`Fitur`, `Ulasan`, `FAQ`, `Bantuan` tanpa Bank Soal), switcher `[ ID | EN ]`, serta tombol `Masuk` dan `Mulai Gratis` yang tetap 1 baris di mobile (`whitespace-nowrap`).
- **Hero Terpusat + Pratinjau Aplikasi Lebar Interaktif**: Headline terpusat dengan aksen terakota, CTA primer `Mulai Gratis (100 Token/Hari)` + sekunder `Lihat Fitur Studio`, diikuti frame pratinjau aplikasi lebar bertab (`Simulasi Bina` | `CV ATS & Audit` | `Lowongan Cocok`) menggunakan ilustrasi SVG inline 0 ms.
- **Tanpa Bank Soal & Ritme Permukaan (Opsi 2: Warm Mesh + Architectural Dots & Footer Hitam)**: Seksi `#bank-soal` ditiadakan; Hero memakai kelas `.hero-ambient-dots` (pola titik arsitektural + pendar cahaya hangat yang adaptif lebih ringan di mobile dan penuh di desktop), diikuti pita permukaan penuh bergantian (`#EFE8DF` pada `#simulator`/`#faq` dan `#FFFFFF` pada `#ulasan`/`#bantuan`), bebas kotak/pill teks pastel, umpan balik form melalui `NotifikasiToast`, serta footer hitam arang hangat (`#1C1917`).
- **Pemisahan Khusus Mobile (`CSMPublikMobile.tsx`, `< 768px`)**: Memakai tata letak mobile-native terpisah agar bebas scroll panjang (>60% lebih ringkas): header 1 baris ramping, Hero kartu gradasi terakota padat di lipatan pertama, *horizontal snap carousel* (`w-[82%]` dengan peek ~18%) untuk 5 modul utama, 1 wadah bertab terpadu (`Ulasan` | `FAQ` | `Bantuan`), dan footer hitam ringkas `#1C1917`.
- **Animasi Scroll-Reveal & Looping Terkendali**: Seksi bawah memakai `BagianReveal` (`IntersectionObserver` dengan *stagger* 90 ms), 3 tab pratinjau Hero berputar otomatis tiap 4 detik (jeda saat *hover*), dan kartu ulasan bergerak *seamless marquee loop* (jeda saat *hover*/*focus*).




