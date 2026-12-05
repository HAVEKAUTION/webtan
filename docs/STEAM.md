# Webtan on Steam: what it takes (plan, 2026-12-05)

Owner: "Now let's build this into a Steam game, that should be able to connect with every other platform! Let's lay
out what this will require, then we will go from there." Nothing is built yet; this is the layout to decide from.

## The short version

- **Cross-play is the easy part.** Every player, wherever they are (browser, Discord, Steam), already talks to the
  same server. A Steam copy is the same game in a desktop window, pointed at the same server; it plays with
  everyone from day one.
- **The work is around it:** a desktop wrapper, Steam sign-in linked to Webtan accounts, Steam features
  (achievements, invites, overlay), controller support for the Steam Deck, and the store page.
- **Three owner decisions come first**, because they can stop the whole thing (section 1).

## 1. Decisions before any code (owner)

| # | Decision | Why it matters |
|---|---|---|
| 1 | **The $100 Steam Direct fee** (per game, not refunded; paid back only after $1,000 of sales, so never for a free game) | Breaks the $0 rule. Everything else here is free |
| 2 | **Take-down risk** | Steam is a shop, and the official digital version of the original board game is sold there. A free look-alike on the same shop is far more likely to draw a complaint than one in a Discord Activity. Steam acts on IP complaints by pulling the page. RELEASE_PLAN section 4 already says: anything on a commercial platform, talk to an IP lawyer first, and reconsider the name (Webtan rhymes with the original) |
| 3 | **Music** | Free-plan Suno songs are non-commercial only, as far as we know, and Steam is a commercial platform even for a free game. Options: the owner's own music made another way, a paid Suno plan for new tracks, CC0 tracks, or our in-code ambience only |

Also needed: a **Steamworks partner account** (free to open): legal name, address, identity check, tax form and
bank details, even for a free game.

**AI disclosure:** Steam asks what AI-made content players see or hear. Since January 2026, tools used only behind
the scenes (like a coding assistant) are exempt. We would disclose the Suno music if it ships. Whether AI-written code
that ships in the game counts is unclear in the coverage, so read Valve's current Content Survey text before
submitting.

## 2. What gets built (Claude), in order

### Phase 1: the desktop game (also useful without Steam, e.g. itch.io)
- **Wrapper: Electron.** The same web build in a Chromium window. Chosen over Tauri because Tauri uses each
  system's own browser (WebKitGTK on Linux and the Steam Deck has weak WebGL), and Steam's own library for Electron
  (steamworks.js) is the well-trodden path.
- Windows build first, then Linux (native, for the Steam Deck). Mac later if ever (signing costs money).
- Desktop settings: windowed / fullscreen, resolution scale, frame cap. Solo against bots works offline.
- `pnpm desktop` (run) and `pnpm desktop-build` (installers); tests run against it like the cloud build.

### Phase 2: accounts and cross-play
- **Sign in with Steam:** the game gets a ticket from Steam; our server checks it with Steam's Web API (free key
  with the app) and signs in or creates the account, like Discord sign-in (D137). One account across browser,
  Discord and Steam: link Steam in Profile > Account (like `/link` for Discord).
- One place at a time (D252) covers Steam too.
- Same server, same tables: Steam players see Quick play, friends, ranked and the cup with everyone else.

### Phase 3: Steam features
- **Invites through Steam friends:** Steam rich presence shows "In a game, 2 of 4 seats"; "Join game" from the
  friends list opens Webtan at that table.
- **Achievements:** our achievements mapped to Steam's (unlocked from the server-counted ones, so they can't be
  faked).
- **Steam overlay** (Shift+Tab) working inside the Electron window.
- **Steam Deck:** full controller play (moving around the board, picking corners and edges, the menus), on-screen
  keyboard for names and codes, text readable at 1280x800. This is the biggest single piece of UI work.
- Steam Cloud is not needed: progress already lives on the account.

### Phase 4: the store
- Store page: capsule images in Steam's sizes, 5+ screenshots, a trailer (planned in launch-kit/promo), short and
  long description (from the App Directory text), tags, age rating questionnaire, AI disclosure.
- Build upload with SteamPipe (`pnpm steam-upload`, free tools); updates go out the same way, alongside the web
  deploy.
- Valve reviews the build and the page (a few days each). The "Coming soon" page must be public at least 2 weeks
  before release; Valve also requires a wait after paying the fee before release (third-party guides say 21-30
  days; check Valve's current page).

## 3. "Every other platform"

| Platform | Today | With Steam | Cost |
|---|---|---|---|
| Browser (PC, phone) | Live | Unchanged, plays with Steam | $0 |
| Discord Activity | Live (verification pending) | Unchanged, plays with Steam | $0 |
| Phone "add to home screen" | Works | Unchanged | $0 |
| Steam (Windows, Linux, Steam Deck) | - | New | $100 once |
| itch.io (desktop download) | - | The same desktop build, free to list | $0 |
| Apple App Store / Google Play | - | Not planned | $99 a year / $25 once, plus their reviews |

## 4. Rough size

About 6-10 working sessions with Claude for phases 1-3 (the Steam Deck controller work is about half of it), plus
the owner's account setup and the store review wait. Phase 1 alone (a desktop download for itch.io) is about 1-2
sessions and costs nothing, a safe first step whatever is decided about Steam.

## Sources (read 2026-12-05)

- Steam Direct fee and the 2-week Coming soon page: https://partner.steamgames.com/steamdirect and
  https://partner.steamgames.com/doc/gettingstarted/appfee
- AI disclosure update, January 2026: https://www.pcgamer.com/software/ai/steam-updates-ai-disclosure-form-to-specify-that-its-focused-on-ai-generated-content-that-is-consumed-by-players-not-efficiency-tools-used-behind-the-scenes/
  and https://www.videogameschronicle.com/news/valve-has-significantly-rewritten-steams-rules-for-how-developers-much-disclose-ai-use
