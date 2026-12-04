#!/bin/sh
# The Webtan bot's keys (D237), asked for on the server itself so they never pass through a chat or the PC's disk.
# Run by `pnpm discord-setup` on the owner's PC when the server has no bot token yet; safe to run again.
set -e
cd "$(dirname "$0")/.."
say() { printf '\n\033[1m== %s\033[0m\n' "$1"; }
if docker info >/dev/null 2>&1; then D=docker; else D="sudo docker"; fi
DC="$D compose"
$DC version >/dev/null 2>&1 || DC="${D%docker}docker-compose"
touch data/discord.env
chmod 600 data/discord.env

say "The Webtan bot (once)"
echo "1. On your PC open:  https://discord.com/developers/applications  and click your Webtan app."
echo "2. Click 'Bot' on the left. Turn OFF 'Public Bot' (so only you can add it to a server), then Save."
echo "3. Click 'Reset Token' (Yes, do it), then Copy."
printf '   Paste it here (it stays hidden as you paste) and press Enter: '
stty -echo 2>/dev/null || true
read -r token || token=""
stty echo 2>/dev/null || true
echo
[ -z "$token" ] && { echo "No token, nothing changed."; exit 1; }
echo "4. Click 'General Information' on the left, and Copy under PUBLIC KEY."
printf '   Paste it here and press Enter: '
read -r key || key=""
sed -i '/^DISCORD_BOT_TOKEN=/d; /^DISCORD_PUBLIC_KEY=/d' data/discord.env
printf 'DISCORD_BOT_TOKEN=%s\nDISCORD_PUBLIC_KEY=%s\n' "$token" "$key" >> data/discord.env

say "Restarting Webtan with the bot switched on..."
$DC up -d --force-recreate webtan
i=0
until $DC exec -T webtan node -e "fetch('http://localhost:8080/healthz').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))" 2>/dev/null; do
  i=$((i + 1))
  [ $i -gt 30 ] && { say "Webtan did not start. Copy everything above and send it to Claude."; $DC logs --tail 40 webtan; exit 1; }
  sleep 2
done
echo "Done: the bot is on."
