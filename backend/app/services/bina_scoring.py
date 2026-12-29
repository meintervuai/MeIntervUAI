# Modul Penilaian 4 Pilar & Dimensi Mode Wawancara Bina (bina_scoring.py)
# Sumber kebenaran rumus skor akhir (0-100) untuk mode teks, suara, dan video,
# termasuk kalibrasi penalti keseriusan & fokus MediaPipe.

import re
from typing import Any, Dict, List, Optional
from app.services.bina_guardrail import (
    deteksi_jawaban_ngasal,
    hitung_eskalasi_ngasal,
    normalisasi_mode_respon,
)


def _penalti_keseriusan_telemetri(telemetri: Dict[str, Any]) -> Dict[str, Any]:
    """
    Penalti keseriusan dari telemetri video sesi (persentase waktu menjawab).
    Tabel ini diselaraskan identik dengan frontend (evaluasiData.ts).
    """
    def persen(kunci: str) -> float:
        nilai = telemetri.get(kunci)
        return float(nilai) if isinstance(nilai, (int, float)) else 0.0

    p_mengejek = persen("persen_mengejek")
    p_marah = persen("persen_marah")
    p_konyol = persen("persen_konyol")
    p_gestur = persen("persen_gestur_tidak_sopan")
    p_tangan_besar = persen("persen_gerakan_tangan_besar")
    p_sentuh = persen("persen_menyentuh_wajah")
    p_sekitar = persen("persen_menatap_sekitar")
    p_pergi = persen("persen_wajah_tidak_terdeteksi")
    nilai_pergi_terlama = telemetri.get("detik_terlama_pergi")
    detik_pergi_terlama = float(nilai_pergi_terlama) if isinstance(nilai_pergi_terlama, (int, float)) else 0.0

    penalti = 0
    temuan: List[str] = []
    if p_mengejek >= 25:
        penalti += min(10, round((p_mengejek - 20) * 0.3))
        temuan.append(f"Bina mencatat ekspresi mengejek atau meremehkan pada sekitar {round(p_mengejek)}% waktu menjawab Anda")
    if p_marah >= 25:
        penalti += min(8, round((p_marah - 20) * 0.25))
        temuan.append(f"Bina mencatat ekspresi marah atau tersinggung pada sekitar {round(p_marah)}% waktu menjawab Anda")
    if p_konyol >= 25:
        penalti += min(8, round((p_konyol - 20) * 0.25))
        temuan.append(f"Bina mencatat ekspresi berlebihan atau bermain-main pada sekitar {round(p_konyol)}% waktu menjawab Anda")
    if p_gestur >= 10:
        penalti += min(12, round(5 + p_gestur * 0.2))
        temuan.append("Bina mencatat gestur tangan yang tidak sopan selama Anda menjawab")
    if p_sekitar >= 55:
        penalti += min(8, round((p_sekitar - 50) * 0.25))
        temuan.append(f"pandangan Anda hanya tertuju ke kamera sebagian kecil waktu menjawab dan selebihnya menatap ke sekitar ruangan pada sekitar {round(p_sekitar)}% waktu menjawab")
    if p_pergi >= 35:
        penalti += min(10, round((p_pergi - 30) * 0.3))
        temuan.append(f"wajah Anda tidak tertangkap kamera pada {round(p_pergi)}% waktu menjawab")
    if detik_pergi_terlama >= 30:
        penalti += 8
        temuan.append(f"Anda meninggalkan kamera selama {round(detik_pergi_terlama)} detik berturut-turut di tengah jawaban")
    elif detik_pergi_terlama >= 15:
        penalti += 5
        temuan.append(f"Anda meninggalkan kamera selama {round(detik_pergi_terlama)} detik berturut-turut di tengah jawaban")
    if p_tangan_besar >= 70:
        penalti += min(6, round((p_tangan_besar - 60) * 0.2))
        temuan.append(f"tangan Anda bergerak besar hampir terus-menerus pada {round(p_tangan_besar)}% waktu menjawab, yang memberi kesan gelisah dan tidak serius")
    if p_sentuh >= 50:
        penalti += min(5, round((p_sentuh - 40) * 0.15))
    return {"penalti": min(25, penalti), "temuan": temuan}


def _skor_dimensi_mode(
    mode_norm: str,
    pesan_kandidat: List[str],
    telemetri: Optional[Dict[str, Any]] = None,
) -> Dict[str, Any]:
    """Menghitung skor dimensi khusus mode interaksi (teks / suara / video)."""
    if mode_norm == "video":
        label = "Bahasa Tubuh dan Kontak Mata"
        if telemetri:
            kandidat_skor = []
            for kunci in ("skor_bahasa_tubuh", "bahasa_tubuh", "skor_telemetri"):
                if isinstance(telemetri.get(kunci), (int, float)):
                    kandidat_skor.append(float(telemetri[kunci]))
                    break
            for kunci in ("kontak_mata_rata_rata", "kontak_mata", "eye_contact"):
                if isinstance(telemetri.get(kunci), (int, float)):
                    kandidat_skor.append(float(telemetri[kunci]))
                    break
            for kunci in ("skor_postur", "postur"):
                if isinstance(telemetri.get(kunci), (int, float)):
                    kandidat_skor.append(float(telemetri[kunci]))
                    break
            if kandidat_skor:
                skor = round(sum(kandidat_skor) / len(kandidat_skor))
                keseriusan = _penalti_keseriusan_telemetri(telemetri)
                skor = min(100, max(0, skor - keseriusan["penalti"]))
                return {
                    "skor": skor,
                    "label": label,
                    "dinilai": True,
                    "penalti_keseriusan": keseriusan["penalti"],
                    "temuan_keseriusan": keseriusan["temuan"],
                }
        return {"skor": None, "label": label, "dinilai": False}

    if not pesan_kandidat:
        label = "Artikulasi dan Kejelasan Vokal" if mode_norm == "suara" else "Komunikasi Tertulis"
        return {"skor": 0, "label": label, "dinilai": False}

    pesan_valid = [
        p for p in pesan_kandidat
        if "(suara kandidat terekam)" not in p.lower()
        and "(suara tidak tertangkap" not in p.lower()
        and "menganalisis audio ucapan" not in p.lower()
    ]
    if not pesan_valid:
        label = "Artikulasi dan Kejelasan Vokal" if mode_norm == "suara" else "Komunikasi Tertulis"
        return {"skor": 0, "label": label, "dinilai": False}

    total_kata = sum(len(p.split()) for p in pesan_valid)
    jumlah_jawaban = max(1, len(pesan_valid))
    rata_kata = total_kata / jumlah_jawaban
    jumlah_ngasal = sum(
        1 for p in pesan_valid
        if deteksi_jawaban_ngasal(p, pertanyaan_terakhir="", target_role="", mode=mode_norm)
    )

    if mode_norm == "suara":
        label = "Artikulasi dan Kejelasan Vokal"
        skor = 72
        teks_gabung = " ".join(pesan_kandidat).lower()
        jumlah_filler = len(re.findall(r"\b(eee+|hmm+|anu|eh|apa ya|gitu sih|kayak gitu)\b", teks_gabung))
        rasio_filler = jumlah_filler / max(1, total_kata)
        if jumlah_filler == 0:
            skor += 8
        if rasio_filler > 0.05:
            skor -= 18
        elif rasio_filler > 0.02:
            skor -= 10
        if rata_kata >= 30:
            skor += 20
        elif rata_kata >= 20:
            skor += 12
        elif rata_kata >= 12:
            skor += 5
        elif rata_kata < 6:
            skor -= 14
    else:
        label = "Komunikasi Tertulis"
        skor = 70
        jawaban_utuh = sum(1 for p in pesan_kandidat if p.strip().endswith((".", "?", "!")))
        if pesan_kandidat and (jawaban_utuh / jumlah_jawaban) >= 0.5:
            skor += 6
        if jumlah_ngasal == 0:
            skor += 8
        if rata_kata >= 30:
            skor += 16
        elif rata_kata >= 20:
            skor += 10
        elif rata_kata >= 12:
            skor += 5
        elif rata_kata < 6:
            skor -= 14

    skor -= min(24, jumlah_ngasal * 8)
    return {"skor": min(100, max(0, skor)), "label": label, "dinilai": True}


def evaluasi_skor_wawancara_4pilar(
    riwayat_chat: List[Dict[str, Any]],
    target_role: str,
    ringkasan_cv: str = "",
    mode: Optional[str] = "teks",
    telemetri: Optional[Dict[str, Any]] = None,
) -> Dict[str, Any]:
    """
    Evaluasi holistik 4 pilar kompetensi + dimensi mode (teks 85/15, suara/video 80/20).
    Rentang penuh 0-100: tanpa jawaban, semua jawaban ngasal, atau peringatan ke-3 -> skor 0.
    """
    mode_norm = normalisasi_mode_respon(mode)
    jumlah_peringatan = hitung_eskalasi_ngasal(riwayat_chat)
    penalti_peringatan = min(15, jumlah_peringatan * 5)

    pesan_kandidat = [
        (m.get("teks") or "").strip()
        for m in (riwayat_chat or [])
        if m.get("pengirim") in ["kandidat", "user"] and (m.get("teks") or "").strip()
    ]
    if not pesan_kandidat:
        dimensi_kosong = _skor_dimensi_mode(mode_norm, [], telemetri)
        return {
            "skor_keseluruhan": 0,
            "skor_dampak_car": 0,
            "skor_keaslian_taktis": 0,
            "skor_validitas_teknis": 0,
            "skor_kepemimpinan_krisis": 0,
            "mode": mode_norm,
            "label_dimensi_mode": dimensi_kosong["label"],
            "skor_dimensi_mode": dimensi_kosong["skor"],
            "dimensi_mode_dinilai": dimensi_kosong["dinilai"],
            "jumlah_peringatan": jumlah_peringatan,
            "kutipan_bina": f"Belum ada jawaban kandidat yang dapat dinilai untuk posisi {target_role}. Silakan ikuti sesi wawancara dan jawab pertanyaan Bina secara lengkap.",
        }

    ada_angka = any(re.search(r"\d+", p) for p in pesan_kandidat)
    ada_aksi = any(re.search(r"(memimpin|mengembangkan|membangun|merancang|mengoptimalkan|menyelesaikan|mengelola|menganalisis)", p, re.IGNORECASE) for p in pesan_kandidat)
    ada_dampak = any(re.search(r"(persen|%|efisiensi|hemat|meningkat|menurun|berkurang|cepat|revenue|profit|throughput|latensi)", p, re.IGNORECASE) for p in pesan_kandidat)
    ada_teknis_lanjut = any(re.search(r"(arsitektur|microservices|kafka|docker|kubernetes|redis|ci/cd|testing|monitoring|keamanan|audit|psak|ifrs)", p, re.IGNORECASE) for p in pesan_kandidat)
    ada_strategi = any(re.search(r"(risiko|mitigasi|delegasi|koordinasi|stakeholder|timeline|strategi|rencana)", p, re.IGNORECASE) for p in pesan_kandidat)
    ada_kepemilikan = any(re.search(r"(saya memutuskan|keputusan saya|tanggung jawab saya|inisiatif saya|saya memimpin)", p, re.IGNORECASE) for p in pesan_kandidat)
    ada_pengelak = any(re.search(r"(no comment|bukan ranah|bukan di lana|itu itu|tinggal ditutup|asal aja|gak tau)", p, re.IGNORECASE) for p in pesan_kandidat)

    jumlah_jawaban = len(pesan_kandidat)
    total_kata = sum(len(p.split()) for p in pesan_kandidat)
    rata_kata = total_kata / max(1, jumlah_jawaban)
    jumlah_ngasal = sum(
        1 for p in pesan_kandidat
        if deteksi_jawaban_ngasal(p, pertanyaan_terakhir="", ringkasan_cv=ringkasan_cv, target_role=target_role, mode=mode_norm)
    )

    skor_car = 60
    if ada_aksi:
        skor_car += 14
    if ada_angka:
        skor_car += 14
    if ada_dampak:
        skor_car += 12
    if ada_pengelak:
        skor_car = max(0, skor_car - 35)

    skor_keaslian = 65
    if rata_kata >= 25:
        skor_keaslian += 15
    elif rata_kata >= 15:
        skor_keaslian += 10
    if ada_kepemilikan:
        skor_keaslian += 10
    if jumlah_ngasal == 0 and not ada_pengelak and jumlah_jawaban >= 2:
        skor_keaslian += 10
    if ada_pengelak:
        skor_keaslian = max(0, skor_keaslian - 35)

    skor_validitas = 62
    if any(re.search(r"(sap|erp|sql|python|cloud|s/4hana|closing|rekonsiliasi|database|api|backend|server)", p, re.IGNORECASE) for p in pesan_kandidat):
        skor_validitas += 13
    if ada_teknis_lanjut:
        skor_validitas += 10
    if ada_angka and ada_aksi:
        skor_validitas += 15
    if ada_pengelak:
        skor_validitas = max(0, skor_validitas - 25)

    skor_kepemimpinan = 66
    if any(re.search(r"(keputusan|solusi|langkah|taktis|prioritas|memimpin)", p, re.IGNORECASE) for p in pesan_kandidat):
        skor_kepemimpinan += 14
    if ada_strategi:
        skor_kepemimpinan += 10
    if ada_kepemilikan and rata_kata >= 30:
        skor_kepemimpinan += 10
    if ada_pengelak:
        skor_kepemimpinan = max(0, skor_kepemimpinan - 30)

    if jumlah_ngasal:
        tekanan_ngasal = min(45, jumlah_ngasal * 15)
        skor_car -= tekanan_ngasal
        skor_keaslian -= tekanan_ngasal
        skor_validitas -= tekanan_ngasal
        skor_kepemimpinan -= tekanan_ngasal

    skor_car = min(100, max(0, skor_car))
    skor_keaslian = min(100, max(0, skor_keaslian))
    skor_validitas = min(100, max(0, skor_validitas))
    skor_kepemimpinan = min(100, max(0, skor_kepemimpinan))
    rata_pilar = (skor_car + skor_keaslian + skor_validitas + skor_kepemimpinan) / 4

    dimensi = _skor_dimensi_mode(mode_norm, pesan_kandidat, telemetri)
    skor_dimensi_final = dimensi["skor"]
    if dimensi["dinilai"] and skor_dimensi_final is not None:
        skor_total = round(0.85 * rata_pilar + 0.15 * skor_dimensi_final) if mode_norm == "teks" else round(0.80 * rata_pilar + 0.20 * skor_dimensi_final)
    else:
        skor_total = round(rata_pilar)
    skor_total = min(100, max(0, skor_total - penalti_peringatan))

    semua_ngasal = jumlah_ngasal >= jumlah_jawaban and jumlah_jawaban > 0
    gagal_total = semua_ngasal or jumlah_peringatan >= 3
    if gagal_total:
        skor_total = 0
        skor_car = 0
        skor_keaslian = 0
        skor_validitas = 0
        skor_kepemimpinan = 0
        if skor_dimensi_final is not None:
            skor_dimensi_final = 0

    if mode_norm == "teks":
        kutipan = f"Evaluasi kompetensi {target_role} pada mode teks dinilai dari substansi dan kejelasan jawaban tertulis Anda, berdasarkan 4 pilar evaluasi Bina di MeIntervUAI."
    elif mode_norm == "suara":
        kutipan = f"Evaluasi kompetensi {target_role} pada mode suara dinilai dari substansi jawaban serta artikulasi dan kejelasan vokal Anda, berdasarkan 4 pilar evaluasi Bina di MeIntervUAI."
    else:
        kutipan = f"Evaluasi kompetensi {target_role} pada mode video dinilai dari substansi jawaban serta bahasa tubuh dan kontak mata Anda di depan kamera, berdasarkan 4 pilar evaluasi Bina di MeIntervUAI."
    if mode_norm == "video" and not dimensi["dinilai"]:
        kutipan += " Skor bahasa tubuh tidak dihitung karena data telemetri kamera tidak tersedia."
    if mode_norm == "video" and dimensi.get("temuan_keseriusan"):
        kutipan += " Soal keseriusan di depan kamera: " + "; ".join(dimensi["temuan_keseriusan"]) + f". Perilaku tersebut mengurangi skor bahasa tubuh Anda sebesar {dimensi.get('penalti_keseriusan', 0)} poin."
    if jumlah_peringatan > 0:
        kutipan += f" Selama sesi ini Anda menerima {jumlah_peringatan} peringatan atas jawaban yang tidak dapat dinilai, dan hal itu telah mengurangi skor keseluruhan Anda."
    if gagal_total:
        kutipan += " Dengan demikian skor keseluruhan Anda adalah nol, karena sesi ini gagal total."

    return {
        "skor_keseluruhan": skor_total,
        "skor_dampak_car": skor_car,
        "skor_keaslian_taktis": skor_keaslian,
        "skor_validitas_teknis": skor_validitas,
        "skor_kepemimpinan_krisis": skor_kepemimpinan,
        "mode": mode_norm,
        "label_dimensi_mode": dimensi["label"],
        "skor_dimensi_mode": skor_dimensi_final,
        "dimensi_mode_dinilai": dimensi["dinilai"],
        "jumlah_peringatan": jumlah_peringatan,
        "kutipan_bina": kutipan,
    }
