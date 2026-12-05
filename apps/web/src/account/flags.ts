/**
 * Small "already seen" states that travel with the account (owner 2026-12-05: "we should be doing this with
 * everything!"; D257): the News marker, the guided first game offer, and tips switched off. Kept in the browser
 * too (they work signed out), merged across devices when signed in, so Discord and a new device don't ask again.
 */
import { PATCH_NOTES } from '../patchNotes';
import { tips } from '../ui/prefs';

export interface Flags {
  /** date of the newest patch note opened */
  notesSeen?: string;
  /** the guided first game was offered (taken or skipped) */
  guideOffered?: boolean;
  /** beginner tips switched off */
  tipsOff?: boolean;
}

const read = (k: string) => {
  try {
    return localStorage.getItem(k);
  } catch {
    return null;
  }
};
const write = (k: string, v: string) => {
  try {
    localStorage.setItem(k, v);
  } catch {
    /* storage blocked */
  }
};

export function loadFlags(): Flags {
  const notesSeen = read('webtan.notesSeen') ?? '';
  return {
    ...(notesSeen ? { notesSeen } : {}),
    ...(read('webtan.firstGameOffered') === '1' ? { guideOffered: true } : {}),
    ...(read('webtan.tips') === '0' ? { tipsOff: true } : {}),
  };
}

/** The account's and this device's together: seen anywhere counts as seen; tips follow the newer copy. */
export function mergeFlags(local: Flags, remote: Flags | undefined, remoteNewer: boolean): Flags {
  if (!remote) return local;
  const notesSeen = [local.notesSeen ?? '', remote.notesSeen ?? ''].sort().pop() || undefined;
  const tipsOff = remoteNewer ? remote.tipsOff : local.tipsOff;
  return {
    ...(notesSeen ? { notesSeen: notesSeen.slice(0, 20) } : {}),
    ...(local.guideOffered || remote.guideOffered ? { guideOffered: true } : {}),
    ...(tipsOff ? { tipsOff: true } : {}),
  };
}

export function applyFlags(f: Flags) {
  if (f.notesSeen && f.notesSeen <= (PATCH_NOTES[0]?.date ?? '')) write('webtan.notesSeen', f.notesSeen);
  if (f.guideOffered) write('webtan.firstGameOffered', '1');
  if (tips.on === !!f.tipsOff) tips.set(!f.tipsOff);
}
