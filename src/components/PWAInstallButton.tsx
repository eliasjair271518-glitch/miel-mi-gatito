import { useEffect, useState } from 'react';
import { Download, X } from 'lucide-react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export function PWAInstallButton() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isIOS, setIsIOS] = useState(false);
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  useEffect(() => {
    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      window.matchMedia('(display-mode: fullscreen)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    setIsInstalled(isStandalone);

    const ua = window.navigator.userAgent.toLowerCase();
    setIsIOS(/iphone|ipad|ipod/.test(ua));

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  if (isInstalled) return null;

  if (deferredPrompt) {
    return (
      <button
        type="button"
        onClick={async () => {
          await deferredPrompt.prompt();
          const { outcome } = await deferredPrompt.userChoice;
          if (outcome === 'accepted') {
            setIsInstalled(true);
            setDeferredPrompt(null);
          }
        }}
        className="watercolor-btn h-7 sm:h-9 px-2 sm:px-3 rounded-full inline-flex items-center gap-1 font-display font-semibold text-[9px] sm:text-xs text-[#5a4232] cursor-pointer touch-none whitespace-nowrap"
        aria-label="Instalar Miel en tu celular"
        title="Instalar app"
      >
        <Download className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-[#cf7f5a]" strokeWidth={2.4} />
        <span className="hidden sm:inline">Instalar</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="watercolor-btn w-7 h-7 sm:w-9 sm:h-9 rounded-full inline-flex items-center justify-center text-[#cf7f5a] cursor-pointer touch-none"
          aria-label="Cómo instalar en iPhone o iPad"
          title="Instalar"
        >
          <Download className="w-3.5 h-3.5 sm:w-4 sm:h-4" strokeWidth={2.4} />
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-[70] flex items-center justify-center bg-[#4d3728]/35 backdrop-blur-[3px] p-4">
            <div className="animate-pop-in watercolor-panel max-w-[340px] w-full rounded-[26px] p-5 text-center relative">
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="watercolor-btn absolute top-3 right-3 w-8 h-8 rounded-full flex items-center justify-center text-[#7d5e48] cursor-pointer"
                aria-label="Cerrar guía"
              >
                <X className="w-4 h-4" strokeWidth={2.4} />
              </button>
              <h3 className="font-display font-bold text-base sm:text-lg text-[#5a4232]">
                Instalar en iPhone / iPad
              </h3>
              <p className="mt-2 text-xs sm:text-sm font-semibold text-[#7b5d47] leading-relaxed">
                1. Toca el botón <strong>Compartir</strong> en Safari.<br />
                2. Elige <strong>Agregar a inicio</strong>.
              </p>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-4 px-6 py-2 rounded-full font-display font-semibold text-xs sm:text-sm text-white bg-[#e49274] hover:bg-[#d88161] cursor-pointer"
              >
                Entendido
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
}
