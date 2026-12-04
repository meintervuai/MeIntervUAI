# Strategi Rekayasa Kognitif & Optimasi Efisiensi Token LLM: Karakter Bina

Dokumen ini adalah cetak biru riset lanjutan (*advanced engineering research*) untuk MeIntervUAI yang mengkaji dua tujuan strategis secara simultan:
1. **Membuat Bina Lebih Pintar**: Meningkatkan kecerdasan kognitif, daya ingat kontekstual (*working memory*), ketajaman *probing*, dan adaptabilitas psikologis layaknya praktisi HR senior.
2. **Menghemat Token Secara Ekstrem (60% s.d 80% Reduction)**: Mencegah pembengkakan biaya API (*quadratic token bloat*), menurunkan latensi respon suara, dan memanfaatkan fitur *Prompt Caching*.

---

## 1. Analisis Masalah: Mengapa Chatbot Wawancara Konvensional Boros & Bodoh

Pada sistem chatbot wawancara standar (*naive implementation*):
* **Masalah Kognisi (Bodoh & Pelupa)**: Seluruh riwayat obrolan dikirimkan apa adanya dalam bentuk array teks mentah (`messages`). Memasuki giliran (*turn*) ke-8 atau ke-12, LLM mengalami fenomena **Lost-in-the-Middle** (kehilangan fokus pada bagian tengah percakapan), lupa apa yang telah diklarifikasi di awal, atau menanyakan ulang topik yang sudah dibahas.
* **Masalah Efisiensi (Pembengkakan Token Kuadratik)**:
  Setiap turn mengirim ulang seluruh riwayat masa lalu:
  $$\text{Total Token Input} = \sum_{i=1}^{N} (\text{Prompt Sistem} + \text{Dossier CV} + \sum_{k=1}^{i-1} \text{Pesan}_k)$$
  Pada wawancara 15 turn, sistem konvensional dapat menghabiskan **25.000 hingga 40.000 token** hanya untuk satu sesi pengguna!

---

## 2. Pilar 1: Strategi Membuat Bina Jauh Lebih Pintar (*Cognitive Amplification*)

Agar Bina tidak sekadar menjadi mesin tanya-jawab kaku, kita menerapkan 4 pola rekayasa kognitif dari arsitektur agen AI modern:

### A. Pola *Interview State Ledger* (Buku Catatan Kognitif Bina)
Alih-alih membiarkan LLM membaca puluhan baris obrolan mentah, sistem memelihara objek status ringkas (*Interview State Ledger*) yang diperbarui secara dinamis:

```json
{
  "fase_aktif": 3,
  "topik_sedang_dibahas": "Proyek Sistem Pembayaran FastAPI",
  "kedalaman_probing": 1,
  "kompetensi_terpetakan": [
    {"topik": "Latar Belakang & Motivasi", "status": "TUNTAS", "sinyal": "Kuat"},
    {"topik": "Kontribusi Mandiri vs Tim", "status": "SEDANG_DIUJI", "sinyal": "Terlalu banyak kata 'kami'"},
    {"topik": "Manajemen Krisis BUMN", "status": "BELUM_DIUJI", "sinyal": null}
  ],
  "entitas_kunci_kandidat": ["FastAPI", "PostgreSQL", "Kafka", "5 Engineer"],
  "red_flags_terdeteksi": ["Belum menyebutkan angka metrik kenaikan transaksi"]
}
```
* **Dampak Kognitif**: Bina memiliki "ingatan kerja" (*working memory*) yang persis seperti catatan seorang pewawancara manusia di atas kertas. Bina tahu persis kompetensi apa yang belum diuji, sehingga tidak akan pernah melontarkan pertanyaan acak atau berulang.

### B. *Cognitive Anchoring* (Pengikatan Entitas Jawaban Terakhir)
Pewawancara cerdas selalu mengaitkan pertanyaannya dengan kata kunci atau teknologi spesifik yang baru saja diucapkan kandidat.
* **Contoh Kasus**:
  * *Kandidat*: *"Saya menggunakan Kafka untuk menangani antrean transaksi agar database tidak overload."*
  * *Bina (Dengan Anchoring)*: *"Penggunaan Kafka memang tepat untuk mengurai lonjakan transaksi. Namun di arsitektur tersebut, keputusan teknis spesifik apa yang Anda ambil sendiri saat terjadi consumer lag yang tinggi di jam sibuk?"*
* **Mekanisme**: Ekstraksi entitas kunci (*named entity*) dari giliran terakhir dimasukkan ke dalam instruksi fokus respon Bina.

### C. *Adaptive Scaffolding & Crisis Trap* (Penyetelan Tingkat Kesulitan)
Mengadopsi pola dari repositori `PrepLabsAI/InterviewMentor`:
* **Jika Kandidat Buntu / Pasif**: Bina memberikan *Scaffolding Level 1* (bimbingan hangat yang memperkecil ruang lingkup pertanyaan agar kandidat tidak panik).
* **Jika Jawaban Kandidat Sangat Matang**: Bina otomatis memicu *Situational Crisis Trap* ala Apri Rokhyadi (misal: memotong anggaran 40% atau memajukan deadline) untuk menguji batas ketahanan operasional kandidat.

---

## 3. Pilar 2: Strategi Menghemat Token Secara Ekstrem (*Token Optimization*)

Berikut adalah 5 strategi optimasi yang memangkas konsumsi token hingga 75%:

```
 ┌────────────────────────────────────────────────────────────────────────┐
 │                 STRUKTUR PROMPT HIERARKIS & HEMAT TOKEN                │
 ├────────────────────────────────────────────────────────────────────────┤
 │ [BLOK 1: STATIC PREFIX - CACHE FRIENDLY (Tersimpan di Cache LLM)]      │
 │ • Persona Resmi Bina + 4 Pilar Praktisi HR + Larangan Anti-Slop        │
 │ • Ukuran: ~600 token (Diskon Cache 75% - 90% pada Turn 2 s.d Selesai)  │
 ├────────────────────────────────────────────────────────────────────────┤
 │ [BLOK 2: SEMI-STATIC DOSSIER]                                          │
 │ • Ringkasan Padat Ekstraksi CV Kandidat (Hanya 150 - 200 token)        │
 ├────────────────────────────────────────────────────────────────────────┤
 │ [BLOK 3: COMPACT STATE LEDGER (Buku Catatan Dinamis)]                  │
 │ • Status Fase + Topik Selesai + Red Flags (~80 token)                  │
 ├────────────────────────────────────────────────────────────────────────┤
 │ [BLOK 4: SLIDING WINDOW (Percakapan Terkini Saja)]                     │
 │ • 2 Turn Terakhir Verbatim (Tanya - Jawab Terakhir Saja) (~150 token)  │
 └────────────────────────────────────────────────────────────────────────┘
```

### A. Pola *Sliding Window + Running Summary*
* **Aturan**: Jangan pernah mengirimkan riwayat pesan lebih dari 2–3 giliran terakhir secara utuh.
* **Implementasi**:
  * Giliran 1 sampai $N-3$: Dirangkum menjadi satu paragraf ringkasan berjalan (*rolling summary*) dengan panjang maksimal 60–80 kata.
  * Giliran $N-2$ sampai $N$: Dikirimkan secara utuh (*verbatim*) untuk menjaga nada bahasa dan ritme lisan yang alami.
* **Penghematan**: Mencegah pertumbuhan token linier. Panjang konteks percakapan terkunci stabil di angka $\approx 350-450$ token, tidak peduli wawancara sudah berjalan 5, 10, atau 20 giliran.

### B. Isolasi Prefix Statis untuk *Prompt Caching*
Penyedia LLM modern (Google Gemini, Anthropic, Cohere) memiliki fitur **Prompt Caching**.
* **Syarat Mutlak Caching**: Awalan teks (*prefix*) dari request harus **100% identik** antar giliran.
* **Kaidah Rekayasa**:
  1. Letakkan instruksi Persona Bina, 4 Pilar Praktisi HR, dan Aturan Format di bagian paling atas.
  2. Dilarang menaruh variabel dinamis (seperti `timestamp`, nomor giliran acak, atau ID sesi) di awal prompt karena akan membatalkan *cache hit*.
  3. Pindahkan variabel dinamis (nomor giliran, pesan kandidat) ke bagian paling akhir.
* **Hasil**: Input token pada blok statis mendapat potongan harga hingga **75%–90%** dan waktu respon pertama (*Time To First Token* / TTFT) berkurang drastis hingga 50%.

### C. Pembatasan Ketat Token Keluaran (*Output Token Hard Budgeting*)
* Output token berbiaya **3 hingga 4 kali lipat lebih mahal** daripada input token.
* Karena standar Anti-Slop Bina mewajibkan respons padat (maksimal 2–3 kalimat + tepat 1 pertanyaan), kita memasang parameter:
  $$\text{max\_output\_tokens} = 150 \text{ s.d } 180$$
* Hal ini mencegah LLM melakukan halusinasi bertele-tele, menghemat kuota token keluar, dan mempercepat waktu transmisi audio TTS ke pengguna.

### D. Pemisahan Total: Sesi Obrolan (*Chat Turn*) vs Skoring Akhir (*Final Evaluation*)
* **Anti-Pattern yang Boros**: Menghitung skor numerik atau rubrik evaluasi di setiap giliran obrolan.
* **Pola Benar**:
  * Selama wawancara berlangsung: LLM hanya memproses dialog responsif (*low latency*, hemat token).
  * Evaluasi skor 4 dimensi: Dijalankan **hanya satu kali** di akhir wawancara ketika kandidat menekan tombol selesaikan sesi, diproses secara asinkron (*background task*) langsung ke dashboard.

### E. *Tiered Model Routing* (Routing Model Bertingkat)
Tidak semua tugas membutuhkan model besar:
1. **Gate 1: Deteksi Kata Kasar & URL Copas**: 0 Token (menggunakan fungsi Python RegEx murni di server).
2. **Gate 2: Evaluasi Relevansi Biner (OOT)**: Model teringan dengan `max_output_tokens=5` (hanya menghasilkan kata "YA" atau "TIDAK").
3. **Turn Wawancara Bina**: Model cerdas (Cohere Command-R / Gemini Flash) dengan `max_output_tokens=180`.

---

## 4. Simulasi Komparasi Token: Sebelum vs Sesudah Optimasi

Berikut adalah perbandingan matematis konsumsi token pada satu sesi wawancara lengkap (12 Giliran):

| Parameter Pengukuran | Sebelum Optimasi (Naive Append) | Sesudah Optimasi (Ledger + Caching + Sliding) | Persentase Efisiensi |
| :--- | :--- | :--- | :--- |
| **Input Token per Turn (Rata-rata)** | 2.100 token | 480 token (Efektif ~150 token via Cache) | **Hemat 77% (Hingga 92% dgn Cache)** |
| **Output Token per Turn** | 280 token | 120 token (Terbatas & Terarah) | **Hemat 57%** |
| **Total Token 1 Sesi (12 Turn)** | $\approx 28.560$ token | $\approx 7.200$ token (Riil tertagih $\approx 3.200$) | **Hemat Hingga 85% Biaya Total** |
| **Latensi Respon (Rata-rata)** | 2.8 s.d 4.2 detik | 0.8 s.d 1.4 detik | **$\approx 3\times$ Lebih Cepat** |
| **Risiko Lupa Konteks / Halusinasi** | Tinggi (Lost-in-Middle di turn 8+) | Hampir Nol (Terkunci di State Ledger) | **Kualitas Jawaban Meningkat Tajam** |

---

## 5. Rencana Penerapan Bertahap di Repositori MeIntervUAI

1. **Tahap 1 (Context Structure & Prompt Hygiene)**:
   - Menata ulang urutan prompt di `backend/app/services/bina_service.py` agar ramah terhadap *Prompt Caching* (Static Persona Prefix $\to$ Dossier $\to$ Dynamic Input).
   - Memasang batas ketat `max_tokens: 180` pada semua pemanggilan LLM dialog.
2. **Tahap 2 (Sliding Window & Running Summary)**:
   - Membatasi riwayat percakapan mentah ke 3 turn terakhir, mengompresi pesan lama menjadi 1 paragraf ringkasan berjalan.
3. **Tahap 3 (State Ledger Injection)**:
   - Menyertakan daftar topik yang sudah tuntas (*covered competencies*) dan penghitung kedalaman probing (maksimal 2 follow-up per topik) ke dalam konteks Bina.

---

## 6. Referensi & Bacaan Rujukan Lanjutan
1. Anthropic Prompt Caching Guide & Best Practices (2024).
2. Google Gemini Context Caching Architecture & Token Economics (2024).
3. "Lost in the Middle: How Language Models Use Long Contexts" (Liu et al., Stanford/UC Berkeley).
4. LangGraph State Management & Context Compression Patterns.
