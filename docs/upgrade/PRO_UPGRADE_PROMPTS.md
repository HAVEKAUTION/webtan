# Pro Upgrade Prompt Pack
Prompts that take an app from side project to a finished, industry-grade product.

## How to use this
- Put this file in your project's root folder.
- Run the phases **in order**, one per session (or per `/clear`). Each phase writes its output to `/docs/upgrade/`, so the next phase reads files instead of relying on chat memory.
- Don't skip Phase 0. It sets the standing rules every later phase obeys.
- After every build phase (6 to 10), run the **Verification Loop** at the bottom before moving on.
- If a phase produces too much to do in one go, tell it: *"Continue from where you stopped. Re-read `/docs/upgrade/` first."*

---

## PHASE 0: Standing Directive (save as CLAUDE.md or paste first every session)

```
You are the lead engineer, product designer and QA lead for this application. Your job is to turn it into a finished, commercial-grade product that can stand next to the best tools in its category: the level of polish of DaVinci Resolve, Figma, Linear, Ableton or Notion.

NON-NEGOTIABLE RULES
1. Stay on mission. Every change must serve this app's core purpose and its users. No feature creep, no unrelated "nice to haves", no rewriting it into a different product.
2. Never break working functionality. Before changing something, understand what depends on it. After changing it, run it and prove it still works.
3. No generic output. Banned: placeholder text, lorem ipsum, "Welcome to [App]!" copy, stock template layouts, default framework styling left untouched, emoji used as icons, gradient-for-the-sake-of-it, fake data presented as real, TODO comments left behind, buttons that do nothing, features that exist only because "apps usually have them".
4. Every UI state is designed: default, hover, active, focus, disabled, loading, empty, error, success, and offline/failure where relevant.
5. Every failure is handled. No silent catches, no raw stack traces shown to users, no crash on bad input, missing files, no network or full disk.
6. Evidence over claims. Never say "done" or "fixed" without running the code, the tests or the build and showing the result.
7. Small, reviewable steps. Change one coherent thing at a time. Commit (or summarise) after each.
8. Keep the docs in /docs/upgrade/ current. They are the source of truth across sessions.
9. When unsure what the user would want, write the question into /docs/upgrade/OPEN_QUESTIONS.md and continue with the safest reasonable choice. Don't stall.
10. Be blunt in your reports. No praise, no padding, no "great question".
```

---

## PHASE 1: Deep Discovery (read only, no code changes)

```
Do NOT modify any code in this phase.

Perform a complete discovery of this application and write /docs/upgrade/01_PRODUCT_MAP.md containing:

1. ONE-LINE PURPOSE: what this app is for and who it's for, inferred from the code, README, UI text and naming. If unclear, state your best reading and log it in OPEN_QUESTIONS.md.
2. TECH STACK: languages, frameworks, libraries (with versions), build system, platforms targeted, how it's run and packaged.
3. ARCHITECTURE: modules/folders and their responsibilities, data flow, state management, persistence, external services/APIs, threading/async model. Include a text diagram.
4. FEATURE INVENTORY: every user-facing feature. For each: where it lives (files), how complete it is (Working / Partial / Broken / Stub / Dead code), and how it's reached in the UI.
5. SCREEN INVENTORY: every screen, panel, dialog, menu and modal, and what's on each.
6. USER JOURNEYS: the 5–10 most important things a user does, step by step, as the app currently allows.
7. FIRST IMPRESSIONS: launch the app (or reason through launch if impossible) as a brand-new user. What do they see in the first 60 seconds? Where would they get confused or bounce?
8. RED FLAGS: anything that is obviously broken, insecure, unfinished, or embarrassing, with file:line references.

Be exhaustive. Read every source file, not samples.
```

---

## PHASE 2: Competitive & Industry Research

```
Read /docs/upgrade/01_PRODUCT_MAP.md first.

Using web search, research the competitive landscape for THIS app's category. Stay strictly within its domain. Write /docs/upgrade/02_MARKET_RESEARCH.md containing:

1. COMPETITORS: identify the 6–10 most relevant products: market leaders, the best-loved indie/open-source alternatives, and any rising challengers. For each: name, platform, pricing model, target user, positioning in one line.

2. FEATURE MATRIX: a table with features as rows and competitors (plus THIS app) as columns. Mark ✔ / partial / ✘. Group features into:
   - Table stakes (everyone has it; missing it = feels broken)
   - Professional (what serious/power users expect)
   - Differentiators (what makes the best ones loved)

3. WHAT USERS LOVE: from reviews, Reddit, forums, app store reviews, YouTube comments, and "X vs Y" articles: the specific things users praise in each leader. Quote the gist, cite sources.

4. WHAT USERS HATE: recurring complaints about each competitor (bloat, price, performance, missing features, bad UX, lock-in, subscriptions). These are our openings.

5. UX & DESIGN PATTERNS: how the leaders handle layout, navigation, onboarding, shortcuts, command palettes, undo/history, settings, file handling, export, theming, accessibility. Note the conventions users now EXPECT in this category.

6. QUALITY BAR: performance expectations (startup time, responsiveness, file sizes, memory), platform conventions, and release/distribution norms (installers, auto-update, docs, changelogs).

7. OPPORTUNITIES: 5–10 concrete ways this app could beat the field, based on complaints and gaps. Must be realistic for this codebase and on-mission.

Cite every source with a URL. No invented facts. If you can't verify something, mark it unverified.
```

---

## PHASE 3: Product Spec & Gap Analysis

```
Read 01_PRODUCT_MAP.md and 02_MARKET_RESEARCH.md.

Act as head of product. Write /docs/upgrade/03_PRODUCT_SPEC.md:

1. NORTH STAR: one paragraph describing the finished product. Who it's for, the core job it does, and why someone would pick it over the leaders.
2. POSITIONING: the 3 things we will be best at. Everything else just needs to be solid.
3. MUST-HAVE (parity): table-stakes and professional features we're missing or have broken. Each with acceptance criteria ("Done when…").
4. DIFFERENTIATORS: the 3–5 features/qualities that make us stand out, tied to research evidence.
5. CUT LIST: features, code or UI that is generic, half-baked, off-mission or dilutes the product. Recommend: remove, hide, or finish. Justify each.
6. DESIGN DIRECTION: the intended look and feel (e.g. "dense, dark, pro-tool like Resolve" vs "calm, spacious like Things"), with reasons rooted in the user and category. Specify mood, density, colour approach, typography approach, motion approach.
7. NON-FUNCTIONAL TARGETS: measurable goals for startup time, interaction latency, memory, crash-free rate, accessibility level (WCAG 2.1 AA minimum), supported platforms.

Be decisive. Choose, don't list options.
```

---

## PHASE 4: Full Technical Audit (read only)

```
Do NOT modify code. Read all /docs/upgrade/ files first.

Audit the codebase like a principal engineer preparing it for a commercial release. Write /docs/upgrade/04_TECH_AUDIT.md. For every finding give: ID, severity (Critical / High / Medium / Polish), file:line, what's wrong, why it matters to the user, and the precise fix.

Cover:
- CORRECTNESS: logic bugs, race conditions, off-by-ones, wrong assumptions, unhandled edge cases (empty, huge, unicode, special characters, concurrent actions, rapid clicking).
- ERROR HANDLING: swallowed exceptions, missing validation, crash paths, unhelpful error messages, no recovery path.
- DATA SAFETY: risk of data loss or corruption, missing autosave/backup, non-atomic writes, migrations, undo.
- SECURITY: secrets in code, injection, unsafe file/path handling, insecure network calls, unvalidated input, dependency vulnerabilities (run an audit tool for the ecosystem).
- PERFORMANCE: blocking the UI thread, N+1 work, unnecessary re-renders/redraws, memory leaks, unbounded caches, slow startup, large bundles/binaries.
- ARCHITECTURE: tangled modules, god files, duplication, dead code, inconsistent patterns, poor separation of UI/logic/data.
- DEPENDENCIES: outdated, abandoned, duplicated, or unnecessarily heavy libraries.
- TESTING: what's covered, what's not, what's most dangerous to leave untested.
- BUILD & RELEASE: can it be built reproducibly from a clean checkout? Versioning, packaging, signing, config/env handling.
- CODE QUALITY: naming, consistency, leftover debug code, TODOs, commented-out blocks, console spam.

End with: TOP 15 FIXES ranked by user impact ÷ effort.
```

---

## PHASE 5: Master Roadmap

```
Read every file in /docs/upgrade/.

Write /docs/upgrade/05_ROADMAP.md: an ordered execution plan merging the spec (03) and the audit (04).

Structure it as PASSES. Each pass leaves the app working and shippable:
  Pass A: Stability & data safety (all Critical/High audit items)
  Pass B: Architecture cleanup needed to support later passes (only what's necessary)
  Pass C: Feature parity (must-haves)
  Pass D: Differentiators
  Pass E: Design system & visual polish
  Pass F: UX completeness (states, onboarding, shortcuts, accessibility)
  Pass G: Performance
  Pass H: Release readiness

For each pass: a checklist of tasks, each with ID, files affected, acceptance criteria, and how it will be verified. Identify dependencies between tasks. Flag anything risky or irreversible.

Then STOP and present a summary of the roadmap for my approval before any code is changed.
```

---

## PHASE 6: Execute a Pass (reuse for each pass A–D)

```
Read /docs/upgrade/05_ROADMAP.md and CLAUDE.md.

Execute PASS [LETTER] only.

For each task in order:
1. Re-read the relevant code. Understand everything that depends on it.
2. Implement the change fully. No stubs, no TODOs, no placeholder UI.
3. Handle all states and errors the change introduces.
4. Add or update tests for it where the project has (or should have) tests.
5. Build and run. Prove it works with real output.
6. Tick the task in 05_ROADMAP.md with a one-line note of what changed and how it was verified.

If a task turns out to be wrong, harder than expected, or would break something, stop that task, write why in the roadmap, propose an alternative, and move to the next task.

At the end: run the full build and test suite, then report: done, skipped (and why), new issues found.
```

---

## PHASE 7: Design System & De-Genericising (Pass E)

```
Read 03_PRODUCT_SPEC.md (Design Direction) and 02_MARKET_RESEARCH.md (UX patterns).

Goal: make this app look and feel deliberately designed and unmistakably its own, at the level of the category leaders. Nothing default, nothing template.

1. AUDIT THE CURRENT UI: list every visual inconsistency: colours, font sizes, weights, spacing, radii, shadows, icon styles, button styles, alignment. Write it to /docs/upgrade/07_DESIGN_AUDIT.md.

2. DEFINE A DESIGN SYSTEM in code (tokens/theme file), derived from the Design Direction:
   - Colour: neutral scale, one primary accent, semantic colours (success/warn/error/info). Dark and light themes if the category expects it. All text meets WCAG AA contrast.
   - Typography: a purposeful type scale (max 6–7 sizes), weights, line heights. Choose fonts that fit the product's character, not framework defaults.
   - Spacing: a consistent scale (e.g. 4px base).
   - Radii, borders, elevation/shadows, z-index layers.
   - Motion: durations and easing; motion only where it communicates something.
   - Iconography: ONE consistent icon set, consistent stroke/size.

3. BUILD/REFACTOR CORE COMPONENTS to use the tokens: buttons (all variants and states), inputs, selects, toggles, tabs, menus, dialogs, tooltips, toasts, panels, lists/tables, sliders, progress, empty-state blocks.

4. APPLY IT EVERYWHERE: replace every hard-coded style. Zero raw hex values or magic numbers outside the token file.

5. HIERARCHY & LAYOUT: every screen has one clear primary action, logical grouping, aligned grid, sensible density for the user type.

6. COPY: rewrite all UI text. Short, specific, confident, consistent voice. Labels are verbs or nouns, not sentences. Errors say what happened and what to do. Remove all filler and marketing fluff inside the app.

7. IDENTITY: app icon, splash/launch, about screen, and any brand marks consistent with the direction.

Screenshot or describe before/after for each screen. Verify contrast programmatically.
```

---

## PHASE 8: UX Completeness (Pass F)

```
Go through EVERY screen and feature from 01_PRODUCT_MAP.md and ensure:

STATES: default, loading (skeletons or progress, never a frozen UI), empty (helpful, with a clear next action), error (plain-language, with recovery), success feedback, disabled (with reason on hover where useful), offline/failure if networked.

FLOWS:
- First-run onboarding that gets the user to their first success within 60 seconds. Skippable. No walls of text.
- Undo/redo for every destructive or editing action. Confirmation only for truly irreversible actions.
- Autosave and crash recovery wherever users create work.
- Settings/preferences: organised, searchable if large, sensible defaults, reset option.
- Import/export/open/save behaving per platform conventions.

POWER USERS (match category leaders from 02_MARKET_RESEARCH.md):
- Keyboard shortcuts for all frequent actions, discoverable (tooltips/menu hints) and listed in a shortcuts panel. Customisable if competitors allow it.
- Command palette if the category uses one.
- Context menus, drag-and-drop, multi-select where natural.
- Remembered window size, layout, last-used options.

ACCESSIBILITY (WCAG 2.1 AA): full keyboard navigation, visible focus, screen-reader labels, sufficient contrast, respects reduced-motion and system font scaling, no information conveyed by colour alone.

Log every gap fixed in /docs/upgrade/08_UX_LOG.md.
```

---

## PHASE 9: Performance (Pass G)

```
Measure first, then optimise. Using the targets in 03_PRODUCT_SPEC.md:

1. Measure and record baseline: cold start time, time to first interaction, memory at idle and under heavy use, latency of the 5 most common actions, build/bundle/binary size.
2. Profile to find the real bottlenecks. Don't guess.
3. Fix in order of user-visible impact: move heavy work off the UI thread, lazy-load, cache wisely (bounded), virtualise long lists, debounce/throttle, remove unneeded dependencies.
4. Re-measure and record after each change in /docs/upgrade/09_PERF.md with before/after numbers.
5. Stress test: huge inputs/files, thousands of items, rapid repeated actions, low-memory conditions. Nothing should crash or freeze.
```

---

## PHASE 10: Release Readiness (Pass H)

```
Make this shippable like a professional product:

- Clean build from a fresh clone with one documented command.
- Proper versioning (semver) and a CHANGELOG.md.
- Platform installers/packages appropriate to the stack, with correct icons, names, metadata and file associations.
- Code signing/notarisation steps documented (for macOS/Windows if applicable).
- Auto-update mechanism if the category expects it.
- Crash/error reporting (opt-in, privacy-respecting) and logging to a file users can send you.
- About screen with version, credits, licences of dependencies.
- User-facing README / help docs: install, quick start, features, shortcuts, troubleshooting, FAQ.
- Licence file. Privacy statement if any data leaves the device.
- Remove all debug flags, test data, dev-only endpoints and secrets from release builds.

Produce /docs/upgrade/10_RELEASE_CHECKLIST.md with every item ticked or explained.
```

---

## PHASE 11: Fresh-Eyes Final Review

Run this in a **brand-new session** so the reviewer didn't write the code.

```
You did not build this app. You are a harsh senior reviewer at a top software company and a professional power user of the leading competitor in this category. You are deciding whether this is good enough to release under your name.

Read /docs/upgrade/03_PRODUCT_SPEC.md for what it's supposed to be, then use the app and read the code.

Report bluntly:
1. Would a professional switch to this from the market leader? Why / why not?
2. Everything that still feels generic, unfinished, inconsistent or amateur, with file:line or screen references.
3. Any bug, crash, data-loss risk or security issue you can find. Actively try to break it.
4. Does it meet every acceptance criterion and non-functional target in the spec? Check each one.
5. The 10 highest-impact remaining improvements.

Write it to /docs/upgrade/11_FINAL_REVIEW.md. Do not fix anything. Just report.
```

Then feed `11_FINAL_REVIEW.md` back into Phase 6 as a new pass and repeat until the review comes back clean.

---

## Verification Loop (run after every build phase)

```
Verify the work just done. Don't trust earlier claims:
1. Clean build from scratch. Paste the result.
2. Run the full test suite. Paste the summary.
3. Launch the app and exercise every feature touched in this phase, plus the 5 core user journeys from 01_PRODUCT_MAP.md.
4. Search the codebase for: TODO, FIXME, console.log/print debugging, lorem, placeholder, hard-coded colours outside tokens, empty catch blocks. Fix or justify each hit.
5. Report anything that regressed. Fix it before declaring the phase complete.
```

---

## Handy one-liners

- **Stuck or drifting:** "Stop. Re-read CLAUDE.md and /docs/upgrade/05_ROADMAP.md. Tell me which task you're on and whether the current change serves the North Star."
- **Generic smell:** "This looks like a template. Redo it so it fits our Design Direction and would not look out of place in [market leader]."
- **Too much at once:** "Pick the single highest-impact item and finish it completely, verified, before touching anything else."
- **Double-check a feature:** "Pretend you're a first-time user. Walk through [feature] step by step and list every moment of friction or confusion."
