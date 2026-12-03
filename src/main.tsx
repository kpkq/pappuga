import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App';
import { ErrorBanner, ErrorBoundary } from './ui/ErrorReporter';
import { applyFontSize } from './ui/prefs';
import { applyLang } from './core/i18n';
import './index.css';

applyFontSize();
applyLang();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <BrowserRouter basename={import.meta.env.BASE_URL.replace(/\/$/, '')}>
        <App />
      </BrowserRouter>
    </ErrorBoundary>
    <ErrorBanner />
  </StrictMode>,
);
