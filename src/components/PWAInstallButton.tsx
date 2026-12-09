import React, { useState } from 'react';
import { Download, Share, WifiOff, X } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-yellow-400/50 bg-yellow-400/15 px-4 py-2 text-sm font-semibold text-yellow-300 transition hover:bg-yellow-400/25 active:scale-[0.98] whitespace-nowrap shrink-0"
      >
        <Download className="h-4 w-4" />
        <span>{compact ? 'Instalar' : 'Instalar App en Teléfono'}</span>
      </button>
    );
  }

  // Always offer iOS / mobile home screen guide if not yet installed
  return (
    <>
      <button
        type="button"
        onClick={() => setShowGuide(true)}
        className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-slate-600/80 bg-slate-800/80 px-4 py-2 text-sm font-medium text-slate-200 transition hover:border-yellow-400/50 hover:text-yellow-300 active:scale-[0.98] whitespace-nowrap shrink-0"
      >
        <Download className="h-4 w-4" />
        <span>{compact ? 'App' : isIOS ? 'Instalar en iPhone' : 'Instalar en Celular'}</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-guide-title"
        >
          <div className="w-full max-w-sm rounded-2xl border border-slate-700 bg-[#0d1a2d] p-6 text-slate-100 shadow-2xl">
            <div className="flex items-start justify-between gap-4">
              <h3 id="pwa-guide-title" className="font-display text-lg font-bold text-yellow-400">
                Instala Fútbol Águila en tu teléfono
              </h3>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Cerrar guía de instalación"
                className="flex h-10 w-10 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            {isIOS ? (
              <ol className="mt-4 space-y-3 text-sm text-slate-300">
                <li className="flex items-start gap-2.5">
                  <span className="font-mono-tabular font-bold text-yellow-400">1.</span>
                  <span>
                    Toca el botón <strong className="inline-flex items-center gap-1 text-white"><Share className="h-3.5 w-3.5" /> Compartir</strong> en la barra de Safari.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="font-mono-tabular font-bold text-yellow-400">2.</span>
                  <span>
                    Desliza y elige <strong className="text-white">Agregar a inicio</strong>.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="font-mono-tabular font-bold text-yellow-400">3.</span>
                  <span>Ábrela desde tu pantalla de inicio como app completa.</span>
                </li>
              </ol>
            ) : (
              <ol className="mt-4 space-y-3 text-sm text-slate-300">
                <li className="flex items-start gap-2.5">
                  <span className="font-mono-tabular font-bold text-yellow-400">1.</span>
                  <span>Abre el menú del navegador (tres puntos arriba a la derecha en Chrome).</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="font-mono-tabular font-bold text-yellow-400">2.</span>
                  <span>
                    Toca <strong className="text-white">Instalar aplicación</strong> o{' '}
                    <strong className="text-white">Agregar a pantalla principal</strong>.
                  </span>
                </li>
              </ol>
            )}
            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="mt-6 min-h-[44px] w-full rounded-xl bg-yellow-400 font-semibold text-slate-950 transition hover:bg-yellow-300"
            >
              Entendido
            </button>
          </div>
        </div>
      )}
    </>
  );
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div className="fixed bottom-3 left-3 z-50 flex items-center gap-2 rounded-xl border border-amber-500/40 bg-amber-950/95 px-3 py-2 text-xs font-semibold text-amber-200 shadow-lg">
      <WifiOff className="h-3.5 w-3.5 text-amber-400" />
      <span>Sin conexión — Modo CPU y Local disponibles</span>
    </div>
  );
};
