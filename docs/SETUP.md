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

To fuzz more games, e.g. 10,000:

- Windows PowerShell: `$env:FUZZ_GAMES=10000; pnpm fuzz`
- macOS / Linux: `FUZZ_GAMES=10000 pnpm fuzz`

## 5. Troubleshooting

- **"pnpm is not recognized"**: open a new terminal; if still missing, rerun `npm install -g pnpm`.
- **Port 5173 already in use**: another `pnpm dev` is still running. Close that terminal, or press `Ctrl+C` in it.
- **Something looks broken after an update**: run `pnpm install`, then `pnpm dev` again.
