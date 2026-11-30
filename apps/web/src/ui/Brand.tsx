/** The Webtan wordmark: the name in the serif face, with its full stop a little hexagon tile (owner 2026-12-01). */

export function Wordmark({ size = 64 }: { size?: number }) {
  return (
    <span className="wordmark" style={{ fontSize: size }} aria-label="Webtan.">
      Webtan
      <svg className="wordmark-dot" viewBox="-10 -10 20 20" aria-hidden>
        <polygon
          points="0,-9 7.8,-4.5 7.8,4.5 0,9 -7.8,4.5 -7.8,-4.5"
          fill="#e0a040"
          stroke="#3a2a1c"
          strokeWidth={1.6}
        />
        <polygon points="0,-5 4.3,-2.5 4.3,2.5 0,5 -4.3,2.5 -4.3,-2.5" fill="#f4d58a" />
      </svg>
    </span>
  );
}

/** Shown while the 3D board loads, so the screen is never blank. */
export function LoadingScreen({ text = 'Building the island…' }: { text?: string }) {
  return (
    <div className="loading-screen">
      <Wordmark size={56} />
      <p>{text}</p>
    </div>
  );
}
