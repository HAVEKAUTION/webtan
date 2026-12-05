/** Which patch notes this device has opened (the marker on Settings > News). Kept apart from patchNotes.ts, which the
 * server's Discord bot also reads (D237). */
import { PATCH_NOTES } from './patchNotes';
import { notifyChanged } from './progress/changes';

const SEEN_KEY = 'webtan.notesSeen';

/** Is there a note newer than the last one this device opened? */
export function unseenNotes(): boolean {
  try {
    return (localStorage.getItem(SEEN_KEY) ?? '') < (PATCH_NOTES[0]?.date ?? '');
  } catch {
    return false;
  }
}

export function markNotesSeen() {
  try {
    localStorage.setItem(SEEN_KEY, PATCH_NOTES[0]?.date ?? '');
    notifyChanged(); // the account remembers it too (D257)
  } catch {
    /* private mode */
  }
}
