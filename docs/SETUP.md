# Setup (for the owner)

You only need two tools: **Node.js** (runs the code) and **pnpm** (installs the project's libraries).
Copy each command below exactly, one line at a time.

## 1. Install Node.js (LTS)

| System | How |
|---|---|
| **Windows** | Go to <https://nodejs.org>, download the **LTS** installer (`.msi`), run it, accept the defaults. |
| **macOS** | Same site, download the LTS `.pkg`. Or with Homebrew: `brew install node` |
| **Linux** | Use your distro's Node 22+ package, or `nvm`: see <https://github.com/nvm-sh/nvm>, then `nvm install --lts` |

Check it worked (open a **new** terminal first):

```
node -v
```

You should see `v22` or newer.

## 2. Install pnpm

```
npm install -g pnpm
```

Check it:

```
pnpm -v
```

If the command isn't found, close the terminal and open a new one.

## 3. Open the project

Open a terminal in the `Webtan` folder. On Windows: open the folder in File Explorer, click the address bar,
type `powershell`, press Enter.

Then install the project's libraries (first time, and whenever I tell you dependencies changed):

```
pnpm install
```

## 4. Everyday commands

| Command | What it does |
|---|---|
| `pnpm dev` | Starts the game and opens it in your browser (<http://localhost:5173>). Press `Ctrl+C` in the terminal to stop. |
| `pnpm check` | Runs every automatic check (types, style, tests). Should end without red errors. |
| `pnpm test` | Runs just the tests. |
| `pnpm fuzz` | Plays thousands of bot-vs-bot games looking for rule bugs. |
| `pnpm replay bug-reports/<file>.json` | Replays a saved game exactly, to reproduce a bug. |
| `pnpm host` | Starts a game server so other computers on your home network can join (see below). |
| `pnpm dice-check` | Rolls tens of thousands of dice in bot games and compares them with the true odds. |

To fuzz more games, e.g. 10,000:

- Windows PowerShell: `$env:FUZZ_GAMES=10000; pnpm fuzz`
- macOS / Linux: `FUZZ_GAMES=10000 pnpm fuzz`

## 5. Playing on two computers (same home network)

Only **one** computer (the "host") needs the project. The other computer just uses a web browser.

**On the host computer**, in the project folder:

```
pnpm host
```

It builds the game, then prints something like:

```
Other computers:    http://192.168.1.105:8787   <- try this one (Wi-Fi)
```

- The first time, Windows asks whether Node.js may use the network. Tick **Private networks** and click **Allow access**.
- Open `http://localhost:8787` in the browser on the host, set your name (top left), click **Online**, then **Join the local network table**.

**On the other computer**, open the address it printed (for example `http://192.168.1.105:8787`) in the browser, set a name, click **Online**, then **Join the local network table**.

**Private tables with a code**: instead of the local network table, click **Online → Create a table**. The lobby shows a 5-letter **table code** (with a Copy button). Friends open the same address, click **Online → Join with code** and type it. One server can run many tables at once.

**At the table**:

1. Everyone clicks **Sit here** on a seat.
2. The first person to join is the host. The host can click **Open for a person** to turn a bot seat into a human seat.
3. The host picks the options (players 2–6, island, points, dice, turn timer...) and clicks **Start game**. Empty seats are played by bots.
4. Each player sees only their own cards.
5. If a page is closed or refreshed, open the address again: you get your seat back.
6. If someone leaves for good, the host can open the table (☰ Menu) and click **Make bot** on that seat.
7. Every online game is saved after each move in the `logs` folder on the host, one file per game. If something goes wrong, the file to send Claude is the newest one there.
8. To watch a game back, click **Solo → Theatre: watch a game back** on the main menu and pick a file from `logs` (or a log you saved with the copy button), or press **Watch the replay** when a game ends.

Stop the server with `Ctrl+C` in its terminal.

If the other computer can't connect:

- Both computers must be on the same Wi-Fi/router (not a guest network).
- Windows must treat your network as **Private**: Settings → Network & internet → Wi-Fi → (your network) → Private.
- If you clicked "Cancel" on the firewall question, allow it again: Start menu → "Allow an app through Windows Firewall" → Change settings → tick **Private** next to every "Node.js" entry.

## 6. Troubleshooting

- **"pnpm is not recognized"**: open a new terminal; if still missing, rerun `npm install -g pnpm`.
- **Port 5173 already in use**: another `pnpm dev` is still running. Close that terminal, or press `Ctrl+C` in it.
- **Something looks broken after an update**: run `pnpm install`, then `pnpm dev` again.
