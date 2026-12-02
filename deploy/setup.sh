#!/bin/sh
# Webtan on the home server (docs/DEPLOY.md, "Home server"). Run by `pnpm server` on the owner's PC; safe to run
# again: it asks only for what is still missing, then rebuilds and restarts the game.
set -e
cd "$(dirname "$0")/.."
say() { printf '\n\033[1m== %s\033[0m\n' "$1"; }

if docker info >/dev/null 2>&1; then D=docker; else D="sudo docker"; fi
DC="$D compose"
$DC version >/dev/null 2>&1 || DC="${D%docker}docker-compose"

mkdir -p data/webtan data/tailscale-state
touch data/tailscale.env data/discord.env data/webtan.env data/site.env
chmod 600 data/tailscale.env data/discord.env

if [ -z "$(ls -A data/tailscale-state 2>/dev/null)" ] && ! grep -q '^TS_AUTHKEY=.' data/tailscale.env; then
  say "Tailscale key (once): this gives the game its own web address"
  echo "1. On your PC open:  https://login.tailscale.com/admin/settings/keys"
  echo "2. Click 'Generate auth key...', leave everything as it is, click 'Generate key', then copy the key."
  printf '3. Paste it here (right-click pastes) and press Enter: '
  read -r key
  echo "TS_AUTHKEY=$key" > data/tailscale.env
fi

if ! grep -q '^DISCORD_CLIENT_SECRET=.' data/discord.env; then
  say "Discord (press Enter to skip for now; run 'pnpm server' again later to add it)"
  echo "1. On your PC open:  https://discord.com/developers/applications  and click your Webtan app"
  echo "   (no app yet? click 'New Application', name it Webtan, tick the box, Create)."
  echo "2. On 'General Information', click Copy under APPLICATION ID."
  printf '   Paste it here and press Enter: '
  read -r id
  if [ -n "$id" ]; then
    echo "3. Click 'OAuth2' on the left, then 'Reset Secret' (Yes, do it), then Copy."
    printf '   Paste it here (it stays hidden as you paste) and press Enter: '
    stty -echo 2>/dev/null || true
    read -r secret
    stty echo 2>/dev/null || true
    echo
    printf 'DISCORD_CLIENT_ID=%s\nDISCORD_CLIENT_SECRET=%s\n' "$id" "$secret" > data/discord.env
  fi
fi

say "Starting Tailscale..."
$DC up -d tailscale
host=""
i=0
while [ -z "$host" ] && [ $i -lt 45 ]; do
  host=$($DC exec -T tailscale tailscale status --json --peers=false 2>/dev/null |
    sed -n 's/.*"DNSName": *"\([^"]*\)\.".*/\1/p' | head -1)
  i=$((i + 1))
  [ -z "$host" ] && sleep 2
done
if [ -z "$host" ]; then
  say "Tailscale did not come online."
  echo "The key may be wrong or used up. Run 'pnpm server' again to paste a fresh one."
  : > data/tailscale.env
  exit 1
fi
# the site's address goes in its own file, rewritten each deploy; data/webtan.env is the owner's (owner friend
# codes, bug webhook) and is never overwritten (it used to be, which would have wiped those settings)
printf 'PUBLIC_ORIGIN=https://%s\nTRUST_PROXY=1\n' "$host" > data/site.env
sed -i '/^PUBLIC_ORIGIN=/d; /^TRUST_PROXY=/d' data/webtan.env
chmod 600 data/webtan.env

say "Building and starting Webtan (a few minutes the first time)..."
$DC build webtan
# the game runs as an ordinary user (uid 1000, D183): give it its data folder, which older versions wrote as root
mkdir -p data/webtan
$D run --rm -v "$PWD/data/webtan:/data" node:24-slim chown -R 1000:1000 /data
$DC up -d webtan
$D image prune -f >/dev/null 2>&1 || true
i=0
until $DC exec -T webtan node -e "fetch('http://localhost:8080/healthz').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))" 2>/dev/null; do
  i=$((i + 1))
  [ $i -gt 30 ] && { say "Webtan did not start. Copy everything above and send it to Claude."; $DC logs --tail 40 webtan; exit 1; }
  sleep 2
done

say "Opening it to the internet (Tailscale Funnel)..."
# the same as `pnpm share`; Tailscale remembers it across restarts. If Funnel isn't allowed yet, Tailscale prints a
# link to allow it: open it, then run 'pnpm server' again.
if ! $DC exec -T tailscale tailscale funnel --bg --yes 8080; then
  say "Tailscale would not open it to the internet. Open the link above (if any), allow Funnel, run 'pnpm server' again."
  exit 1
fi
$DC exec -T tailscale tailscale funnel status || true

say "Webtan is running:  https://$host"
echo "It keeps running when your PC is off, and starts by itself after a reboot or power cut."
if grep -q '^DISCORD_CLIENT_SECRET=.' data/discord.env; then
  echo "Discord is switched on. In the Developer Portal, Activities > URL Mappings, the TARGET must be:"
  echo "    $host"
else
  echo "Discord is off (no keys yet)."
fi
echo "Once only: open https://login.tailscale.com/admin/machines , click ... next to 'webtan', 'Disable key expiry'."
