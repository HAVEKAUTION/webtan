/**
 * Text checks for anything one player writes that others will see: names now, profile comments later
 * (docs/RELEASE_PLAN.md). The server is the judge; the client runs the same check only to warn early.
 *
 * Two lists, because a filter that blocks "class" or "Scunthorpe" is as bad as no filter:
 * - ANYWHERE: unambiguous words, caught even inside other text and through look-alike tricks (f.u.c.k, sh1t, fuuuck);
 * - WHOLE: short words that hide inside innocent ones, caught only as a whole word.
 * The lists are deliberately plain: this file exists to keep these words out of the game.
 */

const ANYWHERE = [
  'fuck',
  'shit',
  'cunt',
  'bitch',
  'bastard',
  'dick',
  'cock',
  'pussy',
  'penis',
  'vagina',
  'whore',
  'slut',
  'wank',
  'bollock',
  'asshole',
  'arsehole',
  'nigger',
  'nigga',
  'faggot',
  'retard',
  'tranny',
  'chink',
  'spastic',
  'kike',
  'wetback',
  'coon',
  'paki',
  'dyke',
  'rape',
  'rapist',
  'porn',
  'nazi',
  'hitler',
  'kys',
  'killyourself',
  'pedo',
  'paedo',
  'molest',
  'incest',
  'jizz',
  'dildo',
  'blowjob',
  'handjob',
  'boner',
  'horny',
  'nude',
  'nudes',
];
const WHOLE = [
  'ass',
  'arse',
  'cum',
  'tit',
  'tits',
  'fag',
  'fags',
  'hoe',
  'hoes',
  'sex',
  'anal',
  'spic',
  'jap',
  'twat',
  'prick',
  'piss',
  'crap',
  'damn',
];
/** Innocent words that contain a listed one: set aside before checking (word starts, so plurals count too). */
const INNOCENT = [
  'scunthorpe',
  'cockatoo',
  'cockpit',
  'cockerel',
  'cockle',
  'cocktail',
  'peacock',
  'hancock',
  'hitchcock',
  'woodcock',
  'dickens',
  'dickinson',
  'shiitake',
  'grape',
  'drape',
  'scrape',
  'trapeze',
  'therapist',
  'rapeseed',
  'raccoon',
  'cocoon',
  'tycoon',
  'pakistan',
  'penistone',
  'nazir',
  'bassist',
  'classic',
];

/** Names only: nobody may pass as staff or as the game itself. */
const RESERVED = [
  'admin',
  'administrator',
  'moderator',
  'mod',
  'webtan',
  'official',
  'staff',
  'support',
  'system',
];

const LEET: Record<string, string> = {
  '0': 'o',
  '1': 'i',
  '!': 'i',
  '|': 'i',
  '3': 'e',
  '4': 'a',
  '@': 'a',
  '5': 's',
  $: 's',
  '7': 't',
  '+': 't',
  '8': 'b',
  '9': 'g',
};

/** Lower case, accents off, look-alikes mapped, invisible characters gone. */
function fold(text: string): string {
  return text
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[\u200b-\u200f\u2060\ufeff]/g, '')
    .toLowerCase()
    .replace(/[0-9!|@$+]/g, (c) => LEET[c] ?? c);
}

const collapse = (s: string) => s.replace(/(.)\1+/g, '$1');
const ANY_FORMS = ANYWHERE.map((w) => [w, collapse(w)] as const);

export type TextProblem = 'rude' | 'reserved';

/** null when fine; otherwise why not. `kind` 'name' also refuses names that pass as staff. */
export function checkText(text: string, kind: 'name' | 'comment' = 'comment'): TextProblem | null {
  const all = fold(text);
  const f = all
    .split(/([^a-z]+)/)
    .filter((w) => !INNOCENT.some((ok) => w.startsWith(ok)))
    .join(' ');
  const squashed = f.replace(/[^a-z]/g, '');
  const squashedOnce = collapse(squashed);
  // stretched letters ("fuuuck"): a word without double letters is matched with every run cut to one letter; a
  // word that has a double letter itself, with runs cut to two (cutting it to one would turn it into a short,
  // everyday piece of other words, like "con" in "second" or "bacon", D222)
  const squashedTwice = squashed.replace(/(.)\1{2,}/g, '$1$1');
  for (const [w, c] of ANY_FORMS)
    if (squashed.includes(w) || (c === w ? squashedOnce.includes(c) : squashedTwice.includes(w)))
      return 'rude';
  const words = f.split(/[^a-z]+/).filter(Boolean);
  for (const w of words) if (WHOLE.includes(w) || WHOLE.includes(collapse(w))) return 'rude';
  if (kind === 'name') {
    const plain = all.replace(/[^a-z]/g, '');
    if (RESERVED.includes(plain) || all.split(/[^a-z]+/).some((w) => RESERVED.includes(w))) return 'reserved';
  }
  return null;
}

/** What to tell the writer. Never repeats the word back. */
export function textProblemMessage(p: TextProblem, kind: 'name' | 'comment' = 'name'): string {
  if (p === 'reserved') return 'That name is kept for the game itself. Please pick another.';
  return kind === 'name'
    ? 'Please pick a friendlier name.'
    : "That can't be posted. Please keep it friendly.";
}

/** Names: printable, trimmed, 2-20 characters, and passing checkText. */
/**
 * Characters that draw nothing or change how text around them reads (security check 2026-12-05, D263): every
 * control, format and private-use character (Unicode category C: zero-width spaces, direction overrides and
 * isolates, word joiners, the byte order mark, soft hyphens) and the "filler" letters that look like a blank
 * (Hangul fillers, the blank braille pattern). Without this a name could look empty, or show backwards.
 */
const INVISIBLE = /[\p{C}\u115f\u1160\u3164\uffa0\u2800\u180e]/gu;

/** A name with the invisible characters gone and its spaces tidied. */
export function stripInvisible(raw: string): string {
  return raw.replace(INVISIBLE, '').replace(/\s+/g, ' ').trim();
}

/** The first `max` characters, never cutting an emoji or other two-part character in half. */
export function clipChars(text: string, max: number): string {
  return Array.from(text).slice(0, max).join('');
}

export function cleanDisplayName(raw: string): { name: string } | { error: string } {
  const name = stripInvisible(raw);
  const length = Array.from(name).length;
  if (length < 2) return { error: 'Names need at least 2 characters.' };
  if (length > 20) return { error: 'Names can be at most 20 characters.' };
  const p = checkText(name, 'name');
  return p ? { error: textProblemMessage(p, 'name') } : { name };
}
