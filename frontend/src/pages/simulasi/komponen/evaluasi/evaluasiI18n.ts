// evaluasiI18n.ts - Lokalisasi Dwibahasa Laporan Evaluasi Wawancara (FE-04)
// Patuh anti-slop: Tanpa em-dash, tanpa kalimat klise/robotik.

export interface EvaluasiI18nDict {
  header: {
    kembaliKeStudio: string;
    judulLaporan: string;
    subjudulLaporan: string;
    unduhPdf: string;
    latihUlang: string;
    labelPosisi: string;
    labelMode: string;
    labelDurasi: string;
  };
  bento: {
    judulSkorKeseluruhan: string;
    statusSangatBaik: string;
    statusBaik: string;
    statusCukup: string;
    statusPerluLatihan: string;
    statusTidakLolos: string;
    statusBelumAdaJawaban: string;
    tagBelumDinilai: string;
    tagPersentil: (persen: number, bidang: string) => string;
    pilarMetrikJudul: string;
    pilarCar: string;
    pilarCarDesc: string;
    pilarKomunikasi: string;
    pilarKomunikasiDesc: string;
    pilarTeknis: string;
    pilarTeknisDesc: string;
    pilarMediaPipe: string;
    pilarMediaPipeDesc: string;
    pilarArtikulasiVokal: string;
    pilarArtikulasiVokalDesc: string;
    pilarKepemimpinan: string;
    pilarKepemimpinanDesc: string;
    pilarTidakDiukur: string;
    standarBadge: string;
    rataRataPilarLabel: (jumlah: number) => string;
    binaExecutiveJudul: string;
    binaRoleBadge: string;
    gesturDominanJudul: string;
    catatanArtikulasiJudul: string;
    catatanArtikulasiDefault: string;
  };
  accordion: {
    judulBagian: string;
    subjudulBagian: string;
    skorLabel: string;
    kontakMataLabel: string;
    transkripJawaban: string;
    putarAudio: string;
    jedaAudio: string;
    simulasiAudioLabel: string;
    kotakKekuatanJudul: string;
    kotakPeningkatanJudul: string;
    koreksiPosturJudul: string;
    rekomendasiBinaJudul: string;
    poinKunciJudul: string;
    contohJawabanJudul: string;
    standarEksekutifBadge: string;
    labelKonteks: string;
    labelAksi: string;
    labelHasil: string;
    tutupSemua: string;
    bukaSemua: string;
    kosongPertanyaanJudul: string;
    kosongPertanyaanDesc: string;
  };
  footerMobile: {
    latihUlangCta: string;
    unduhPdfCta: string;
  };
}

export const kamusEvaluasi: Record<'id' | 'en', EvaluasiI18nDict> = {
  id: {
    header: {
      kembaliKeStudio: 'Kembali ke Studio',
      judulLaporan: 'Laporan Evaluasi Simulasi Wawancara',
      subjudulLaporan: 'Analisis komprehensif struktur CAR, kompetensi teknis, dan telemetri bahasa tubuh MediaPipe.',
      unduhPdf: 'Unduh Laporan PDF',
      latihUlang: 'Latih Ulang Sesi',
      labelPosisi: 'Posisi Target',
      labelMode: 'Mode Simulasi',
      labelDurasi: 'Durasi Sesi',
    },
    bento: {
      judulSkorKeseluruhan: 'Skor Kesiapan Keseluruhan',
      statusSangatBaik: 'Sangat Baik - Siap Wawancara Kerja',
      statusBaik: 'Kompeten - Siap Bersaing',
      statusCukup: 'Cukup - Perlu Penajaman Bukti Nyata',
      statusPerluLatihan: 'Perlu Latihan - Struktur CAR Lemah',
      statusTidakLolos: 'Tidak Memenuhi Standar - Jawaban Tidak Berbobot',
      statusBelumAdaJawaban: 'Belum Ada Jawaban - Sesi Berakhir Lebih Awal',
      tagBelumDinilai: 'Belum cukup jawaban untuk peringkat kandidat',
      tagPersentil: (persen, bidang) => `Top ${persen}% Kandidat ${bidang}`,
      pilarMetrikJudul: '4 Pilar Evaluasi Kompetensi',
      pilarCar: 'Metode CAR & Struktur',
      pilarCarDesc: 'Kejelasan Context, Action, dan Result yang terukur',
      pilarKomunikasi: 'Artikulasi & Kejelasan',
      pilarKomunikasiDesc: 'Alur penyampaian lugas, struktur teratur, dan ketegasan respon',
      pilarTeknis: 'Penguasaan Teknis & Bidang',
      pilarTeknisDesc: 'Relevansi keahlian teknis, metodologi kerja, dan pemecahan masalah posisi target',
      pilarMediaPipe: 'Bahasa Tubuh & Postur MediaPipe',
      pilarMediaPipeDesc: 'Stabilitas kontak mata, posisi bahu tegak, dan kontrol gestur',
      pilarArtikulasiVokal: 'Artikulasi & Pacing Vokal',
      pilarArtikulasiVokalDesc: 'Kejelasan lafal suara, kelancaran tempo bicara, dan ketegasan intonasi vokal',
      pilarKepemimpinan: 'Kepemimpinan & Tata Kelola',
      pilarKepemimpinanDesc: 'Akuntabilitas pengambilan keputusan dan integritas tata kelola',
      pilarTidakDiukur: 'Tidak diukur',
      standarBadge: 'Standar HR Lead',
      rataRataPilarLabel: (jumlah) => `Rata-rata ${jumlah} Pilar Terukur:`,
      binaExecutiveJudul: 'Ringkasan Eksekutif Bina AI',
      binaRoleBadge: 'AI HR Lead & Panelis Eksekutif',
      gesturDominanJudul: 'Catatan Gestur Dominan MediaPipe',
      catatanArtikulasiJudul: 'Catatan Artikulasi Vokal Audio',
      catatanArtikulasiDefault: 'Respons vokal dianalisis melalui rekaman audio mikrofon. Pertahankan intonasi mantap, pacing teratur, dan kejelasan diksi saat menjelaskan metodologi kerja.',
    },
    accordion: {
      judulBagian: 'Evaluasi Mendalam Per Pertanyaan',
      subjudulBagian: 'Bedah komparatif respon kandidat, validasi metrik CAR, dan koreksi timestamp bahasa tubuh.',
      skorLabel: 'Skor Jawaban',
      kontakMataLabel: 'Kontak Mata',
      transkripJawaban: 'Transkrip Respon Kandidat',
      putarAudio: 'Putar Rekaman Suara',
      jedaAudio: 'Jeda Pemutaran',
      simulasiAudioLabel: 'Rekaman Audio Terverifikasi',
      kotakKekuatanJudul: 'Kekuatan & Bukti CAR',
      kotakPeningkatanJudul: 'Area Peningkatan & Catatan Kritis',
      koreksiPosturJudul: 'Koreksi Postur Real-Time MediaPipe',
      rekomendasiBinaJudul: 'Rekomendasi Jawaban Ideal dari Bina (STAR/CAR Polish)',
      poinKunciJudul: 'Poin Kunci Pembeda',
      contohJawabanJudul: 'Contoh Jawaban Konkret yang Benar (Benchmark STAR/CAR)',
      standarEksekutifBadge: 'Standar Eksekutif',
      labelKonteks: 'Konteks: Lingkup masalah & entitas',
      labelAksi: 'Aksi: Inisiatif mandiri & sistem kerja',
      labelHasil: 'Hasil: Metrik terukur & akurasi',
      tutupSemua: 'Tutup Semua',
      bukaSemua: 'Buka Semua',
      kosongPertanyaanJudul: 'Belum Ada Jawaban untuk Dievaluasi',
      kosongPertanyaanDesc: 'Anda mengakhiri sesi sebelum menjawab pertanyaan Bina. Sesi kosong ini tidak disimpan ke Histori Simulasi. Mulai ulang sesi untuk mendapatkan penilaian menyeluruh.',
    },
    footerMobile: {
      latihUlangCta: 'Latih Ulang',
      unduhPdfCta: 'Unduh PDF',
    },
  },
  en: {
    header: {
      kembaliKeStudio: 'Back to Studio',
      judulLaporan: 'Interview Simulation Evaluation Report',
      subjudulLaporan: 'Comprehensive analysis of CAR structure, technical mastery, and MediaPipe body language telemetry.',
      unduhPdf: 'Download PDF Report',
      latihUlang: 'Retrain Session',
      labelPosisi: 'Target Role',
      labelMode: 'Simulation Mode',
      labelDurasi: 'Session Duration',
    },
    bento: {
      judulSkorKeseluruhan: 'Overall Readiness Score',
      statusSangatBaik: 'Excellent - Job Interview Ready',
      statusBaik: 'Competent - Strong Contender',
      statusCukup: 'Fair - Needs Concrete Proof',
      statusPerluLatihan: 'Needs Practice - Weak CAR Structure',
      statusTidakLolos: 'Below Standard - Insufficient Substance',
      statusBelumAdaJawaban: 'No Answers Yet - Session Ended Early',
      tagBelumDinilai: 'Not enough responses for candidate ranking',
      tagPersentil: (persen, bidang) => `Top ${persen}% ${bidang} Candidates`,
      pilarMetrikJudul: '4 Core Competency Pillars',
      pilarCar: 'CAR Method & Structure',
      pilarCarDesc: 'Clarity of Context, Action, and measurable Results',
      pilarKomunikasi: 'Articulation & Delivery',
      pilarKomunikasiDesc: 'Clear delivery flow, organized structure, and confident tone',
      pilarTeknis: 'Technical Domain Mastery',
      pilarTeknisDesc: 'Relevance of technical expertise, methodology, and problem solving for the target role',
      pilarMediaPipe: 'MediaPipe Body Language & Posture',
      pilarMediaPipeDesc: 'Eye contact stability, shoulder alignment, and gesture control',
      pilarArtikulasiVokal: 'Vocal Articulation & Pacing',
      pilarArtikulasiVokalDesc: 'Pronunciation clarity, speaking tempo smoothness, and vocal firmness',
      pilarKepemimpinan: 'Leadership & Governance',
      pilarKepemimpinanDesc: 'Decision-making accountability and governance integrity',
      pilarTidakDiukur: 'Not measured',
      standarBadge: 'HR Lead Standard',
      rataRataPilarLabel: (jumlah) => `Average of ${jumlah} Measured Pillars:`,
      binaExecutiveJudul: 'Bina AI Executive Summary',
      binaRoleBadge: 'AI HR Lead & Executive Interviewer',
      gesturDominanJudul: 'MediaPipe Dominant Gesture Analysis',
      catatanArtikulasiJudul: 'Vocal Articulation Analysis',
      catatanArtikulasiDefault: 'Vocal responses are analyzed from microphone recordings. Maintain steady intonation, measured pacing, and clear diction when explaining your work methodology.',
    },
    accordion: {
      judulBagian: 'Deep-Dive Question Evaluation',
      subjudulBagian: 'Comparative breakdown of candidate responses, CAR metric validation, and timestamped posture corrections.',
      skorLabel: 'Response Score',
      kontakMataLabel: 'Eye Contact',
      transkripJawaban: 'Candidate Response Transcript',
      putarAudio: 'Play Voice Recording',
      jedaAudio: 'Pause Playback',
      simulasiAudioLabel: 'Verified Audio Recording',
      kotakKekuatanJudul: 'Strengths & CAR Evidence',
      kotakPeningkatanJudul: 'Areas for Improvement & Critical Notes',
      koreksiPosturJudul: 'MediaPipe Real-Time Posture Corrections',
      rekomendasiBinaJudul: 'Recommended Ideal Response from Bina (STAR/CAR Polish)',
      poinKunciJudul: 'Key Differentiators',
      contohJawabanJudul: 'Concrete Ideal Answer Benchmark (STAR/CAR)',
      standarEksekutifBadge: 'Executive Standard',
      labelKonteks: 'Context: Scope & entity',
      labelAksi: 'Action: Ownership & execution',
      labelHasil: 'Result: Measurable impact',
      tutupSemua: 'Collapse All',
      bukaSemua: 'Expand All',
      kosongPertanyaanJudul: 'No Responses Recorded for Evaluation',
      kosongPertanyaanDesc: 'You ended the session before answering Bina. This empty session is not saved to your Simulation History. Start a new session to receive a full readiness evaluation.',
    },
    footerMobile: {
      latihUlangCta: 'Retrain Session',
      unduhPdfCta: 'Download PDF',
    },
  },
};
