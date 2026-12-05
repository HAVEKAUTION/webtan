/** Start menu, local new-game form, and the network lobby. */
import { curtainOn, setCurtainOn } from './Game';
import { Suspense, useState, type CSSProperties } from 'react';
import { MenuBackdrop } from './Backdrop';
import { readCode } from './BoardCode';
import { IslandLook, MapPicker } from './MapPicker';
import { SetupShell } from './SetupShell';
import { RuleSetPicker } from './RuleSets';
import { RuleExtras, type ExtraRules } from './RuleExtras';
import { webglAvailable } from '../render/webgl';
import {
  DEFAULT_CONFIG,
  generateMap,
  mapSizeFor,
  placementFor,
  type IslandChoice,
  type BiomeId,
  type BotLevel,
  BOT_LEVEL_NAMES,
  isBotLevel,
  type MapKind,
} from '@webtan/engine';
import { LocalSession, clearSave } from '../session/local';
import { secureSeed, type SeatInfo } from '../session/types';
import { mapName } from '@webtan/protocol';
import { BotIcon } from './icons';
import { colorById } from './theme';
import { loadProfile } from '../profile';
import { Select } from './Select';
import { TurnTimerPicker } from './TurnTimerPicker';
import { BOT_LEVEL_CHOICES, COLOR_NAMES, ColorPicker } from './MenuParts';
export { Lobby } from './Lobby';
export { ColorPicker } from './MenuParts';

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
  startMap,
}: {
  onStart: (s: LocalSession) => void;
  onBack: () => void;
  /** A board to play (from the map workshop's Try against bots, D216). */
  startCode?: string;
  /** A map to start on (Map workshop's Play, D256). */
  startMap?: MapKind;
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
  const [mapKind, setMapKind] = useState<MapKind>(startMap ?? 'randomConstrained');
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
        specialBuild: true, // RULES §4.4 (D267): only takes effect with 5 or 6 players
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
                    <Select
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
                    </Select>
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
                      <Select value={discardLimit} onChange={(e) => setDiscardLimit(Number(e.target.value))}>
                        <option value={7}>7 cards (standard)</option>
                        <option value={9}>9 cards (duel)</option>
                      </Select>
                    </label>
                    <label title="Balanced: every dice pair comes up once before any repeats too much, so totals follow the true odds closely (less luck)">
                      Dice{' '}
                      <Select value={dice} onChange={(e) => setDice(e.target.value as 'random' | 'balanced')}>
                        <option value="random">Random</option>
                        <option value="balanced">Balanced (less luck)</option>
                      </Select>
                    </label>
                    <label title="Your group's house rule: whoever moves the robber collects that tile's resource every time it rolls, until someone moves it">
                      Robber{' '}
                      <Select
                        value={robberToll ? 'toll' : 'block'}
                        onChange={(e) => setRobberToll(e.target.value === 'toll')}
                      >
                        <option value="block">Blocks its tile (standard)</option>
                        <option value="toll">Collects a toll (house rule)</option>
                      </Select>
                    </label>
                    <label title="Friendly robber: the robber can't be moved next to anyone with 2 points or fewer, so new players get a fair start">
                      Protect players on 2 points or fewer{' '}
                      <Select
                        value={friendlyRobber ? 'yes' : 'no'}
                        onChange={(e) => setFriendlyRobber(e.target.value === 'yes')}
                      >
                        <option value="no">No</option>
                        <option value="yes">Yes (they can't be robbed)</option>
                      </Select>
                    </label>
                    <RuleExtras
                      value={extras}
                      players={count}
                      onChange={(v) => setExtras({ ...extras, ...v })}
                    />
                    <label>
                      Turn timer <TurnTimerPicker value={turnSeconds} onChange={setTurnSeconds} />
                    </label>
                    <label>
                      Bot speed{' '}
                      <Select value={delay} onChange={(e) => setDelay(Number(e.target.value))}>
                        <option value={1500}>Slow</option>
                        <option value={900}>Normal</option>
                        <option value={350}>Fast</option>
                        <option value={30}>Instant</option>
                      </Select>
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
