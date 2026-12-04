/** Start menu, local new-game form, and the network lobby. */
import { isDiscord, openDiscordInvite } from '../discord/discord';
import { curtainOn, setCurtainOn } from './Game';
import { Suspense, useState, useSyncExternalStore, type CSSProperties } from 'react';
import { MenuBackdrop } from './Backdrop';
import { FairnessBadge, readCode } from './BoardCode';
import { IslandLook, MapPicker } from './MapPicker';
import { SetupShell } from './SetupShell';
import { RuleBadges } from './OpenTables';
import { RuleSetPicker } from './RuleSets';
import { RuleExtras, type ExtraRules } from './RuleExtras';

/** The rules solo offers a set for (no card tracker or random steals; the timer stays yours). */
const SOLO_RULES = [
  'victoryPoints',
  'discardLimit',
  'dice',
  'robberToll',
  'friendlyRobber',
  'pairedExtremes',
  'startingResources',
  'devCardMix',
  'seatBidding',
] as const;
import { webglAvailable } from '../render/webgl';
import {
  DEFAULT_CONFIG,
  generateMap,
  mapSizeFor,
  placementFor,
  type IslandChoice,
  type BiomeId,
  type BotLevel,
  BOT_LEVELS,
  BOT_LEVEL_NAMES,
  isBotLevel,
  type MapKind,
} from '@webtan/engine';

const BOT_LEVEL_CHOICES = Object.keys(BOT_LEVELS) as BotLevel[];
import { LocalSession, clearSave } from '../session/local';
import { ReplaySession } from '../session/replay';
import type { NetSession } from '../session/net';
import { secureSeed, type SeatInfo } from '../session/types';
import {
  PLAYER_COLOR_NAMES,
  TURN_SECONDS_CHOICES,
  changedRules,
  mapName,
  pickRules,
  ruleBadges,
  type RoomOptions,
} from '@webtan/protocol';
import { BotIcon } from './icons';
import { colorById } from './theme';
import { loadProfile } from '../profile';
import { account } from '../account/account';
import { friends } from '../account/friends';
import { PlayerCard, ReliabilityDot } from './profile/PlayerCard';
import { PlatformIcon } from './PlatformIcon';

const COLOR_NAMES: readonly string[] = PLAYER_COLOR_NAMES;

/** Round colour swatches; the picked one is ringed. Colours used by other seats are marked but still clickable (they swap). */
export function ColorPicker({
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

/** Human or a bot level, as chips (visual review proposal 2): one tap, every choice in sight. */
function WhoPlays({
  seat,
  value,
  onPick,
}: {
  seat: number;
  value: 'human' | BotLevel;
  onPick: (v: 'human' | BotLevel) => void;
}) {
  const choices: ('human' | BotLevel)[] = ['human', ...BOT_LEVEL_CHOICES];
  return (
    <span className="who-plays" role="radiogroup" aria-label={`Seat ${seat + 1}: who plays`}>
      {choices.map((c) => (
        <button
          key={c}
          type="button"
          role="radio"
          aria-checked={c === value}
          className={c === value ? 'on' : ''}
          onClick={() => onPick(c)}
        >
          {c === 'human' ? 'Human' : BOT_LEVEL_NAMES[c]}
        </button>
      ))}
    </span>
  );
}

export function NewLocalGame({
  onStart,
  onBack,
  startCode,
}: {
  onStart: (s: LocalSession) => void;
  onBack: () => void;
  /** A board to play (from the map workshop's Try against bots, D216). */
  startCode?: string;
}) {
  const [count, setCount] = useState<2 | 3 | 4 | 5 | 6>(4);
  const [kinds, setKinds] = useState<('human' | 'bot')[]>(['human', 'bot', 'bot', 'bot', 'bot', 'bot']);
  /** Each bot's own difficulty (owner 2026-12-05: "each bot to have their own difficulty"). */
  const [levels, setLevels] = useState<BotLevel[]>(Array<BotLevel>(6).fill('normal'));
  const [curtain, setCurtain] = useState(curtainOn);
  // Seat 1 starts as you: your profile name and colour (the other seats take the next free colours).
  const [colors, setColors] = useState(() => {
    const mine = loadProfile().color % COLOR_NAMES.length;
    return [mine, ...[...COLOR_NAMES.keys()].filter((c) => c !== mine)].slice(0, 6);
  });
  const [names, setNames] = useState(() => [
    loadProfile().name || COLOR_NAMES[colors[0]!]!,
    ...colors.slice(1).map((c) => `${COLOR_NAMES[c]} bot`),
  ]);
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
  const [useCode, setUseCode] = useState(!!startCode);
  const [boardCode, setBoardCode] = useState(startCode ?? '');
  const coded = useCode ? readCode(boardCode).map : null;
  const [turnSeconds, setTurnSeconds] = useState(0);
  const [vp, setVp] = useState(10);
  const [robberToll, setRobberToll] = useState(false);
  const [friendlyRobber, setFriendlyRobber] = useState(false);
  const [discardLimit, setDiscardLimit] = useState(7);
  const [islandSize, setIslandSize] = useState<IslandChoice>('auto');
  const [dice, setDice] = useState<'random' | 'balanced'>('random');
  const [extras, setExtras] = useState<ExtraRules>({
    pairedExtremes: false,
    startingResources: 'second',
    devCardMix: null,
    seatBidding: false,
  });
  const [delay, setDelay] = useState(900);
  const [err, setErr] = useState('');

  const start = () => {
    try {
      if (useCode && !coded) return setErr('Paste a board code first, or pick another map.');
      const s = seed.trim() || secureSeed();
      const config = {
        ...DEFAULT_CONFIG,
        playerCount: count,
        victoryPoints: vp,
        discardLimit,
        robberToll,
        friendlyRobber,
        dice,
        ...extras,
        numberPlacement: placementFor(mapKind),
      };
      const seats: SeatInfo[] = Array.from({ length: count }, (_, i) => ({
        name: names[i]!.trim() || `${COLOR_NAMES[colors[i]!]}`,
        kind: kinds[i]!,
        ...(kinds[i] === 'bot' ? { level: levels[i]! } : {}),
        connected: true,
        color: colors[i]!,
      }));
      clearSave();
      onStart(
        LocalSession.create(
          config,
          coded ?? generateMap(mapKind, s, { biome, size: mapSizeFor(count, islandSize) }),
          s,
          seats,
          delay,
          'normal',
          turnSeconds,
        ),
      );
    } catch (e) {
      setErr(String(e));
    }
  };

  const duel = count === 2;
  /** How many "More options" differ from the standard game (the duel's own defaults count as standard). */
  const changed = [
    vp !== (duel ? 15 : 10),
    discardLimit !== (duel ? 9 : 7),
    friendlyRobber !== duel,
    dice !== 'random',
    extras.pairedExtremes,
    extras.startingResources !== 'second',
    extras.devCardMix !== null,
    extras.seatBidding && count === 2,
    robberToll,
    turnSeconds !== 0,
    delay !== 900,
    seed.trim() !== '',
  ].filter(Boolean).length;
  const humans = kinds.slice(0, count).filter((k) => k === 'human').length;
  const islandName = useCode ? (coded ? 'Board from a code' : 'Board code') : mapName(mapKind);
  return (
    <div className="new-game-screen">
      {webglAvailable() && (
        <Suspense fallback={null}>
          {/* a preview of the island you'll get: its type and size, a fresh layout each change */}
          <MenuBackdrop
            biome={biome}
            size={mapSizeFor(count, islandSize)}
            kind={mapKind}
            map={coded ?? undefined}
          />
        </Suspense>
      )}
      <div className="home-shade" />
      <div className="menu new-game">
        <SetupShell
          title="New game"
          first={startCode ? 'island' : undefined}
          tabs={[
            {
              id: 'players',
              label: 'Players',
              sub: `${count} at the table`,
              body: (
                <>
                  <label>
                    Players{' '}
                    <select
                      value={count}
                      onChange={(e) => {
                        const n = Number(e.target.value) as 2 | 3 | 4 | 5 | 6;
                        // RULES §1.9 duel preset (still editable below); leaving the duel restores the standard switches
                        if (n === 2) {
                          setVp(15);
                          setDiscardLimit(9);
                          setFriendlyRobber(true);
                        } else if (count === 2) {
                          setVp(10);
                          setDiscardLimit(7);
                          setFriendlyRobber(false);
                        }
                        setCount(n);
                      }}
                    >
                      <option value={2}>2 (duel: first to 15)</option>
                      <option value={3}>3</option>
                      <option value={4}>4</option>
                      <option value={5}>5 (large island)</option>
                      <option value={6}>6 (large island)</option>
                    </select>
                  </label>
                  <div className="seat-grid">
                    {Array.from({ length: count }, (_, i) => (
                      <div
                        key={i}
                        className={`seat-card ${kinds[i] === 'bot' ? 'bot' : 'human'}`}
                        style={{ '--pc': colorById(colors[i]!) } as CSSProperties}
                      >
                        <div className="seat-card-top">
                          <span className="seat-badge" aria-hidden>
                            {kinds[i] === 'bot' ? <BotIcon /> : i + 1}
                          </span>
                          <input
                            className="seat-name"
                            aria-label={`Seat ${i + 1} name`}
                            value={names[i]}
                            maxLength={20}
                            onChange={(e) => setNames(names.map((n, j) => (j === i ? e.target.value : n)))}
                          />
                        </div>
                        <ColorPicker
                          value={colors[i]!}
                          taken={colors.slice(0, count)}
                          onPick={(c) => pickColor(i, c)}
                        />
                        <WhoPlays
                          seat={i}
                          value={kinds[i] === 'bot' ? levels[i]! : 'human'}
                          onPick={(v) => {
                            const k = v === 'human' ? 'human' : 'bot';
                            if (isBotLevel(v)) setLevels(levels.map((x, j) => (j === i ? v : x)));
                            if (k === kinds[i]) return;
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
                        />
                      </div>
                    ))}
                  </div>
                  {kinds.slice(0, count).filter((k) => k === 'human').length >= 2 && (
                    <label
                      className="check"
                      title="Between two people sharing this device, cover the screen so nobody sees the next player's cards"
                    >
                      <input
                        type="checkbox"
                        checked={curtain}
                        onChange={(e) => {
                          setCurtainOn(e.target.checked);
                          setCurtain(e.target.checked);
                        }}
                      />{' '}
                      Hide each player's cards when passing the device
                    </label>
                  )}
                </>
              ),
            },
            {
              id: 'island',
              label: 'Island',
              sub: islandName,
              body: (
                <>
                  <MapPicker
                    kind={mapKind}
                    code={boardCode}
                    useCode={useCode}
                    onKind={setMapKind}
                    onCode={setBoardCode}
                    onUseCode={setUseCode}
                    players={count}
                  />
                  {!useCode && !mapKind.startsWith('shelf:') && (
                    <IslandLook biome={biome} size={islandSize} onBiome={setBiome} onSize={setIslandSize} />
                  )}
                </>
              ),
            },
            {
              id: 'rules',
              label: 'Rules',
              sub: changed === 0 ? 'Standard' : `${changed} changed`,
              body: (
                <>
                  <RuleSetPicker
                    players={count}
                    fields={SOLO_RULES}
                    rules={{
                      victoryPoints: vp,
                      discardLimit: discardLimit as 7 | 9,
                      dice,
                      robberToll,
                      friendlyRobber,
                      robberSteal: 'choose',
                      turnSeconds,
                      cardTracker: false,
                      ...extras,
                    }}
                    onApply={(r) => {
                      // solo keeps its own timer (off unless you pick one below)
                      setVp(r.victoryPoints);
                      setDiscardLimit(r.discardLimit);
                      setDice(r.dice);
                      setRobberToll(r.robberToll);
                      setFriendlyRobber(r.friendlyRobber);
                      setExtras({
                        pairedExtremes: r.pairedExtremes,
                        startingResources: r.startingResources,
                        devCardMix: r.devCardMix,
                        seatBidding: r.seatBidding ?? false,
                      });
                    }}
                  />
                  <details className="more-options">
                    <summary>
                      More options <small>{changed === 0 ? 'standard rules' : `${changed} changed`}</small>
                    </summary>
                    <label>
                      Points to win{' '}
                      <input
                        type="number"
                        min={3}
                        max={20}
                        value={vp}
                        onChange={(e) => setVp(Number(e.target.value))}
                      />
                    </label>
                    <label title="On a 7, everyone holding more cards than this gives back half">
                      Discard on a 7 above{' '}
                      <select value={discardLimit} onChange={(e) => setDiscardLimit(Number(e.target.value))}>
                        <option value={7}>7 cards (standard)</option>
                        <option value={9}>9 cards (duel)</option>
                      </select>
                    </label>
                    <label title="Balanced: every dice pair comes up once before any repeats too much, so totals follow the true odds closely (less luck)">
                      Dice{' '}
                      <select value={dice} onChange={(e) => setDice(e.target.value as 'random' | 'balanced')}>
                        <option value="random">Random</option>
                        <option value="balanced">Balanced (less luck)</option>
                      </select>
                    </label>
                    <label title="Your group's house rule: whoever moves the robber collects that tile's resource every time it rolls, until someone moves it">
                      Robber{' '}
                      <select
                        value={robberToll ? 'toll' : 'block'}
                        onChange={(e) => setRobberToll(e.target.value === 'toll')}
                      >
                        <option value="block">Blocks its tile (standard)</option>
                        <option value="toll">Collects a toll (house rule)</option>
                      </select>
                    </label>
                    <label title="Friendly robber: the robber can't be moved next to anyone with 2 points or fewer, so new players get a fair start">
                      Protect players on 2 points or fewer{' '}
                      <select
                        value={friendlyRobber ? 'yes' : 'no'}
                        onChange={(e) => setFriendlyRobber(e.target.value === 'yes')}
                      >
                        <option value="no">No</option>
                        <option value="yes">Yes (they can't be robbed)</option>
                      </select>
                    </label>
                    <RuleExtras
                      value={extras}
                      players={count}
                      onChange={(v) => setExtras({ ...extras, ...v })}
                    />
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
                      Bot speed{' '}
                      <select value={delay} onChange={(e) => setDelay(Number(e.target.value))}>
                        <option value={1500}>Slow</option>
                        <option value={900}>Normal</option>
                        <option value={350}>Fast</option>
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
                  </details>
                </>
              ),
            },
          ]}
          summary={
            <>
              {count} players ({humans === 1 ? 'you' : `${humans} people`}
              {count - humans > 0 ? ` and ${count - humans} bot${count - humans === 1 ? '' : 's'}` : ''}) on{' '}
              <b>{islandName}</b>, {changed === 0 ? 'standard rules' : `${changed} rules changed`}
              {err && <span className="error"> {err}</span>}
            </>
          }
          actions={
            <>
              <button className="primary" onClick={start}>
                Start
              </button>
              <button onClick={onBack}>Back</button>
            </>
          }
        />
      </div>
    </div>
  );
}

export function Lobby({ session, onBack }: { session: NetSession; onBack: () => void }) {
  // someone's player card (D144), by friend code
  const [card, setCard] = useState<string | null>(null);
  // the host's board code box (D212): only a real board is sent to the table
  const [codeOn, setCodeOn] = useState(!!session.lobby?.options.mapCode);
  const [codeDraft, setCodeDraft] = useState(session.lobby?.options.mapCode ?? '');
  useSyncExternalStore(session.subscribe, () => session.lobby);
  useSyncExternalStore(session.subscribe, () => session.status);
  useSyncExternalStore(session.subscribe, () => session.lastError);
  const lobby = session.lobby;
  if (session.noRoom) {
    return (
      <div className="menu">
        <p>{session.noRoom}</p>
        <button onClick={onBack}>Back</button>
      </div>
    );
  }
  if (session.status !== 'open' || !lobby) {
    return (
      <div className="menu">
        <p>{session.status === 'closed' ? 'Lost connection to the server, retrying…' : 'Connecting…'}</p>
        <button onClick={onBack}>Back</button>
      </div>
    );
  }
  const me = session.me;
  const isHost = lobby.hostId === me;
  const mySeat = lobby.seats.findIndex((s) => s.kind === 'human' && s.clientId === me);
  const o = lobby.options;
  // only the first seat you could take is the big orange one
  const firstFree = lobby.seats.findIndex((s) => !s.clientId || (lobby.started && !s.connected));
  const setup = isHost && !lobby.started;
  const invite = (
    <>
      <div className="hint people">
        <span>{lobby.clients.filter((c) => c.connected).length} connected:</span>
        {lobby.clients
          .filter((c) => c.connected)
          .map((c) => (
            <span key={c.id} className="person">
              {c.name}
              {c.id === lobby.hostId && ' (host)'}
              {c.id === me && ' (you)'}
              {isHost && c.id !== me && (
                <button
                  className="link-button"
                  title={`Remove ${c.name} from this table. They won't be able to rejoin it.`}
                  onClick={() => session.remove(c.id)}
                >
                  Remove
                </button>
              )}
            </span>
          ))}
      </div>
      {lobby.code !== 'LAN' && !lobby.started && <InviteFriends table={lobby.code} />}
    </>
  );
  return (
    <div className="new-game-screen lobby-screen">
      {webglAvailable() && (
        <Suspense fallback={null}>
          {/* the island this table will play on: its type and size (audit 02: the lobby like New game) */}
          <MenuBackdrop
            biome={o.biome}
            size={mapSizeFor(o.playerCount, o.islandSize)}
            kind={o.mapKind}
            map={o.mapCode ? (readCode(o.mapCode).map ?? undefined) : undefined}
          />
        </Suspense>
      )}
      <div className="home-shade" />
      <div className="menu new-game">
        {card && <PlayerCard code={card} onClose={() => setCard(null)} />}
        <SetupShell
          title={lobby.started ? 'Table: game running' : 'Table'}
          badge={
            o.ranked && (
              <span
                className="ranked-badge"
                title="Rated game: every seat a signed-in person, standard rules"
              >
                Ranked
              </span>
            )
          }
          top={
            <>
              {o.ranked && (
                <p className="hint">
                  Ranked: everyone must be signed in and no seat can be a bot. Leaving or going AFK places you
                  last and gives a short ranked cooldown.
                </p>
              )}
              {lobby.code !== 'LAN' && <TableCode code={lobby.code} />}
            </>
          }
          tabs={
            setup
              ? [
                  {
                    id: 'players',
                    label: 'Players',
                    sub: `${o.playerCount} at the table`,
                    body: (
                      <>
                        <label>
                          Players{' '}
                          <select
                            value={o.playerCount}
                            onChange={(e) => {
                              const n = Number(e.target.value) as RoomOptions['playerCount'];
                              // RULES §1.9 duel preset (still editable); leaving the duel restores the standard switches
                              session.setOptions(
                                n === 2
                                  ? {
                                      playerCount: 2,
                                      victoryPoints: 15,
                                      discardLimit: 9,
                                      friendlyRobber: true,
                                    }
                                  : o.playerCount === 2
                                    ? {
                                        playerCount: n,
                                        victoryPoints: 10,
                                        discardLimit: 7,
                                        friendlyRobber: false,
                                      }
                                    : { playerCount: n },
                              );
                            }}
                          >
                            <option value={2}>2 (duel: first to 15)</option>
                            <option value={3}>3</option>
                            <option value={4}>4</option>
                            <option value={5}>5 (large island)</option>
                            <option value={6}>6 (large island)</option>
                          </select>
                        </label>
                        <label title="Ranked: every seat a signed-in person, standard rules, a turn timer. The server rates the result; leaving or going AFK places you last and gives a short ranked cooldown.">
                          Ranked{' '}
                          <select
                            value={o.ranked ? 'yes' : 'no'}
                            onChange={(e) => session.setOptions({ ranked: e.target.value === 'yes' })}
                          >
                            <option value="no">No (casual)</option>
                            <option value="yes">Yes (rated, standard rules)</option>
                          </select>
                        </label>
                        {!o.ranked && (
                          <label title="Public: your table shows in Multiplayer > Open tables while it waits, so anyone can join a free seat. Set seats to Person for them to sit in.">
                            Public table{' '}
                            <select
                              value={o.listed ? 'yes' : 'no'}
                              onChange={(e) => session.setOptions({ listed: e.target.value === 'yes' })}
                            >
                              <option value="no">No (code only)</option>
                              <option value="yes">Yes (in Open tables)</option>
                            </select>
                          </label>
                        )}
                        <div className="seat-grid">
                          {lobby.seats.map((s, i) => {
                            const profile = s.clientId
                              ? lobby.clients.find((c) => c.id === s.clientId)?.profile
                              : undefined;
                            return (
                              <div
                                key={i}
                                className={`seat-card ${s.kind === 'bot' ? 'bot' : 'human'} ${s.clientId === me ? 'mine' : ''}`}
                                style={{ '--pc': colorById(s.color) } as CSSProperties}
                              >
                                <div className="seat-card-top">
                                  <span className="seat-badge" aria-hidden>
                                    {s.kind === 'bot' ? <BotIcon /> : i + 1}
                                  </span>
                                  <span className="seat-name">
                                    {s.kind === 'bot' ? (
                                      s.name
                                    ) : !s.clientId ? (
                                      <span className="seat-open">Open seat</span>
                                    ) : profile ? (
                                      <button
                                        className="link-btn"
                                        title="See their player card"
                                        onClick={() => setCard(profile)}
                                      >
                                        {s.name}
                                      </button>
                                    ) : (
                                      s.name
                                    )}
                                  </span>
                                  {s.kind === 'human' && (
                                    <PlatformIcon platform={s.platform} phone={s.phone} />
                                  )}
                                  {s.kind === 'human' && s.clientId && (
                                    <ReliabilityDot
                                      r={lobby.clients.find((c) => c.id === s.clientId)?.reliability}
                                    />
                                  )}
                                  {s.clientId === me && <span className="seat-tag">you</span>}
                                  {s.clientId && s.clientId === lobby.hostId && (
                                    <span className="seat-tag">host</span>
                                  )}
                                  {s.kind === 'human' && s.clientId && !s.connected && (
                                    <span className="seat-tag off">offline</span>
                                  )}
                                </div>
                                {mySeat === i && !lobby.started && (
                                  <ColorPicker
                                    value={s.color}
                                    taken={lobby.seats.map((x) => x.color)}
                                    onPick={(c) => session.setColor(c)}
                                  />
                                )}
                                <div className="seat-actions">
                                  {mySeat !== i && (!s.clientId || (lobby.started && !s.connected)) && (
                                    <button
                                      className={mySeat < 0 && i === firstFree ? 'primary' : ''}
                                      onClick={() => session.sit(i)}
                                    >
                                      Sit here
                                    </button>
                                  )}
                                  {mySeat === i && !lobby.started && (
                                    <button onClick={() => session.stand()}>Stand up</button>
                                  )}
                                  {isHost && s.kind === 'human' && s.clientId !== me && (
                                    <button onClick={() => session.setSeat(i, 'bot')}>Make bot</button>
                                  )}
                                  {s.kind === 'bot' &&
                                    (isHost && !lobby.started && !o.ranked ? (
                                      <select
                                        aria-label={`${s.name} difficulty`}
                                        value={s.level ?? o.botLevel}
                                        onChange={(e) => session.setBotLevel(i, e.target.value as BotLevel)}
                                      >
                                        {BOT_LEVEL_CHOICES.map((l) => (
                                          <option key={l} value={l}>
                                            {BOT_LEVEL_NAMES[l]}
                                          </option>
                                        ))}
                                      </select>
                                    ) : (
                                      <small className="hint">{BOT_LEVEL_NAMES[s.level ?? o.botLevel]}</small>
                                    ))}
                                  {isHost && s.kind === 'bot' && !lobby.started && (
                                    <button onClick={() => session.setSeat(i, 'human')}>
                                      Open for a person
                                    </button>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                        {invite}
                      </>
                    ),
                  },
                  {
                    id: 'island',
                    label: 'Island',
                    sub: o.mapCode ? 'Board from a code' : mapName(o.mapKind),
                    body: (
                      <>
                        <MapPicker
                          kind={o.mapKind}
                          code={codeDraft}
                          useCode={codeOn}
                          onKind={(k) => session.setOptions({ mapKind: k })}
                          onCode={(c) => {
                            setCodeDraft(c);
                            // only a real board reaches the server; the box says what's wrong meanwhile
                            if (readCode(c).map) session.setOptions({ mapCode: c.trim() });
                          }}
                          onUseCode={(on) => {
                            setCodeOn(on);
                            if (!on && o.mapCode) session.setOptions({ mapCode: '' });
                          }}
                          players={o.playerCount}
                        />
                        {lobby.lastBoard && o.mapCode !== lobby.lastBoard && (
                          <button
                            className="same-board"
                            title="Play the island from your last game again, with these rules"
                            onClick={() => {
                              setCodeOn(true);
                              setCodeDraft(lobby.lastBoard!);
                              session.setOptions({ mapCode: lobby.lastBoard! });
                            }}
                          >
                            Same board again
                          </button>
                        )}
                        {!codeOn && !o.mapKind.startsWith('shelf:') && (
                          <IslandLook
                            biome={o.biome}
                            size={o.islandSize}
                            onBiome={(b) => session.setOptions({ biome: b })}
                            onSize={(v) => session.setOptions({ islandSize: v })}
                          />
                        )}
                      </>
                    ),
                  },
                  {
                    id: 'rules',
                    label: 'Rules',
                    sub: o.ranked
                      ? 'Ranked'
                      : changedRules(pickRules(o), o.playerCount)
                        ? `${changedRules(pickRules(o), o.playerCount)} changed`
                        : 'Standard',
                    body: (
                      <>
                        {!o.ranked && (
                          <RuleSetPicker
                            players={o.playerCount}
                            rules={pickRules(o)}
                            onApply={(r) => session.setOptions(r)}
                          />
                        )}
                        <details className="more-options">
                          <summary>More options</summary>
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
                          <label title="Balanced: every dice pair comes up once before any repeats too much, so totals follow the true odds closely (less luck)">
                            Dice{' '}
                            <select
                              value={o.dice}
                              onChange={(e) =>
                                ((d: 'random' | 'balanced') => session.setOptions({ dice: d }))(
                                  e.target.value as 'random' | 'balanced',
                                )
                              }
                            >
                              <option value="random">Random</option>
                              <option value="balanced">Balanced (less luck)</option>
                            </select>
                          </label>
                          <label title="Your group's house rule: whoever moves the robber collects that tile's resource every time it rolls, until someone moves it">
                            Robber{' '}
                            <select
                              value={o.robberToll ? 'toll' : 'block'}
                              onChange={(e) =>
                                ((t: boolean) => session.setOptions({ robberToll: t }))(
                                  e.target.value === 'toll',
                                )
                              }
                            >
                              <option value="block">Blocks its tile (standard)</option>
                              <option value="toll">Collects a toll (house rule)</option>
                            </select>
                          </label>
                          <label title="Friendly robber: the robber can't be moved next to anyone with 2 points or fewer, so new players get a fair start">
                            Protect players on 2 points or fewer{' '}
                            <select
                              value={o.friendlyRobber ? 'yes' : 'no'}
                              onChange={(e) =>
                                ((t: boolean) => session.setOptions({ friendlyRobber: t }))(
                                  e.target.value === 'yes',
                                )
                              }
                            >
                              <option value="no">No</option>
                              <option value="yes">Yes (they can't be robbed)</option>
                            </select>
                          </label>
                          <RuleExtras
                            value={o}
                            players={o.playerCount}
                            onChange={(v) => session.setOptions(v)}
                          />
                          <label title="Card tracker: everyone can open a panel showing what each player is probably holding, worked out from what the whole table saw">
                            Card tracker{' '}
                            <select
                              value={(o.cardTracker ?? false) ? 'yes' : 'no'}
                              onChange={(e) => session.setOptions({ cardTracker: e.target.value === 'yes' })}
                            >
                              <option value="yes">On</option>
                              <option value="no">Off (keep count yourself)</option>
                            </select>
                          </label>
                          <label title="How many cards of each kind the bank has left">
                            Bank cards left{' '}
                            <select
                              value={(o.showBank ?? true) ? 'yes' : 'no'}
                              onChange={(e) => session.setOptions({ showBank: e.target.value === 'yes' })}
                            >
                              <option value="yes">Shown</option>
                              <option value="no">Hidden</option>
                            </select>
                          </label>
                          <label title="On a 7, everyone holding more cards than this gives back half">
                            Discard on a 7 above{' '}
                            <select
                              value={o.discardLimit}
                              onChange={(e) =>
                                session.setOptions({ discardLimit: Number(e.target.value) as 7 | 9 })
                              }
                            >
                              <option value={7}>7 cards (standard)</option>
                              <option value={9}>9 cards (duel)</option>
                            </select>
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
                            All bots{' '}
                            <select
                              value={o.botLevel}
                              onChange={(e) => session.setOptions({ botLevel: e.target.value as BotLevel })}
                            >
                              {BOT_LEVEL_CHOICES.map((l) => (
                                <option key={l} value={l}>
                                  {BOT_LEVEL_NAMES[l]}
                                </option>
                              ))}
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
                              <option value={350}>Fast</option>
                              <option value={60}>Instant</option>
                            </select>
                          </label>
                        </details>
                      </>
                    ),
                  },
                ]
              : [
                  {
                    id: 'table',
                    label: 'Table',
                    body: (
                      <>
                        <div className="seat-grid">
                          {lobby.seats.map((s, i) => {
                            const profile = s.clientId
                              ? lobby.clients.find((c) => c.id === s.clientId)?.profile
                              : undefined;
                            return (
                              <div
                                key={i}
                                className={`seat-card ${s.kind === 'bot' ? 'bot' : 'human'} ${s.clientId === me ? 'mine' : ''}`}
                                style={{ '--pc': colorById(s.color) } as CSSProperties}
                              >
                                <div className="seat-card-top">
                                  <span className="seat-badge" aria-hidden>
                                    {s.kind === 'bot' ? <BotIcon /> : i + 1}
                                  </span>
                                  <span className="seat-name">
                                    {s.kind === 'bot' ? (
                                      s.name
                                    ) : !s.clientId ? (
                                      <span className="seat-open">Open seat</span>
                                    ) : profile ? (
                                      <button
                                        className="link-btn"
                                        title="See their player card"
                                        onClick={() => setCard(profile)}
                                      >
                                        {s.name}
                                      </button>
                                    ) : (
                                      s.name
                                    )}
                                  </span>
                                  {s.kind === 'human' && (
                                    <PlatformIcon platform={s.platform} phone={s.phone} />
                                  )}
                                  {s.kind === 'human' && s.clientId && (
                                    <ReliabilityDot
                                      r={lobby.clients.find((c) => c.id === s.clientId)?.reliability}
                                    />
                                  )}
                                  {s.clientId === me && <span className="seat-tag">you</span>}
                                  {s.clientId && s.clientId === lobby.hostId && (
                                    <span className="seat-tag">host</span>
                                  )}
                                  {s.kind === 'human' && s.clientId && !s.connected && (
                                    <span className="seat-tag off">offline</span>
                                  )}
                                </div>
                                {mySeat === i && !lobby.started && (
                                  <ColorPicker
                                    value={s.color}
                                    taken={lobby.seats.map((x) => x.color)}
                                    onPick={(c) => session.setColor(c)}
                                  />
                                )}
                                <div className="seat-actions">
                                  {mySeat !== i && (!s.clientId || (lobby.started && !s.connected)) && (
                                    <button
                                      className={mySeat < 0 && i === firstFree ? 'primary' : ''}
                                      onClick={() => session.sit(i)}
                                    >
                                      Sit here
                                    </button>
                                  )}
                                  {mySeat === i && !lobby.started && (
                                    <button onClick={() => session.stand()}>Stand up</button>
                                  )}
                                  {isHost && s.kind === 'human' && s.clientId !== me && (
                                    <button onClick={() => session.setSeat(i, 'bot')}>Make bot</button>
                                  )}
                                  {s.kind === 'bot' &&
                                    (isHost && !lobby.started && !o.ranked ? (
                                      <select
                                        aria-label={`${s.name} difficulty`}
                                        value={s.level ?? o.botLevel}
                                        onChange={(e) => session.setBotLevel(i, e.target.value as BotLevel)}
                                      >
                                        {BOT_LEVEL_CHOICES.map((l) => (
                                          <option key={l} value={l}>
                                            {BOT_LEVEL_NAMES[l]}
                                          </option>
                                        ))}
                                      </select>
                                    ) : (
                                      <small className="hint">{BOT_LEVEL_NAMES[s.level ?? o.botLevel]}</small>
                                    ))}
                                  {isHost && s.kind === 'bot' && !lobby.started && (
                                    <button onClick={() => session.setSeat(i, 'human')}>
                                      Open for a person
                                    </button>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                        {invite}
                        <p>
                          {lobby.started
                            ? 'The game is running. Take a free seat to join it.'
                            : `Waiting for the host to start… (${o.playerCount} players)`}
                        </p>
                        <RuleBadges badges={ruleBadges(o)} />
                        {o.mapCode && readCode(o.mapCode).map && (
                          <FairnessBadge map={readCode(o.mapCode).map!} players={o.playerCount} />
                        )}
                      </>
                    ),
                  },
                ]
          }
          summary={
            <>
              {lobby.seats.filter((x) => x.clientId).length} of {o.playerCount} seats taken
              {session.lastError && <span className="error"> {session.lastError.message}</span>}
            </>
          }
          actions={
            <>
              {setup && (
                <button className="primary lobby-start" onClick={() => session.start()}>
                  Start game
                </button>
              )}
              {isHost && lobby.started && (
                <button onClick={() => session.backToLobby()}>End this game and set up a new one</button>
              )}
              <button onClick={onBack}>Leave</button>
            </>
          }
        />
      </div>
    </div>
  );
}

/** Main-menu entry to the theatre: pick a saved game log (from "Copy log" or the server's logs folder). */
export function TheatreOpener({ onOpen }: { onOpen: (s: ReplaySession) => void }) {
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

/** The join code, big and easy to read out, with a copy button (friends type it on the Online screen). */
/** Online friends you can invite to this table (signed-in players only; account/friends.ts). */
function InviteFriends({ table }: { table: string }) {
  const signedIn = useSyncExternalStore(account.subscribe, () => account.state.status === 'in');
  const list = useSyncExternalStore(friends.subscribe, () => friends.state);
  const [sent, setSent] = useState<Record<string, 'sent' | string>>({});
  // Always shown (owner 2026-12-02 never saw it when nobody was online): Discord's own invite inside Discord,
  // the friends list when signed in, and the table code for anyone else.
  const here = signedIn ? list.friends.filter((f) => f.online && f.table !== table) : [];
  return (
    <div className="menu-card invite-friends">
      <b>Invite friends</b>
      {isDiscord() && (
        <button className="primary" onClick={() => void openDiscordInvite()}>
          Invite from Discord
        </button>
      )}
      <p className="hint">
        Anyone can join with the table code <b>{table}</b>: in a browser at {location.host}, or in Discord
        (Online, Join with code).
      </p>
      {signedIn && !here.length && <p className="hint">None of your friends are online right now.</p>}
      {!signedIn && (
        <p className="hint">Sign in (Profile, Account) to invite friends from your friends list.</p>
      )}
      <ul className="fr-list">
        {here.map((f) => (
          <li key={f.friendCode} className="online">
            <span className="fr-dot" aria-hidden />
            <span className="fr-name">{f.name}</span>
            {sent[f.friendCode] === 'sent' ? (
              <span className="fr-where">Invited</span>
            ) : (
              <button
                onClick={() =>
                  friends.act('invite', f.friendCode, table).then(
                    () => setSent((s) => ({ ...s, [f.friendCode]: 'sent' })),
                    (e: unknown) =>
                      setSent((s) => ({ ...s, [f.friendCode]: e instanceof Error ? e.message : 'Failed' })),
                  )
                }
              >
                {sent[f.friendCode] ?? 'Invite'}
              </button>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

function TableCode({ code }: { code: string }) {
  const [copied, setCopied] = useState<'no' | 'copied' | 'failed'>('no');
  return (
    <div className="table-code">
      <span>Table code</span>
      <b>{code}</b>
      <button
        onClick={() => {
          // the clipboard is missing on plain-http LAN addresses, and may be refused: say so
          if (!navigator.clipboard) return setCopied('failed');
          navigator.clipboard.writeText(code).then(
            () => setCopied('copied'),
            () => setCopied('failed'),
          );
        }}
      >
        {copied === 'copied' ? 'Copied' : copied === 'failed' ? 'Copy blocked: read it out' : 'Copy'}
      </button>
      <small>Friends open Online, choose Join with code, and type this.</small>
    </div>
  );
}

/** Island size (owner wishlist "pick island size"): automatic, or either island for any number of players. */
