/** Start menu, local new-game form, and the network lobby. */
import { useState, useSyncExternalStore } from 'react';
import {
  BIOMES,
  BIOME_IDS,
  DEFAULT_CONFIG,
  ENGINE_VERSION,
  generateMap,
  type BiomeId,
  type BotLevel,
  type MapKind,
} from '@webtan/engine';
import { LocalSession, clearSave, hasSave } from '../session/local';
import { ReplaySession } from '../session/replay';
import { savedName, type NetSession } from '../session/net';
import { secureSeed, type SeatInfo } from '../session/types';
import { PLAYER_COLOR_NAMES, TURN_SECONDS_CHOICES } from '@webtan/protocol';
import { BotIcon } from './icons';
import { colorById } from './theme';

const COLOR_NAMES: readonly string[] = PLAYER_COLOR_NAMES;

/** Round colour swatches; the picked one is ringed. Colours used by other seats are marked but still clickable (they swap). */
function ColorPicker({
  value,
  taken,
  onPick,
}: {
  value: number;
  taken: number[];
  onPick: (c: number) => void;
}) {
  return (
    <span className="color-picker" role="radiogroup" aria-label="Colour">
      {COLOR_NAMES.map((name, c) => (
        <button
          key={c}
          type="button"
          role="radio"
          aria-checked={c === value}
          title={taken.includes(c) && c !== value ? `${name} (swap with that seat)` : name}
          className={`swatch-btn ${c === value ? 'on' : ''} ${taken.includes(c) && c !== value ? 'taken' : ''}`}
          style={{ background: colorById(c) }}
          onClick={() => onPick(c)}
        />
      ))}
    </span>
  );
}
const MAP_KINDS: [MapKind, string][] = [
  ['randomConstrained', 'Random (balanced numbers)'],
  ['fullyRandom', 'Random (anything goes)'],
  ['classic', 'Classic layout'],
];

export function MainMenu({
  onLocal,
  onNet,
  onContinue,
  onTheatre,
}: {
  onLocal: () => void;
  onNet: (name: string) => void;
  onContinue: () => void;
  onTheatre: (s: ReplaySession) => void;
}) {
  const [name, setName] = useState(savedName());
  const saved = hasSave();
  const served = location.port !== '5173'; // the Vite dev server has no game server behind it
  return (
    <div className="menu">
      <h1>Webtan</h1>
      <p className="tag">Settle the island. Trade. Build. Win.</p>
      <div className="menu-card">
        <h3>Play on this computer</h3>
        {saved && (
          <button className="primary" onClick={onContinue}>
            Continue saved game
          </button>
        )}
        <button onClick={onLocal}>New game (you + bots, or pass-and-play)</button>
        <TheatreOpener onOpen={onTheatre} />
      </div>
      <div className="menu-card">
        <h3>Play with friends on your network</h3>
        {served ? (
          <>
            <label>
              Your name{' '}
              <input
                value={name}
                maxLength={20}
                placeholder="e.g. Sam"
                onChange={(e) => setName(e.target.value)}
              />
            </label>
            <button className="primary" disabled={!name.trim()} onClick={() => onNet(name.trim())}>
              Join the table
            </button>
          </>
        ) : (
          <p className="hint">
            Network play needs the game server. Start it with <code>pnpm host</code> and open the address it
            prints.
          </p>
        )}
      </div>
      <p className="hint">Engine {ENGINE_VERSION}</p>
    </div>
  );
}

export function NewLocalGame({
  onStart,
  onBack,
}: {
  onStart: (s: LocalSession) => void;
  onBack: () => void;
}) {
  const [count, setCount] = useState<3 | 4>(4);
  const [kinds, setKinds] = useState<('human' | 'bot')[]>(['human', 'bot', 'bot', 'bot']);
  const [names, setNames] = useState(['Red', 'Blue bot', 'Orange bot', 'White bot']);
  const [colors, setColors] = useState([0, 1, 2, 3]);
  /** Picking a colour another seat has swaps the two; default names follow their colour. */
  const pickColor = (seat: number, c: number) => {
    const next = colors.slice();
    const other = next.findIndex((x, j) => x === c && j !== seat);
    if (other >= 0) next[other] = next[seat]!;
    next[seat] = c;
    const rename = (n: string, from: number, to: number) =>
      n === COLOR_NAMES[from]
        ? COLOR_NAMES[to]!
        : n === `${COLOR_NAMES[from]} bot`
          ? `${COLOR_NAMES[to]} bot`
          : n;
    setNames(names.map((n, j) => rename(n, colors[j]!, next[j]!)));
    setColors(next);
  };
  const [mapKind, setMapKind] = useState<MapKind>('randomConstrained');
  const [biome, setBiome] = useState<BiomeId>('standard');
  const [seed, setSeed] = useState('');
  const [botLevel, setBotLevel] = useState<BotLevel>('normal');
  const [turnSeconds, setTurnSeconds] = useState(0);
  const [vp, setVp] = useState(10);
  const [delay, setDelay] = useState(700);
  const [err, setErr] = useState('');

  const start = () => {
    try {
      const s = seed.trim() || secureSeed();
      const config = {
        ...DEFAULT_CONFIG,
        playerCount: count,
        victoryPoints: vp,
        numberPlacement: mapKind === 'classic' ? DEFAULT_CONFIG.numberPlacement : mapKind,
      };
      const seats: SeatInfo[] = Array.from({ length: count }, (_, i) => ({
        name: names[i]!.trim() || `${COLOR_NAMES[colors[i]!]}`,
        kind: kinds[i]!,
        connected: true,
        color: colors[i]!,
      }));
      clearSave();
      onStart(
        LocalSession.create(
          config,
          generateMap(mapKind, s, { biome }),
          s,
          seats,
          delay,
          botLevel,
          turnSeconds,
        ),
      );
    } catch (e) {
      setErr(String(e));
    }
  };

  return (
    <div className="menu">
      <h2>New game</h2>
      <div className="menu-card form">
        <label>
          Players{' '}
          <select value={count} onChange={(e) => setCount(Number(e.target.value) as 3 | 4)}>
            <option value={3}>3</option>
            <option value={4}>4</option>
          </select>
        </label>
        {Array.from({ length: count }, (_, i) => (
          <div key={i} className="seat-row">
            <ColorPicker value={colors[i]!} taken={colors.slice(0, count)} onPick={(c) => pickColor(i, c)} />
            <input
              value={names[i]}
              maxLength={20}
              onChange={(e) => setNames(names.map((n, j) => (j === i ? e.target.value : n)))}
            />
            <select
              value={kinds[i]}
              onChange={(e) => {
                const k = e.target.value as 'human' | 'bot';
                setKinds(kinds.map((x, j) => (j === i ? k : x)));
                setNames(
                  names.map((n, j) =>
                    j === i
                      ? k === 'bot'
                        ? `${COLOR_NAMES[colors[i]!]} bot`
                        : `${COLOR_NAMES[colors[i]!]}`
                      : n,
                  ),
                );
              }}
            >
              <option value="human">Human</option>
              <option value="bot">Bot</option>
            </select>
          </div>
        ))}
        <label>
          Map{' '}
          <select value={mapKind} onChange={(e) => setMapKind(e.target.value as MapKind)}>
            {MAP_KINDS.map(([k, l]) => (
              <option key={k} value={k}>
                {l}
              </option>
            ))}
          </select>
        </label>
        <BiomePicker value={biome} onChange={setBiome} />
        <label>
          Points to win{' '}
          <input type="number" min={3} max={20} value={vp} onChange={(e) => setVp(Number(e.target.value))} />
        </label>
        <label>
          Turn timer{' '}
          <select value={turnSeconds} onChange={(e) => setTurnSeconds(Number(e.target.value))}>
            {TURN_SECONDS_CHOICES.map((t) => (
              <option key={t} value={t}>
                {t === 0 ? 'Off' : `${t} seconds`}
              </option>
            ))}
          </select>
        </label>
        <label>
          Bot skill{' '}
          <select value={botLevel} onChange={(e) => setBotLevel(e.target.value as BotLevel)}>
            <option value="easy">Easy</option>
            <option value="normal">Normal</option>
          </select>
        </label>
        <label>
          Bot speed{' '}
          <select value={delay} onChange={(e) => setDelay(Number(e.target.value))}>
            <option value={1500}>Slow</option>
            <option value={700}>Normal</option>
            <option value={250}>Fast</option>
            <option value={30}>Instant</option>
          </select>
        </label>
        <label>
          Seed (optional){' '}
          <input
            value={seed}
            placeholder="leave blank for a fresh random game"
            onChange={(e) => setSeed(e.target.value)}
          />
        </label>
        {err && <p className="error">{err}</p>}
        <div className="pick-row">
          <button className="primary" onClick={start}>
            Start
          </button>
          <button onClick={onBack}>Back</button>
        </div>
      </div>
    </div>
  );
}

export function Lobby({ session, onBack }: { session: NetSession; onBack: () => void }) {
  useSyncExternalStore(session.subscribe, () => session.lobby);
  useSyncExternalStore(session.subscribe, () => session.status);
  useSyncExternalStore(session.subscribe, () => session.lastError);
  const lobby = session.lobby;
  if (session.status !== 'open' || !lobby) {
    return (
      <div className="menu">
        <p>{session.status === 'closed' ? 'Lost connection to the server, retrying…' : 'Connecting…'}</p>
        <button onClick={onBack}>Back</button>
      </div>
    );
  }
  const me = session.clientId;
  const isHost = lobby.hostId === me;
  const mySeat = lobby.seats.findIndex((s) => s.kind === 'human' && s.clientId === me);
  const o = lobby.options;
  return (
    <div className="menu">
      <h2>Table</h2>
      <div className="menu-card form">
        {lobby.seats.map((s, i) => (
          <div key={i} className="seat-row">
            {mySeat === i && !lobby.started ? (
              <ColorPicker
                value={s.color}
                taken={lobby.seats.map((x) => x.color)}
                onPick={(c) => session.setColor(c)}
              />
            ) : (
              <span className="swatch" style={{ background: colorById(s.color) }} />
            )}
            <span className="seat-name">
              {s.kind === 'bot' && <BotIcon size={18} />}
              {s.kind === 'bot' ? s.name : s.clientId ? s.name : 'Open seat'}
              {s.clientId === me && ' (you)'}
              {s.kind === 'human' && s.clientId && !s.connected && ' (offline)'}
            </span>
            {mySeat !== i && (!s.clientId || (lobby.started && !s.connected)) && (
              <button onClick={() => session.sit(i)}>Sit here</button>
            )}
            {mySeat === i && !lobby.started && <button onClick={() => session.stand()}>Stand up</button>}
            {isHost && s.kind === 'human' && s.clientId !== me && (
              <button onClick={() => session.setSeat(i, 'bot')}>Make bot</button>
            )}
            {isHost && s.kind === 'bot' && !lobby.started && (
              <button onClick={() => session.setSeat(i, 'human')}>Open for a person</button>
            )}
          </div>
        ))}
        <p className="hint">
          {lobby.clients.filter((c) => c.connected).length} connected:{' '}
          {lobby.clients
            .filter((c) => c.connected)
            .map((c) => c.name + (c.id === lobby.hostId ? ' (host)' : ''))
            .join(', ')}
        </p>
        {isHost && !lobby.started ? (
          <>
            <label>
              Players{' '}
              <select
                value={o.playerCount}
                onChange={(e) => session.setOptions({ playerCount: Number(e.target.value) as 3 | 4 })}
              >
                <option value={3}>3</option>
                <option value={4}>4</option>
              </select>
            </label>
            <label>
              Map{' '}
              <select
                value={o.mapKind}
                onChange={(e) => session.setOptions({ mapKind: e.target.value as MapKind })}
              >
                {MAP_KINDS.map(([k, l]) => (
                  <option key={k} value={k}>
                    {l}
                  </option>
                ))}
              </select>
            </label>
            <BiomePicker value={o.biome} onChange={(b) => session.setOptions({ biome: b })} />
            <label>
              Points to win{' '}
              <input
                type="number"
                min={3}
                max={20}
                value={o.victoryPoints}
                onChange={(e) => session.setOptions({ victoryPoints: Number(e.target.value) })}
              />
            </label>
            <label>
              Turn timer{' '}
              <select
                value={o.turnSeconds}
                onChange={(e) => session.setOptions({ turnSeconds: Number(e.target.value) })}
              >
                {TURN_SECONDS_CHOICES.map((t) => (
                  <option key={t} value={t}>
                    {t === 0 ? 'Off' : `${t} seconds`}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Bot skill{' '}
              <select
                value={o.botLevel}
                onChange={(e) => session.setOptions({ botLevel: e.target.value as BotLevel })}
              >
                <option value="easy">Easy</option>
                <option value="normal">Normal</option>
              </select>
            </label>
            <label>
              Bot speed{' '}
              <select
                value={o.botDelayMs}
                onChange={(e) => session.setOptions({ botDelayMs: Number(e.target.value) })}
              >
                <option value={1500}>Slow</option>
                <option value={900}>Normal</option>
                <option value={300}>Fast</option>
                <option value={60}>Instant</option>
              </select>
            </label>
            <button className="primary" onClick={() => session.start()}>
              Start game
            </button>
          </>
        ) : (
          <p>
            {lobby.started
              ? 'The game is running. Take a free seat to join it.'
              : `Waiting for the host to start… (${o.playerCount} players, ${BIOMES[o.biome].name}, first to ${o.victoryPoints})`}
          </p>
        )}
        {isHost && lobby.started && (
          <button onClick={() => session.backToLobby()}>End this game and set up a new one</button>
        )}
        {session.lastError && <p className="error">{session.lastError.message}</p>}
        <button onClick={onBack}>Leave</button>
      </div>
    </div>
  );
}

function BiomePicker({ value, onChange }: { value: BiomeId; onChange: (b: BiomeId) => void }) {
  return (
    <>
      <label>
        Island{' '}
        <select value={value} onChange={(e) => onChange(e.target.value as BiomeId)}>
          {BIOME_IDS.map((id) => (
            <option key={id} value={id}>
              {BIOMES[id].name}
            </option>
          ))}
        </select>
      </label>
      <p className="hint biome-blurb">{BIOMES[value].blurb}</p>
    </>
  );
}

/** Main-menu entry to the theatre: pick a saved game log (from "Copy log" or the server's logs folder). */
function TheatreOpener({ onOpen }: { onOpen: (s: ReplaySession) => void }) {
  const [err, setErr] = useState('');
  return (
    <>
      <label className="file-btn">
        Theatre: watch a game back
        <input
          type="file"
          accept=".json,application/json"
          onChange={async (e) => {
            const file = e.target.files?.[0];
            if (!file) return;
            try {
              onOpen(ReplaySession.fromJson(await file.text()));
            } catch (x) {
              setErr(x instanceof Error ? x.message : String(x));
            }
          }}
        />
      </label>
      {err && <p className="error">{err}</p>}
    </>
  );
}
