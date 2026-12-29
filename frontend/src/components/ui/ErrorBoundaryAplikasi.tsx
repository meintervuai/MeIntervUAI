// ErrorBoundary global untuk mencegah White Screen of Death (layar putih kosong)
// saat terjadi galat runtime atau ketidakcocokan HMR, dengan tombol pemulihan instan.
import React from 'react';

interface StateErrorBoundary {
  hasError: boolean;
  pesanGalat: string;
}

export class ErrorBoundaryAplikasi extends React.Component<
  { children: React.ReactNode },
  StateErrorBoundary
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, pesanGalat: '' };
  }

  static getDerivedStateFromError(error: Error): StateErrorBoundary {
    return {
      hasError: true,
      pesanGalat: error?.message || 'Terjadi kendala saat merender tampilan.',
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('[ErrorBoundaryAplikasi]', error, info);
  }

  render(): React.ReactNode {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#FAF8F5] text-stone-900 flex items-center justify-center p-6 font-sans">
          <div className="max-w-md w-full bg-white border border-stone-200 rounded-2xl p-6 shadow-sm space-y-4 text-center">
            <h1 className="text-lg font-extrabold text-stone-900">
              Tampilan Perlu Dimuat Ulang
            </h1>
            <p className="text-sm text-stone-600 leading-relaxed">
              Terjadi gangguan sementara saat memperbarui halaman. Muat ulang untuk kembali melanjutkan sesi Anda.
            </p>
            {this.state.pesanGalat && (
              <p className="text-xs font-mono text-rose-700 break-words">
                {this.state.pesanGalat}
              </p>
            )}
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="w-full py-2.5 px-4 rounded-xl bg-[#EA580C] hover:bg-orange-700 text-white text-sm font-bold min-h-[44px] cursor-pointer transition-colors"
            >
              Muat Ulang Halaman
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
