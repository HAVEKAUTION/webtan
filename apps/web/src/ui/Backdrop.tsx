/** The living island behind the menus, loaded on demand once the board's lettering font is ready. */
import { lazy } from 'react';
import { boardFontsReady } from '../fontsReady';

export const MenuBackdrop = lazy(() =>
  Promise.all([import('../render/MenuBackdrop'), boardFontsReady()]).then(([m]) => m),
);
