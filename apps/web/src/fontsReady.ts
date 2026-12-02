/**
 * The 3D board paints its number discs and harbour signs into textures once, when it loads, so the lettering font
 * (Fraunces, D187) must be ready first. Waits at most 1.5 s; if it isn't ready by then, the textures fall back to
 * Georgia rather than delay the board.
 */
export function boardFontsReady(): Promise<void> {
  if (typeof document === 'undefined' || !document.fonts) return Promise.resolve();
  const load = Promise.all([
    document.fonts.load('700 100px Fraunces'),
    document.fonts.load('italic 600 100px Fraunces'),
  ]).then(
    () => undefined,
    () => undefined,
  );
  return Promise.race([load, new Promise<void>((done) => setTimeout(done, 1500))]);
}
