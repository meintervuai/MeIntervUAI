// Komponen GambarSkeleton Reusable (src/components/ui/GambarSkeleton.tsx)
// Menampilkan kerangka Skeleton Shimmer selama gambar belum selesai dimuat (FE-02, FE-07, UX-17).
// Mencegah kedipan (CLS = 0) dan langsung tampil tanpa jeda bila gambar sudah ada di cache browser.

import React, { useState, useRef, useLayoutEffect } from 'react';

export interface PropertiGambarSkeleton
  extends React.ImgHTMLAttributes<HTMLImageElement> {
  wrapperClassName?: string;
  skeletonClassName?: string;
  fallback?: React.ReactNode;
}

const cacheGambarSiap = new Set<string>();
const BATAS_CACHE_GAMBAR = 300;

function simpanCacheGambar(url?: string) {
  if (!url || url.startsWith('data:')) return;
  if (cacheGambarSiap.size >= BATAS_CACHE_GAMBAR && !cacheGambarSiap.has(url)) {
    cacheGambarSiap.clear();
  }
  cacheGambarSiap.add(url);
}

function apakahInstanSiap(url?: string): boolean {
  if (!url) return false;
  return url.startsWith('data:') || cacheGambarSiap.has(url);
}

export const GambarSkeleton: React.FC<PropertiGambarSkeleton> = ({
  src,
  alt = '',
  className = '',
  wrapperClassName = 'w-full h-full',
  skeletonClassName = 'rounded-inherit',
  fallback,
  onLoad,
  onError,
  decoding = 'async',
  ...sisaProps
}) => {
  const imgRef = useRef<HTMLImageElement | null>(null);
  const instanAwal = apakahInstanSiap(src);
  const [status, setStatus] = useState<'memuat' | 'siap' | 'gagal'>(
    !src ? 'gagal' : instanAwal ? 'siap' : 'memuat'
  );

  // Satu useLayoutEffect tunggal: mencegah bug cache browser ditimpa ulang jadi 'memuat'
  useLayoutEffect(() => {
    if (!src) {
      setStatus('gagal');
      return;
    }
    if (apakahInstanSiap(src)) {
      setStatus('siap');
      return;
    }
    const el = imgRef.current;
    if (el && el.complete && el.naturalWidth > 0) {
      simpanCacheGambar(src);
      setStatus('siap');
    } else {
      setStatus('memuat');
    }
  }, [src]);

  const tanganiLoad = (e: React.SyntheticEvent<HTMLImageElement, Event>) => {
    simpanCacheGambar(src);
    setStatus('siap');
    if (onLoad) onLoad(e);
  };

  const tanganiError = (e: React.SyntheticEvent<HTMLImageElement, Event>) => {
    setStatus('gagal');
    if (onError) onError(e);
  };

  if (status === 'gagal' && fallback) {
    return <>{fallback}</>;
  }

  return (
    <div className={`relative overflow-hidden ${wrapperClassName}`}>
      {status === 'memuat' && (
        <div
          aria-hidden="true"
          className={`absolute inset-0 skeleton-shimmer print:hidden ${skeletonClassName}`}
        />
      )}
      {src && (
        <img
          ref={imgRef}
          src={src}
          alt={alt}
          decoding={decoding}
          onLoad={tanganiLoad}
          onError={tanganiError}
          className={`${className} ${
            instanAwal
              ? 'opacity-100'
              : `transition-opacity duration-150 ${status === 'siap' ? 'opacity-100' : 'opacity-0'}`
          }`}
          {...sisaProps}
        />
      )}
    </div>
  );
};
