import { StrictMode, Suspense, lazy } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './index.css';
import './table.css';
import { installErrorReports } from './errorReports';

installErrorReports();

// ?fonts: the font samples page for the owner to choose from (D180); loaded only there
const FontSamples = lazy(() => import('./ui/FontSamples'));
const fonts = new URLSearchParams(location.search).has('fonts');

const root = document.getElementById('root');
if (!root) throw new Error('Missing #root element');
createRoot(root).render(
  <StrictMode>
    {fonts ? (
      <Suspense fallback={null}>
        <FontSamples />
      </Suspense>
    ) : (
      <App />
    )}
  </StrictMode>,
);
