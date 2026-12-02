/**
 * Where a player is playing from (owner 2026-12-02: cross-play between Discord and the browser): a speech bubble
 * for Discord (our own drawing, not Discord's logo), a globe for the website, plus a phone when on a phone.
 */
export function PlatformIcon({
  platform,
  phone,
  size = 15,
}: {
  platform?: 'discord' | 'web';
  phone?: boolean;
  size?: number;
}) {
  if (!platform) return null;
  const where = platform === 'discord' ? 'in Discord' : 'in a web browser';
  const label = `Playing ${where}${phone ? ' on a phone' : ''}`;
  return (
    <span className="platform-icon" title={label} aria-label={label} role="img">
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
        {platform === 'discord' ? (
          <>
            <path d="M4 5h16v11H11l-5 4v-4H4z" strokeLinejoin="round" />
            <circle cx="9" cy="10.5" r="1.2" fill="currentColor" stroke="none" />
            <circle cx="15" cy="10.5" r="1.2" fill="currentColor" stroke="none" />
          </>
        ) : (
          <>
            <circle cx="12" cy="12" r="9" />
            <path d="M3 12h18M12 3c3 3.2 3 14.8 0 18M12 3c-3 3.2-3 14.8 0 18" />
          </>
        )}
      </svg>
      {phone && (
        <svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
        >
          <rect x="7" y="2.5" width="10" height="19" rx="2.5" />
          <path d="M11 18h2" />
        </svg>
      )}
    </span>
  );
}
