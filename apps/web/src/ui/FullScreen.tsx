/**
 * Full screen (owner 2026-12-02: "not a fan you cannot properly full screen the game within Discord"). On the web
 * the game fills the screen itself. Inside Discord only Discord may do that: when it refuses, say which of
 * Discord's buttons does it instead.
 */
import { useEffect, useState } from 'react';
import { isDiscord } from '../discord/discord';

export function FullScreenButton() {
  const [on, setOn] = useState(() => !!document.fullscreenElement);
  const [note, setNote] = useState<string | null>(null);
  useEffect(() => {
    const sync = () => setOn(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', sync);
    return () => document.removeEventListener('fullscreenchange', sync);
  }, []);
  const discordHelp =
    "Discord keeps this for itself: use Discord's full-screen button (the arrows in the bottom-right corner of the call), or pop the game out into its own window.";
  return (
    <>
      <button
        onClick={() => {
          setNote(null);
          if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
          else if (!document.fullscreenEnabled)
            setNote(isDiscord() ? discordHelp : 'This browser does not allow full screen here.');
          else
            void document.documentElement
              .requestFullscreen()
              .catch(() => setNote(isDiscord() ? discordHelp : 'The browser said no to full screen.'));
        }}
      >
        {on ? 'Leave full screen' : 'Full screen'}
      </button>
      {note && <small>{note}</small>}
    </>
  );
}
