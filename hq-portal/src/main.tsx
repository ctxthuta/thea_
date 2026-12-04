/// <reference types="vite/client" />
import React from 'react';
import ReactDOM from 'react-dom/client';
import App from '@/App';
import '@/styles/tokens.css';

if (import.meta.env.PROD && typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => {
      // Service worker registration fails cleanly in restricted private contexts.
    });
  });
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
