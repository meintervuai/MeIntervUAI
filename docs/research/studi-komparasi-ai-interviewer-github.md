# Studi Komparasi Arsitektur AI Interviewer Open-Source GitHub

Dokumen ini adalah riset rekayasa sistem (*system engineering research*) yang membedah arsitektur, pola agen, alur status (*state machine*), dan mekanisme evaluasi dari proyek-proyek AI Interviewer terkemuka di GitHub. Dokumen ini menjadi cetak biru teknis agar karakter **Bina** di MeIntervUAI dapat bekerja dengan standar kelas dunia (*production-grade*).

---

## 1. Ringkasan Eksekutif: Lanskap Proyek AI Interviewer di GitHub

Berdasarkan penelusuran repositori populer di GitHub (seperti `DeepInterview`, `interview-eval`, `InterviewMentor`, `ai-interview-mocker`, dan `AI_Interviewer`), aplikasi wawancara kerja berbasis kecerdasan buatan terbagi ke dalam 3 generasi arsitektur:

| Generasi | Pola Desain Utama | Kelemahan Fatal | Status di Industri |
| :--- | :--- | :--- | :--- |
| **Gen 1: Monolithic Chatbot** | Hanya satu panggilan LLM dengan append pesan `messages.append({'role': 'user', 'content': ...})`. | LLM sering lupa waktu, mengajukan banyak pertanyaan sekaligus, tidak punya target kurikulum wawancara, dan mudah terdistraksi (*hallucination loop*). | Ditinggalkan. |
| **Gen 2: Prompt Chain & JSON Rubric** | Membagi alur ke dalam langkah diskrit (Generate Soal $\to$ Simak Jawaban $\to$ Evaluasi JSON). | Latensi tinggi, percakapan terasa kaku seperti ujian sekolah, dan tidak mampu melakukan interupsi adaptif (*no fluid probing*). | Masih banyak dipakai di MVP pemula. |
| **Gen 3: Multi-Agent State Machine & Shared Blackboard** | Memisahkan peran **Interviewer Agent** (fokus persona & percakapan cepat), **Observer/Evaluator Agent** (analisis di latar belakang), dan **Shared Context Blackboard** berbasis WebRTC/Audio streaming. | Membutuhkan orkestrasi status yang disiplin, namun menghasilkan pengalaman wawancara yang paling realistis, adaptif, dan minim latensi. | **Standar Emas (Adopsi Bina MeIntervUAI)**. |

---

## 2. Bedah 4 Repositori GitHub Terkemuka

### A. `ngoanpv/DeepInterview` (Voice-First AI Mock Interviewer)
* **Tech Stack**: Next.js, LangGraph, LiveKit (WebRTC), Ollama / Whisper / Kokoro TTS.
* **Pola Arsitektur (Split 3 Fase)**:
  1. **Prep Phase (Asinkron)**: Mengekstrak dokumen CV dan Deskripsi Pekerjaan (JD) untuk menyusun kurikulum kompetensi dan inisialisasi state bernama `InterviewContext`.
  2. **Live Phase (Real-Time Voice Turn)**: LiveKit mengelola transmisi audio berlatensi rendah (< 100ms), Voice Activity Detection (VAD), dan interupsi suara. Agen LangGraph membaca dari `InterviewContext` dan menghasilkan respons percakapan satu pertanyaan per giliran.
  3. **Post Phase (Evaluasi Mendalam)**: Begitu sesi ditutup, LLM mengevaluasi seluruh transkrip percakapan terhadap rubrik per-kompetensi dan menghasilkan peta area kelemahan (*weak-area coaching*).
* **Pelajaran untuk Bina**: Pola pemisahan antara interaksi suara langsung (*Live*) dengan analisis skor berat (*Post*) sangat krusial agar Bina merespons kandidat dalam hitungan milidetik tanpa terhambat kalkulasi skor.

### B. `interview-eval/interview-eval` (ACL Research Framework)
* **Tech Stack**: Python, YAML Rubrics, Multi-LLM Evaluator.
* **Pola Arsitektur (YAML-Configurable Rubrics & Dynamic Questioning)**:
  * Menggunakan file konfigurasi YAML terstruktur untuk mendefinisikan rubrik penilaian per peran pekerjaan (misal: *System Design, Problem Solving, Behavioral*).
  * Menggunakan konsep **Shadow Evaluator**: Setiap kali kandidat menjawab, evaluator bayangan memeriksa apakah jawaban kandidat sudah memenuhi poin evaluasi. Jika belum, evaluator menyuntikkan instruksi tindak lanjut (*probing hint*) ke interviewer agent.
* **Pelajaran untuk Bina**: Konsep *Shadow Evaluator* sangat cocok diterapkan untuk mengejar penggunaan kata "kami" (Vina Muliana) dan mendeteksi jawaban klise hafalan (Eza Hazami).

### C. `PrepLabsAI/InterviewMentor` (Adaptive Skill & Hint Engine)
* **Tech Stack**: Specialized Prompt Modules, Role-Tailored Difficulty Engine.
* **Pola Arsitektur**:
  * Menggunakan sistem **4-Level Hint System**: Jika kandidat mengalami kebuntuan atau menjawab pasif, sistem tidak langsung memberikan jawaban, melainkan memberikan petunjuk bertahap (Level 1: Konsep Umum $\to$ Level 2: Sudut Pandang Alternatif $\to$ Level 3: Studi Kasus Analog $\to$ Level 4: Contoh Struktur Jawaban).
  * Mengatur tingkat kesulitan dinamis (*adaptive difficulty*): Jika jawaban kandidat sangat solid, AI menaikkan kompleksitas soal ke skenario krisis operasional.
* **Pelajaran untuk Bina**: Sangat selaras dengan pilar Apri Rokhyadi (simulasi krisis pemotongan anggaran atau deadline dipercepat saat jawaban kandidat sudah matang).

### D. `tsejavhaa/AI_Interviewer` & `ai-interview-mocker`
* **Tech Stack**: Python/FastAPI, STT Whisper, OpenAI/Gemini Structured Outputs, Next.js.
* **Pola Arsitektur (Deterministic State Machine)**:
  * Menggunakan mesin status terarah: `INIT` $\to$ `GREETING` $\to$ `QUESTION_ACTIVE` $\to$ `EVALUATE_ANSWER` $\to$ `NEXT_QUESTION` $\to$ `FINAL_EVALUATION`.
  * Membatasi kedalaman pertanyaan tindak lanjut (*maximum follow-up threshold* biasanya dibatasi 2 kali) agar sesi tidak terjebak dalam satu topik secara berlarut-larut.
* **Pelajaran untuk Bina**: Batasan maksimal 2 kali probing per topik mencegah Bina menginterogasi kandidat secara melelahkan sebelum berpindah ke topik kompetensi berikutnya.

---

## 3. Cetak Biru Arsitektur AI untuk Karakter Bina (MeIntervUAI)

Berdasarkan sintesis riset repositori GitHub di atas, berikut adalah arsitektur operasional yang diadopsi oleh Bina di MeIntervUAI:

```
                            [ KANDIDAT BERBICARA / MENGETIK ]
                                           │
                                           ▼
                       ┌──────────────────────────────────────┐
                       │   GATE 1: DETERMINISTIC GUARDRAILS   │
                       │   (Filter Kata Kasar & URL Copas)    │
                       └──────────────────┬───────────────────┘
                                           │
                                           ▼
                       ┌──────────────────────────────────────┐
                       │   GATE 2: BINARY RELEVANCE EVALUATOR │
                       │   (Cohere/Gemini Biner: YA / TIDAK)  │
                       └──────────────────┬───────────────────┘
                                           │
                                           ▼
 ┌──────────────────────────────────────────────────────────────────────────────────┐
 │                     SHARED CONTEXT BLACKBOARD (InterviewContext)                 │
 │  • Profil Kandidat (Ekstraksi CV: Nama, Role, Pendidikan, Riwayat Proyek)        │
 │  • Current Phase (1: Intro -> 2: CAR -> 3: Mandiri -> 4: Krisis -> 5: Trade-off)  │
 │  • Probing Depth Counter (0, 1, max 2 follow-ups per topik)                      │
 │  • Covered Competencies (Daftar topik yang sudah tuntas ditanyakan)             │
 │  • Red Flag Tracker (Deteksi kata 'kami', jawaban klise, menyalahkan orang lain) │
 └─────────────────────────┬───────────────────────────────┬────────────────────────┘
                           │                               │
            (Alur Percakapan Cepat)            (Pencatatan Evaluasi Asinkron)
                           ▼                               ▼
      ┌──────────────────────────────┐    ┌──────────────────────────────────┐
      │     INTERVIEWER AGENT        │    │    SHADOW EVALUATOR / SCORER     │
      │    (Persona Resmi BINA)      │    │    (Sintesis 4 Praktisi HR)      │
      ├──────────────────────────────┤    ├──────────────────────────────────┤
      │ • Bahasa manusiawi mengalir  │    │ • Menghitung Skor CAR (Vina)     │
      │ • Tepat 1 pertanyaan tajam   │    │ • Menghitung Keaslian (Eza)      │
      │ • Multi-LLM Resilient Engine │    │ • Menghitung Resiliensi (Yova)   │
      │   (Cohere Primary -> Gemini) │    │ • Menghitung Leadership (Apri)   │
      │ • Zero bullet points/heading │    │ • Format Pydantic Structured JSON│
      └──────────────┬───────────────┘    └──────────────────┬───────────────┘
                     │                                       │
                     ▼                                       ▼
      ┌──────────────────────────────┐    ┌──────────────────────────────────┐
      │  AUDIO TTS BINA (Base64 MP3) │    │      RAPOR EVALUASI AKHIR        │
      │  (Microsoft ArdiNeural)      │    │      (Dashboard Feedback)        │
      └──────────────────────────────┘    └──────────────────────────────────┘
```

---

## 4. Pola Rekayasa Prompt: Pemisahan Prompt Interaksi vs Prompt Skoring

Salah satu rahasia utama kestabilan proyek AI di GitHub adalah **tidak pernah mencampur aduk instruksi berbicara dengan instruksi penilaian numerik** dalam satu prompt.

### A. System Prompt Interaksi (Interviewer Turn)
Prompt ini hanya berfokus pada nada bicara, batas panjang respon, dan aturan satu pertanyaan:

```python
SYSTEM_PROMPT_INTERAKSI = """
Kamu adalah Bina, Head of Talent Acquisition & Lead Career Evaluator di MeIntervUAI.
Target Peran yang Sedang Diwawancarai: '{target_role}'.
Fase Wawancara Saat Ini: '{current_phase}'.
Kedalaman Probing Topik Ini: '{probing_depth}' (Maksimal 2 kali follow-up).

ATURAN PERCAKAPAN (ANTI-AI SLOP):
1. Panjang tanggapan MAKSIMAL 2-3 kalimat padat dan ramah.
2. SELALU diakhiri dengan TEPAT SATU pertanyaan terarah.
3. DILARANG KERAS menggunakan bullet point, penomoran daftar, atau heading tebal.
4. Bersikaplah layaknya praktisi HR senior di Jakarta: hangat, elegan, namun kritis terhadap jawaban yang mengambang.
"""
```

### B. System Prompt Evaluasi (Shadow Scorer / Post-Interview)
Prompt ini berjalan secara asinkron atau di akhir sesi dengan output yang dikunci ke skema JSON terstruktur:

```python
SYSTEM_PROMPT_SCORING = """
Kamu adalah AI Panel Evaluator Rekrutmen Kerja MeIntervUAI.
Tugas: Berikan penilaian objektif dalam format JSON murni terhadap riwayat wawancara kandidat.

DIMENSI PENILAIAN (Skala 0 - 100):
1. skor_dampak_car (Formula Vina Muliana): Keberadaan angka terukur dan pemisahan aksi mandiri vs tim.
2. skor_keaslian_taktis (Formula Eza Hazami): Kejujuran diri, bebas jawaban klise hafalan AI/buku teks.
3. skor_validitas_resiliensi (Formula Yova Beltz & Ridha Poetri): Konsistensi CV vs lisan, ketahanan emosi.
4. skor_kepemimpinan_krisis (Formula Apri Rokhyadi): Analisis risiko operasional, kepatuhan nilai AKHLAK.

Format Output WAJIB berupa JSON valid:
{
  "skor_keseluruhan": float,
  "rincian_dimensi": {
    "dampak_car": int,
    "keaslian_taktis": int,
    "validitas_resiliensi": int,
    "kepemimpinan_krisis": int
  },
  "kekuatan_utama": [string],
  "area_pembenahan": [string],
  "rekomendasi_tindakan": [string]
}
"""
```

---

## 5. Matriks Rekomendasi Peningkatan untuk Bina MeIntervUAI

Berikut adalah peta perbandingan fitur antara proyek open-source GitHub dengan implementasi Bina di MeIntervUAI saat ini, serta langkah peningkatan selanjutnya:

| Komponen Teknis | Repositori GitHub Acuan | Kondisi MeIntervUAI Saat Ini | Rekomendasi Peningkatan Bina |
| :--- | :--- | :--- | :--- |
| **Orkestrasi Alur** | State Machine (LangGraph / XState) | Alur Percakapan Dinamis di `bina_service.py` | Tambahkan penghitung giliran (*turn counter*) dan batas probing maksimal 2 kali per topik sebelum berpindah fase. |
| **Manajemen State** | Shared Blackboard (`InterviewContext`) | Riwayat pesan Supabase & CV JSON | Rekatkan status kompetensi yang sudah ditanyakan (*covered topics*) ke dalam sesi agar Bina tidak mengulang topik yang sama. |
| **Pipeline Suara** | WebRTC / LiveKit / Whisper | Groq Whisper Large V3 Turbo + Edge-TTS ArdiNeural | Pipeline sudah sangat cepat (~300ms STT). Pertahankan arsitektur audio saat ini. |
| **Resiliensi Model** | Ollama local / Single Provider | Multi-LLM Fallback (Cohere v2/v1 $\to$ Google Gemini 3.1 Flash Lite) | Sangat unggul. Sistem MeIntervUAI sudah memiliki fallback otomatis anti-downtime. |
| **Metode Evaluasi** | YAML Rubrics & JSON Structured Output | Rubrik 4 Dimensi Praktisi HR Nasional | Kunci generator laporan akhir wawancara menggunakan Pydantic v2 JSON Schema untuk evaluasi pasca-wawancara. |

---

## 6. Referensi Repositori Asli
1. `DeepInterview` oleh ngoanpv: [github.com/ngoanpv/DeepInterview](https://github.com/ngoanpv/DeepInterview)
2. `interview-eval` ACL Framework: [github.com/interview-eval/interview-eval](https://github.com/interview-eval/interview-eval)
3. `InterviewMentor` oleh PrepLabsAI: [github.com/PrepLabsAI/InterviewMentor](https://github.com/PrepLabsAI/InterviewMentor)
4. `AI_Interviewer` oleh tsejavhaa: [github.com/tsejavhaa/AI_Interviewer](https://github.com/tsejavhaa/AI_Interviewer)
5. `ai-interview-mocker`: [github.com/topics/mock-interview](https://github.com/topics/mock-interview)
6. `Interview-Prep` oleh Edge-Explorer (Domain-Aware Round Engine & analisis STAR eksplisit): [github.com/Edge-Explorer/Interview-Prep](https://github.com/Edge-Explorer/Interview-Prep)
