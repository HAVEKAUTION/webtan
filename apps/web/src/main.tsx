import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { ABOUT_PATHS, AboutPage } from './ui/About';
import '@fontsource/fraunces/600.css';
import '@fontsource/fraunces/600-italic.css';
import '@fontsource/fraunces/700.css';
import '@fontsource/fraunces/800.css';
import '@fontsource/nunito/600.css';
import '@fontsource/nunito/700.css';
import '@fontsource/nunito/800.css';
import './index.css';
import './table.css';
import { installErrorReports } from './errorReports';
import { count } from './playCounts';
import { installUiScale } from './uiScale';
// one style for every screen, loaded last so it wins over older per-screen rules (D232)
import './system.css';

installErrorReports();
installUiScale();
// Privacy, Terms, Fair play and Credits at their own addresses (Discord app review, D207)
const page = ABOUT_PATHS[location.pathname.replace(/\/+$/, '')];
if (!page) count('session');

const root = document.getElementById('root');
if (!root) throw new Error('Missing #root element');
createRoot(root).render(<StrictMode>{page ? <AboutPage tab={page} /> : <App />}</StrictMode>);
