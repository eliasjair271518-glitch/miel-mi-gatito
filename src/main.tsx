import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

createRoot(document.getElementById('root')!).render(<App />);

// In development, remove any old service workers so preview always shows live changes.
// In production, register the lightweight offline service worker (relative paths for PWA/APK).
if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  if (import.meta.env.DEV) {
    navigator.serviceWorker
      .getRegistrations()
      .then((regs) => regs.forEach((r) => r.unregister()))
      .catch(() => undefined);
    if ('caches' in window) {
      caches
        .keys()
        .then((keys) => keys.forEach((k) => caches.delete(k)))
        .catch(() => undefined);
    }
  } else if (window.location.protocol === 'https:' || window.location.hostname === 'localhost') {
    window.addEventListener('load', () => {
      navigator.serviceWorker
        .register('./sw.js', { scope: './' })
        .then((reg) => reg.update().catch(() => undefined))
        .catch(() => {
          // Ignore registration failures in sandboxed previews or non-PWA shells
        });
    });
  }
}
