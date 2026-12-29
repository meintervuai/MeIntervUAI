/**
 * Hook Analisis Postur & Bahasa Tubuh Berbasis MediaPipe Tasks Vision (usePostureAnalysis.ts)
 * 100% Client-Side In-Browser Inference (Zero Server Load)
 * Menghasilkan: Kontak Mata (%), Postur (Tegak/Miring), Bibir (Jelas/Kurang Terbuka), Tangan (Normal/Menyentuh Wajah)
 */

import { useEffect, useRef, useState, useCallback } from 'react';
import {
  FilesetResolver,
  FaceLandmarker,
  PoseLandmarker,
  HandLandmarker,
  DrawingUtils,
} from '@mediapipe/tasks-vision';
import type { ArahPandangan, EkspresiWajah, TelemetriSampel } from '../komponen/evaluasi/evaluasiTypes';

export interface PostureTelemetry {
  kontakMataPersen: number;
  postur: 'tegak' | 'miring' | 'bungkuk';
  bibirSuara: 'jelas' | 'kurang_terbuka' | 'normal';
  tangan: 'normal' | 'menyentuh_wajah' | 'menghalangi_kamera' | 'gestur_tidak_sopan' | 'gestur_berlebihan';
  ekspresi: EkspresiWajah;
  arahPandangan: ArahPandangan; // terhaluskan untuk HUD: berubah hanya bila arah non-kamera bertahan 2 detik
  kameraAktif: boolean;
  sedangMemuatModel: boolean;
}

// Klasifikasi arah pandangan dari posisi hidung relatif terhadap pipi
// dan garis mata, dinormalisasi terhadap ukuran wajah. Posisi netral
// menatap kamera: yaw relatif sekitar 0, pitch relatif sekitar 0,40
// (hidung memang berada di bawah garis mata). Label arah mengikuti
// layar (kanan/kiri layar), bukan sisi tubuh kandidat.
export function klasifikasiArahPandangan(yawRelatif: number, pitchRelatif: number): ArahPandangan {
  if (yawRelatif > 0.1) return 'kanan';
  if (yawRelatif < -0.1) return 'kiri';
  if (pitchRelatif > 0.49) return 'bawah';
  if (pitchRelatif < 0.31) return 'atas';
  return 'kamera';
}

export interface HasilKontakMataIris {
  skor: number;
  arah: ArahPandangan;
  sedangBerkedip: boolean;
}

/**
 * Menghitung skor kontak mata dan arah pandangan akurat menggunakan standar
 * MediaPipe FaceLandmarker 478-landmark:
 * 1. Blink Filter (eyeBlinkLeft/Right > 0.55) agar kedipan tidak menjatuhkan skor.
 * 2. 3D Facial Transformation Matrix (headYawDeg & headPitchDeg) + fallback 2D.
 * 3. Iris Landmarks Ratio (468 kiri & 473 kanan terhadap sudut mata & kelopak).
 */
export function hitungKontakMataIrisDanPose(
  landmarks: { x: number; y: number }[],
  matrixData?: ArrayLike<number> | null,
  bs: Record<string, number> = {}
): HasilKontakMataIris {
  const blinkL = bs.eyeBlinkLeft ?? 0;
  const blinkR = bs.eyeBlinkRight ?? 0;
  if (blinkL > 0.55 && blinkR > 0.55) {
    return { skor: 90, arah: 'kamera', sedangBerkedip: true };
  }

  let headYawDeg = 0;
  let headPitchDeg = 0;
  if (matrixData && matrixData.length >= 11) {
    // 4x4 row-major rotation submatrix: R02=m[2], R12=m[6], R22=m[10]
    const r02 = matrixData[2];
    const r12 = matrixData[6];
    const r22 = matrixData[10];
    headYawDeg = Math.atan2(r02, r22) * (180 / Math.PI);
    headPitchDeg = Math.atan2(-r12, Math.hypot(r02, r22)) * (180 / Math.PI);
  } else {
    const nose = landmarks[1];
    const cheekL = landmarks[234];
    const cheekR = landmarks[454];
    const eyeL = landmarks[33];
    const eyeR = landmarks[263];
    const forehead = landmarks[10];
    const chin = landmarks[152];
    if (nose && cheekL && cheekR && eyeL && eyeR && forehead && chin) {
      const lebar = Math.abs(cheekR.x - cheekL.x) || 1;
      const tinggi = Math.abs(chin.y - forehead.y) || 1;
      headYawDeg = ((nose.x - (cheekL.x + cheekR.x) / 2) / lebar) * 140;
      headPitchDeg = (((nose.y - (eyeL.y + eyeR.y) / 2) / tinggi) - 0.38) * 140;
    }
  }

  // Hitung posisi iris relatif terhadap batas mata kiri (468) & kanan (473)
  let irisXSum = 0;
  let irisXCount = 0;
  let irisYSum = 0;
  let irisYCount = 0;

  const lOuter = landmarks[33];
  const lInner = landmarks[133];
  const lTop = landmarks[159];
  const lBottom = landmarks[145];
  const lIris = landmarks[468];
  if (lOuter && lInner && lIris) {
    const w = lInner.x - lOuter.x;
    if (Math.abs(w) > 0.005) {
      irisXSum += (lIris.x - lOuter.x) / w;
      irisXCount += 1;
    }
  }
  if (lTop && lBottom && lIris) {
    const h = lBottom.y - lTop.y;
    if (Math.abs(h) > 0.003) {
      irisYSum += (lIris.y - lTop.y) / h;
      irisYCount += 1;
    }
  }

  const rInner = landmarks[362];
  const rOuter = landmarks[263];
  const rTop = landmarks[386];
  const rBottom = landmarks[374];
  const rIris = landmarks[473];
  if (rInner && rOuter && rIris) {
    const w = rOuter.x - rInner.x;
    if (Math.abs(w) > 0.005) {
      irisXSum += (lIris ? (rIris.x - rInner.x) / w : (rIris.x - rInner.x) / w);
      irisXCount += 1;
    }
  }
  if (rTop && rBottom && rIris) {
    const h = rBottom.y - rTop.y;
    if (Math.abs(h) > 0.003) {
      irisYSum += (rIris.y - rTop.y) / h;
      irisYCount += 1;
    }
  }

  const irisX = irisXCount > 0 ? irisXSum / irisXCount : 0.50;
  const irisY = irisYCount > 0 ? irisYSum / irisYCount : 0.48;

  // Deadzone alami: gerakan kepala <= 10 deg & lirikan iris kecil tetap dianggap kontak mata baik
  const headPenalty = Math.min(
    65,
    Math.round(
      Math.max(0, Math.abs(headYawDeg) - 10) * 2.2 +
      Math.max(0, Math.abs(headPitchDeg) - 10) * 2.2
    )
  );
  const irisPenalty = Math.min(
    55,
    Math.round(
      Math.max(0, Math.abs(irisX - 0.50) - 0.07) * 260 +
      Math.max(0, Math.abs(irisY - 0.48) - 0.11) * 180
    )
  );
  const skor = Math.max(5, Math.min(98, 98 - headPenalty - irisPenalty));

  let arah: ArahPandangan = 'kamera';
  if (headYawDeg > 16 || irisX > 0.62) arah = 'kanan';
  else if (headYawDeg < -16 || irisX < 0.38) arah = 'kiri';
  else if (headPitchDeg > 15 || irisY > 0.66) arah = 'bawah';
  else if (headPitchDeg < -15 || irisY < 0.30) arah = 'atas';

  return { skor, arah, sedangBerkedip: false };
}

// Klasifikasi ekspresi wajah dari blendshapes FaceLandmarker.
// Senyum dan serius adalah ekspresi wajar saat wawancara. Yang ditandai
// sebagai masalah keseriusan hanyalah: mengejek (hidung mengerut/sneer
// atau seringai asimetris satu sisi), marah (alis turun kuat), dan
// konyol (lidah menjulur, atau rahang terbuka lebar sambil tersenyum
// lebar). Ambang ini kalibrasi awal dari kategori blendshapes standar.
export function klasifikasiEkspresiWajah(bs: Record<string, number>): EkspresiWajah {
  const senyumKiri = bs.mouthSmileLeft ?? 0;
  const senyumKanan = bs.mouthSmileRight ?? 0;
  const senyum = (senyumKiri + senyumKanan) / 2;
  const sneer = Math.max(bs.noseSneerLeft ?? 0, bs.noseSneerRight ?? 0);
  const alisTurun = ((bs.browDownLeft ?? 0) + (bs.browDownRight ?? 0)) / 2;
  const rahangTerbuka = bs.jawOpen ?? 0;
  const lidahKeluar = bs.tongueOut ?? 0;
  if (lidahKeluar > 0.15 || (lidahKeluar > 0.10 && rahangTerbuka > 0.18) || (rahangTerbuka > 0.65 && senyum > 0.45)) return 'konyol';
  if (sneer > 0.35 || (Math.abs(senyumKiri - senyumKanan) > 0.3 && Math.max(senyumKiri, senyumKanan) > 0.4)) return 'mengejek';
  if (alisTurun > 0.5) return 'marah';
  if (senyum > 0.4) return 'senyum';
  if (alisTurun > 0.22) return 'serius';
  return 'netral';
}

export interface PostureAlertEvent {
  tipe: 'postur' | 'tangan' | 'kontak_mata';
  subTipe?: 'menyentuh_wajah' | 'menghalangi_kamera' | 'gestur_tidak_sopan' | 'gestur_berlebihan';
  pesan: string;
}

interface UsePostureAnalysisProps {
  sedangBicara: boolean;
  onTriggerAlert?: (alert: PostureAlertEvent) => void;
  // Dipanggil 1x per detik selama kandidat sedang menjawab, termasuk
  // detik ketika wajah tidak terdeteksi (sampel ketidakhadiran), agar
  // fokus pandangan dan kepergian dari kamera ikut tercatat. Inilah
  // satu-satunya sumber angka telemetri per soal di laporan evaluasi.
  onSampelTelemetri?: (sampel: TelemetriSampel) => void;
}

export const usePostureAnalysis = ({ sedangBicara, onTriggerAlert, onSampelTelemetri }: UsePostureAnalysisProps) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const [telemetri, setTelemetri] = useState<PostureTelemetry>({
    kontakMataPersen: 92,
    postur: 'tegak',
    bibirSuara: 'jelas',
    tangan: 'normal',
    ekspresi: 'netral',
    arahPandangan: 'kamera',
    kameraAktif: false,
    sedangMemuatModel: true,
  });

  const faceLandmarkerRef = useRef<FaceLandmarker | null>(null);
  const poseLandmarkerRef = useRef<PoseLandmarker | null>(null);
  const handLandmarkerRef = useRef<HandLandmarker | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const kameraRequestIdRef = useRef<number>(0);
  const animFrameRef = useRef<number | null>(null);
  const lastProcessTimeRef = useRef<number>(0);
  const [daftarKamera, setDaftarKamera] = useState<MediaDeviceInfo[]>([]);
  const [deviceIdAktif, setDeviceIdAktif] = useState<string>('');

  // EMA & Persistence State Refs
  const smoothedEyeContactRef = useRef<number>(92);
  const sudahInisialisasiMataRef = useRef<boolean>(false);
  const onSampelTelemetriRef = useRef(onSampelTelemetri);
  const terakhirEmitSampelRef = useRef<number>(0);

  // Reset jeda emit saat kandidat baru mulai bicara agar sampel pertama langsung terekam
  useEffect(() => {
    if (sedangBicara) {
      terakhirEmitSampelRef.current = 0;
    }
  }, [sedangBicara]);
  // Jendela 1 detik untuk ekspresi dominan dan gerakan tangan: dihitung
  // per frame, dirangkum saat sampel telemetri dikirim, lalu direset.
  const hitunganEkspresiRef = useRef<Record<EkspresiWajah, number>>({
    senyum: 0, serius: 0, netral: 0, mengejek: 0, marah: 0, konyol: 0,
  });
  const ekspresiTerakhirRef = useRef<EkspresiWajah>('netral');
  const hitunganArahRef = useRef<Record<string, number>>({ kamera: 0, kiri: 0, kanan: 0, atas: 0, bawah: 0 });
  const arahHudRef = useRef<ArahPandangan>('kamera');
  const arahNonKameraBeruntunRef = useRef<{ arah: ArahPandangan; jumlah: number }>({ arah: 'kamera', jumlah: 0 });
  const ekspresiBurukFrameCountRef = useRef<{ ekspresi: EkspresiWajah; jumlah: number }>({ ekspresi: 'netral', jumlah: 0 });
  const ekspresiNormalFrameCountRef = useRef<number>(0);
  const arahLiveNonKameraFrameRef = useRef<{ arah: ArahPandangan; jumlah: number }>({ arah: 'kamera', jumlah: 0 });
  const jejakGerakTanganRef = useRef<number>(0);
  const posisiPergelanganTerakhirRef = useRef<(any | null)[]>([null, null]);
  const terakhirResetJendelaRef = useRef<number>(0);

  // Simpan callback terbaru tanpa me-restart loop inferensi.
  useEffect(() => {
    onSampelTelemetriRef.current = onSampelTelemetri;
  }, [onSampelTelemetri]);
  const touchFaceFrameCountRef = useRef<number>(0);
  const blockCameraFrameCountRef = useRef<number>(0);
  const inappropriateGestureFrameCountRef = useRef<number>(0);
  const excessiveGestureFrameCountRef = useRef<number>(0);
  const slouchFrameCountRef = useRef<number>(0);
  const lastAlertTimeRef = useRef<number>(0);

  // Inisialisasi MediaPipe Vision & Model Bundle dari CDN Resmi Google
  useEffect(() => {
    let dibatalkan = false;

    const inisialisasiMediaPipe = async () => {
      try {
        const vision = await FilesetResolver.forVisionTasks(
          'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@latest/wasm'
        );

        if (dibatalkan) return;

        // Coba inisialisasi model dengan GPU, fallback ke CPU jika GPU tidak didukung
        const initModels = async (delegate: 'GPU' | 'CPU') => {
          return await Promise.all([
            FaceLandmarker.createFromOptions(vision, {
              baseOptions: {
                modelAssetPath:
                  'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task',
                delegate,
              },
              outputFaceBlendshapes: true,
              outputFacialTransformationMatrixes: true,
              runningMode: 'VIDEO',
              numFaces: 1,
            }),
            PoseLandmarker.createFromOptions(vision, {
              baseOptions: {
                modelAssetPath:
                  'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task',
                delegate,
              },
              runningMode: 'VIDEO',
              numPoses: 1,
            }),
            HandLandmarker.createFromOptions(vision, {
              baseOptions: {
                modelAssetPath:
                  'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task',
                delegate,
              },
              runningMode: 'VIDEO',
              numHands: 2,
            }),
          ]);
        };

        let models;
        try {
          models = await initModels('GPU');
        } catch {
          console.warn('MediaPipe GPU delegate tidak didukung, beralih ke CPU');
          models = await initModels('CPU');
        }

        if (dibatalkan) {
          models.forEach((m) => m?.close());
          return;
        }

        faceLandmarkerRef.current = models[0];
        poseLandmarkerRef.current = models[1];
        handLandmarkerRef.current = models[2];

        setTelemetri((prev) => ({ ...prev, sedangMemuatModel: false }));
      } catch (err) {
        console.warn('Peringatan saat inisialisasi MediaPipe Tasks Vision:', err);
        setTelemetri((prev) => ({ ...prev, sedangMemuatModel: false }));
      }
    };

    inisialisasiMediaPipe();

    return () => {
      dibatalkan = true;
      if (faceLandmarkerRef.current) {
        try { faceLandmarkerRef.current.close(); } catch {}
      }
      if (poseLandmarkerRef.current) {
        try { poseLandmarkerRef.current.close(); } catch {}
      }
      if (handLandmarkerRef.current) {
        try { handLandmarkerRef.current.close(); } catch {}
      }
    };
  }, []);

  // Menempelkan stream aktif ke elemen <video> secara idempoten (tanpa menimpa ulang srcObject jika sudah sama)
  const pasangUlangStream = useCallback(() => {
    const video = videoRef.current;
    const stream = streamRef.current;
    if (!video || !stream) return;

    if (video.srcObject !== stream) {
      video.srcObject = stream;
    }

    const cobaPutar = () => {
      video.play().catch((e) => {
        if (e?.name !== 'AbortError') {
          console.warn('Video play tertunda:', e);
        }
      });
    };

    if (video.readyState >= 1) {
      cobaPutar();
    } else {
      video.onloadedmetadata = () => {
        cobaPutar();
      };
      cobaPutar();
    }
  }, []);

  // Hentikan seluruh track stream yang sedang berjalan agar hardware webcam tidak terkunci
  const hentikanStreamAktif = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.onloadedmetadata = null;
      videoRef.current.srcObject = null;
    }
  }, []);

  // Memulai Kamera Webcam Pengguna (aman terhadap React StrictMode & auto-hindari kamera virtual)
  const mulaiKamera = useCallback(async (preferredDeviceId?: string) => {
    const requestId = ++kameraRequestIdRef.current;
    hentikanStreamAktif();

    const ambilStream = async (deviceId?: string): Promise<MediaStream> => {
      const isPortrait =
        typeof window !== 'undefined' && window.innerHeight > window.innerWidth;
      const dimensiIdeal = isPortrait
        ? { width: { ideal: 720 }, height: { ideal: 1280 } }
        : { width: { ideal: 1280 }, height: { ideal: 720 } };
      const videoConstraint: MediaTrackConstraints | boolean = deviceId
        ? { deviceId: { exact: deviceId }, ...dimensiIdeal }
        : { ...dimensiIdeal, facingMode: 'user' };
      try {
        return await navigator.mediaDevices.getUserMedia({ video: videoConstraint, audio: false });
      } catch {
        // Fallback jika driver webcam Windows menolak constraint resolusi/facingMode
        return await navigator.mediaDevices.getUserMedia({
          video: deviceId ? { deviceId: { exact: deviceId } } : true,
          audio: false,
        });
      }
    };

    try {
      let stream = await ambilStream(preferredDeviceId);

      // Jika komponen sudah unmount atau ada request kamera lebih baru, langsung lepaskan stream
      if (kameraRequestIdRef.current !== requestId) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }

      // Deteksi daftar perangkat kamera dan hindari kamera virtual default (OBS/DroidCam/IR) jika ada webcam fisik
      try {
        const devices = await navigator.mediaDevices.enumerateDevices();
        const videoDevices = devices.filter((d) => d.kind === 'videoinput');
        setDaftarKamera(videoDevices);

        const trackAktif = stream.getVideoTracks()[0];
        const labelAktif = (trackAktif?.label || '').toLowerCase();
        const idAktif = trackAktif?.getSettings?.().deviceId || preferredDeviceId || '';
        const polaVirtual = /(obs|virtual|droidcam|iriun|snap\s*camera|manycam|epoccam|ndi|\bir\b|infrared)/i;

        if (!preferredDeviceId && videoDevices.length > 1 && polaVirtual.test(labelAktif)) {
          const kameraFisik = videoDevices.find(
            (d) => d.deviceId && d.deviceId !== idAktif && !polaVirtual.test(d.label || '')
          );
          if (kameraFisik) {
            stream.getTracks().forEach((t) => t.stop());
            stream = await ambilStream(kameraFisik.deviceId);
            if (kameraRequestIdRef.current !== requestId) {
              stream.getTracks().forEach((t) => t.stop());
              return;
            }
          }
        }

        const finalDeviceId = stream.getVideoTracks()[0]?.getSettings?.().deviceId || preferredDeviceId || '';
        setDeviceIdAktif(finalDeviceId);
      } catch {}

      streamRef.current = stream;
      setTelemetri((prev) => ({ ...prev, kameraAktif: true }));
      pasangUlangStream();
    } catch (err) {
      if (kameraRequestIdRef.current !== requestId) return;
      console.warn('Akses kamera tidak diizinkan atau tidak tersedia:', err);
      setTelemetri((prev) => ({ ...prev, kameraAktif: false }));
    }
  }, [hentikanStreamAktif, pasangUlangStream]);

  // Ganti ke perangkat kamera berikutnya (jika laptop memiliki > 1 kamera)
  const gantiKamera = useCallback(() => {
    if (daftarKamera.length <= 1) return;
    const idxSaatIni = daftarKamera.findIndex((d) => d.deviceId === deviceIdAktif);
    const nextDevice = daftarKamera[(idxSaatIni + 1) % daftarKamera.length];
    if (nextDevice?.deviceId) {
      mulaiKamera(nextDevice.deviceId);
    }
  }, [daftarKamera, deviceIdAktif, mulaiKamera]);

  // Hentikan Kamera Webcam Pengguna
  const hentikanKamera = useCallback(() => {
    kameraRequestIdRef.current += 1;
    hentikanStreamAktif();
    setTelemetri((prev) => ({ ...prev, kameraAktif: false }));
  }, [hentikanStreamAktif]);

  // Pastikan stream terpasang ke elemen <video> setiap kali status kameraAktif atau device berubah
  useEffect(() => {
    if (telemetri.kameraAktif && streamRef.current) {
      pasangUlangStream();
    }
  }, [telemetri.kameraAktif, deviceIdAktif, pasangUlangStream]);

  // Loop Inferensi & Render Skeleton Canvas (Throttled ke ~18 FPS / 55ms)
  useEffect(() => {
    if (!telemetri.kameraAktif || telemetri.sedangMemuatModel) return;

    let aktif = true;

    const renderLoop = (timestamp: number) => {
      if (!aktif) return;

      const video = videoRef.current;
      const canvas = canvasRef.current;

      if (video && canvas && video.readyState >= 2) {
        // Throttling 55ms (~18 FPS) untuk performa halus & zero server load
        if (timestamp - lastProcessTimeRef.current >= 55) {
          lastProcessTimeRef.current = timestamp;

          const ctx = canvas.getContext('2d');
          if (ctx) {
            canvas.width = video.videoWidth || 480;
            canvas.height = video.videoHeight || 360;
            ctx.clearRect(0, 0, canvas.width, canvas.height);

            const drawingUtils = new DrawingUtils(ctx);
            let rawEyeScore = 90;
            let currentPostur: 'tegak' | 'miring' | 'bungkuk' = 'tegak';
            let currentBibir: 'jelas' | 'kurang_terbuka' | 'normal' = sedangBicara ? 'jelas' : 'normal';
            let currentTangan: 'normal' | 'menyentuh_wajah' | 'menghalangi_kamera' | 'gestur_tidak_sopan' | 'gestur_berlebihan' = 'normal';

            const videoTime = performance.now();

            // 1. Face Landmarker & Mesh Overlay
            const faceBounds = { minX: 1, maxX: 0, minY: 1, maxY: 0 };
            let faceDetected = false;
            let sedangBerkedip = false;
            let currentFaceLandmarks: any[] = [];
            if (faceLandmarkerRef.current) {
              try {
                const faceResult = faceLandmarkerRef.current.detectForVideo(video, videoTime);
                if (faceResult.faceLandmarks && faceResult.faceLandmarks.length > 0) {
                  faceDetected = true;
                  const landmarks = faceResult.faceLandmarks[0];
                  currentFaceLandmarks = landmarks;

                  // Hitung Bounding Box Wajah dengan Margin Penyangga (Buffer 5%)
                  let fMinX = 1;
                  let fMaxX = 0;
                  let fMinY = 1;
                  let fMaxY = 0;
                  landmarks.forEach((p) => {
                    if (p.x < fMinX) fMinX = p.x;
                    if (p.x > fMaxX) fMaxX = p.x;
                    if (p.y < fMinY) fMinY = p.y;
                    if (p.y > fMaxY) fMaxY = p.y;
                  });

                  // Tambahkan buffer 4-5% ke area deteksi sekitar dagu, pipi, hidung, dan kening
                  const padX = (fMaxX - fMinX) * 0.05;
                  const padY = (fMaxY - fMinY) * 0.05;
                  faceBounds.minX = Math.max(0, fMinX - padX);
                  faceBounds.maxX = Math.min(1, fMaxX + padX);
                  faceBounds.minY = Math.max(0, fMinY - padY);
                  faceBounds.maxY = Math.min(1, fMaxY + padY);

                  // Render Face Mesh Halus (Teal / Cyan)
                  drawingUtils.drawConnectors(
                    landmarks,
                    FaceLandmarker.FACE_LANDMARKS_TESSELATION,
                    { color: '#06b6d420', lineWidth: 0.8 }
                  );
                  drawingUtils.drawConnectors(
                    landmarks,
                    FaceLandmarker.FACE_LANDMARKS_RIGHT_EYE,
                    { color: '#38bdf8', lineWidth: 1.2 }
                  );
                  drawingUtils.drawConnectors(
                    landmarks,
                    FaceLandmarker.FACE_LANDMARKS_LEFT_EYE,
                    { color: '#38bdf8', lineWidth: 1.2 }
                  );
                  if (FaceLandmarker.FACE_LANDMARKS_RIGHT_IRIS) {
                    drawingUtils.drawConnectors(
                      landmarks,
                      FaceLandmarker.FACE_LANDMARKS_RIGHT_IRIS,
                      { color: '#22d3ee', lineWidth: 1.5 }
                    );
                  }
                  if (FaceLandmarker.FACE_LANDMARKS_LEFT_IRIS) {
                    drawingUtils.drawConnectors(
                      landmarks,
                      FaceLandmarker.FACE_LANDMARKS_LEFT_IRIS,
                      { color: '#22d3ee', lineWidth: 1.5 }
                    );
                  }

                  // Ekstrak blendshapes wajah & lirikan/kedipan
                  const blendshapes = (faceResult as any).faceBlendshapes?.[0]?.categories;
                  const petaBlendshape: Record<string, number> = {};
                  let ekspresiFrame: EkspresiWajah = 'netral';
                  if (Array.isArray(blendshapes)) {
                    for (const kategori of blendshapes) {
                      if (kategori?.categoryName) petaBlendshape[kategori.categoryName] = kategori.score ?? 0;
                    }
                    ekspresiFrame = klasifikasiEkspresiWajah(petaBlendshape);
                    hitunganEkspresiRef.current[ekspresiFrame] += 1;
                  }

                  // Hitung Kontak Mata & Arah Pandangan berbasis 3D Facial Transformation Matrix + Iris Landmarks (468/473)
                  const matrixData = (faceResult as any).facialTransformationMatrixes?.[0]?.data ?? null;
                  const hasilMata = hitungKontakMataIrisDanPose(landmarks, matrixData, petaBlendshape);
                  sedangBerkedip = hasilMata.sedangBerkedip;
                  if (!sedangBerkedip) {
                    rawEyeScore = hasilMata.skor;
                  }
                  const arahFrame = hasilMata.arah;
                  hitunganArahRef.current[arahFrame] = (hitunganArahRef.current[arahFrame] ?? 0) + 1;

                  // Pembaruan LIVE Ekspresi Tidak Serius di HUD (berjalan di setiap frame tanpa menunggu PTT)
                  if (ekspresiFrame === 'konyol' || ekspresiFrame === 'mengejek' || ekspresiFrame === 'marah') {
                    ekspresiNormalFrameCountRef.current = 0;
                    if (ekspresiBurukFrameCountRef.current.ekspresi === ekspresiFrame) {
                      ekspresiBurukFrameCountRef.current.jumlah += 1;
                    } else {
                      ekspresiBurukFrameCountRef.current = { ekspresi: ekspresiFrame, jumlah: 1 };
                    }
                    if (ekspresiBurukFrameCountRef.current.jumlah >= 3) {
                      ekspresiTerakhirRef.current = ekspresiFrame;
                    }
                  } else {
                    ekspresiBurukFrameCountRef.current = { ekspresi: 'netral', jumlah: 0 };
                    ekspresiNormalFrameCountRef.current += 1;
                    if (ekspresiNormalFrameCountRef.current >= 4) {
                      ekspresiTerakhirRef.current = ekspresiFrame;
                    }
                  }

                  // Pembaruan LIVE Fokus Pandangan di HUD (berjalan di setiap frame)
                  if (arahFrame === 'kamera') {
                    arahLiveNonKameraFrameRef.current = { arah: 'kamera', jumlah: 0 };
                    if (!sedangBicara) {
                      arahHudRef.current = 'kamera';
                    }
                  } else {
                    if (arahLiveNonKameraFrameRef.current.arah === arahFrame) {
                      arahLiveNonKameraFrameRef.current.jumlah += 1;
                    } else {
                      arahLiveNonKameraFrameRef.current = { arah: arahFrame, jumlah: 1 };
                    }
                    if (arahLiveNonKameraFrameRef.current.jumlah >= 18) {
                      arahHudRef.current = arahFrame;
                    }
                  }

                  // Evaluasi Bukaan Bibir Saat Berbicara
                  if (sedangBicara) {
                    const upperLip = landmarks[13];
                    const lowerLip = landmarks[14];
                    const forehead = landmarks[10];
                    const chin = landmarks[152];
                    if (upperLip && lowerLip && forehead && chin) {
                      const faceHeight = Math.abs(chin.y - forehead.y) || 1;
                      const lipDist = Math.abs(lowerLip.y - upperLip.y) / faceHeight;
                      currentBibir = lipDist < 0.022 ? 'kurang_terbuka' : 'jelas';
                    }
                  }
                }
              } catch {}
            }

            // 2. Pose Landmarker & Skeleton Overlay
            if (poseLandmarkerRef.current) {
              try {
                const poseResult = poseLandmarkerRef.current.detectForVideo(video, videoTime);
                if (poseResult.landmarks && poseResult.landmarks.length > 0) {
                  const pose = poseResult.landmarks[0];

                  // Gambar Sambungan Pose Bahu & Lengan (Emerald & Purple)
                  drawingUtils.drawConnectors(
                    pose,
                    PoseLandmarker.POSE_CONNECTIONS,
                    { color: '#10b98180', lineWidth: 2 }
                  );
                  drawingUtils.drawLandmarks(
                    pose.slice(0, 15),
                    { color: '#a855f7', lineWidth: 1, radius: 2.5 }
                  );

                  // Analisis Sudut Kemiringan Bahu (Left Shoulder 11 vs Right Shoulder 12)
                  const leftShoulder = pose[11];
                  const rightShoulder = pose[12];
                  if (leftShoulder && rightShoulder) {
                    const dy = Math.abs(leftShoulder.y - rightShoulder.y);
                    const dx = Math.abs(leftShoulder.x - rightShoulder.x) || 1;
                    const shoulderAngle = Math.atan2(dy, dx) * (180 / Math.PI);

                    if (shoulderAngle > 8.5) {
                      currentPostur = 'miring';
                      slouchFrameCountRef.current += 1;
                    } else {
                      currentPostur = 'tegak';
                      slouchFrameCountRef.current = Math.max(0, slouchFrameCountRef.current - 1);
                    }
                  }
                }
              } catch {}
            }

            // 3. Hand Landmarker & Deteksi Analisis Gestur Tangan
            if (handLandmarkerRef.current) {
              try {
                const handResult = handLandmarkerRef.current.detectForVideo(video, videoTime);
                if (handResult.landmarks && handResult.landmarks.length > 0) {
                  // Akumulasi jarak tempuh pergelangan tangan pada jendela
                  // 1 detik sekaligus hitung langkah gerak antar-frame untuk deteksi melambai.
                  let maxStepGerakTangan = 0;
                  handResult.landmarks.forEach((handLm: any, idxTangan: number) => {
                    const pergelangan = handLm[0];
                    const sebelumnya = posisiPergelanganTerakhirRef.current[idxTangan];
                    if (pergelangan && sebelumnya) {
                      const stepDist = Math.hypot(pergelangan.x - sebelumnya.x, pergelangan.y - sebelumnya.y);
                      jejakGerakTanganRef.current += stepDist;
                      if (stepDist > maxStepGerakTangan) maxStepGerakTangan = stepDist;
                    }
                    if (pergelangan) posisiPergelanganTerakhirRef.current[idxTangan] = pergelangan;
                  });
                  for (const hand of handResult.landmarks) {
                    drawingUtils.drawConnectors(
                      hand,
                      HandLandmarker.HAND_CONNECTIONS,
                      { color: '#f59e0b', lineWidth: 1.5 }
                    );
                    drawingUtils.drawLandmarks(hand, { color: '#fbbf24', radius: 2 });

                    // Standard GitHub Open-Source MediaPipe Finger State Evaluation:
                    // Landmark index:
                    // Wrist: 0
                    // Thumb: tip=4, mcp=2
                    // Index: tip=8, pip=6, mcp=5
                    // Middle: tip=12, pip=10, mcp=9
                    // Ring: tip=16, pip=14, mcp=13
                    // Pinky: tip=20, pip=18, mcp=17
                    const wrist = hand[0];
                    const distSq = (p1: any, p2: any) => {
                      const dx = p1.x - p2.x;
                      const dy = p1.y - p2.y;
                      return dx * dx + dy * dy;
                    };

                    // Jari terentang jika jarak ujung jari ke wrist > jarak sendi tengah (pip) ke wrist
                    const thumbExtended = distSq(hand[4], hand[17]) > distSq(hand[3], hand[17]) * 1.15;
                    const indexExtended = distSq(hand[8], wrist) > distSq(hand[6], wrist) * 1.15;
                    const middleExtended = distSq(hand[12], wrist) > distSq(hand[10], wrist) * 1.15;
                    const ringExtended = distSq(hand[16], wrist) > distSq(hand[14], wrist) * 1.15;
                    const pinkyExtended = distSq(hand[20], wrist) > distSq(hand[18], wrist) * 1.15;

                    // KASUS A: DETEKSI GESTUR TIDAK SOPAN / TIDAK SERIUS
                    // 1. Jari tengah terentang sendiri
                    // 2. Simbol metal / rock-on (telunjuk & kelingking terentang, jari tengah & manis terlipat)
                    // 3. Simbol shaka / santai (jempol & kelingking terentang)
                    const isMiddleFingerOnly = middleExtended && !indexExtended && !ringExtended && !pinkyExtended;
                    const isMetalSign = indexExtended && pinkyExtended && !middleExtended && !ringExtended;
                    const isShakaSign = thumbExtended && pinkyExtended && !indexExtended && !middleExtended && !ringExtended;

                    if (isMiddleFingerOnly || isMetalSign || isShakaSign) {
                      currentTangan = 'gestur_tidak_sopan';
                      inappropriateGestureFrameCountRef.current = Math.min(20, inappropriateGestureFrameCountRef.current + 2);
                      break;
                    }

                    // KASUS B & C: POSISI TERHADAP WAJAH (Sentuh Pipi / Dagu / Menopang Dagu / Menutupi)
                    if (faceDetected && currentFaceLandmarks.length > 0) {
                      // Cek apakah ada ujung jari (index=8, middle=12, ring=16, pinky=20, thumb=4) atau sendi tangan yang sangat dekat/menempel wajah
                      let minDistanceToFace = 999;
                      for (const hp of hand) {
                        for (let fi = 0; fi < currentFaceLandmarks.length; fi += 4) { // Cek rapat sampel kontur wajah
                          const fp = currentFaceLandmarks[fi];
                          const d = Math.hypot(hp.x - fp.x, hp.y - fp.y);
                          if (d < minDistanceToFace) minDistanceToFace = d;
                        }
                      }

                      // Cek jumlah landmark tangan yang berada di dalam bounding box wajah (+ buffer)
                      const insideFacePoints = hand.filter(
                        (p) =>
                          p.x >= faceBounds.minX &&
                          p.x <= faceBounds.maxX &&
                          p.y >= faceBounds.minY &&
                          p.y <= faceBounds.maxY
                      );

                      // Jika titik tangan berada di dalam batas wajah ATAU sangat dekat (minDistanceToFace < 0.09)
                      if (insideFacePoints.length > 0 || minDistanceToFace < 0.09) {
                        const handSpanX = Math.abs(hand[4].x - hand[20].x);
                        const isBlocking = insideFacePoints.length >= 7 || handSpanX > 0.20;

                        if (isBlocking) {
                          currentTangan = 'menghalangi_kamera';
                          blockCameraFrameCountRef.current = Math.min(20, blockCameraFrameCountRef.current + 2);
                        } else {
                          // Sentuhan langsung pada dagu, pipi, rahang bawah (menopang dagu)
                          currentTangan = 'menyentuh_wajah';
                          touchFaceFrameCountRef.current = Math.min(20, touchFaceFrameCountRef.current + 2);
                        }
                        break;
                      }
                    }

                    // KASUS D: GESTUR TANGAN BERLEBIHAN (Mengangkat tangan di atas garis mata/dahi atau melambai)
                    const eyeL = currentFaceLandmarks[33];
                    const eyeR = currentFaceLandmarks[263];
                    const foreheadLm = currentFaceLandmarks[10];
                    const eyeY = eyeL && eyeR ? (eyeL.y + eyeR.y) / 2 : null;
                    const handDiAtasKepala =
                      (eyeY !== null && hand[9] && hand[9].y < eyeY) ||
                      (foreheadLm && hand[12] && hand[12].y < foreheadLm.y);
                    if (handDiAtasKepala || maxStepGerakTangan > 0.055) {
                      currentTangan = 'gestur_berlebihan';
                      excessiveGestureFrameCountRef.current = Math.min(20, excessiveGestureFrameCountRef.current + 2);
                      break;
                    }
                  }

                  if (currentTangan === 'normal') {
                    touchFaceFrameCountRef.current = Math.max(0, touchFaceFrameCountRef.current - 1);
                    blockCameraFrameCountRef.current = Math.max(0, blockCameraFrameCountRef.current - 1);
                    inappropriateGestureFrameCountRef.current = Math.max(0, inappropriateGestureFrameCountRef.current - 1);
                    excessiveGestureFrameCountRef.current = Math.max(0, excessiveGestureFrameCountRef.current - 1);
                  }
                } else {
                  touchFaceFrameCountRef.current = Math.max(0, touchFaceFrameCountRef.current - 1);
                  blockCameraFrameCountRef.current = Math.max(0, blockCameraFrameCountRef.current - 1);
                  inappropriateGestureFrameCountRef.current = Math.max(0, inappropriateGestureFrameCountRef.current - 1);
                  excessiveGestureFrameCountRef.current = Math.max(0, excessiveGestureFrameCountRef.current - 1);
                }
              } catch {}
            }

            // Ambang batas persistensi per jenis pelanggaran (Respons Cepat: Mulai 2-4 frame)
            if (inappropriateGestureFrameCountRef.current >= 2) {
              currentTangan = 'gestur_tidak_sopan';
            } else if (blockCameraFrameCountRef.current >= 2) {
              currentTangan = 'menghalangi_kamera';
            } else if (touchFaceFrameCountRef.current >= 2) {
              currentTangan = 'menyentuh_wajah';
            } else if (excessiveGestureFrameCountRef.current >= 4) {
              currentTangan = 'gestur_berlebihan';
            }

            // Smoothing Kontak Mata via EMA (Alpha = 0.25) HANYA saat wajah terdeteksi & tidak sedang berkedip
            if (faceDetected) {
              if (!sedangBerkedip) {
                if (!sudahInisialisasiMataRef.current) {
                  smoothedEyeContactRef.current = rawEyeScore;
                  sudahInisialisasiMataRef.current = true;
                } else {
                  smoothedEyeContactRef.current = Math.round(
                    0.75 * smoothedEyeContactRef.current + 0.25 * rawEyeScore
                  );
                }
              }
            } else {
              // Reset ekspresi agar alert ekspresi lama tidak tersangkut saat wajah tidak terlihat.
              ekspresiTerakhirRef.current = 'netral';
              ekspresiBurukFrameCountRef.current = { ekspresi: 'netral', jumlah: 0 };
            }

            // Rekam sampel telemetri nyata untuk laporan per soal: hanya
            // saat wajah benar-benar terdeteksi dan kandidat sedang
            // menjawab, dibatasi 1 sampel per detik agar tidak membanjiri
            // parent. Tanpa wajah terdeteksi tidak ada sampel, dan tanpa
            // sampel laporan menampilkan "tidak diukur", bukan angka.
            const sekarangEmit = Date.now();
            // Jendela basi (kandidat tidak sedang menjawab lebih dari
            // 1,5 detik) direset agar tidak terbawa ke sampel berikutnya.
            if (sekarangEmit - terakhirResetJendelaRef.current > 1500) {
              hitunganEkspresiRef.current = { senyum: 0, serius: 0, netral: 0, mengejek: 0, marah: 0, konyol: 0 };
              hitunganArahRef.current = { kamera: 0, kiri: 0, kanan: 0, atas: 0, bawah: 0 };
              jejakGerakTanganRef.current = 0;
              posisiPergelanganTerakhirRef.current = [null, null];
              terakhirResetJendelaRef.current = sekarangEmit;
            }
            if (
              sedangBicara &&
              sekarangEmit - terakhirEmitSampelRef.current >= 1000
            ) {
              terakhirEmitSampelRef.current = sekarangEmit;
              terakhirResetJendelaRef.current = sekarangEmit;
              // Ekspresi dominan pada detik itu = kelas dengan hitungan
              // frame terbanyak di jendela; tanpa hitungan berarti netral.
              let ekspresiDominan: EkspresiWajah = 'netral';
              let hitunganTerbanyak = 0;
              (Object.keys(hitunganEkspresiRef.current) as EkspresiWajah[]).forEach((kunci) => {
                if (hitunganEkspresiRef.current[kunci] > hitunganTerbanyak) {
                  hitunganTerbanyak = hitunganEkspresiRef.current[kunci];
                  ekspresiDominan = kunci;
                }
              });
              if (faceDetected) ekspresiTerakhirRef.current = ekspresiDominan;
              // Arah pandangan dominan pada detik itu. Wajah yang tidak
              // terdeteksi sama sekali menghasilkan sampel ketidakhadiran
              // ('tidak_terdeteksi'), supaya kepergian kandidat dari
              // depan kamera tercatat, bukan hilang tanpa jejak.
              let arahDominan: ArahPandangan = 'tidak_terdeteksi';
              if (faceDetected) {
                arahDominan = 'kamera';
                let hitunganArahTerbanyak = -1;
                (Object.keys(hitunganArahRef.current) as ArahPandangan[]).forEach((kunci) => {
                  if ((hitunganArahRef.current[kunci] ?? 0) > hitunganArahTerbanyak) {
                    hitunganArahTerbanyak = hitunganArahRef.current[kunci] ?? 0;
                    arahDominan = kunci;
                  }
                });
              }
              // Fokus HUD berubah hanya bila arah non-kamera yang sama
              // bertahan 2 detik berturut-turut, agar lirikan sekilas
              // tidak memicu koreksi; kembali ke kamera mereset seketika.
              if (arahDominan === 'kamera') {
                arahHudRef.current = 'kamera';
                arahNonKameraBeruntunRef.current = { arah: 'kamera', jumlah: 0 };
              } else {
                if (arahNonKameraBeruntunRef.current.arah === arahDominan) {
                  arahNonKameraBeruntunRef.current.jumlah += 1;
                } else {
                  arahNonKameraBeruntunRef.current = { arah: arahDominan, jumlah: 1 };
                }
                if (arahNonKameraBeruntunRef.current.jumlah >= 2) {
                  arahHudRef.current = arahDominan;
                }
              }
              // Ambang jarak tempuh pergelangan 0,9 satuan ternormalisasi
              // per detik: tangan diam/gerak wajar jauh di bawah ini,
              // tangan yang terus melambai/berputar melewatinya.
              const gerakanTanganBesar = jejakGerakTanganRef.current >= 0.9;
              hitunganEkspresiRef.current = { senyum: 0, serius: 0, netral: 0, mengejek: 0, marah: 0, konyol: 0 };
              hitunganArahRef.current = { kamera: 0, kiri: 0, kanan: 0, atas: 0, bawah: 0 };
              jejakGerakTanganRef.current = 0;
              onSampelTelemetriRef.current?.({
                kontakMataPersen: faceDetected ? smoothedEyeContactRef.current : null,
                wajahTerdeteksi: faceDetected,
                arahPandangan: arahDominan,
                postur: currentPostur,
                tangan: currentTangan,
                ekspresi: faceDetected ? ekspresiDominan : 'netral',
                gerakanTanganBesar,
              });
            }

            // Debounce Trigger Alert HUD di Kanan Atas Video (Respons Cepat: >= 3 frame / ~140ms, Cooldown 6 Detik)
            const sekarang = Date.now();
            if (sekarang - lastAlertTimeRef.current > 6000) {
              if (inappropriateGestureFrameCountRef.current >= 3) {
                lastAlertTimeRef.current = sekarang;
                inappropriateGestureFrameCountRef.current = 0;
                onTriggerAlert?.({
                  tipe: 'tangan',
                  subTipe: 'gestur_tidak_sopan',
                  pesan: 'Hindari gestur jari yang tidak pantas atau konfrontatif demi menjaga etika wawancara formal.',
                });
              } else if (blockCameraFrameCountRef.current >= 3) {
                lastAlertTimeRef.current = sekarang;
                blockCameraFrameCountRef.current = 0;
                onTriggerAlert?.({
                  tipe: 'tangan',
                  subTipe: 'menghalangi_kamera',
                  pesan: 'Jangan menghadapkan atau menutupi wajah dengan tangan agar kontak visual dengan pewawancara tetap terjaga.',
                });
              } else if (touchFaceFrameCountRef.current >= 3) {
                lastAlertTimeRef.current = sekarang;
                touchFaceFrameCountRef.current = 0;
                onTriggerAlert?.({
                  tipe: 'tangan',
                  subTipe: 'menyentuh_wajah',
                  pesan: 'Hindari menyentuh wajah terlalu sering saat berbicara agar tetap fokus dan meyakinkan.',
                });
              } else if (slouchFrameCountRef.current >= 15) {
                lastAlertTimeRef.current = sekarang;
                slouchFrameCountRef.current = 0;
                onTriggerAlert?.({
                  tipe: 'postur',
                  pesan: 'Posisikan bahu tegak dan seimbang agar postur tubuh memancarkan rasa percaya diri.',
                });
              }
            }

            setTelemetri((prev) => ({
              ...prev,
              kontakMataPersen: faceDetected ? smoothedEyeContactRef.current : 0,
              postur: currentPostur,
              bibirSuara: currentBibir,
              tangan: currentTangan,
              ekspresi: faceDetected ? ekspresiTerakhirRef.current : 'netral',
              arahPandangan: arahHudRef.current,
            }));
          }
        }
      }

      animFrameRef.current = requestAnimationFrame(renderLoop);
    };

    animFrameRef.current = requestAnimationFrame(renderLoop);

    return () => {
      aktif = false;
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
    };
  }, [telemetri.kameraAktif, telemetri.sedangMemuatModel, sedangBicara, onTriggerAlert]);

  return {
    videoRef,
    canvasRef,
    telemetri,
    daftarKamera,
    mulaiKamera,
    hentikanKamera,
    gantiKamera,
    pasangUlangStream,
  };
};
