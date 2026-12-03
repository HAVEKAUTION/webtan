# UX and interaction design

## Screens
*(Current screens, 2026-12-05: Main menu (Solo, Multiplayer, Settings, How to play; panels open beside the buttons,
as full sheets with Back on phones), New game (a table setup over a preview of your island, a card per seat), the
online lobby in the same style, the game, the win screen, Profile (Showcase, Emotes, Voyage, Achievements,
Statistics, Matches, Friends, Account) and the About pages (also at /privacy, /terms, /fair-play, /credits). The
list below is the original plan.)*

1. **Main menu:** New game, Continue (if a save exists), Replay a log, Settings.
2. **New game:** players (3–4), each seat Human or Bot (Easy=heuristic), colours, map (Classic / Random / Load JSON),
   seed (auto, editable), beginner mode toggle, hidden-hands toggle.
3. **Game:** 3D board centre, HUD around it.
4. **Game over:** winner, final scores with VP breakdown, stats (dice histogram, resources gained), "Copy log",
   "Rematch same map", "New game".

## HUD layout (desktop)
```
┌──────────────────────────────────────────────────────────────┐
│ [P1 panel] [P2 panel] [P3 panel] [P4 panel]        [⚙] [≡]  │  ← top: players (VP, cards, dev, knights, awards)
│                                                              │
│                         3D BOARD                   [Event    │
│                                                     log]     │
│                                                              │
│ [Hand: resources]   [Dev cards]   [Build bar]  [🎲 Roll/End] │  ← bottom
└──────────────────────────────────────────────────────────────┘
```
The active player's panel is raised and outlined in their colour. The bank's remaining counts show on hover.

## Turn flow, click by click
- **Roll:** big button (also `Space`). After rolling it becomes **End turn**.
- **Build:** click a build-bar button (or hotkeys `R` road, `S` settlement, `C` city, `D` dev card) → placement mode
  → legal spots highlight → click one. `Esc` cancels. Unaffordable buttons are dimmed with the missing cards shown on
  hover ("Need 1 Brick").
- **Quick build (optional setting):** clicking directly on a highlighted legal spot when affordable builds without
  selecting the button first.
- **Robber:** after a 7 / Knight, legal hexes glow; click one; if multiple victims, click their piece or pick from a
  small popup.
- **Discard:** modal with resource counters; confirm enabled when exactly the right number is selected. In hot-seat,
  each discarding player is prompted in turn (pass-device screen if hidden hands is on).
- **Dev cards:** cards in hand; click → confirm; Year of Plenty/Monopoly open a resource picker.

## Trading
- **Trade panel** (`T`): two rows, "You give" and "You get", with +/− per resource.
- **Bank/port:** when the "give" side matches a valid ratio, a "Trade with bank (3:1)" button appears instantly.
  The panel shows your best rate per resource as small badges (e.g. Wool 2:1).
- **Players:** "Offer to all" or a specific player. In hot-seat, offer recipients are shown as a list with
  Accept / Decline buttons (honour system; with hidden hands, each recipient confirms on a pass-device prompt).
  Bots answer instantly. The active player clicks an acceptor to complete.
- **Counter-offers:** built (RULES §7.3): an addressee answers with their own terms; the offerer can take it.
- **Harbour rates:** each resource card in your hand shows 3:1 or 2:1 when your harbours beat 4:1 (D105).

## Beginner mode (toggle in settings and the new-game screen)
Hints, never autopilot:
- Highlight all legal placements automatically during setup and when a build is affordable.
- Pip dots shown larger; optional "production heat" overlay (hex tint by pip count).
- On hovering a vertex during setup: a tooltip with total pips, resources, port access.
- Build bar glows when you can afford something; shows what you're missing otherwise.
- Contextual one-liners in a small helper bubble: "You rolled a 7: players with more than 7 cards discard half",
  "You have a 2:1 Wool port: trade 2 Wool for any card".
- "Why can't I?" tooltips: hovering an illegal spot says why (distance rule, not connected, opponent blocks).
- No suggestions of *what* to do, only what's possible and why.

## Hot-seat specifics
- **Hidden hands OFF** (default for testing / casual): every hand visible.
- **Hidden hands ON:** between turns a full-screen "Pass to Blue: tap to continue" curtain; only the active
  player's hand is shown.

## Settings
Beginner mode · Hidden hands · Animation speed (Off/Fast/Normal) · Quick build · Graphics quality (Low/Med/High) ·
Colour-blind palette · Camera tilt · Sound and music · Beginner tips · 3D/flat board (`D`) · Keyboard shortcuts (R, E, 1/2/3, Tab + Enter on the flat board) · Follows the system "reduce motion" setting.

## Feedback and feel
- Every click responds within one frame (hover states, press states).
- Errors appear as short toasts in plain language, pulled from the engine's `RuleError.message`.
- The event log reads like a story: "Blue rolled 8 · Red +1 Grain · Orange built a road".
- **Debug log button** in the menu: "Copy debug log" (clipboard) and "Download log".

## Accessibility
- All actions reachable by keyboard; focus rings visible.
- Colour is never the only signal: player pieces carry a small emblem, and resources use icons and colours.
- Text sizes scale with the browser zoom; HUD minimum 14px.
