import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

// Clean up any leftover dev-mode service workers so preview always loads fresh scripts
if (import.meta.env.DEV && 'serviceWorker' in navigator) {
  navigator.serviceWorker
    .getRegistrations()
    .then((registrations) => {
      for (const registration of registrations) {
        registration.unregister().catch(() => {});
      }
    })
    .catch(() => {});
}

createRoot(document.getElementById('root')!).render(<App />);
