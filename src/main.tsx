import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { ErrorBoundary } from './components/ErrorBoundary';
import 'leaflet/dist/leaflet.css';
import './index.css';
import { detect, lang } from './i18n';

document.documentElement.lang = lang;
// The phone's language (or the app's own, in Android's settings) changed while the app was away: open in the new one.
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && detect() !== lang) window.location.reload();
});

const rootElement = document.getElementById('root');
if (rootElement) {
  const root = createRoot(rootElement);
  root.render(
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  );
}


