import { createRoot } from 'react-dom/client';
import '@fontsource-variable/inter';
import '@fontsource/be-vietnam-pro/500.css';
import '@fontsource/be-vietnam-pro/600.css';
import '@fontsource/be-vietnam-pro/700.css';
import '@fontsource/be-vietnam-pro/800.css';
import { LanguageProvider } from './contexts/LanguageContext';
import App from './App.tsx';
import './index.css';
import { HelmetProvider } from 'react-helmet-async';
import { installTilt } from './lib/tilt';

installTilt();

createRoot(document.getElementById('root')!).render(
  <HelmetProvider>
    <LanguageProvider>
      <App />
    </LanguageProvider>
  </HelmetProvider>
);
