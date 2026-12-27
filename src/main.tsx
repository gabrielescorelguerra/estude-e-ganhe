import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@geg-labs/react/styles.css';
import '@geg-labs/fonts/jakarta.css';
import './ui/estilo.css';
import App from './App';

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);

// offline: o app inteiro (dados oficiais, malhas e cenas) fica em cache após a primeira visita
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  import('virtual:pwa-register').then(({ registerSW }) => registerSW({ immediate: true })).catch(() => {});
}
