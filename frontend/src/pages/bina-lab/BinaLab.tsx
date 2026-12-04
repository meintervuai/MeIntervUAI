import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { api } from '../../services/api';
import { useBahasa } from '../../i18n';
import { NotifikasiToast } from '../../components/ui/NotifikasiToast';
import { PesanChat } from '../simulasi/komponen/types';
import { LaporanEvaluasiWawancara } from '../simulasi/komponen/LaporanEvaluasiWawancara';
import { adaptasiRiwayatChatKeEvaluasi, hitungMetrikTelemetri } from '../simulasi/komponen/evaluasi/evaluasiData';
import { BinaLabPersiapan, LogFolderItem, PRESET_CV_DUMMY } from './BinaLabPersiapan';
import { BinaLabRoom, TelemetriBina } from './BinaLabRoom';
import { GoldenExampleItem } from './BinaLabLatihan';

export const BinaLab: React.FC = () => {
  const { t } = useBahasa();
  const navigate = useNavigate();

  const [tabAktif, setTabAktif] = useState<'pengujian' | 'logs' | 'latihan'>('pengujian');
  const [presetCvKey, setPresetCvKey] = useState<string>('finance');
  const [targetRole, setTargetRole] = useState<string>(PRESET_CV_DUMMY.finance.roleDefault);
  const [instruksiTambahan, setInstruksiTambahan] = useState<string>('');
  const [ttsAktif, setTtsAktif] = useState<boolean>(true);

  const [sesiAktif, setSesiAktif] = useState<boolean>(false);
  const [sesiId, setSesiId] = useState<string>('');
  const [daftarPesan, setDaftarPesan] = useState<PesanChat[]>([]);
  const [riwayatTelemetri, setRiwayatTelemetri] = useState<TelemetriBina[]>([]);
  const [telemetriTerakhir, setTelemetriTerakhir] = useState<TelemetriBina | null>(null);
  const [inputCepat, setInputCepat] = useState<string>('');

  const [sedangMemulai, setSedangMemulai] = useState<boolean>(false);
  const [sedangMerespon, setSedangMerespon] = useState<boolean>(false);
  const [sedangMemutarAudio, setSedangMemutarAudio] = useState<boolean>(false);
  const [sedangMerekam, setSedangMerekam] = useState<boolean>(false);
  const [audioMuted, setAudioMuted] = useState<boolean>(false);
  const [liveTranscriptUser, setLiveTranscriptUser] = useState<string>('');
  const [modeInteraksiSuara, setModeInteraksiSuara] = useState<'ptt' | 'handsfree'>('ptt');

  const [tampilkanEvaluasi, setTampilkanEvaluasi] = useState<boolean>(false);
  const [logTerpilih, setLogTerpilih] = useState<any | null>(null);
  const [daftarLog, setDaftarLog] = useState<LogFolderItem[]>([]);
  const [sedangMemuatLog, setSedangMemuatLog] = useState<boolean>(false);
  const [daftarGolden, setDaftarGolden] = useState<GoldenExampleItem[]>([]);
  const [sedangMemuatGolden, setSedangMemuatGolden] = useState<boolean>(false);
  const [notif, setNotif] = useState<{ teks: string; tipe: 'sukses' | 'gagal' | 'info' } | null>(null);

  const audioPlayerRef = useRef<HTMLAudioElement | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const speechRecognitionRef = useRef<any>(null);
  const waktuMulaiRekamRef = useRef<number>(0);
  const liveTranscriptRef = useRef<string>('');
  const ujungChatRef = useRef<HTMLDivElement>(null);

  const muatDaftarLog = async () => {
    try {
      setSedangMemuatLog(true);
      const res = await api.ambilLogBinaLab();
      if (res.status === 'sukses' && Array.isArray(res.logs)) {
        setDaftarLog(res.logs);
      }
    } catch {
      // Abaikan jika backend belum menyala saat initial mount
    } finally {
      setSedangMemuatLog(false);
    }
  };

  const muatDaftarGolden = async () => {
    try {
      setSedangMemuatGolden(true);
      const res = await api.ambilGoldenBina();
      if (res.status === 'sukses' && Array.isArray(res.items)) {
        setDaftarGolden(res.items);
      }
    } catch {
      // Abaikan jika backend belum menyala saat initial mount
    } finally {
      setSedangMemuatGolden(false);
    }
  };

  useEffect(() => {
    muatDaftarLog();
    muatDaftarGolden();
  }, []);

  const tanganiSimpanGolden = async (payload: {
    target_role: string;
    kategori?: string;
    pertanyaan_bina?: string;
    input_kandidat: string;
    respon_salah_bina?: string;
    respon_ideal_bina: string;
  }): Promise<boolean> => {
    try {
      const res = await api.simpanGoldenBina(payload);
      if (res.status === 'sukses' && res.item) {
        setDaftarGolden((prev) => [res.item, ...prev]);
        setNotif({ teks: 'Contoh pelatihan disimpan! Bina langsung menggunakannya di giliran berikutnya.', tipe: 'sukses' });
        return true;
      }
      setNotif({ teks: res.detail || 'Gagal menyimpan contoh pelatihan.', tipe: 'gagal' });
      return false;
    } catch {
      setNotif({ teks: 'Gagal terhubung ke backend untuk menyimpan contoh pelatihan.', tipe: 'gagal' });
      return false;
    }
  };

  const tanganiHapusGolden = async (id: string) => {
    try {
      const res = await api.hapusGoldenBina(id);
      if (res.status === 'sukses') {
        setDaftarGolden((prev) => prev.filter((item) => item.id !== id));
        setNotif({ teks: 'Contoh pelatihan dihapus.', tipe: 'info' });
      }
    } catch {
      setNotif({ teks: 'Gagal menghapus contoh pelatihan.', tipe: 'gagal' });
    }
  };

  const putarAudioBina = (audioUrl?: string) => {
    if (!audioUrl || audioMuted) return;
    try {
      if (audioPlayerRef.current) {
        audioPlayerRef.current.pause();
      }
      const audio = new Audio(audioUrl);
      audioPlayerRef.current = audio;
      setSedangMemutarAudio(true);
      audio.onended = () => setSedangMemutarAudio(false);
      audio.onerror = () => setSedangMemutarAudio(false);
      audio.play().catch(() => setSedangMemutarAudio(false));
    } catch {
      setSedangMemutarAudio(false);
    }
  };

  const tanganiPilihPresetCv = (key: string) => {
    setPresetCvKey(key);
    const preset = PRESET_CV_DUMMY[key];
    if (preset) {
      setTargetRole(preset.roleDefault);
    }
  };

  const tanganiMulaiTesVideo = async () => {
    if (!targetRole.trim()) return;
    setSedangMemulai(true);
    try {
      const cvDummy = PRESET_CV_DUMMY[presetCvKey]?.data || {};
      const res = await api.mulaiBinaLab({
        target_role: targetRole.trim(),
        cv_dummy: cvDummy,
        tts_aktif: ttsAktif,
      });

      if (res.status === 'sukses' && res.pesan_awal) {
        setSesiId(res.sesi_id);
        setDaftarPesan([res.pesan_awal]);
        setTelemetriTerakhir(res.telemetri || null);
        setRiwayatTelemetri(res.telemetri ? [res.telemetri] : []);
        setSesiAktif(true);
        if (ttsAktif && res.pesan_awal.audio_url) {
          setTimeout(() => putarAudioBina(res.pesan_awal.audio_url), 250);
        }
      } else {
        setNotif({ teks: res.detail || 'Gagal memulai sesi Bina Lab.', tipe: 'gagal' });
      }
    } catch (err: any) {
      setNotif({ teks: `Gagal terhubung ke backend: ${err.message || 'Error'}`, tipe: 'gagal' });
    } finally {
      setSedangMemulai(false);
    }
  };

  const tanganiKirimTeksCepat = async (teksOverride?: string) => {
    const jawaban = (teksOverride !== undefined ? teksOverride : inputCepat).trim();
    if (!jawaban || sedangMerespon) return;

    const pesanKandidat: PesanChat = {
      id: `usr_${Date.now()}`,
      pengirim: 'kandidat',
      nama: 'Kandidat (Uji)',
      teks: jawaban,
      waktu: 'Baru saja',
    };
    const riwayatBaru = [...daftarPesan, pesanKandidat];
    setDaftarPesan(riwayatBaru);
    if (teksOverride === undefined) setInputCepat('');
    setSedangMerespon(true);

    try {
      const cvDummy = PRESET_CV_DUMMY[presetCvKey]?.data || {};
      const res = await api.jawabBinaLab({
        sesi_id: sesiId,
        target_role: targetRole,
        jawaban_kandidat: jawaban,
        riwayat_chat: riwayatBaru,
        cv_dummy: cvDummy,
        instruksi_tambahan: instruksiTambahan,
        tts_aktif: ttsAktif,
      });

      if (res.status === 'sukses' && res.pesan_pewawancara) {
        setDaftarPesan([...riwayatBaru, res.pesan_pewawancara]);
        if (res.telemetri) {
          setTelemetriTerakhir(res.telemetri);
          setRiwayatTelemetri((prev) => [...prev, res.telemetri]);
        }
        if (ttsAktif && res.pesan_pewawancara.audio_url) {
          putarAudioBina(res.pesan_pewawancara.audio_url);
        }
      } else {
        setNotif({ teks: res.detail || 'Gagal mendapat respons Bina.', tipe: 'gagal' });
      }
    } catch (err: any) {
      setNotif({ teks: `Gangguan jaringan: ${err.message || 'Error'}`, tipe: 'gagal' });
    } finally {
      setSedangMerespon(false);
    }
  };

  const mulaiMerekamSuara = async () => {
    if (sedangMerespon || sedangMemutarAudio) return;
    try {
      setLiveTranscriptUser('');
      liveTranscriptRef.current = '';
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      audioChunksRef.current = [];
      const mediaRecorder = new MediaRecorder(stream, { mimeType: 'audio/webm' });
      mediaRecorderRef.current = mediaRecorder;

      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) audioChunksRef.current.push(event.data);
      };

      mediaRecorder.onstop = async () => {
        const durasiRekamMs = Date.now() - waktuMulaiRekamRef.current;
        const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
        stream.getTracks().forEach((track) => track.stop());
        if (durasiRekamMs < 900 && !liveTranscriptRef.current.trim()) {
          setNotif({ teks: 'Rekaman terlalu singkat (< 1 detik). Tahan tombol lebih lama saat berbicara.', tipe: 'info' });
          return;
        }
        await prosesAudioKandidat(audioBlob);
      };

      waktuMulaiRekamRef.current = Date.now();
      mediaRecorder.start();
      setSedangMerekam(true);

      const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      if (SpeechRecognition) {
        try {
          const recognizer = new SpeechRecognition();
          recognizer.lang = 'id-ID';
          recognizer.continuous = true;
          recognizer.interimResults = true;
          let akumulasi = '';
          recognizer.onresult = (event: any) => {
            let interim = '';
            for (let i = event.resultIndex; i < event.results.length; ++i) {
              if (event.results[i].isFinal) akumulasi += event.results[i][0].transcript + ' ';
              else interim += event.results[i][0].transcript;
            }
            const total = (akumulasi + interim).trim();
            if (total) {
              liveTranscriptRef.current = total;
              setLiveTranscriptUser(total);
            }
          };
          recognizer.start();
          speechRecognitionRef.current = recognizer;
        } catch {}
      }
    } catch {
      setNotif({ teks: t.simulasiWawancara.mikrofonTidakAktif, tipe: 'gagal' });
    }
  };

  const hentikanMerekamSuara = () => {
    if (speechRecognitionRef.current) {
      try {
        speechRecognitionRef.current.stop();
      } catch {}
      speechRecognitionRef.current = null;
    }
    if (mediaRecorderRef.current && sedangMerekam) {
      mediaRecorderRef.current.stop();
      setSedangMerekam(false);
    }
  };

  const prosesAudioKandidat = async (blob: Blob) => {
    const teksAwal = liveTranscriptUser.trim() || '🎙️ [Menganalisis audio...]';
    const tempId = `usr_${Date.now()}`;
    setDaftarPesan((prev) => [
      ...prev,
      { id: tempId, pengirim: 'kandidat', nama: 'Kandidat (Uji)', teks: teksAwal, waktu: 'Baru saja' },
    ]);
    setSedangMerespon(true);

    try {
      const riwayatSanitasi = daftarPesan.map(({ id, pengirim, nama, peran, teks, waktu }) => ({
        id, pengirim, nama, peran, teks, waktu,
      }));
      const cvDummy = PRESET_CV_DUMMY[presetCvKey]?.data || {};
      const formData = new FormData();
      formData.append('audio_file', blob, 'rekaman_lab.webm');
      formData.append('sesi_id', sesiId);
      formData.append('target_role', targetRole);
      formData.append('live_transcript', teksAwal);
      formData.append('riwayat_chat_json', JSON.stringify(riwayatSanitasi));
      formData.append('cv_dummy_json', JSON.stringify(cvDummy));
      formData.append('instruksi_tambahan', instruksiTambahan);
      formData.append('tts_aktif', String(ttsAktif));

      const res = await api.prosesSuaraBinaLab(formData);
      if (res.status === 'sukses' && res.pesan_pewawancara) {
        const transkrip = res.transkripsi_kandidat?.trim() || teksAwal;
        setDaftarPesan((prev) => [
          ...prev.map((p) => (p.id === tempId ? { ...p, teks: transkrip } : p)),
          res.pesan_pewawancara,
        ]);
        if (res.telemetri) {
          setTelemetriTerakhir(res.telemetri);
          setRiwayatTelemetri((prev) => [...prev, res.telemetri]);
        }
        if (ttsAktif && res.pesan_pewawancara.audio_url) {
          putarAudioBina(res.pesan_pewawancara.audio_url);
        }
      } else {
        setDaftarPesan((prev) => prev.filter((p) => p.id !== tempId));
        setNotif({ teks: res.detail || 'Gagal memproses audio.', tipe: 'gagal' });
      }
    } catch (err: any) {
      setDaftarPesan((prev) => prev.filter((p) => p.id !== tempId));
      setNotif({ teks: `Gangguan audio: ${err.message || 'Error'}`, tipe: 'gagal' });
    } finally {
      setSedangMerespon(false);
      setLiveTranscriptUser('');
    }
  };

  const tanganiAkhiriDanSimpan = async () => {
    if (audioPlayerRef.current) audioPlayerRef.current.pause();
    setSesiAktif(false);

    const daftarSoal = adaptasiRiwayatChatKeEvaluasi(daftarPesan, 'id');
    const metrik = hitungMetrikTelemetri(daftarSoal);

    try {
      const res = await api.simpanLogBinaLab({
        sesi_id: sesiId,
        target_role: targetRole,
        mode_simulasi: 'video',
        instruksi_tambahan: instruksiTambahan,
        skor_keseluruhan: metrik.skorKeseluruhan,
        persentil: metrik.persentilKandidat,
        skor_car: metrik.metodeCar,
        skor_komunikasi: metrik.komunikasi,
        skor_teknis: metrik.penguasaanTeknis,
        skor_bahasa_tubuh: metrik.bahasaTubuh,
        kontak_mata_rata_rata: metrik.kontakMataRataRata,
        catatan_postur: metrik.catatanPosturDominan,
        kutipan_bina: metrik.kutipanEvaluasiBina,
        durasi_formatted: metrik.durasiSesiFormatted,
        riwayat_pertanyaan: daftarSoal,
        riwayat_chat: daftarPesan.map(({ audio_url, ...rest }) => rest),
        telemetri_sesi: riwayatTelemetri,
      });
      if (res.status === 'sukses') {
        setNotif({ teks: `Log disimpan ke folder: ${res.nama_file}`, tipe: 'sukses' });
        muatDaftarLog();
      }
    } catch {
      setNotif({ teks: 'Gagal menyimpan log ke folder lokal.', tipe: 'gagal' });
    }

    setTampilkanEvaluasi(true);
  };

  const tanganiBukaLog = async (namaFile: string) => {
    try {
      const res = await api.detailLogBinaLab(namaFile);
      if (res.status === 'sukses' && res.data) {
        setLogTerpilih(res.data);
      }
    } catch {
      setNotif({ teks: 'Gagal membaca file log.', tipe: 'gagal' });
    }
  };

  const tanganiHapusLog = async (namaFile: string) => {
    try {
      const res = await api.hapusLogBinaLab(namaFile);
      if (res.status === 'sukses') {
        setDaftarLog((prev) => prev.filter((item) => item.nama_file !== namaFile));
        setNotif({ teks: `File ${namaFile} dihapus.`, tipe: 'info' });
      }
    } catch {
      setNotif({ teks: 'Gagal menghapus file log.', tipe: 'gagal' });
    }
  };

  if (logTerpilih) {
    return (
      <LaporanEvaluasiWawancara
        targetRole={logTerpilih.target_role}
        modeSimulasi={logTerpilih.mode_simulasi || 'video'}
        riwayatChat={logTerpilih.riwayat_chat || []}
        skorTelemetri={{
          skorKeseluruhan: logTerpilih.skor_keseluruhan,
          persentilKandidat: logTerpilih.persentil,
          metodeCar: logTerpilih.skor_car,
          komunikasi: logTerpilih.skor_komunikasi,
          penguasaanTeknis: logTerpilih.skor_teknis,
          bahasaTubuh: logTerpilih.skor_bahasa_tubuh,
          kontakMataRataRata: logTerpilih.kontak_mata_rata_rata,
          catatanPosturDominan: logTerpilih.catatan_postur,
          kutipanEvaluasiBina: logTerpilih.kutipan_bina,
          durasiSesiFormatted: logTerpilih.durasi_formatted,
        }}
        onKembaliKeStudio={() => setLogTerpilih(null)}
      />
    );
  }

  if (tampilkanEvaluasi) {
    return (
      <LaporanEvaluasiWawancara
        targetRole={targetRole}
        modeSimulasi="video"
        riwayatChat={daftarPesan}
        onKembaliKeStudio={() => {
          setTampilkanEvaluasi(false);
          setSesiAktif(false);
          setDaftarPesan([]);
          setTelemetriTerakhir(null);
        }}
      />
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-5 space-y-5 font-sans">
      {notif && <NotifikasiToast pesan={notif.teks} tipe={notif.tipe} onTutup={() => setNotif(null)} />}

      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-stone-200">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => navigate('/')}
            className="p-2 rounded-xl border border-stone-300 bg-white hover:bg-stone-50 text-stone-700 min-h-[44px] min-w-[44px] flex items-center justify-center cursor-pointer shrink-0"
            title={t.binaLab.kembaliKeBeranda}
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div className="min-w-0">
            <h1 className="text-base sm:text-xl font-extrabold text-stone-900 tracking-tight truncate">
              {t.binaLab.judulHalaman}
            </h1>
            <p className="text-xs text-stone-500 truncate">{t.binaLab.subjudulHalaman}</p>
          </div>
        </div>

        {sesiAktif && (
          <button
            type="button"
            onClick={tanganiAkhiriDanSimpan}
            className="px-4 py-2 rounded-xl border border-rose-300 bg-white hover:bg-rose-50 text-rose-700 text-xs font-extrabold min-h-[44px] cursor-pointer"
          >
            {t.binaLab.akhiriDanLihatSkor}
          </button>
        )}
      </div>

      {!sesiAktif ? (
        <BinaLabPersiapan
          tabAktif={tabAktif}
          setTabAktif={setTabAktif}
          targetRole={targetRole}
          setTargetRole={setTargetRole}
          presetCvKey={presetCvKey}
          onPilihPresetCv={tanganiPilihPresetCv}
          instruksiTambahan={instruksiTambahan}
          setInstruksiTambahan={setInstruksiTambahan}
          ttsAktif={ttsAktif}
          setTtsAktif={setTtsAktif}
          sedangMemulai={sedangMemulai}
          onMulaiTesVideo={tanganiMulaiTesVideo}
          daftarLog={daftarLog}
          sedangMemuatLog={sedangMemuatLog}
          onMuatUlangLog={muatDaftarLog}
          onBukaLog={tanganiBukaLog}
          onHapusLog={tanganiHapusLog}
          daftarGolden={daftarGolden}
          sedangMemuatGolden={sedangMemuatGolden}
          onSimpanGolden={tanganiSimpanGolden}
          onHapusGolden={tanganiHapusGolden}
        />
      ) : (
        <BinaLabRoom
          targetRole={targetRole}
          daftarPesan={daftarPesan}
          sedangMemutarAudio={sedangMemutarAudio}
          sedangMerekam={sedangMerekam}
          sedangMerespon={sedangMerespon}
          liveTranscriptUser={liveTranscriptUser}
          modeInteraksiSuara={modeInteraksiSuara}
          setModeInteraksiSuara={setModeInteraksiSuara}
          audioMuted={audioMuted}
          onToggleMute={() => {
            if (!audioMuted && audioPlayerRef.current) {
              audioPlayerRef.current.pause();
              setSedangMemutarAudio(false);
            }
            setAudioMuted(!audioMuted);
          }}
          onMulaiMerekam={mulaiMerekamSuara}
          onHentikanMerekam={hentikanMerekamSuara}
          onPutarAudio={putarAudioBina}
          ujungChatRef={ujungChatRef}
          telemetriTerakhir={telemetriTerakhir}
          inputCepat={inputCepat}
          setInputCepat={setInputCepat}
          onKirimTeksCepat={tanganiKirimTeksCepat}
          onSimpanKoreksiTerakhir={(data) =>
            tanganiSimpanGolden({
              target_role: targetRole,
              kategori: 'koreksi_sesi',
              ...data,
            })
          }
        />
      )}
    </div>
  );
};
