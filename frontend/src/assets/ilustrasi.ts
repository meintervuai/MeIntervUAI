// Aset ilustrasi inti berformat inline Data URI (?raw -> 0 HTTP request, tampil instan 0 ms saat reload)
import avatarBinaRaw from './illustrations/bina-male-avatar.svg?raw';
import simulasiTeksRaw from './illustrations/simulasi-teks.svg?raw';
import simulasiSuaraRaw from './illustrations/simulasi-suara.svg?raw';
import simulasiVideoRaw from './illustrations/simulasi-video.svg?raw';
import simulasiCvTerkunciRaw from './illustrations/simulasi-cv-terkunci.svg?raw';
import simulasiHistoriKosongRaw from './illustrations/simulasi-histori-kosong.svg?raw';

const svgKeDataUri = (svg: string) =>
  `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;

export const AVATAR_BINA_SVG = svgKeDataUri(avatarBinaRaw);
export const ILUSTRASI_SIMULASI_TEKS = svgKeDataUri(simulasiTeksRaw);
export const ILUSTRASI_SIMULASI_SUARA = svgKeDataUri(simulasiSuaraRaw);
export const ILUSTRASI_SIMULASI_VIDEO = svgKeDataUri(simulasiVideoRaw);
export const ILUSTRASI_SIMULASI_CV_TERKUNCI = svgKeDataUri(simulasiCvTerkunciRaw);
export const ILUSTRASI_SIMULASI_HISTORI_KOSONG = svgKeDataUri(simulasiHistoriKosongRaw);
