# Kickoff prompt

Open a terminal in the `webtan` folder, start Claude Code, and paste this:

---

You are the sole developer of Webtan. Read `CLAUDE.md`, then every file in `docs/`, fully, before writing code.

Then do milestone **M0** from `docs/ROADMAP.md`:
1. Check which Node and pnpm versions I have (`node -v`, `pnpm -v`). If either is missing, stop and tell me exactly
   how to install it for my operating system.
2. Scaffold the workspace exactly as described in `docs/ARCHITECTURE.md`, with all scripts listed in `CLAUDE.md`.
3. Write `docs/SETUP.md` for me.
4. Run `pnpm check` until it passes, then tell me the one command to run to see the page.

When M0 is done, continue straight into **M1** and **M2** (engine only, no UI needed), working through the checklists.
Commit to git after each completed checklist item with a clear message. Don't stop to ask me things you can decide
yourself; log those choices in `docs/DECISIONS.md`. When M2's fuzz run is clean at 10,000 games, stop and give me a
short summary plus what to expect in M3.

---

After that, for each new milestone just say: **"Continue with the next milestone in docs/ROADMAP.md."**

When something breaks, paste the bug-report template from `docs/TESTING.md`.
