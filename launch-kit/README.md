# Webtan launch kit

Everything needed to dress the Discord server, fill in the Developer Portal and App Directory, and start telling
people about Webtan (owner 2026-12-05, docs/RELEASE_PLAN.md section 0c). The pictures are made from the game itself,
so they always match its current look:

```
KIT=1 pnpm e2e launchKit
```

Run that again after any change to the look (it takes about four minutes), check the pictures, and commit them.
Names, words and layout of the texts below are ours; nothing here uses another game's name or art.

## What's in here, and where each piece goes

| File | Where it goes | Size Discord asks for |
|---|---|---|
| `discord/server-icon-512.png` | Server Settings > Overview > Server icon | at least 512x512 |
| `discord/server-banner-960x540.jpg` | Server Settings > Overview > Banner (needs server Boost level 2) | 960x540 |
| `discord/invite-background-1920x1080.jpg` | Server Settings > Overview > Invite background (Boost level 1) | 1920x1080 |
| `discord/role-*-256.png` | Server Settings > Roles > (role) > Role icon (Boost level 2) | 64x64 or bigger, under 256 KB |
| `emotes/*-128.png`, `emotes/*-128.gif` | Server Settings > Emoji (GIFs are animated emoji) | 128x128, under 256 KB |
| `emotes/*-320.png` | Server Settings > Stickers | 320x320, under 512 KB |
| `../apps/web/public/icons/discord-app-icon.png` | Developer Portal > (app) > General Information > App icon | 1024x1024 |
| `directory/cover-1920x1080.jpg`, `cover-1024x576.jpg` | Developer Portal > App Directory and Activity cover art (use the size the portal names) | 16:9 |
| `screenshots/*.jpg` | App Directory screenshots; posts; the press kit | computer 1920x1080, phone 1170x2532 |
| `directory/listing.md` | App Directory: short and long description, tags | |
| `directory/verification.md` | App verification: the steps before the form, and draft answers | |
| `discord/server-setup.md` | Server description, welcome post, emoji names, role icons per role | |
| `promo/press-kit.md` | A one-page "what is Webtan" for anyone writing about it | |
| `promo/launch-posts.md` | Ready-to-post text for launch day | |
| `promo/trailer-plan.md` | Shot list for a 30-second clip | |

Boost levels and sizes are Discord's as of 2026-12; check the screen when uploading, it states its own limits.

## Before verification (owner's steps)

1. Developer Portal > Teams > New team, then move the app into it (the app's page > Transfer to team).
2. Terms of service and privacy policy links: `https://webtan.tail1d0aed.ts.net/terms` and `/privacy` (Claude
   rereads them against what the game stores before you paste them in; RELEASE_PLAN 0c).
3. App icon, description, tags and cover from this folder.
