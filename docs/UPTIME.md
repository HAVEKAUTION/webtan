# Uptime alert: an email when Webtan is down (owner, about 10 minutes, free)

A free service checks the game every 5 minutes and emails you if it stops answering, and again when it is back.
We use **UptimeRobot** (free plan: 50 checks, every 5 minutes, email alerts; no card needed). (D274)

What it checks: `https://webtan.webtan-game.workers.dev/healthz`, the game server's own health check. It answers
`{"ok":true,...}` when the server is running. A check every 5 minutes is 288 requests a day, well under 1% of the
free Cloudflare allowance.

## Steps

1. Open https://uptimerobot.com and click **Register for FREE** (top right).
2. Fill in your name, the email you want alerts sent to, and a password. Tick the boxes to agree, then **Register
   now**. (If it asks, choose the **Free** plan, not a trial.)
3. Open your email and click the link UptimeRobot sends to confirm the address. Sign in.
4. On the dashboard click **+ New monitor** (or **Add New Monitor**).
5. Fill it in:
   - **Monitor type:** choose **Keyword** (it checks the page says the right thing, not just that something
     answered). If you only see HTTP(s), that is fine too: use it and skip the keyword lines below.
   - **URL to monitor:** `https://webtan.webtan-game.workers.dev/healthz`
   - **Friendly name:** `Webtan`
   - **Keyword:** `"ok":true` (with the quotes, exactly like that)
   - **Alert when:** keyword **does not exist** (sometimes worded "Keyword not exists" or "Alert if keyword is
     missing").
   - **Monitoring interval:** 5 minutes (the free plan's quickest).
   - **How will we notify you:** tick **E-mail** (your address is already there).
6. Click **Create monitor**. Within a few minutes it shows **Up** in green.
7. Optional, phone alerts: install the **UptimeRobot** app (iPhone or Android), sign in, and allow notifications.

## When an email arrives

- **"Monitor is DOWN"**: open https://webtan.webtan-game.workers.dev in a browser.
  - Game loads, Online works: a short blip. Nothing to do; the "UP" email follows.
  - Game doesn't load, or Online fails for more than 15 minutes: tell Claude "Webtan is down, the uptime alert
    fired at (time)". If it started right after an update, you can put the previous version back yourself:
    `pnpm cloud-move rollback`
  - Down until midnight UTC (late morning in Australia) is possible only if the free daily allowance ran out
    (very unlikely); it comes back by itself at the next midnight UTC.
- **"Monitor is UP"**: back to normal.

## Turning it off or changing the address

Dashboard > Webtan > **Pause** (or Delete). If Webtan ever gets its own address, edit the monitor's URL to the new
address plus `/healthz`.
