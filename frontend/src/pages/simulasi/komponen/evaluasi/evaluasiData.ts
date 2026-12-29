// evaluasiData.ts - Generator & Data Evaluasi Realistis Senior Accounting & Financial Controller
import { PesanChat } from '../types';
import { EvaluasiPertanyaanItem, KontakMataPerSoal, RingkasanKeseriusanPerSoal, SkorTelemetriInput, TelemetriSampel } from './evaluasiTypes';

// Ringkasan keseriusan satu soal dari sampel telemetri nyatanya.
// Mengembalikan null bila tidak ada sampel: soal itu tidak diukur
// keseriusannya, bukan otomatis dianggap serius.
export function hitungRingkasanKeseriusan(sampel: TelemetriSampel[]): RingkasanKeseriusanPerSoal | null {
  if (!sampel || sampel.length === 0) return null;
  const total = sampel.length;
  // Sampel lama tanpa penanda wajah dianggap terdeteksi, karena dulu
  // sampel memang hanya dikirim saat wajah terdeteksi.
  const terdeteksi = (s: TelemetriSampel) => s.wajahTerdeteksi !== false;
  const sampelWajah = sampel.filter(terdeteksi);
  const nWajah = sampelWajah.length;
  const persenWajah = (pred: (s: TelemetriSampel) => boolean) =>
    nWajah > 0 ? Math.round((sampelWajah.filter(pred).length / nWajah) * 100) : 0;
  const persenTotal = (pred: (s: TelemetriSampel) => boolean) =>
    Math.round((sampel.filter(pred).length / total) * 100);

  const hitungArah: Record<string, number> = { kiri: 0, kanan: 0, atas: 0, bawah: 0 };
  sampel.forEach((s) => {
    if (s.arahPandangan && s.arahPandangan in hitungArah) hitungArah[s.arahPandangan] += 1;
  });
  let arahDominanSekitar: RingkasanKeseriusanPerSoal['arahDominanSekitar'] = null;
  let jumlahArahTerbanyak = 0;
  (Object.keys(hitungArah) as ('kiri' | 'kanan' | 'atas' | 'bawah')[]).forEach((arah) => {
    if (hitungArah[arah] > jumlahArahTerbanyak) {
      jumlahArahTerbanyak = hitungArah[arah];
      arahDominanSekitar = arah;
    }
  });

  let detikTerlamaPergi = 0;
  let rangkaianPergi = 0;
  sampel.forEach((s) => {
    if (!terdeteksi(s)) {
      rangkaianPergi += 1;
      if (rangkaianPergi > detikTerlamaPergi) detikTerlamaPergi = rangkaianPergi;
    } else {
      rangkaianPergi = 0;
    }
  });

  return {
    persenMengejek: persenWajah((s) => s.ekspresi === 'mengejek'),
    persenMarah: persenWajah((s) => s.ekspresi === 'marah'),
    persenKonyol: persenWajah((s) => s.ekspresi === 'konyol'),
    persenSenyum: persenWajah((s) => s.ekspresi === 'senyum'),
    persenGerakanTanganBesar: persenWajah((s) => s.gerakanTanganBesar),
    persenMenyentuhWajah: persenWajah((s) => s.tangan === 'menyentuh_wajah' || s.tangan === 'menghalangi_kamera'),
    persenGesturTidakSopan: persenWajah((s) => s.tangan === 'gestur_tidak_sopan'),
    persenPosturMiring: persenWajah((s) => s.postur !== 'tegak'),
    persenFokusKamera: persenTotal((s) => s.arahPandangan === 'kamera' || (!s.arahPandangan && terdeteksi(s))),
    persenMenatapSekitar: persenTotal((s) => s.arahPandangan === 'kiri' || s.arahPandangan === 'kanan' || s.arahPandangan === 'atas' || s.arahPandangan === 'bawah'),
    arahDominanSekitar,
    persenWajahTidakTerdeteksi: persenTotal((s) => !terdeteksi(s)),
    detikTerlamaPergi,
  };
}

// Penalti skor bahasa tubuh dari perilaku tidak serius pada satu soal.
// Kalibrasi longgar (atas masukan Raihan bahwa kalibrasi awal terlalu
// keras): perilaku sesekali di bawah ambang tidak dihukum sama sekali;
// yang dihukum hanya perilaku yang jelas dan berlangsung lama, dengan
// pengurangan kecil dan total maksimum 25 per soal. Senyum dan ekspresi
// serius tidak pernah dihukum.
export function hitungPenaltiKeseriusan(r?: RingkasanKeseriusanPerSoal | null): number {
  if (!r) return 0;
  let penalti = 0;
  if (r.persenMengejek >= 25) penalti += Math.min(10, Math.round((r.persenMengejek - 20) * 0.3));
  if (r.persenMarah >= 25) penalti += Math.min(8, Math.round((r.persenMarah - 20) * 0.25));
  if (r.persenKonyol >= 25) penalti += Math.min(8, Math.round((r.persenKonyol - 20) * 0.25));
  if (r.persenGesturTidakSopan >= 10) penalti += Math.min(12, Math.round(5 + r.persenGesturTidakSopan * 0.2));
  if (r.persenMenatapSekitar >= 55) penalti += Math.min(8, Math.round((r.persenMenatapSekitar - 50) * 0.25));
  if (r.persenWajahTidakTerdeteksi >= 35) penalti += Math.min(10, Math.round((r.persenWajahTidakTerdeteksi - 30) * 0.3));
  if (r.detikTerlamaPergi >= 30) penalti += 8;
  else if (r.detikTerlamaPergi >= 15) penalti += 5;
  if (r.persenGerakanTanganBesar >= 70) penalti += Math.min(6, Math.round((r.persenGerakanTanganBesar - 60) * 0.2));
  if (r.persenMenyentuhWajah >= 50) penalti += Math.min(5, Math.round((r.persenMenyentuhWajah - 40) * 0.15));
  if (r.persenPosturMiring >= 70) penalti += Math.min(5, Math.round((r.persenPosturMiring - 60) * 0.15));
  return Math.min(25, penalti);
}

// Kalimat koreksi Bina atas perilaku tidak serius pada satu soal, hanya
// untuk perilaku yang benar-benar terekam di atas ambang wajar.
export function bangunTemuanKeseriusan(r: RingkasanKeseriusanPerSoal | null | undefined, bahasa: 'id' | 'en' = 'id'): string[] {
  if (!r) return [];
  const temuan: string[] = [];
  if (bahasa === 'en') {
    if (r.persenMengejek >= 25) temuan.push(`Seriousness: Bina recorded a mocking or dismissive expression during about ${r.persenMengejek}% of your answer time on this question. An interviewer reads that expression as disrespect for the interview process.`);
    if (r.persenMarah >= 25) temuan.push(`Seriousness: Bina recorded an angry or offended expression during about ${r.persenMarah}% of your answer time on this question. Keep your composure even when a question feels challenging.`);
    if (r.persenKonyol >= 25) temuan.push(`Seriousness: Bina recorded exaggerated or playful expressions during about ${r.persenKonyol}% of your answer time on this question. A formal interview is not the place for clowning around.`);
    if (r.persenGesturTidakSopan >= 10) temuan.push(`Seriousness: Bina recorded an inappropriate hand gesture during this question. Such a gesture can end your candidacy immediately in a real interview.`);
    if (r.persenMenatapSekitar >= 55) temuan.push(`Focus: Your gaze was on the camera for only ${r.persenFokusKamera}% of your answer time on this question; the rest of the time you looked around, most often toward the ${r.arahDominanSekitar ?? 'side'} of the screen. An interviewer reads a constantly shifting gaze as a sign you are unfocused or looking for help outside the camera.`);
    if (r.persenWajahTidakTerdeteksi >= 35) temuan.push(`Presence: Your face was not captured by the camera during ${r.persenWajahTidakTerdeteksi}% of your answer time on this question${r.detikTerlamaPergi >= 15 ? `, including ${r.detikTerlamaPergi} consecutive seconds away from the camera` : ''}. Leaving the camera in the middle of an interview signals disrespect for the process.`);
    if (r.persenGerakanTanganBesar >= 70) temuan.push(`Seriousness: Your hands moved in large motions almost continuously during ${r.persenGerakanTanganBesar}% of your answer time on this question. Uncontrolled hand movement reads as restless and unserious; gesture only to emphasize a point.`);
    if (r.persenMenyentuhWajah >= 50) temuan.push(`Seriousness: You touched or covered your face during ${r.persenMenyentuhWajah}% of your answer time on this question. Keep your hands visible and still so your face stays fully visible.`);
    return temuan;
  }
  if (r.persenMengejek >= 25) temuan.push(`Keseriusan: Bina mencatat ekspresi mengejek atau meremehkan pada sekitar ${r.persenMengejek}% waktu Anda menjawab soal ini. Pewawancara akan membaca ekspresi itu sebagai sikap tidak menghargai proses wawancara.`);
  if (r.persenMarah >= 25) temuan.push(`Keseriusan: Bina mencatat ekspresi marah atau tersinggung pada sekitar ${r.persenMarah}% waktu Anda menjawab soal ini. Jaga ketenangan ekspresi Anda sekalipun pertanyaannya terasa menantang.`);
  if (r.persenKonyol >= 25) temuan.push(`Keseriusan: Bina mencatat ekspresi berlebihan atau bermain-main pada sekitar ${r.persenKonyol}% waktu Anda menjawab soal ini. Wawancara formal bukan tempat untuk bertingkah konyol.`);
  if (r.persenGesturTidakSopan >= 10) temuan.push(`Keseriusan: Bina mencatat gestur tangan yang tidak sopan saat Anda menjawab soal ini. Gestur seperti itu dapat langsung menggugurkan peluang Anda di wawancara sungguhan.`);
  if (r.persenMenatapSekitar >= 55) temuan.push(`Fokus: Pandangan Anda hanya tertuju ke kamera pada ${r.persenFokusKamera}% waktu menjawab soal ini; selebihnya Anda menatap ke sekitar, paling sering ke arah ${r.arahDominanSekitar ?? 'samping'} layar. Pewawancara membaca pandangan yang terus berpindah sebagai tanda Anda tidak fokus atau sedang mencari bantuan di luar kamera.`);
  if (r.persenWajahTidakTerdeteksi >= 35) temuan.push(`Kehadiran: Wajah Anda tidak tertangkap kamera pada ${r.persenWajahTidakTerdeteksi}% waktu menjawab soal ini${r.detikTerlamaPergi >= 15 ? `, termasuk ${r.detikTerlamaPergi} detik berturut-turut meninggalkan kamera` : ''}. Meninggalkan kamera di tengah wawancara memberi kesan Anda tidak menghargai proses ini.`);
  if (r.persenGerakanTanganBesar >= 70) temuan.push(`Keseriusan: Tangan Anda bergerak besar hampir terus-menerus pada ${r.persenGerakanTanganBesar}% waktu menjawab soal ini. Gerakan tangan yang tidak terkendali memberi kesan gelisah dan tidak serius; gunakan gestur seperlunya hanya untuk menekankan poin.`);
  if (r.persenMenyentuhWajah >= 50) temuan.push(`Keseriusan: Anda menyentuh atau menutupi wajah pada ${r.persenMenyentuhWajah}% waktu menjawab soal ini. Jaga tangan tetap terlihat dan tenang agar wajah Anda tampak penuh oleh pewawancara.`);
  return temuan;
}

export function getDaftarPertanyaanEvaluasiDefault(bahasa: 'id' | 'en' = 'id'): EvaluasiPertanyaanItem[] {
  if (bahasa === 'en') {
    return [
      {
        id: 'eval_q1',
        nomorUrut: 1,
        pertanyaan: 'Walk me through a situation where you resolved a material reconciliation discrepancy in a multi-entity consolidated financial statement under tight deadlines.',
        skor: 86,
        kontakMataPersen: 84,
        jawabanKandidat: 'In my previous position overseeing 12 subsidiary entities, we identified an uneliminated intercompany transfer pricing variance of Rp 2.4 Billion two weeks before the statutory annual audit. I assembled an emergency cross-entity finance task force, traced discrepancy trails directly in SAP S/4HANA, and introduced weekly mandatory reconciliation cutoff protocols. As a result, the audit concluded on schedule with an unqualified (WTP) audit opinion.',
        durasiAudioDetik: 48,
        kekuatanCAR: [
          'Context & Action are highly concrete with precise scope (12 subsidiaries, Rp 2.4 Billion variance).',
          'Demonstrates executive financial leadership by deploying systematic tools (SAP S/4HANA) and sustainable governance protocols.',
          'Quantified outcome achieved: Unqualified statutory audit opinion with zero delayed filing penalties.',
        ],
        areaPeningkatan: [
          'Long-term efficiency gains (e.g. reduction in manual reconciliation hours per quarter) were not explicitly quantified in the Result portion.',
          'Posture stability: head tilted 12 degrees to the left during ERP technical explanation.',
        ],
        koreksiPosturMediaPipe: [
          {
            timestamp: '01:14',
            deskripsi: 'Head tilt 12° detected during technical explanation of SAP journal entry elimination.',
            derajatDeviasi: '12° Kemiringan Bahu',
          },
          {
            timestamp: '01:38',
            deskripsi: 'Hand touched chin for 4.2 seconds while formulating the financial timeline.',
            derajatDeviasi: 'Sentuhan Wajah',
          },
        ],
        rekomendasiJawabanBina: 'Strengthen the Result clause: State clearly that the weekly reconciliation protocol eliminated recurring variances by 98% and reduced subsequent quarterly audit prep time by 120 team-hours.',
        poinKunciBina: [
          'Connect the tactical crisis resolution to measurable long-term operating cost reduction.',
          'Maintain steady forward eye gaze when citing multi-billion figures to project calm authority.',
        ],
      },
      {
        id: 'eval_q2',
        nomorUrut: 2,
        pertanyaan: 'How do you ensure strict compliance with PSAK 73 / IFRS 16 lease liability capitalization across decentralized operational branches?',
        skor: 82,
        kontakMataPersen: 78,
        jawabanKandidat: 'I formulated a centralized discounted cash flow amortization model and re-audited 45 operational lease agreements across regional offices. We transitioned off-balance-sheet operating leases into Right-of-Use (ROU) assets and corresponding lease liabilities on the balance sheet, ensuring full disclosure in our notes to financial statements.',
        durasiAudioDetik: 42,
        kekuatanCAR: [
          'Strong technical grasp of IFRS 16 valuation mechanics (discount rates, incremental borrowing rates, ROU asset depreciation).',
          'Systematic audit coverage encompassing 45 contracts across decentralized operations.',
        ],
        areaPeningkatan: [
          'Did not address change management: how regional branch managers were trained to report lease contract modifications in real time.',
          'Eye contact dropped to 64% while explaining future discounted cash flow computations.',
        ],
        koreksiPosturMediaPipe: [
          {
            timestamp: '03:22',
            deskripsi: 'Eye contact dipped to 64% while recalling incremental borrowing rate percentages.',
            derajatDeviasi: 'Tatapan Bawah',
          },
        ],
        rekomendasiJawabanBina: 'Highlight the human and systems integration: Emphasize that you deployed automated contract notification triggers in ERP and ran branch workshops to eliminate unrecorded side-letter agreements.',
        poinKunciBina: [
          'Controllership is equally about internal control culture as it is about accounting formulas.',
          'Frame compliance as risk protection rather than just a compliance checkbox.',
        ],
      },
      {
        id: 'eval_q3',
        nomorUrut: 3,
        pertanyaan: 'When forced to absorb an unexpected 18% operating expenditure (OPEX) budget cut, how did you reprioritize spending without compromising essential talent headcount?',
        skor: 88,
        kontakMataPersen: 85,
        jawabanKandidat: 'I initiated a rigorous zero-based budgeting audit on all discretionary non-operational expenses. We renegotiated enterprise SaaS licenses yielding 22% rate concessions, deferred non-critical capital expenditures, and consolidated vendor redundancy. This preserved 100% of our core team while delivering a 19.4% net OPEX reduction.',
        durasiAudioDetik: 52,
        kekuatanCAR: [
          'Methodological choice of Zero-Based Budgeting (ZBB) reflects high executive financial maturity.',
          'Surpassed the target (19.4% saved vs 18% mandate) while fiercely protecting talent retention.',
          'Strong and steady vocal cadence with commanding eye contact throughout.',
        ],
        areaPeningkatan: [
          'Elaborate briefly on how deferred capex risk was mitigated so productivity did not suffer in Q3 and Q4.',
        ],
        koreksiPosturMediaPipe: [
          {
            timestamp: '05:10',
            deskripsi: 'Upright, centered posture with confident open palm gestures.',
            derajatDeviasi: 'Postur Optimal',
          },
        ],
        rekomendasiJawabanBina: 'Polished STAR conclusion: Add a single sentence stating how preventative maintenance agreements were negotiated to safeguard deferred capex equipment.',
        poinKunciBina: [
          'Excellent demonstration of commercial acumen paired with organizational empathy.',
          'A benchmark answer structure for Director-level scrutiny.',
        ],
      },
      {
        id: 'eval_q4',
        nomorUrut: 4,
        pertanyaan: 'How did you handle an assertive confrontation with an Operations Director demanding early revenue recognition before milestone delivery was completed?',
        skor: 80,
        kontakMataPersen: 72,
        jawabanKandidat: 'I walked the Operations Director through PSAK 72 / IFRS 15 performance obligation criteria and explained the direct legal and audit repercussions of premature billing. To protect the business relationship without violating governance, I designed a structured milestone billing framework matching verified physical inspection phases.',
        durasiAudioDetik: 45,
        kekuatanCAR: [
          'Uncompromising integrity on statutory revenue standards with zero compliance breach.',
          'Offered a constructive commercial solution (milestone billing) rather than merely saying no.',
        ],
        areaPeningkatan: [
          'Noticeable physical tension: hand moved to neck twice during confrontation description, signaling lingering defensive stress.',
          'Eye contact wavered when describing executive tension.',
        ],
        koreksiPosturMediaPipe: [
          {
            timestamp: '07:40',
            deskripsi: 'Hand touched neck twice (stress pacifying behavior detected) during conflict recount.',
            derajatDeviasi: 'Gestur Stres',
          },
          {
            timestamp: '08:05',
            deskripsi: 'Shoulder elevation 8° indicating physical tension.',
            derajatDeviasi: 'Bahu Terangkat',
          },
        ],
        rekomendasiJawabanBina: 'Deliver this with absolute physical neutrality: Keep shoulders relaxed, hands resting calmly on the table, and frame the revenue guideline as corporate insurance protecting both the Director and the company.',
        poinKunciBina: [
          'An executive controller must stay emotionally unflappable when enforcing compliance.',
          'Eliminate self-soothing neck/face gestures to project unshakeable confidence.',
        ],
      },
    ];
  }

  // Indonesian Default
  return [
    {
      id: 'eval_q1',
      nomorUrut: 1,
      pertanyaan: 'Ceritakan pengalaman konkret Anda dalam memimpin rekonsiliasi selisih material pada laporan keuangan konsolidasian multi-entitas menjelang audit tahunan.',
      skor: 86,
      kontakMataPersen: 84,
      jawabanKandidat: 'Di perusahaan sebelumnya yang membawahi 12 entitas anak, kami menemukan selisih transfer pricing antar-entitas sebesar Rp 2,4 Miliar dua minggu sebelum audit statutori dimulai. Saya memimpin gugus tugas finansial lintas cabang, mengisolasi transaksi eliminasi intercompany melalui SAP S/4HANA, dan menetapkan protokol rekonsiliasi mingguan. Hasilnya, laporan audit rampung tepat waktu dengan opini Wajar Tanpa Pengecualian (WTP).',
      durasiAudioDetik: 48,
      kekuatanCAR: [
        'Konteks dan Aksi sangat konkret dengan angka terukur (12 anak perusahaan, selisih Rp 2,4 Miliar).',
        'Menunjukkan kepemimpinan finansial yang kuat melalui pemanfaatan ERP SAP dan standarisasi proses kerja.',
        'Hasil akhir berdampak nyata bagi reputasi korporasi: Opini WTP tanpa denda keterlambatan pelaporan.',
      ],
      areaPeningkatan: [
        'Dampak efisiensi jangka panjang (misal penghematan jam lembur tim di kuartal berikutnya) belum terkuantifikasi pada bagian Result.',
        'Postur tubuh: terdeteksi kepala miring 12 derajat ke kiri saat menjelaskan detail modul SAP.',
      ],
      koreksiPosturMediaPipe: [
        {
          timestamp: '01:14',
          deskripsi: 'Kemiringan kepala 12° terdeteksi saat menguraikan jurnal eliminasi transfer pricing.',
          derajatDeviasi: '12° Kemiringan Bahu',
        },
        {
          timestamp: '01:38',
          deskripsi: 'Tangan menyentuh dagu selama 4,2 detik saat mengingat lini masa audit.',
          derajatDeviasi: 'Sentuhan Wajah',
        },
      ],
      rekomendasiJawabanBina: 'Perkuat bagian Result: Sebutkan bahwa protokol rekonsiliasi baru tersebut menurunkan varians intercompany hingga di bawah 0,02% dan memangkas 120 jam kerja tim per kuartal secara berkelanjutan.',
      poinKunciBina: [
        'Kaitkan penyelesaian krisis taktis dengan efisiensi biaya operasional jangka panjang.',
        'Pertahankan tatapan mata tegak lurus saat menyebutkan nominal miliaran untuk menegaskan keyakinan data.',
      ],
    },
    {
      id: 'eval_q2',
      nomorUrut: 2,
      pertanyaan: 'Bagaimana pendekatan Anda dalam memastikan kepatuhan standar PSAK 73 / IFRS 16 terkait kapitalisasi liabilitas sewa di seluruh unit operasional?',
      skor: 82,
      kontakMataPersen: 78,
      jawabanKandidat: 'Saya menyusun modul diskonto arus kas terpusat dan mengaudit ulang 45 kontrak sewa operasional di berbagai kantor cabang. Kami mereklasifikasi seluruh sewa guna usaha ke dalam aset hak-guna (ROU Asset) dan liabilitas sewa pada neraca konsolidasi, serta memastikan pengungkapan menyeluruh pada Catatan atas Laporan Keuangan.',
      durasiAudioDetik: 42,
      kekuatanCAR: [
        'Pemahaman teoritis PSAK 73 sangat tajam terkait perhitungan present value dan perlakuan bunga diskonto.',
        'Audit mencakup 45 kontrak operasional secara sistematis tanpa ada yang terlewat.',
      ],
      areaPeningkatan: [
        'Kurang menguraikan manajemen perubahan: bagaimana mengedukasi manajer cabang agar kontrak sewa baru tidak disembunyikan sebagai biaya operasional langsung.',
        'Kontak mata turun ke 64% ketika mengingat formula suku bunga pinjaman inkremental.',
      ],
      koreksiPosturMediaPipe: [
        {
          timestamp: '03:22',
          deskripsi: 'Kontak mata turun ke 64% saat menjelaskan suku bunga diskonto inkremental.',
          derajatDeviasi: 'Tatapan Bawah',
        },
      ],
      rekomendasiJawabanBina: 'Soroti aspek kolaborasi tim: Jelaskan bahwa Anda membuat sistem peringatan otomatis pada ERP dan pelatihan berkala untuk manajer cabang agar kepatuhan berlangsung proaktif.',
      poinKunciBina: [
        'Peran Controller mencakup pengawalan budaya kepatuhan, bukan sekadar menghitung formula akuntansi.',
        'Gunakan analogi mitigasi risiko finansial agar terdengar strategis di hadapan direksi.',
      ],
    },
    {
      id: 'eval_q3',
      nomorUrut: 3,
      pertanyaan: 'Ketika manajemen mengharuskan efisiensi anggaran belanja operasional (OPEX) sebesar 18% secara mendadak, bagaimana Anda mengeksekusinya tanpa memotong headcount tim?',
      skor: 88,
      kontakMataPersen: 85,
      jawabanKandidat: 'Saya menerapkan pendekatan zero-based budgeting pada pos pengeluaran diskresioner. Kami menegosiasikan ulang lisensi enterprise SaaS dengan penghematan 22%, merestrukturisasi termin vendor logistik, dan menunda capex non-kritis. Pendekatan ini berhasil mengamankan 100% headcount karyawan dengan realisasi penghematan OPEX sebesar 19,4%.',
      durasiAudioDetik: 52,
      kekuatanCAR: [
        'Penerapan Zero-Based Budgeting (ZBB) sangat mencerminkan kematangan seorang Financial Controller.',
        'Melampaui target (penghematan 19,4% vs target 18%) sekaligus mempertahankan talenta kerja.',
        'Artikulasi vokal mantap dan stabil didukung kontak mata yang konsisten tinggi.',
      ],
      areaPeningkatan: [
        'Dapat diperkaya dengan penjelasan mitigasi risiko atas penundaan capex agar tidak mengganggu operasional masa depan.',
      ],
      koreksiPosturMediaPipe: [
        {
          timestamp: '05:10',
          deskripsi: 'Postur tubuh tegak simetris dan gestur tangan terbuka terkendali.',
          derajatDeviasi: 'Postur Optimal',
        },
      ],
      rekomendasiJawabanBina: 'Sempurnakan kalimat penutup STAR: Tambahkan bahwa Anda menyepakati program pemeliharaan preventif khusus sehingga mesin dan aset operasional tetap prima meski capex baru ditunda.',
      poinKunciBina: [
        'Jawaban berbobot tinggi yang menyeimbangkan efisiensi finansial dan empati sumber daya manusia.',
        'Format jawaban yang sangat disukai oleh C-Level dan Direksi Perusahaan.',
      ],
    },
    {
      id: 'eval_q4',
      nomorUrut: 4,
      pertanyaan: 'Bagaimana Anda bersikap ketika terjadi perbedaan pandangan dengan Direktur Operasional yang mendesak pengakuan pendapatan sebelum serah terima pekerjaan selesai?',
      skor: 80,
      kontakMataPersen: 72,
      jawabanKandidat: 'Saya memaparkan klausul PSAK 72 mengenai kewajiban pelaksanaan dan risiko hukum audit bagi kredibilitas perusahaan. Agar tidak memicu friksi yang merusak operasional, saya memberikan jalan keluar berupa penagihan bertahap berbasis milestone serah terima fisik yang sah.',
      durasiAudioDetik: 45,
      kekuatanCAR: [
        'Integritas etika profesi akuntansi tidak tergoyahkan oleh tekanan struktural.',
        'Solutif: Menghadirkan skema milestone billing sehingga bisnis tetap berjalan tanpa melanggar regulasi.',
      ],
      areaPeningkatan: [
        'Bahasa tubuh memperlihatkan ketegangan: terdeteksi gestur menyentuh leher 2 kali saat menceritakan friksi, menandakan stres defensif.',
        'Kontak mata sedikit goyah saat menggambarkan interaksi tatap muka dengan figur direksi.',
      ],
      koreksiPosturMediaPipe: [
        {
          timestamp: '07:40',
          deskripsi: 'Tangan menyentuh leher 2x (gestur penenang stres) saat menguraikan perbedaan pandangan.',
          derajatDeviasi: 'Gestur Stres',
        },
        {
          timestamp: '08:05',
          deskripsi: 'Bahu naik 8° mencerminkan ketegangan fisik bawah sadar.',
          derajatDeviasi: 'Bahu Terangkat',
        },
      ],
      rekomendasiJawabanBina: 'Sampaikan dengan ketenangan bahasa tubuh yang mutlak: Posisikan kedua tangan rileks di atas meja, bahu relaks, dan bingkai kepatuhan standar akuntansi sebagai perlindungan legal bagi direksi itu sendiri.',
      poinKunciBina: [
        'Kunci controller eksekutif adalah ketegasan yang dibawakan dengan sikap ramah dan diplomatis.',
        'Hindari gestur menyentuh leher atau wajah saat membahas situasi bertekanan tinggi.',
      ],
    },
  ];
}

// Format detik relatif sesi menjadi mm:ss untuk timestamp koreksi postur nyata
function formatTimestampDetik(detik?: number): string {
  const d = Math.max(0, Math.round(detik ?? 0));
  const menit = Math.floor(d / 60);
  const sisa = d % 60;
  return `${menit < 10 ? '0' : ''}${menit}:${sisa < 10 ? '0' : ''}${sisa}`;
}

// Bangun daftar koreksi postur & gestur nyata dari sampel MediaPipe per soal
// (dideduplikasi per kategori agar tidak membanjiri daftar, maks 4 temuan konkret).
export function bangunKoreksiPosturNyata(
  sampel: TelemetriSampel[],
  bahasa: 'id' | 'en' = 'id'
): { timestamp: string; deskripsi: string; derajatDeviasi?: string }[] {
  if (!sampel || sampel.length === 0) return [];
  const hasil: { timestamp: string; deskripsi: string; derajatDeviasi?: string }[] = [];
  const terakhirPerTipe: Record<string, number> = {};

  for (let i = 0; i < sampel.length; i += 1) {
    const s = sampel[i];
    const detik = s.waktuDetik ?? i;
    const ts = formatTimestampDetik(detik);
    const catat = (kunci: string, deskripsi: string, derajatDeviasi: string) => {
      const prev = terakhirPerTipe[kunci];
      if (prev !== undefined && detik - prev < 8) return;
      terakhirPerTipe[kunci] = detik;
      hasil.push({ timestamp: ts, deskripsi, derajatDeviasi });
    };

    if (s.tangan === 'gestur_tidak_sopan') {
      catat(
        'gestur_tidak_sopan',
        bahasa === 'en'
          ? 'Inappropriate hand gesture detected while answering.'
          : 'Terdeteksi gestur tangan tidak sopan saat menjawab.',
        bahasa === 'en' ? 'Inappropriate Gesture' : 'Gestur Tidak Sopan'
      );
    } else if (s.tangan === 'menghalangi_kamera') {
      catat(
        'menghalangi_kamera',
        bahasa === 'en'
          ? 'Hand covered or obstructed the camera lens.'
          : 'Tangan menutupi wajah atau menghalangi lensa kamera.',
        bahasa === 'en' ? 'Camera Obstructed' : 'Menghalangi Kamera'
      );
    } else if (s.tangan === 'menyentuh_wajah') {
      catat(
        'menyentuh_wajah',
        bahasa === 'en'
          ? 'Hand touched face while speaking.'
          : 'Tangan menyentuh area wajah saat menjelaskan jawaban.',
        bahasa === 'en' ? 'Face Touch' : 'Sentuhan Wajah'
      );
    } else if (s.tangan === 'gestur_berlebihan') {
      catat(
        'gestur_berlebihan',
        bahasa === 'en'
          ? 'Excessive or high hand movement detected.'
          : 'Gerakan tangan terlalu tinggi atau berlebihan saat berbicara.',
        bahasa === 'en' ? 'Excessive Gesture' : 'Gestur Berlebihan'
      );
    }

    if (s.postur === 'miring' || s.postur === 'bungkuk') {
      catat(
        'postur',
        bahasa === 'en'
          ? 'Tilted or slouched shoulder posture detected.'
          : 'Postur bahu terdeteksi miring atau membungkuk.',
        bahasa === 'en' ? 'Tilted Posture' : 'Postur Miring'
      );
    }

    if (s.wajahTerdeteksi === false) {
      catat(
        'wajah_hilang',
        bahasa === 'en'
          ? 'Face moved out of camera frame during answer.'
          : 'Wajah tidak tertangkap kamera saat menjawab.',
        bahasa === 'en' ? 'Out of Frame' : 'Keluar Kamera'
      );
    } else if (s.arahPandangan && s.arahPandangan !== 'kamera' && s.arahPandangan !== 'tidak_terdeteksi') {
      catat(
        'pandangan',
        bahasa === 'en'
          ? `Gaze shifted away from the camera (${s.arahPandangan}).`
          : `Pandangan mata berpaling dari lensa kamera (${s.arahPandangan}).`,
        bahasa === 'en' ? 'Gaze Shift' : 'Tatapan Berpaling'
      );
    }

    if (hasil.length >= 4) break;
  }
  return hasil;
}

const POLA_PLACEHOLDER_AUDIO = [
  '(suara kandidat terekam)',
  '(suara tidak tertangkap jelas)',
  '(suara tidak tertangkap)',
  '(audio not captured)',
  'menganalisis audio ucapan anda',
  'suara belum tertangkap',
];

export function apakahJawabanPlaceholder(teks: string): boolean {
  const low = (teks || '').trim().toLowerCase();
  if (!low) return true;
  return POLA_PLACEHOLDER_AUDIO.some((p) => low.includes(p));
}

export type ModeEvaluasi = 'teks' | 'suara' | 'video';

export function normalisasiModeEvaluasi(mode?: string): ModeEvaluasi {
  if (mode === 'video' || mode === 'vid') return 'video';
  if (mode === 'suara' || mode === 'audio' || mode === 'voice') return 'suara';
  return 'teks';
}

// Skor artikulasi vokal mode suara, dihitung jujur & ketat dari transkrip ucapan valid:
// nol bila belum ada ucapan / placeholder, serta dibatasi proporsional terhadap substansi & kelengkapan sesi.
export function hitungSkorArtikulasiVokal(
  daftarSoal: EvaluasiPertanyaanItem[],
  rataSubstansi?: number,
  faktorKelengkapan: number = 1
): number {
  const jawaban = daftarSoal
    .map((q) => (q.jawabanKandidat || '').trim().toLowerCase())
    .filter((j) => j.length > 0 && !apakahJawabanPlaceholder(j));
  if (jawaban.length === 0) return 0;

  const totalKata = jawaban.reduce((acc, j) => acc + j.split(/\s+/).filter(Boolean).length, 0);
  const gabung = jawaban.join(' ');
  const jumlahFiller = (gabung.match(/\b(eee+|hmm+|anu|eh|apa ya|gitu sih|kayak gitu)\b/g) || []).length;
  const rasioFiller = jumlahFiller / Math.max(1, totalKata);
  const rataKata = totalKata / jawaban.length;

  let skor = 55;
  if (rataKata >= 35) skor += 28;
  else if (rataKata >= 22) skor += 20;
  else if (rataKata >= 12) skor += 10;
  else if (rataKata < 6) skor -= 32;

  if (jumlahFiller === 0 && rataKata >= 12) skor += 10;
  if (rasioFiller > 0.05) skor -= 22;
  else if (rasioFiller > 0.02) skor -= 12;

  const jumlahJawabanLemah = daftarSoal.filter((q) => q.skor < 30).length;
  skor -= Math.min(35, jumlahJawabanLemah * 15);

  let skorAkhir = Math.min(100, Math.max(0, Math.round(skor * faktorKelengkapan)));
  if (typeof rataSubstansi === 'number') {
    const batasAtas = Math.round(Math.min(100, rataSubstansi + 22) * faktorKelengkapan);
    skorAkhir = Math.min(skorAkhir, Math.max(0, batasAtas));
  }
  return skorAkhir;
}

// Pilar keempat mode teks adalah Kepemimpinan & Tata Kelola (bukan bahasa
// tubuh): diturunkan dari isi jawaban tertulis kandidat.
export function hitungSkorKepemimpinanTeks(daftarSoal: EvaluasiPertanyaanItem[], avgSkor: number): number {
  const gabung = daftarSoal.map((q) => (q.jawabanKandidat || '').toLowerCase()).join(' ');
  const jumlahKataKunci = (gabung.match(/(memimpin|keputusan|prioritas|bertanggung jawab|inisiatif|strategi|delegasi|risiko|solusi)/g) || []).length;
  return Math.min(100, Math.max(0, Math.round(avgSkor - 2 + Math.min(12, jumlahKataKunci * 3))));
}

export function hitungJumlahPeringatanBina(riwayatChat?: PesanChat[]): number {
  if (!riwayatChat || riwayatChat.length === 0) return 0;
  const penanda = [
    'merusak kredibilitas',
    'peringatan pertama',
    'peringatan kedua',
    'peringatan ketiga',
    'penilaian akhir',
    'tidak saya nilai',
    'tidak akan saya nilai',
    'tidak dapat saya nilai',
  ];
  let jumlah = 0;
  for (const msg of riwayatChat) {
    if (msg.pengirim === 'pewawancara') {
      const low = (msg.teks || '').toLowerCase();
      if (penanda.some((p) => low.includes(p))) jumlah += 1;
    }
  }
  return jumlah;
}

export function hitungMetrikTelemetri(
  daftarSoal: EvaluasiPertanyaanItem[],
  inputKandidat?: SkorTelemetriInput,
  mode?: string,
  bahasa: 'id' | 'en' = 'id',
  riwayatChat?: PesanChat[]
): {
  skorKeseluruhan: number;
  persentilKandidat: number;
  metodeCar: number;
  komunikasi: number;
  penguasaanTeknis: number;
  bahasaTubuh: number;
  kontakMataRataRata: number;
  catatanPosturDominan: string;
  kutipanEvaluasiBina: string;
  durasiSesiFormatted: string;
} {
  const modeNorm = normalisasiModeEvaluasi(mode);

  // Kasus 0 jawaban: kembalikan skor 0 bersih tanpa inflasi atau dummy
  if (daftarSoal.length === 0 && !inputKandidat?.skorKeseluruhan) {
    return {
      skorKeseluruhan: 0,
      persentilKandidat: 100,
      metodeCar: 0,
      komunikasi: 0,
      penguasaanTeknis: 0,
      bahasaTubuh: 0,
      kontakMataRataRata: 0,
      catatanPosturDominan:
        modeNorm === 'video'
          ? bahasa === 'en'
            ? 'No body language telemetry was recorded because no answers were submitted in this session.'
            : 'Belum ada telemetri bahasa tubuh yang direkam karena belum ada jawaban yang dikirim pada sesi ini.'
          : modeNorm === 'suara'
          ? bahasa === 'en'
            ? 'No vocal responses were recorded in this session.'
            : 'Belum ada rekaman ucapan jawaban yang dapat dinilai pada sesi ini.'
          : bahasa === 'en'
          ? 'No written responses were submitted in this session.'
          : 'Belum ada jawaban tertulis yang dikirim pada sesi ini.',
      kutipanEvaluasiBina:
        inputKandidat?.kutipanEvaluasiBina ??
        (bahasa === 'en'
          ? 'No answers were recorded before the session ended. Start a new session and answer Bina questions completely to receive an accurate readiness score.'
          : 'Belum ada jawaban yang terekam sebelum sesi diakhiri. Mulai latihan baru dan jawab pertanyaan Bina secara lengkap agar penilaian kesiapan Anda dapat dihitung secara akurat.'),
      durasiSesiFormatted: inputKandidat?.durasiSesiFormatted ?? '00:00',
    };
  }

  // Hitung rata-rata skor riil
  const totalSkor = daftarSoal.reduce((acc, q) => acc + q.skor, 0);
  const avgSkorMentah = daftarSoal.length > 0 ? totalSkor / daftarSoal.length : 0;

  // Penalti proporsional jika sesi diakhiri terlalu cepat (< 3 pertanyaan terjawab)
  let faktorKelengkapan = 1.0;
  if (daftarSoal.length === 1) faktorKelengkapan = 0.72;
  else if (daftarSoal.length === 2) faktorKelengkapan = 0.88;

  const avgSkor = Math.round(avgSkorMentah * faktorKelengkapan);

  // Kontak mata hanya ada di mode video, dan hanya dari sampel MediaPipe
  // nyata. Soal yang kontakMataPersen-nya null (tidak ada sampel terekam)
  // tidak ikut dihitung; kalau tidak satu pun soal terukur, rata-ratanya
  // 0 yang berarti "tidak diukur", bukan nilai jelek.
  const nilaiTerukur = daftarSoal
    .map((q) => q.kontakMataPersen)
    .filter((v): v is number => typeof v === 'number' && v > 0);
  const adaTelemetriNyata = modeNorm === 'video'
    && (nilaiTerukur.length > 0 || (inputKandidat?.kontakMataRataRata ?? 0) > 0);
  const avgKontakMata = nilaiTerukur.length > 0
    ? Math.round(nilaiTerukur.reduce((acc, v) => acc + v, 0) / nilaiTerukur.length)
    : (inputKandidat?.kontakMataRataRata ?? 0);

  // Evaluasi 3 pilar terpisah secara deterministik berdasarkan bukti jawaban nyata
  // (bila belum diisi langsung oleh AI Evaluator backend)
  const teksJawabanGabung = daftarSoal
    .map((q) => q.jawabanKandidat || '')
    .filter((j) => !apakahJawabanPlaceholder(j))
    .join(' ');
  const adaAngka = /\d+/.test(teksJawabanGabung);
  const adaAksi = /(memimpin|mengembangkan|membangun|merancang|mengoptimalkan|menyelesaikan|mengelola|menganalisis|lead|built|managed|optimized|solved)/i.test(teksJawabanGabung);
  const adaDampak = /(persen|%|efisiensi|penghematan|meningkat|menurun|berkurang|berhasil|revenue|profit|throughput|latensi|efficiency|increased|reduced)/i.test(teksJawabanGabung);
  const adaIstilahTeknis = /(sistem|proyek|metode|strategi|analisis|audit|database|api|cloud|erp|sap|psak|ifrs|kpi|okr|sop|manajemen|anggaran|pipeline|testing|rekonsiliasi|desain|produk|framework)/i.test(teksJawabanGabung);
  const semuaPlaceholder = daftarSoal.length > 0 && daftarSoal.every((q) => apakahJawabanPlaceholder(q.jawabanKandidat));

  const carHitung = semuaPlaceholder
    ? 0
    : Math.min(100, Math.max(0, Math.round(avgSkor - 6 + (adaAksi ? 5 : 0) + (adaAngka ? 5 : 0) + (adaDampak ? 5 : 0))));
  const komHitung = semuaPlaceholder
    ? 0
    : Math.min(100, Math.max(0, Math.round(avgSkor + (teksJawabanGabung.split(/\s+/).filter(Boolean).length >= 20 ? 3 : -4))));
  const tekHitung = semuaPlaceholder
    ? 0
    : Math.min(100, Math.max(0, Math.round(avgSkor - 4 + (adaIstilahTeknis ? 7 : 0) + (adaAngka && adaAksi ? 4 : 0))));

  const carScore = inputKandidat?.metodeCar ?? carHitung;
  const komScore = inputKandidat?.komunikasi ?? komHitung;
  const tekScore = inputKandidat?.penguasaanTeknis ?? tekHitung;
  const rataTigaPilar = (carScore + komScore + tekScore) / 3;

  // Pilar keempat mengikuti mode: video = bahasa tubuh dari telemetri,
  // suara = artikulasi vokal terkalibrasi dari transkrip ucapan valid,
  // teks = kepemimpinan dari isi jawaban tertulis.
  const rataRataTersimpan = inputKandidat?.kontakMataRataRata ?? 0;
  const soalKeseriusanTerukur = daftarSoal.filter((q) => q.keseriusan);
  const rataPenaltiKeseriusan = soalKeseriusanTerukur.length > 0
    ? Math.round(soalKeseriusanTerukur.reduce((acc, q) => acc + hitungPenaltiKeseriusan(q.keseriusan), 0) / soalKeseriusanTerukur.length)
    : 0;
  const dimensiVideoMentah = rataRataTersimpan > 0 ? rataRataTersimpan : avgKontakMata;
  const dimensiVideo = Math.max(0, dimensiVideoMentah - rataPenaltiKeseriusan);
  const dimensiModeScore = modeNorm === 'video'
    ? (adaTelemetriNyata ? dimensiVideo : 0)
    : modeNorm === 'suara'
    ? hitungSkorArtikulasiVokal(daftarSoal, rataTigaPilar, faktorKelengkapan)
    : hitungSkorKepemimpinanTeks(daftarSoal, Math.round(rataTigaPilar));
  const posturScore = inputKandidat?.bahasaTubuh ?? dimensiModeScore;

  // Bobot skor keseluruhan diselaraskan identik dengan backend (bina_scoring.py)
  const skorSebelumPeringatan =
    modeNorm === 'video' && !adaTelemetriNyata
      ? Math.round(rataTigaPilar)
      : modeNorm === 'teks'
      ? Math.round(rataTigaPilar * 0.85 + posturScore * 0.15)
      : Math.round(rataTigaPilar * 0.80 + posturScore * 0.20);

  // Penalti peringatan Bina identik backend: -5 per peringatan (maks 15),
  // dan peringatan ketiga atau semua jawaban gagal memaksa skor total menjadi 0.
  const jumlahPeringatan = riwayatChat
    ? hitungJumlahPeringatanBina(riwayatChat)
    : daftarSoal.filter((q) => q.skor <= 5).length;
  const penaltiPeringatan = Math.min(15, jumlahPeringatan * 5);
  const skorKeseluruhanHitung = Math.max(0, Math.min(100, skorSebelumPeringatan - penaltiPeringatan));

  const semuaGagal = daftarSoal.length === 0 || semuaPlaceholder || daftarSoal.every((q) => q.skor <= 10);
  const gagalTotal = semuaGagal || jumlahPeringatan >= 3;
  const skorFinal = inputKandidat?.skorKeseluruhan ?? (gagalTotal ? 0 : skorKeseluruhanHitung);

  // Persentil realistis berdasarkan skor keseluruhan final
  let persentil = 50;
  if (skorFinal >= 85) persentil = 10;
  else if (skorFinal >= 75) persentil = 25;
  else if (skorFinal >= 60) persentil = 45;
  else if (skorFinal >= 40) persentil = 70;
  else persentil = 90;

  const catatanPostur = inputKandidat?.catatanPosturDominan ?? (
    modeNorm === 'suara'
      ? (posturScore < 50
        ? (bahasa === 'en'
          ? 'Vocal articulation needs practice: reduce filler words and complete every sentence clearly.'
          : 'Artikulasi vokal perlu dilatih: kurangi kata pengisi seperti "eee" dan "anu", lalu selesaikan setiap kalimat sampai tuntas.')
        : (bahasa === 'en'
          ? `Vocal articulation was evaluated from your session transcript with a score of ${posturScore}%. Maintain clear pronunciation and steady pacing.`
          : `Artikulasi vokal dinilai dari transkrip ucapan selama sesi, dengan skor ${posturScore}%. Pertahankan kejelasan lafal dan tempo bicara yang teratur.`))
      : modeNorm === 'teks'
      ? (bahasa === 'en'
        ? 'Text mode does not assess posture, eye contact, or body language. Evaluation focuses on answer substance and written clarity.'
        : 'Mode teks tidak menilai postur, kontak mata, atau bahasa tubuh. Penilaian difokuskan pada substansi dan kejelasan jawaban tertulis Anda.')
      : modeNorm === 'video' && !adaTelemetriNyata
      ? (bahasa === 'en'
        ? 'Body language was not measured in this session because no MediaPipe camera telemetry was recorded while answering. Turn on your camera so Bina can measure eye contact.'
        : 'Bahasa tubuh tidak dinilai pada sesi ini karena tidak ada telemetri kamera MediaPipe yang terekam selama jawaban berlangsung. Nyalakan kamera dan jawab sambil kamera aktif agar Bina dapat menilai kontak mata Anda.')
      : modeNorm === 'video' && rataPenaltiKeseriusan >= 5
      ? (() => {
          const agregat: RingkasanKeseriusanPerSoal = {
            persenMengejek: Math.round(soalKeseriusanTerukur.reduce((a, q) => a + (q.keseriusan?.persenMengejek ?? 0), 0) / soalKeseriusanTerukur.length),
            persenMarah: Math.round(soalKeseriusanTerukur.reduce((a, q) => a + (q.keseriusan?.persenMarah ?? 0), 0) / soalKeseriusanTerukur.length),
            persenKonyol: Math.round(soalKeseriusanTerukur.reduce((a, q) => a + (q.keseriusan?.persenKonyol ?? 0), 0) / soalKeseriusanTerukur.length),
            persenSenyum: 0,
            persenGerakanTanganBesar: Math.round(soalKeseriusanTerukur.reduce((a, q) => a + (q.keseriusan?.persenGerakanTanganBesar ?? 0), 0) / soalKeseriusanTerukur.length),
            persenMenyentuhWajah: Math.round(soalKeseriusanTerukur.reduce((a, q) => a + (q.keseriusan?.persenMenyentuhWajah ?? 0), 0) / soalKeseriusanTerukur.length),
            persenGesturTidakSopan: Math.round(soalKeseriusanTerukur.reduce((a, q) => a + (q.keseriusan?.persenGesturTidakSopan ?? 0), 0) / soalKeseriusanTerukur.length),
            persenPosturMiring: 0,
            persenFokusKamera: Math.round(soalKeseriusanTerukur.reduce((a, q) => a + (q.keseriusan?.persenFokusKamera ?? 0), 0) / soalKeseriusanTerukur.length),
            persenMenatapSekitar: Math.round(soalKeseriusanTerukur.reduce((a, q) => a + (q.keseriusan?.persenMenatapSekitar ?? 0), 0) / soalKeseriusanTerukur.length),
            arahDominanSekitar: soalKeseriusanTerukur.reduce((terbaik, q) => ((q.keseriusan?.persenMenatapSekitar ?? 0) > (terbaik?.persen ?? -1) ? { arah: q.keseriusan?.arahDominanSekitar ?? null, persen: q.keseriusan?.persenMenatapSekitar ?? 0 } : terbaik), null as { arah: RingkasanKeseriusanPerSoal['arahDominanSekitar']; persen: number } | null)?.arah ?? null,
            persenWajahTidakTerdeteksi: Math.round(soalKeseriusanTerukur.reduce((a, q) => a + (q.keseriusan?.persenWajahTidakTerdeteksi ?? 0), 0) / soalKeseriusanTerukur.length),
            detikTerlamaPergi: Math.max(0, ...soalKeseriusanTerukur.map((q) => q.keseriusan?.detikTerlamaPergi ?? 0)),
          };
          const temuanAgregat = bangunTemuanKeseriusan(agregat, bahasa);
          if (bahasa === 'en') {
            return temuanAgregat.length > 0
              ? `${temuanAgregat[0]} Your body language score was reduced by ${rataPenaltiKeseriusan} points due to this behavior.`
              : `Your body language score was reduced by ${rataPenaltiKeseriusan} points due to unserious behavior while answering.`;
          }
          return temuanAgregat.length > 0
            ? `${temuanAgregat[0]} Skor bahasa tubuh Anda dikurangi ${rataPenaltiKeseriusan} poin karena perilaku tersebut.`
            : `Skor bahasa tubuh Anda dikurangi ${rataPenaltiKeseriusan} poin karena perilaku yang menunjukkan ketidakseriusan selama menjawab.`;
        })()
      : avgSkor < 50
      ? (bahasa === 'en'
        ? 'Gaze focus and posture need improvement. Sit upright and avoid touching your face while speaking.'
        : 'Fokus pandangan dan postur tubuh perlu diperbaiki. Usahakan duduk tegak dan hindari menyentuh wajah saat berbicara.')
      : (bahasa === 'en'
        ? `Average eye contact is ${avgKontakMata}%. Posture remained generally steady and composed throughout your answers.`
        : `Kontak mata rata-rata ${avgKontakMata}%. Postur tubuh umumnya stabil dan terkendali selama menjawab pertanyaan.`)
  );

  const kutipanBina = inputKandidat?.kutipanEvaluasiBina ?? (
    gagalTotal
      ? (bahasa === 'en'
        ? 'This session failed to meet interview standards due to non-substantive responses or repeated warnings. Provide real, structured STAR/CAR answers in your next attempt.'
        : 'Sesi ini belum memenuhi standar wawancara karena jawaban tidak substantif atau peringatan berulang telah tercapai. Berikan jawaban nyata berstruktur STAR/CAR pada percobaan berikutnya.')
      : avgSkor < 50
      ? (bahasa === 'en'
        ? 'Your responses are still too brief or off-topic. Use the STAR/CAR structure (Context, Action, Result) with concrete examples from your work history.'
        : 'Jawaban Anda masih sangat ringkas atau belum relevan dengan pertanyaan yang diajukan. Gunakan struktur STAR/CAR (Konteks, Aksi, Hasil) dan sebutkan contoh riil pengalaman kerja Anda agar rekruter memahami kapasitas Anda.')
      : avgSkor < 70
      ? (bahasa === 'en'
        ? 'You show foundational understanding, but your answers need stronger concrete data, clear methodology, and measurable outcomes.'
        : 'Anda memiliki pemahaman dasar, namun jawaban perlu diperkuat dengan data konkret, metodologi kerja, dan hasil terukur untuk meyakinkan tim rekruter.')
      : (bahasa === 'en'
        ? 'Your communication and substance are solid. Sharpen your business impact metrics to further strengthen your candidacy.'
        : 'Komunikasi dan penyampaian Anda solid. Tingkatkan ketajaman metrik dampak bisnis untuk memperkuat nilai tawar profesional Anda.')
  );

  const semuaPilarNol = skorFinal === 0;

  return {
    skorKeseluruhan: skorFinal,
    persentilKandidat: inputKandidat?.persentilKandidat ?? persentil,
    metodeCar: semuaPilarNol ? 0 : carScore,
    komunikasi: semuaPilarNol ? 0 : komScore,
    penguasaanTeknis: semuaPilarNol ? 0 : tekScore,
    bahasaTubuh: semuaPilarNol ? 0 : posturScore,
    kontakMataRataRata: inputKandidat?.kontakMataRataRata ?? avgKontakMata,
    catatanPosturDominan: catatanPostur,
    kutipanEvaluasiBina: kutipanBina,
    durasiSesiFormatted: inputKandidat?.durasiSesiFormatted ?? 'Sesi Selesai',
  };
}

export function buatContohJawabanKonkret(pertanyaan: string, bahasa: 'id' | 'en' = 'id'): string {
  const p = pertanyaan.toLowerCase();

  // 1. Pertanyaan seputar closing bulanan / akurasi / rekonsiliasi
  if (p.includes('closing') || p.includes('bulanan') || p.includes('rekonsiliasi') || p.includes('laporan keuangan') || p.includes('tutup buku')) {
    if (bahasa === 'en') {
      return (
        'At my previous firm overseeing 4 entities, I established a strict transaction cutoff on the 25th and automated subledger-to-GL matching in SAP S/4HANA. ' +
        'I also enforced a mandatory pre-close accrual checklist 48 hours prior to closing. ' +
        'As a result, we reduced the monthly close cycle from 8 business days down to 3 days (62% efficiency improvement), while maintaining 99.8% reconciliation accuracy and zero statutory audit adjustments.'
      );
    }
    return (
      'Di perusahaan sebelumnya yang mengelola 4 entitas, saya memimpin proses closing bulanan dengan menetapkan cut-off transaksi ketat setiap tanggal 25 dan mengotomatisasi rekonsiliasi subledger ke general ledger di SAP S/4HANA. ' +
      'Saya juga memberlakukan checklist akrual wajib 48 jam sebelum penutupan buku. ' +
      'Hasilnya, cycle time closing bulanan terpangkas dari 8 hari kerja menjadi 3 hari kerja (efisiensi 62%), dengan tingkat akurasi rekonsiliasi 99.8% dan nol salah saji pada audit tahunan.'
    );
  }

  // 2. Pertanyaan seputar integrasi ERP / SAP S/4HANA / migrasi database
  if (p.includes('sap') || p.includes('s/4hana') || p.includes('erp') || p.includes('migrasi') || p.includes('database')) {
    if (bahasa === 'en') {
      return (
        'As Functional Lead for a 5-year GL/AP/AR historical migration to SAP S/4HANA Cloud, I mapped legacy COA schemes and executed 3 trial cutovers in a sandbox environment. ' +
        'During the live cutover weekend, we ran parallel validation scripts to eliminate reconciliation drift. ' +
        'The go-live succeeded with zero business downtime and 100% opening balance verification on day one.'
      );
    }
    return (
      'Sebagai Functional Lead pada proyek migrasi data historis GL/AP/AR 5 tahun ke SAP S/4HANA Cloud, saya memetakan skema Chart of Accounts (COA) legacy dan melakukan 3 kali simulasi cutover di sandbox. ' +
      'Selama akhir pekan cutover, kami menjalankan skrip validasi paralel otomatis untuk mencegah selisih pembukuan. ' +
      'Sistem berhasil go-live tepat waktu tanpa downtime operasional dengan verifikasi saldo pembukaan 100% akurat.'
    );
  }

  // 3. Pertanyaan pembuka / perkenalan diri / motivasi posisi
  if (p.includes('ceritakan') || p.includes('motivasi') || p.includes('perjalanan') || p.includes('benang merah') || p.includes('latar belakang')) {
    if (bahasa === 'en') {
      return (
        'I have over 6 years of progressive corporate finance and controllership experience, specializing in IFRS compliance and automated accounting systems. ' +
        'In my last role as Senior Analyst, I led multi-entity reporting and delivered Rp 3.2 Billion in operational savings via zero-based budgeting. ' +
        'My primary motivation for this Senior Accounting & Financial Controller role is to bring that controllership rigour to support your upcoming expansion.'
      );
    }
    return (
      'Saya memiliki lebih dari 6 tahun rekam jejak di bidang akuntansi korporat dan financial controllership, dengan spesialisasi tata kelola PSAK/IFRS dan otomatisasi ERP. ' +
      'Di peran terakhir saya sebagai Senior Financial Analyst, saya mengelola pelaporan konsolidasi dan merealisasikan penghematan OPEX sebesar Rp 3,2 Miliar melalui zero-based budgeting. ' +
      'Motivasi utama saya melamar posisi Senior Accounting & Financial Controller ini adalah membawa kepemimpinan kontrol internal dan otomatisasi pelaporan untuk mengawal ekspansi perusahaan.'
    );
  }

  // 4. Pertanyaan seputar krisis operasional / pemotongan anggaran / deadline
  if (p.includes('anggaran') || p.includes('krisis') || p.includes('budget') || p.includes('deadline') || p.includes('tekanan')) {
    if (bahasa === 'en') {
      return (
        'When our operating expenditure budget was unexpectedly cut by 25% alongside an accelerated audit deadline, I initiated an immediate Zero-Based Budgeting review. ' +
        'I renegotiated non-essential software subscriptions, deferred non-critical capex, and established 4-hour daily task sprints for high-risk accounts. ' +
        'We achieved a 26.4% realized expenditure reduction while preserving 100% of our team headcount and completing the audit on schedule.'
      );
    }
    return (
      'Ketika anggaran operasional dipotong darurat 25% bersamaan dengan deadline laporan yang dimajukan, saya segera menerapkan review zero-based budgeting. ' +
      'Saya menegosiasikan ulang kontrak vendor non-kritis, menunda belanja modal diskresioner, dan membagi tim ke dalam sprint harian 4 jam untuk pos akun berisiko tinggi. ' +
      'Kami berhasil mencapai penghematan riil 26.4% tanpa memangkas headcount anggota tim dan menyelesaikan laporan audit tepat waktu.'
    );
  }

  // 5. Pertanyaan seputar usulan ditolak / dinamika tim / konflik
  if (p.includes('ditolak') || p.includes('usulan') || p.includes('konflik') || p.includes('tim') || p.includes('rekan')) {
    if (bahasa === 'en') {
      return (
        'When my automated invoice approval matrix was initially rejected by operational unit heads over workflow concerns, I hosted focused 30-minute interactive walkthroughs. ' +
        'I incorporated their operational thresholds and simplified approval steps to two clear levels. ' +
        'The modified system achieved unanimous adoption, cutting vendor invoice approval cycles by 45% within 60 days.'
      );
    }
    return (
      'Ketika usulan matriks approval invoice otomatis saya sempat ditolak kepala divisi operasional karena kekhawatiran alur kerja terhambat, saya mengadakan sesi demo interaktif 30 menit. ' +
      'Saya menampung masukan user lapangan dan menyederhanakan approval menjadi dua batas limit materialitas. ' +
      'Hasilnya, sistem disetujui secara mufakat oleh seluruh divisi, dan cycle time approval pembayaran vendor terpangkas 45% dalam 60 hari pertama.'
    );
  }

  // Default General Benchmark
  if (bahasa === 'en') {
    return (
      'Facing this challenge in my previous financial controllership position, I diagnosed root causes through historical ledger audits, aligned cross-functional department heads, and instituted structured internal control checkpoints. ' +
      'This improved operational turnaround time by 35% while ensuring 100% compliance with corporate governance standards.'
    );
  }
  return (
    'Dalam menghadapi tantangan tersebut di posisi controllership sebelumnya, saya mengidentifikasi akar masalah melalui audit buku besar historis, menyelaraskan pemangku kepentingan kunci, dan mengeksekusi checklist kontrol internal terstandarisasi. ' +
    'Langkah ini meningkatkan efisiensi proses sebesar 35% serta memastikan kepatuhan 100% terhadap standar tata kelola perusahaan.'
  );
}

function bersihkanPertanyaanKey(teks: string): string {
  const lower = teks.toLowerCase();
  const bagianTanya = lower.includes('?') ? lower.split('?')[0] : lower;
  const kataKunci = bagianTanya
    .replace(/[^a-z0-9\s]/gi, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 3 && !['saya', 'anda', 'kami', 'kita', 'halo', 'bina', 'head', 'talent', 'acquisition', 'meintervuai', 'apakah', 'bagaimana', 'terima', 'kasih'].includes(w));
  return kataKunci.slice(0, 6).join('_');
}

export function adaptasiRiwayatChatKeEvaluasi(
  riwayatChat?: PesanChat[],
  bahasa: 'id' | 'en' = 'id',
  mode: string = 'teks',
  kontakMataPerSoal?: KontakMataPerSoal
): EvaluasiPertanyaanItem[] {
  const modeNorm = normalisasiModeEvaluasi(mode);
  // Zero Dummy Policy: jika tidak ada riwayat chat, kembalikan array kosong (skor 0)
  if (!riwayatChat || riwayatChat.length === 0) {
    return [];
  }

  // Cari pasangan pesan pewawancara -> jawaban kandidat (+ indeks jawaban asli agar telemetri tidak bergeser saat deduplikasi)
  const pasangTanyaJawab: { pertanyaan: string; jawaban: string; responBinaBerikutnya: string; indeksJawabanAsli: number }[] = [];
  let pertanyaanTerakhir = '';
  let indeksKandidat = 0;

  for (let i = 0; i < riwayatChat.length; i++) {
    const pesan = riwayatChat[i];
    if (pesan.pengirim === 'pewawancara') {
      pertanyaanTerakhir = pesan.teks;
    } else if (pesan.pengirim === 'kandidat') {
      const pesanSetelah = riwayatChat[i + 1];
      const responBina = pesanSetelah && pesanSetelah.pengirim === 'pewawancara' ? pesanSetelah.teks : '';
      pasangTanyaJawab.push({
        pertanyaan: pertanyaanTerakhir || (bahasa === 'en' ? 'Tell me about yourself and your professional background.' : 'Ceritakan tentang diri, latar belakang, dan motivasi profesional Anda.'),
        jawaban: pesan.teks,
        responBinaBerikutnya: responBina,
        indeksJawabanAsli: indeksKandidat,
      });
      indeksKandidat += 1;
      pertanyaanTerakhir = '';
    }
  }

  // Deduplikasi & Pengelompokan Pertanyaan Berulang Menjadi 1 Item (simpan seluruh indeks jawaban asli milik grup ini)
  const pasangTanyaJawabUnik: { pertanyaan: string; jawaban: string; responBinaBerikutnya: string; key: string; indeksJawabanList: number[] }[] = [];
  for (const ptj of pasangTanyaJawab) {
    const key = bersihkanPertanyaanKey(ptj.pertanyaan);
    const existingIdx = pasangTanyaJawabUnik.findIndex((item) => item.key === key && key.length > 5);

    if (existingIdx >= 0) {
      if (ptj.pertanyaan.length > pasangTanyaJawabUnik[existingIdx].pertanyaan.length) {
        pasangTanyaJawabUnik[existingIdx].pertanyaan = ptj.pertanyaan;
      }
      pasangTanyaJawabUnik[existingIdx].jawaban = ptj.jawaban;
      pasangTanyaJawabUnik[existingIdx].responBinaBerikutnya = ptj.responBinaBerikutnya;
      pasangTanyaJawabUnik[existingIdx].indeksJawabanList.push(ptj.indeksJawabanAsli);
    } else {
      pasangTanyaJawabUnik.push({
        pertanyaan: ptj.pertanyaan,
        jawaban: ptj.jawaban,
        responBinaBerikutnya: ptj.responBinaBerikutnya,
        key,
        indeksJawabanList: [ptj.indeksJawabanAsli],
      });
    }
  }

  // Jika ada jawaban kandidat dalam sesi simulasi, evaluasi secara cerdas dan jujur
  if (pasangTanyaJawabUnik.length > 0) {
    return pasangTanyaJawabUnik.map((ptj, index) => {
      const teksBersih = ptj.jawaban.trim();
      const kataKandidat = teksBersih.split(/\s+/).filter(Boolean).length;
      const lower = teksBersih.toLowerCase();

      // Cek indikasi jawaban ngawur / terlalu singkat / tidak bermakna / basa-basi / mengelak
      const isSangatSingkat = kataKandidat < 6;
      const isSingkat = kataKandidat >= 6 && kataKandidat < 15;
      const isBasaBasi = /^(terima kasih|makasih|thanks|thank you|selamat siang|selamat pagi|selamat sore|halo|hai|tes|test|oke|siap)/i.test(lower);
      const isAsalAsalan = /^(ya|tidak|gak tau|tidak tahu|apa|ngawur|asdf|qwerty)/i.test(lower) && kataKandidat < 10;
      
      const frasaMengelak = [
        'no comment',
        'bukan ranah saya',
        'bukan di lana saya',
        'bukan bidang saya',
        'karena ya itu itu',
        'itu itu dan ya',
        'proseng yang tinggal',
        'tinggal ditutup',
        'kegiatan saya yang menyenangkan',
        'kegiatan saya yang mungkin',
        'bagaimana saya berkuliah',
        'seperti itulah',
        'karena ya karena',
        'suara belum tertangkap',
        'tidak tertangkap',
      ];
      const isMengelak = frasaMengelak.some((f) => lower.includes(f));
      const responBinaLower = (ptj.responBinaBerikutnya || '').toLowerCase();
      const ditandaiOotOlehBina =
        responBinaLower.includes('belum menjawab pertanyaan') ||
        responBinaLower.includes('belum menyentuh substansi') ||
        responBinaLower.includes('tidak menjawab pertanyaan') ||
        responBinaLower.includes('simulasi wawancara profesional') ||
        // Penanda respon marah Bina saat ini (peringatan bernomor dari
        // gerbang ngasal deterministik di backend)
        responBinaLower.includes('peringatan pertama') ||
        responBinaLower.includes('peringatan kedua') ||
        responBinaLower.includes('peringatan ketiga') ||
        responBinaLower.includes('tidak saya nilai') ||
        responBinaLower.includes('merusak kredibilitas') ||
        responBinaLower.includes('tidak tercantum dalam cv') ||
        responBinaLower.includes('tidak membentuk kalimat yang dapat saya pahami');
      const isNgacoTrolling = /(10\s*abad|1000\s*tahun|ribu\s*tahun|mencari\s*cinta|cipas\s*jadi|planet\s*mars|mengada-ada)/i.test(lower);
      const isPertanyaanKlarifikasi = /(boleh(\s+saya)?\s+tanya|bisa(\s+tolong)?\s+dijelaskan|maksud(nya| dari)?|seperti apa|apa itu|kurang paham maksud|artinya apa)/i.test(lower);

      // Hitung skor objektif (0 - 100)
      let dinamisSkor = 50;
      let kekuatan: string[] = [];
      let peningkatan: string[] = [];
      let rekomendasiBina = '';
      let poinKunci: string[] = [];

      if (apakahJawabanPlaceholder(teksBersih)) {
        dinamisSkor = 0;
        if (bahasa === 'en') {
          kekuatan = ['None - Audio speech was not captured clearly.'];
          peningkatan = [
            'Microphone audio could not be transcribed into an evaluable answer.',
            'Ensure your microphone is unmuted and speak clearly in a quiet environment.',
          ];
          rekomendasiBina = 'Check your microphone permissions and speak steadily for at least 3-5 seconds before stopping the recording.';
          poinKunci = ['Unclear or empty audio recordings receive a score of zero.'];
        } else {
          kekuatan = ['Tidak ada - Audio ucapan tidak tertangkap dengan jelas.'];
          peningkatan = [
            'Rekaman suara tidak dapat ditranskripsi menjadi jawaban yang bisa dinilai.',
            'Pastikan mikrofon aktif dan berbicara dengan volume jelas di lingkungan yang kondusif.',
          ];
          rekomendasiBina = 'Periksa izin mikrofon perangkat Anda dan pastikan ucapan terdengar jelas minimal beberapa kalimat sebelum menghentikan rekaman.';
          poinKunci = ['Rekaman kosong atau gagal transkripsi dinilai nol.'];
        }
      } else if (ditandaiOotOlehBina || isNgacoTrolling) {
        // Jawaban OOT atau ngaco/trolling -> skor jatuh tajam. Jika Bina
        // sampai mengeluarkan peringatan bernomor, skornya nyaris nol.
        const adaPeringatanBina = /peringatan (pertama|kedua|ketiga)/.test(responBinaLower);
        dinamisSkor = adaPeringatanBina ? 5 : 15;
        if (bahasa === 'en') {
          kekuatan = ['None - Answer was off-topic or did not address the interview question seriously.'];
          peningkatan = [
            'The response failed to answer the interviewer question and contained unrealistic or off-topic claims.',
            'Maintain professional focus and answer directly using real work experience.',
          ];
          rekomendasiBina = 'Avoid off-topic remarks or jokes during an evaluation. Answer directly with concrete CAR/STAR examples from your CV.';
          poinKunci = ['Off-topic or non-serious answers immediately fail recruiter screening.'];
        } else {
          kekuatan = ['Tidak ada - Jawaban melenceng (OOT) atau tidak menjawab pertanyaan secara serius.'];
          peningkatan = [
            'Jawaban dinilai tidak menjawab pertanyaan pewawancara atau memuat klaim yang tidak realistis.',
            'Jaga fokus profesional dan jawab langsung menggunakan pengalaman kerja nyata.',
          ];
          rekomendasiBina = 'Hindari jawaban ngawur atau melenceng di meja wawancara. Jawab langsung dengan contoh nyata CAR/STAR sesuai pengalaman Anda.';
          poinKunci = ['Jawaban melenceng atau tidak serius langsung menggugurkan penilaian rekruter.'];
        }
      } else if (isPertanyaanKlarifikasi) {
        // Kandidat mengajukan pertanyaan klarifikasi konteks teknis secara proaktif
        dinamisSkor = 70;
        if (bahasa === 'en') {
          kekuatan = ['Proactive two-way communication: Candidate sought clarification on the technical scope before attempting an answer.'];
          peningkatan = ['Ensure that after receiving clarification, you immediately follow up with a concrete STAR example from your track record.'];
          rekomendasiBina = 'Good initiative asking for clarification. Synthesize the interviewer’s explanation and anchor your answer with personal operational experience.';
          poinKunci = ['Asking smart clarifying questions demonstrates maturity and prevents misaligned assumptions.'];
        } else {
          kekuatan = ['Komunikasi dua arah yang proaktif: Kandidat berinisiatif meminta klarifikasi konteks teknis sebelum memberikan respon.'];
          peningkatan = ['Setelah mendapatkan penjelasan konteks, pastikan segera menyambungkan dengan studi kasus konkret dari rekam jejak kerja Anda.'];
          rekomendasiBina = 'Inisiatif yang baik dalam meminta klarifikasi. Jadikan penjelasan pewawancara sebagai pijakan untuk menceritakan implementasi nyata di perusahaan sebelumnya.';
          poinKunci = ['Mengajukan pertanyaan klarifikasi terarah mencerminkan kematangan profesional dan mencegah asumsi yang keliru.'];
        }
      } else if (isMengelak) {
        // Jawaban mengelak, berputar-putar, atau melantur tidak menjawab pertanyaan
        dinamisSkor = 10;
        if (bahasa === 'en') {
          kekuatan = ['None - Candidate deflected or gave an evasive, non-substantive response.'];
          peningkatan = [
            'Candidate gave an evasive response ("no comment", "not my domain", or circular non-answers). This is a critical red flag in professional interviews.',
            'Failed to demonstrate accountability, problem-solving, or operational ownership.',
          ];
          rekomendasiBina = 'Never deflect or answer with "no comment" to questions regarding your CV. Clearly explain your personal contribution and how you manage cross-functional boundaries.';
          poinKunci = [
            'Evasive responses directly disqualify candidates at executive recruitment tables.',
            'Demonstrate proactive ownership and accountability instead of passing responsibility.',
          ];
        } else {
          kekuatan = ['Tidak ada - Jawaban mengelak atau tidak menjawab inti pertanyaan.'];
          peningkatan = [
            'Kandidat memberikan jawaban mengelak ("no comment", "bukan ranah saya", atau berputar-putar tanpa substansi). Ini merupakan bendera merah serius di meja rekrutmen profesional.',
            'Gagal membuktikan akuntabilitas mandiri, inisiatif pemecahan masalah, dan kepemilikan tanggung jawab peran.',
          ];
          rekomendasiBina = 'Jangan pernah mengelak atau berdalih "bukan ranah saya" untuk aspek pekerjaan yang Anda lamar. Jelaskan kontribusi mandiri Anda dan bagaimana Anda berkolaborasi menyelesaikan kendala tersebut.';
          poinKunci = [
            'Jawaban mengelak atau berputar-putar langsung menggugurkan kandidat pada tahap seleksi.',
            'Tunjukkan sikap akuntabel dan kepemimpinan solusi alih-alih melempar tanggung jawab.',
          ];
        }
      } else if (isAsalAsalan || isSangatSingkat || (isBasaBasi && kataKandidat < 8)) {
        // Jawaban ngawur, basa-basi kosong, atau 1-5 kata (misal "Terima kasih.")
        dinamisSkor = Math.min(25, Math.max(0, kataKandidat * 3));
        if (bahasa === 'en') {
          kekuatan = ['None - No professional substance or substantive answer provided.'];
          peningkatan = [
            'Response is purely conversational filler or extremely brief; lacks any professional substance, context, actions, and results.',
            'Target role competence cannot be evaluated from this answer.',
          ];
          rekomendasiBina = 'Do not respond with mere pleasantries. Directly tackle the interview question using the STAR/CAR method (Context, Action, Result).';
          poinKunci = [
            'Pleasantries without substance result in an immediate failing score in recruitment assessments.',
            'Provide at least 3 detailed sentences explaining your actions and business impact.',
          ];
        } else {
          kekuatan = ['Tidak ada - Jawaban tidak memuat substansi pengalaman kerja.'];
          peningkatan = [
            'Jawaban hanya berupa basa-basi atau terlalu singkat; sama sekali belum menyajikan konteks situasi, tindakan nyata, maupun hasil kerja.',
            'Kapasitas profesional Anda untuk posisi ini belum dapat dinilai dari jawaban seperti ini.',
          ];
          rekomendasiBina = 'Jangan hanya merespon dengan ucapan sopan santun atau satu kata. Masuki inti pertanyaan wawancara dengan format STAR/CAR: jelaskan masalah, langkah kerja Anda, dan hasil yang dicapai.';
          poinKunci = [
            'Ucapan terima kasih atau salam tanpa substansi jawaban dinilai tidak memenuhi kriteria kelulusan.',
            'Sajikan minimal 3 kalimat terstruktur yang menjelaskan alur kerja dan kontribusi Anda.',
          ];
        }
      } else if (isSingkat) {
        // Jawaban singkat (6 - 14 kata)
        dinamisSkor = Math.min(60, Math.max(38, 35 + kataKandidat * 2));
        if (bahasa === 'en') {
          kekuatan = ['Direct and straightforward response without unnecessary tangents.'];
          peningkatan = [
            'Lacks concrete operational details and quantitative evidence.',
            'Does not elaborate on personal initiative or strategic problem solving.',
          ];
          rekomendasiBina = 'Enrich your answer by outlining the specific tools, methodology, and metrics that prove your impact.';
          poinKunci = [
            'Connect your actions to tangible business deliverables.',
            'Elaborate beyond basic statements to demonstrate depth of experience.',
          ];
        } else {
          kekuatan = ['Menjawab langsung pada inti tanpa berbelit-belit.'];
          peningkatan = [
            'Masih minim rincian operasional, metodologi kerja, dan bukti kuantitatif.',
            'Inisiatif pribadi dan proses pemecahan masalah belum terelaborasi dengan kuat.',
          ];
          rekomendasiBina = 'Perkaya jawaban dengan menyebutkan alat/sistem yang digunakan, langkah mitigasi kendala, dan indikator keberhasilan yang dicapai.';
          poinKunci = [
            'Kaitkan tindakan Anda dengan hasil terukur bagi perusahaan.',
            'Hindari asumsi bahwa pewawancara sudah mengetahui detail pekerjaan Anda.',
          ];
        }
      } else {
        // Jawaban cukup panjang (>= 15 kata)
        // Hitung kelengkapan indikator STAR (kata kunci aksi, dampak, angka)
        const hasNumbers = /\d+/.test(teksBersih);
        const hasActionWords = /(memimpin|mengembangkan|mengelola|mengoptimalkan|menganalisis|menyelesaikan|menerapkan|lead|built|managed|optimized|analyzed|solved)/i.test(teksBersih);
        const hasResult = /(persen|%|efisiensi|penghematan|meningkat|menurun|berkurang|berhasil|efficiency|increased|reduced)/i.test(teksBersih);
        const adaSedikitNgaco = /(sambil|ngopi|tidur|main\s*game|santai\s*aja|lucu|iseng|menurut\s*zodiak|pakai\s*feeling|asal\s*tebak)/i.test(lower);

        let bonus = 0;
        if (hasNumbers) bonus += 8;
        if (hasActionWords) bonus += 7;
        if (hasResult) bonus += 8;
        if (adaSedikitNgaco) bonus -= 18;

        // Jawaban yang benar-benar sempurna (panjang, terukur, ada hasil)
        // dapat mencapai 100; tidak ada lagi plafon 94/95.
        dinamisSkor = Math.min(100, Math.max(42, Math.round(58 + Math.min(28, kataKandidat / 2) + bonus)));

        if (bahasa === 'en') {
          kekuatan = [
            'Good articulation with sufficient narrative depth and relevant context.',
            hasNumbers ? 'Includes quantitative data to substantiate accomplishments.' : 'Presents clear progression of responsibility.',
          ];
          peningkatan = [
            'Further quantify long-term ROI or organizational efficiency improvements.',
            modeNorm === 'teks'
              ? 'Keep your written structure clear and concise when explaining important decisions.'
              : modeNorm === 'suara'
              ? 'Keep your vocal articulation clear and your pacing steady when discussing important decisions.'
              : 'Ensure body language remains poised and steady when articulating technical terms.',
          ];
          rekomendasiBina = 'Strengthen the concluding Result: specify percentage efficiency gained, cost savings, or timeline improvements achieved.';
          poinKunci = [
            'Highlight strategic leadership and risk mitigation.',
            modeNorm === 'teks'
              ? 'Keep your writing clear and direct when delivering key milestones.'
              : modeNorm === 'suara'
              ? 'Maintain a confident, steady tone of voice when delivering key milestones.'
              : 'Maintain confident eye contact when delivering key milestones.',
          ];
        } else {
          kekuatan = [
            'Artikulasi pengalaman kerja mengalir dengan konteks situasi yang cukup jelas.',
            hasNumbers ? 'Menyertakan data kuantitatif yang memperkuat kredibilitas pencapaian.' : 'Menjelaskan alur tanggung jawab secara teratur.',
          ];
          peningkatan = [
            'Dapat diperkaya dengan metrik efisiensi jangka panjang atau penghematan sumber daya.',
            modeNorm === 'teks'
              ? 'Pertahankan kejelasan struktur tulisan saat menjelaskan keputusan penting.'
              : modeNorm === 'suara'
              ? 'Pertahankan kejelasan artikulasi dan tempo bicara yang stabil saat mendiskusikan keputusan penting.'
              : 'Pertahankan postur tubuh stabil saat mendiskusikan keputusan penting.',
          ];
          rekomendasiBina = 'Pertegas bagian Result: sebutkan persentase kenaikan efisiensi, nilai penghematan, atau pengakuan dari manajemen atas hasil kerja Anda.';
          poinKunci = [
            'Tunjukkan kepemimpinan strategis dan kehati-hatian mitigasi risiko.',
            modeNorm === 'teks'
              ? 'Jaga kejelasan dan keringkasan tulisan saat menyampaikan kesimpulan.'
              : modeNorm === 'suara'
              ? 'Jaga intonasi yang mantap dan percaya diri saat menyampaikan kesimpulan.'
              : 'Jaga kontak mata tegak dan percaya diri saat menyampaikan kesimpulan.',
          ];
        }
      }

      // Kontak mata per soal dicocokkan menggunakan indeks jawaban asli
      // (terbaru yang memiliki sampel dalam grup deduplikasi), sehingga
      // pengulangan pertanyaan tidak menggeser telemetri ke soal lain.
      let sampelSoal = undefined;
      if (modeNorm === 'video' && kontakMataPerSoal) {
        for (let k = ptj.indeksJawabanList.length - 1; k >= 0; k -= 1) {
          const kandidatSampel = kontakMataPerSoal[ptj.indeksJawabanList[k]];
          if (kandidatSampel && (kandidatSampel.jumlahSampel > 0 || kandidatSampel.keseriusan)) {
            sampelSoal = kandidatSampel;
            break;
          }
        }
        if (!sampelSoal) {
          const indeksTerakhir = ptj.indeksJawabanList[ptj.indeksJawabanList.length - 1];
          sampelSoal = kontakMataPerSoal[indeksTerakhir];
        }
      }
      const dinamisKontakMata = sampelSoal?.kontakMataPersen ?? null;
      const keseriusanSoal = modeNorm === 'video' ? (sampelSoal?.keseriusan ?? null) : null;
      const temuanKeseriusan = bangunTemuanKeseriusan(keseriusanSoal, bahasa);

      return {
        id: `eval_chat_${index + 1}`,
        nomorUrut: index + 1,
        pertanyaan: ptj.pertanyaan,
        skor: dinamisSkor,
        kontakMataPersen: dinamisKontakMata,
        jumlahSampelKontakMata: sampelSoal?.jumlahSampel ?? 0,
        jawabanKandidat: ptj.jawaban,
        keseriusan: keseriusanSoal,
        temuanKeseriusan,
        durasiAudioDetik: modeNorm === 'teks' ? 0 : Math.max(10, Math.round(kataKandidat * 0.45)),
        kekuatanCAR: kekuatan,
        areaPeningkatan: [...peningkatan, ...temuanKeseriusan],
        koreksiPosturMediaPipe: modeNorm === 'video' ? (sampelSoal?.koreksiPosturNyata ?? []) : [],
        rekomendasiJawabanBina: rekomendasiBina,
        poinKunciBina: poinKunci,
        contohJawabanKonkret: buatContohJawabanKonkret(ptj.pertanyaan, bahasa),
      };
    });
  }

  // Zero Dummy Policy: jika belum ada satu pun jawaban kandidat, kembalikan kosong (bukan dummy 87%)
  return [];
}
