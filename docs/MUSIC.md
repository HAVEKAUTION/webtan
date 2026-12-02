# Music guide and Suno prompts (owner 2026-12-04)

The owner makes the music with Suno; Claude writes the briefs. The game plays one track on the menus and one at the
table, with a per-island playlist ready to fill (apps/web/src/audio/sound.ts `PLAYLISTS`). Tracks loop seamlessly
in the game (two players cross-fade over the last 4 seconds, D189), so a track needs no fade-out of its own.

## The essence (what every track should feel like)

A small, sunlit island at the edge of an old map. Warm wood, parchment and rope; gulls far off; sheep on a green
hill; a windmill turning; little boats coming in to a harbour. You're building something from nothing, trading with
neighbours who are also your rivals: friendly, a bit cheeky, never hostile. It's a game you play for an hour with
friends, so the music must sit *under* the conversation and the thinking: warm, unhurried, curious, with a quiet
sense of hope and a little mischief. Handmade, not epic. Cosy, not sleepy.

**One sound for the whole game:** a small maritime folk band, the "harbour band". Every track starts from it, and
each island type adds one or two instruments of its own over the top, so they all feel like the same world:

- Core: nylon-string or small-bodied acoustic guitar, fiddle, tin whistle or wooden flute, concertina or
  button accordion, upright bass, light hand percussion (frame drum, shaker, brushes), soft glockenspiel accents.
- Keys and modes: major, Mixolydian or Dorian (folk modes: hopeful with a little edge); 72-100 BPM.
- Mix: intimate and dry-ish, like a band in a harbour tavern, not a cathedral. Room for speech on top.

**Always avoid** (put these in Suno's exclude/negative field if your version has one): vocals, choirs, lyrics,
EDM drops, trap or modern drums, distorted guitar, heavy synth pads, huge cinematic hits, long reverb washes, sad
minor-key drama, a big ending or a fade-out. Never name an artist, film or game in a prompt (Suno rejects artist
names, and we never borrow another game's identity).

## How to use these in Suno

- Switch **Instrumental** on. Paste the **Style** text into the style box. If your version has a lyrics box even
  for instrumentals, paste the **Structure** lines there (they guide the shape without words).
- Make 4-6 versions of each, keep the best one, and extend it to the target length if it's short.
- **Keep one melody across the game:** once you have a menu theme you love, use Suno's cover / remix feature (where
  your plan has it) to re-make that same tune in each island's style below. That's how real game soundtracks hang
  together: one theme, many costumes.
- Export MP3 (or WAV, and I'll convert), name it like `plains-harvest-road.mp3`, drop it in the chat or in
  `apps/web/public/audio/`, and I'll wire it to the right island and check the loudness.
- **Licence check (important):** as far as I know, songs made on Suno's free plan belong to Suno and may only be
  used non-commercially, with credit to Suno, while songs made on a paid plan belong to you. Webtan is free, so that
  may be fine today, but if the game ever earns money (donations, a shop) the tracks need to come from a paid plan.
  Check Suno's current terms; the Credits page says the music is made with Suno.

## How a new track goes into the game (Claude does this)

Originals (any quality) go in `apps/web/audio-src/`, outside the build. The game ships two small copies of each,
and picks the one the device plays (owner 2026-12-04: as little data and power as possible):

```
ffmpeg -i audio-src/NAME.mp3 -vn -map_metadata -1 -c:a libopus -b:a 48k -vbr on -application audio public/audio/NAME.webm
ffmpeg -i audio-src/NAME.mp3 -vn -map_metadata -1 -c:a aac -b:a 64k -movflags +faststart public/audio/NAME.m4a
```

A 3.5-minute track is ~1.4 MB (Opus) or ~1.6 MB (AAC), against 4.7 MB for the original MP3. Music loads only after
the first tap, and only the track that is playing.

## The prompts

### 1. Main theme (menu) — "The Harbour Wakes"
Plays on the main menu and the profile: the first thing anyone hears. It should make someone smile and want to play.

**Style:** Instrumental maritime folk, warm and hopeful, 92 BPM, D major. A small harbour band: fingerpicked
nylon guitar opens alone, then fiddle states a simple, singable 8-bar melody, tin whistle answers it, concertina
fills underneath, upright bass and light frame drum join on the second pass. Glockenspiel sparkles on the high
notes. Feels like dawn over a little island harbour, boats setting out, a day of building ahead. Cosy, curious,
gently adventurous, handmade, not epic. Dry, intimate mix with room for talking. No vocals, no choir, no synths, no
big drums, no fade-out; ends on the home chord so it can loop.

**Structure:** [Intro: solo guitar, 4 bars] [Theme A: fiddle melody] [Theme A again: whistle joins, bass and
frame drum enter] [Theme B: concertina leads, a little cheekier] [Theme A: full band, warm] [Outro: guitar alone,
ends on the tonic, no fade]

### 2. At the table, Temperate isle (the default) — "Settlers' Afternoon"
The track heard most. Long thinking turns, trading, chatting: it must never tire the ear.

**Style:** Instrumental gentle folk for a cosy strategy game, 80 BPM, G major, 3 to 4 minutes, calm and
steady. Soft fingerpicked acoustic guitar ostinato, warm upright bass, brushed frame drum barely there, a wooden
flute melody that comes and goes with long rests, fiddle playing low counter-melodies, concertina chords like a
slow breath. Pastoral seaside island in late afternoon: sheep on the hills, a windmill turning, neighbours trading.
Content, patient, quietly optimistic, a hint of playful mischief. Low intensity throughout, no build-ups, no
climax, no sudden changes, lots of space. Dry intimate mix. No vocals, no synths, no big drums, no fade-out.

**Structure:** [Intro: guitar ostinato] [Section A: flute melody, sparse] [Section B: fiddle counter-melody,
concertina] [Section A: variation, even quieter] [Interlude: guitar and bass only] [Section B: variation] [Ending:
guitar ostinato resolves to the tonic, no fade]

### 3. Golden plains — "The Harvest Road"
**Style:** Instrumental pastoral folk, 96 BPM, A Mixolydian, bright and sunny. Harbour band core (nylon guitar,
fiddle, tin whistle, upright bass) plus hammered dulcimer and a lightly strummed mandolin. Golden
wheat fields, a windmill, a harvest cart on a dirt road, warm wind. Easy-going lilt in a gentle 6/8 swing, smiling,
unhurried. Dry, warm mix. No vocals, no synths, no heavy drums, no fade-out, ends on the tonic.

### 4. Iron highlands — "Stone and Mist"
**Style:** Instrumental highland folk, 76 BPM, E Dorian, misty and proud but still warm. Harbour band core
(guitar, fiddle, wooden flute, upright bass) plus a low bagpipe-like drone (soft, not shrill), nyckelharpa or
hurdy-gurdy texture, and deep frame drum heartbeats. Grey mountains, mines, cold streams, a stone cottage with smoke
from the chimney. Steady and determined, a little mysterious, never dark or menacing. Natural room sound. No vocals,
no choir, no synths, no cinematic hits, no fade-out, ends on the tonic.

### 5. Deep jungle — "Under the Green Canopy"
**Style:** Instrumental world-folk, 88 BPM, F major, humid and playful. Harbour band core (nylon guitar, upright
bass, wooden flute) plus wooden marimba, kalimba, soft hand drums and shakers, light rain-stick textures. Dense
green forest, bright birds, a hidden waterfall, explorers trading by the river. Curious, bouncy, gently
mischievous, light on its feet. No tribal clichés, no war drums, no vocals, no synths, no fade-out, ends on the
tonic.

### 6. Sunbaked badlands — "Red Rock Caravan"
**Style:** Instrumental desert folk, 84 BPM, D Phrygian dominant used sparingly so it stays warm, not menacing.
Harbour band core (nylon guitar, fiddle, upright bass) plus oud, frame drum (darbuka-like, soft), and a breathy
ney-like flute. Red clay hills, brick kilns, a caravan at sunset, heat shimmer. Slow walking groove, dusty and
golden, a little roguish. Dry close mix. No vocals, no synths, no big drums, no fade-out, ends on the tonic.

### 7. Lobby and waiting — "Tide's Coming In"
Short loop while friends join a table.

**Style:** Instrumental light maritime folk, 100 BPM, C major, 90 seconds. Plucked guitar and pizzicato upright
bass in a light walking pattern, glockenspiel and tin whistle trading a small question-and-answer phrase,
fingersnaps or a soft shaker. Waiting on the dock for friends to arrive, a bit of anticipation and fun. Loopable,
no intro build, no ending flourish, no vocals, no synths.

### 8. Someone is close to winning — "Last Trades"
Plays (or swaps in) when anyone reaches 8 points. Same world, more urgency.

**Style:** Instrumental maritime folk with tension, 108 BPM, D Dorian. Harbour band (fiddle, concertina, guitar,
upright bass) with a driving frame drum and bodhrán pulse, fiddle playing quick repeated figures, concertina stabs.
The race is on: the last moves of a close game, a friendly rivalry at its peak. Exciting and focused, never scary or
cinematic, no epic orchestra. No vocals, no synths, no fade-out, ends on the tonic.

### 9. Victory — "Raise the Flag" (15-25 seconds, plays once)
**Style:** Short instrumental folk fanfare, 112 BPM, D major, 20 seconds. Full harbour band: fiddle and tin
whistle play a joyful rising version of a simple folk melody, concertina chords, frame drum flourish, a final bright
glockenspiel note. A small-town celebration in the harbour, cheerful and proud, not orchestral. Clear ending on the
tonic. No vocals.

### 10. The game is over (you didn't win) — "Next Season"
**Style:** Short instrumental folk cue, 76 BPM, G major, 20 seconds. Solo nylon guitar and soft wooden flute play a
warm, gently wistful phrase that ends on a hopeful major chord. "Good game, there's always the next one." Not sad,
not dramatic. Clear soft ending. No vocals.

### 11. Optional: Credits — "Gone Fishing" (for Jimbob)
The game is dedicated "For Jimbob, gone fishing." A quiet track for the Credits page, only if the owner wants it.

**Style:** Instrumental acoustic folk, 70 BPM, D major, 2 minutes. Solo fingerpicked guitar with a slow,
singable melody, joined halfway by a soft fiddle and the gentle lap of water. A calm morning on a jetty, a line in
the water, an old friend remembered with a smile. Warm, grateful, peaceful, more smile than tears. Intimate and
close, no vocals, no strings section, no big ending; settles on the tonic.

## Genres worth trying beyond the harbour band

- **Renaissance-market consort** (lute, recorders, crumhorn, tabor): old-world trading town; good for a "Trade
  fair" event or the lobby.
- **Light chamber orchestra with folk colours** (pizzicato strings, clarinet, bassoon, celesta): board-game charm,
  good for the How to play book or the tutorial.
- **Cosy lo-fi acoustic** (soft guitar, kalimba, vinyl hiss, gentle brushes): a "calm mode" alternative for long
  online games, chosen in Settings.
- **Sea shanty instrumentals** (no singing: concertina and fiddle reels): short stingers for big moments, like
  the longest road changing hands.
