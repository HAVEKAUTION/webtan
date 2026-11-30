/** The in-game screen: board + HUD. All legality comes from the engine's LegalSummary. */
import { useEffect, useState, useSyncExternalStore } from 'react';
import {
  RESOURCES,
  emptyCounts,
  totalCards,
  type Action,
  type DevCard,
  type LegalSummary,
  type PlayerView,
  type Resource,
  type ResourceCounts,
} from '@webtan/engine';
import type { Session, Snapshot } from '../session/types';
import { Board, type BoardTargets } from './Board';
import { ActivityToasts, CostsCard, DevCards, DiceStats, EventLog, Hand, PlayerPanels, nameFn } from './Hud';
import { cardsText } from './eventText';
import { RESOURCE_ICON, RESOURCE_NAME, playerColor } from './theme';

type BuildMode = 'road' | 'settlement' | 'city' | null;
type Dialog = 'bank' | 'trade' | 'yearOfPlenty' | 'monopoly' | null;

/** Which seat this screen acts for. Online: yours. Hot-seat: the human seat the game is waiting on. */
function actingSeat(snap: Snapshot, session: Session): number | null {
  if (snap.mySeat !== null) return snap.mySeat;
  if (session.mode === 'net') return null;
  const waiting = snap.legal.findIndex((l) => l && l.mustAct && l.player !== snap.view.turn.active);
  if (waiting >= 0) return waiting;
  const active = snap.view.turn.active;
  if (snap.legal[active]) return active;
  return null;
}

export function Game({ session, onExit }: { session: Session; onExit: () => void }) {
  const snap = useSyncExternalStore(session.subscribe, session.getSnapshot);
  const [buildSel, setBuildSel] = useState<{ mode: BuildMode; key: string }>({ mode: null, key: '' });
  const [dialog, setDialog] = useState<Dialog>(null);
  const [dismissed, setDismissed] = useState<number | null>(null);

  // Errors show for a few seconds.
  const errorId = snap?.error?.id ?? null;
  useEffect(() => {
    if (errorId === null) return;
    const t = setTimeout(() => setDismissed(errorId), 3500);
    return () => clearTimeout(t);
  }, [errorId]);
  const toast = snap?.error && snap.error.id !== dismissed ? snap.error.message : null;

  // Build mode only lasts while the same player is in the same phase.
  const buildKey = snap ? `${snap.view.turn.active}:${snap.view.phase.kind}:${snap.view.actionCount}` : '';
  const build: BuildMode = buildSel.key === buildKey ? buildSel.mode : null;
  const setBuild = (mode: BuildMode) => setBuildSel({ mode, key: buildKey });

  if (!snap) return <div className="center-msg">Waiting for the game…</div>;
  const { view, seats } = snap;
  const names = nameFn(seats);
  const seat = actingSeat(snap, session);
  const legal: LegalSummary | null = seat === null ? null : (snap.legal[seat] ?? null);
  const me = seat === null ? null : view.players[seat]!;
  const hand = me?.resources ?? emptyCounts();
  const act = (a: Action) => session.dispatch(a);
  const phase = view.phase;
  const activeName = names(view.turn.active);
  const isMyTurn = seat !== null && view.turn.active === seat;

  // ---- board targets
  const targets: BoardTargets = {};
  if (legal) {
    if (phase.kind === 'setup' || phase.kind === 'roadBuilding') {
      targets.vertices = legal.settlementVertices;
      targets.edges = legal.roadEdges;
    } else if (phase.kind === 'main') {
      if (build === 'road') targets.edges = legal.roadEdges;
      if (build === 'settlement') targets.vertices = legal.settlementVertices;
      if (build === 'city') targets.vertices = legal.cityVertices;
    } else if (phase.kind === 'moveRobber') {
      targets.hexes = legal.robberHexes;
    } else if (phase.kind === 'steal') {
      targets.victims = legal.stealCandidates;
    }
  }
  const onVertex = (v: number) => {
    if (seat === null) return;
    if (phase.kind === 'setup' || build === 'settlement')
      act({ type: 'buildSettlement', player: seat, vertex: v });
    else if (build === 'city') act({ type: 'buildCity', player: seat, vertex: v });
    setBuild(null);
  };
  const onEdge = (e: number) => {
    if (seat === null) return;
    act({ type: 'buildRoad', player: seat, edge: e });
    if (phase.kind === 'main') setBuild(null);
  };

  return (
    <div className="game">
      <header className="topbar">
        <button className="ghost" onClick={onExit}>
          ☰ Menu
        </button>
        <div className="status">{statusLine(view, legal, names, seat, session.mode === 'local')}</div>
        <LogButtons session={session} />
      </header>

      <aside className="left">
        <PlayerPanels view={view} seats={seats} mySeat={seat} />
        <DiceStats rolls={view.stats.rolls} />
      </aside>

      <main className="board-wrap">
        <Board
          view={view}
          targets={targets}
          activeColor={playerColor(seat ?? view.turn.active)}
          onVertex={onVertex}
          onEdge={onEdge}
          onHex={(h) => seat !== null && act({ type: 'moveRobber', player: seat, hex: h })}
          onVictim={(p) => seat !== null && act({ type: 'steal', player: seat, victim: p })}
        />
        <ActivityToasts feed={snap.feed} names={names} />
        {toast && <div className="error-toast">{toast}</div>}
        {view.turn.dice && (
          <div className="dice">
            <span className="die">{view.turn.dice[0]}</span>
            <span className="die">{view.turn.dice[1]}</span>
          </div>
        )}
        <CostsCard />
      </main>

      <aside className="right">
        <EventLog feed={snap.feed} names={names} />
      </aside>

      <footer className="bottom">
        {me && seat !== null && (
          <div className="me" style={{ borderColor: playerColor(seat) }}>
            <div className="me-name">
              <span className="swatch" style={{ background: playerColor(seat) }} />
              {names(seat)} {session.mode === 'local' && <small>(your hand)</small>}
            </div>
            <Hand hand={hand} />
            <DevCards
              cards={me.devCards ?? []}
              fresh={me.newDevCards ?? []}
              playable={legal?.playable ?? {}}
              onPlay={(c: DevCard) => {
                if (c === 'knight') act({ type: 'playKnight', player: seat });
                else if (c === 'roadBuilding') act({ type: 'playRoadBuilding', player: seat });
                else if (c === 'yearOfPlenty') setDialog('yearOfPlenty');
                else if (c === 'monopoly') setDialog('monopoly');
              }}
            />
          </div>
        )}
        {legal && seat !== null && (
          <ActionBar
            legal={legal}
            view={view}
            seat={seat}
            build={build}
            setBuild={setBuild}
            openDialog={setDialog}
            names={names}
            act={act}
          />
        )}
        {!legal && <div className="waiting">Watching: {activeName}'s turn</div>}
        {legal && !isMyTurn && !legal.mustAct && <div className="waiting">Waiting for {activeName}…</div>}
      </footer>

      {legal && seat !== null && legal.discardCount > 0 && (
        <DiscardDialog
          key={`d${view.actionCount}`}
          hand={hand}
          count={legal.discardCount}
          name={names(seat)}
          onDone={(resources) => act({ type: 'discard', player: seat, resources })}
        />
      )}
      {legal && seat !== null && view.tradeOffer && (
        <OfferPanel view={view} legal={legal} seat={seat} names={names} act={act} />
      )}
      {dialog === 'bank' && legal && seat !== null && (
        <BankDialog
          legal={legal}
          hand={hand}
          bank={view.bank}
          onClose={() => setDialog(null)}
          onTrade={(give, get) => act({ type: 'bankTrade', player: seat, give, get })}
        />
      )}
      {dialog === 'trade' && seat !== null && (
        <TradeDialog
          view={view}
          seat={seat}
          hand={hand}
          names={names}
          onClose={() => setDialog(null)}
          onPropose={(give, get, to) => {
            act({ type: 'proposeTrade', player: seat, give, get, to });
            setDialog(null);
          }}
        />
      )}
      {dialog === 'yearOfPlenty' && seat !== null && (
        <PickDialog
          title="Year of Plenty: take 2 resources"
          picks={2}
          bank={view.bank}
          onClose={() => setDialog(null)}
          onDone={(rs) => {
            act({ type: 'playYearOfPlenty', player: seat, resources: rs });
            setDialog(null);
          }}
        />
      )}
      {dialog === 'monopoly' && seat !== null && (
        <PickDialog
          title="Monopoly: name a resource"
          picks={1}
          onClose={() => setDialog(null)}
          onDone={(rs) => {
            act({ type: 'playMonopoly', player: seat, resource: rs[0]! });
            setDialog(null);
          }}
        />
      )}
      {view.winner !== null && (
        <div className="overlay">
          <div className="dialog win">
            <h2>🏆 {names(view.winner)} wins!</h2>
            <p>Final scores:</p>
            <ul>
              {view.turnOrder.map((p) => (
                <li key={p}>
                  <span className="swatch" style={{ background: playerColor(p) }} />
                  {names(p)}: {view.players[p]!.totalPoints ?? view.players[p]!.publicPoints} points
                </li>
              ))}
            </ul>
            <button onClick={onExit}>{session.mode === 'net' ? 'Back to the table' : 'Back to menu'}</button>
          </div>
        </div>
      )}
    </div>
  );
}

function statusLine(
  view: PlayerView,
  legal: LegalSummary | null,
  names: (p: number) => string,
  seat: number | null,
  hotSeat: boolean,
): string {
  const ph = view.phase;
  const active = view.turn.active;
  const who = seat === active ? (hotSeat ? names(active) : 'You') : names(active);
  const mine = seat === active;
  switch (ph.kind) {
    case 'setup':
      return mine
        ? `Setup round ${ph.round}: ${who}, place a ${ph.step === 'settlement' ? 'settlement' : 'road next to it'}`
        : `Setup: ${who} is placing a ${ph.step}`;
    case 'preRoll':
      return mine ? `${who}: roll the dice` : `${who} is about to roll`;
    case 'discard':
      return legal && legal.discardCount > 0
        ? `Discard ${legal.discardCount} cards`
        : 'Waiting for players to discard…';
    case 'moveRobber':
      return mine ? `${who}: move the robber (click a glowing hex)` : `${who} is moving the robber`;
    case 'steal':
      return mine ? `${who}: choose who to rob (click a glowing building)` : `${who} is choosing who to rob`;
    case 'main':
      return mine ? `${who}: build, trade, or end your turn` : `${who}'s turn`;
    case 'roadBuilding':
      return mine
        ? `${who}: place ${ph.remaining} free road${ph.remaining > 1 ? 's' : ''}`
        : `${who} is placing free roads`;
    case 'gameOver':
      return view.winner !== null ? `${names(view.winner)} won the game` : 'Game over';
  }
}

function ActionBar({
  legal,
  view,
  seat,
  build,
  setBuild,
  openDialog,
  names,
  act,
}: {
  legal: LegalSummary;
  view: PlayerView;
  seat: number;
  build: BuildMode;
  setBuild: (b: BuildMode) => void;
  openDialog: (d: Dialog) => void;
  names: (p: number) => string;
  act: (a: Action) => void;
}) {
  const main = legal.phase === 'main' && view.turn.active === seat && !view.tradeOffer;
  const toggle = (b: Exclude<BuildMode, null>) => setBuild(build === b ? null : b);
  const steal = legal.stealCandidates;
  return (
    <div className="actions">
      {legal.canRoll && (
        <button className="primary big" onClick={() => act({ type: 'rollDice', player: seat })}>
          🎲 Roll dice
        </button>
      )}
      {main && (
        <>
          <button
            className={build === 'road' ? 'on' : ''}
            disabled={legal.roadEdges.length === 0}
            onClick={() => toggle('road')}
          >
            Road
          </button>
          <button
            className={build === 'settlement' ? 'on' : ''}
            disabled={legal.settlementVertices.length === 0}
            onClick={() => toggle('settlement')}
          >
            Settlement
          </button>
          <button
            className={build === 'city' ? 'on' : ''}
            disabled={legal.cityVertices.length === 0}
            onClick={() => toggle('city')}
          >
            City
          </button>
          <button disabled={!legal.canBuyDevCard} onClick={() => act({ type: 'buyDevCard', player: seat })}>
            Buy card
          </button>
          <button disabled={!legal.canTrade} onClick={() => openDialog('bank')}>
            Bank / port
          </button>
          <button
            disabled={
              view.players.length < 2 || totalCards(view.players[seat]!.resources ?? emptyCounts()) === 0
            }
            onClick={() => openDialog('trade')}
          >
            Trade players
          </button>
        </>
      )}
      {legal.phase === 'steal' && steal.length > 0 && view.turn.active === seat && (
        <span className="steal-buttons">
          Rob:
          {steal.map((p) => (
            <button
              key={p}
              style={{ borderColor: playerColor(p) }}
              onClick={() => act({ type: 'steal', player: seat, victim: p })}
            >
              {names(p)} ({view.players[p]!.resourceCount} cards)
            </button>
          ))}
        </span>
      )}
      {legal.canEndTurn && (
        <button className="primary" onClick={() => act({ type: 'endTurn', player: seat })}>
          End turn ⏭
        </button>
      )}
    </div>
  );
}

function Counter({
  counts,
  setCounts,
  max,
}: {
  counts: ResourceCounts;
  setCounts: (c: ResourceCounts) => void;
  max?: Partial<ResourceCounts>;
}) {
  return (
    <div className="counter">
      {RESOURCES.map((r) => (
        <div key={r} className="ctr">
          <div className="icon" title={RESOURCE_NAME[r]}>
            {RESOURCE_ICON[r]}
          </div>
          <button onClick={() => setCounts({ ...counts, [r]: Math.max(0, counts[r] - 1) })}>−</button>
          <span>{counts[r]}</span>
          <button
            disabled={max !== undefined && counts[r] >= (max[r] ?? 0)}
            onClick={() => setCounts({ ...counts, [r]: counts[r] + 1 })}
          >
            +
          </button>
        </div>
      ))}
    </div>
  );
}

function DiscardDialog({
  hand,
  count,
  name,
  onDone,
}: {
  hand: ResourceCounts;
  count: number;
  name: string;
  onDone: (c: ResourceCounts) => void;
}) {
  const [sel, setSel] = useState(emptyCounts());
  const n = totalCards(sel);
  return (
    <div className="overlay">
      <div className="dialog">
        <h3>
          {name}: discard {count} cards
        </h3>
        <p>You have {cardsText(hand)}</p>
        <Counter counts={sel} setCounts={setSel} max={hand} />
        <button className="primary" disabled={n !== count} onClick={() => onDone(sel)}>
          Discard {n}/{count}
        </button>
      </div>
    </div>
  );
}

function BankDialog({
  legal,
  hand,
  bank,
  onTrade,
  onClose,
}: {
  legal: LegalSummary;
  hand: ResourceCounts;
  bank: ResourceCounts;
  onTrade: (give: Resource, get: Resource) => void;
  onClose: () => void;
}) {
  const [give, setGive] = useState<Resource | null>(null);
  return (
    <div className="overlay" onClick={onClose}>
      <div className="dialog" onClick={(e) => e.stopPropagation()}>
        <h3>Trade with the bank</h3>
        <p>Give:</p>
        <div className="pick-row">
          {RESOURCES.map((r) => (
            <button
              key={r}
              className={give === r ? 'on' : ''}
              disabled={hand[r] < legal.tradeRates[r]}
              onClick={() => setGive(r)}
            >
              {legal.tradeRates[r]} {RESOURCE_ICON[r]}
            </button>
          ))}
        </div>
        <p>Get 1:</p>
        <div className="pick-row">
          {RESOURCES.map((r) => (
            <button
              key={r}
              disabled={!give || give === r || bank[r] === 0}
              onClick={() => {
                if (!give) return;
                onTrade(give, r);
                setGive(null);
              }}
            >
              {RESOURCE_ICON[r]}
            </button>
          ))}
        </div>
        <p className="hint">You have {cardsText(hand) || 'no cards'}</p>
        <button onClick={onClose}>Done</button>
      </div>
    </div>
  );
}

function TradeDialog({
  view,
  seat,
  hand,
  names,
  onPropose,
  onClose,
}: {
  view: PlayerView;
  seat: number;
  hand: ResourceCounts;
  names: (p: number) => string;
  onPropose: (give: ResourceCounts, get: ResourceCounts, to: number[]) => void;
  onClose: () => void;
}) {
  const others = view.turnOrder.filter((p) => p !== seat);
  const [give, setGive] = useState(emptyCounts());
  const [get, setGet] = useState(emptyCounts());
  const [to, setTo] = useState<number[]>(others);
  const ok =
    totalCards(give) > 0 &&
    totalCards(get) > 0 &&
    to.length > 0 &&
    RESOURCES.every((r) => !(give[r] && get[r]));
  return (
    <div className="overlay" onClick={onClose}>
      <div className="dialog" onClick={(e) => e.stopPropagation()}>
        <h3>Offer a trade</h3>
        <p>You give:</p>
        <Counter counts={give} setCounts={setGive} max={hand} />
        <p>You want:</p>
        <Counter counts={get} setCounts={setGet} />
        <p>Offer to:</p>
        <div className="pick-row">
          {others.map((p) => (
            <label key={p} style={{ color: playerColor(p) }}>
              <input
                type="checkbox"
                checked={to.includes(p)}
                onChange={(e) => setTo(e.target.checked ? [...to, p] : to.filter((x) => x !== p))}
              />
              {names(p)}
            </label>
          ))}
        </div>
        <div className="pick-row">
          <button className="primary" disabled={!ok} onClick={() => onPropose(give, get, to)}>
            Send offer
          </button>
          <button onClick={onClose}>Cancel</button>
        </div>
      </div>
    </div>
  );
}

function OfferPanel({
  view,
  legal,
  seat,
  names,
  act,
}: {
  view: PlayerView;
  legal: LegalSummary;
  seat: number;
  names: (p: number) => string;
  act: (a: Action) => void;
}) {
  const o = view.tradeOffer!;
  const mine = o.from === seat;
  if (!mine && !o.to.includes(seat)) return null;
  return (
    <div className="offer" style={{ borderColor: playerColor(o.from) }}>
      <div>
        <b>{names(o.from)}</b> gives {cardsText(o.give)} and wants {cardsText(o.get)}
      </div>
      {legal.canRespondToTrade && (
        <div className="pick-row">
          <span>{names(seat)}:</span>
          <button
            className="primary"
            onClick={() => act({ type: 'respondTrade', player: seat, accept: true })}
          >
            Accept
          </button>
          <button onClick={() => act({ type: 'respondTrade', player: seat, accept: false })}>Decline</button>
        </div>
      )}
      {mine && (
        <div className="pick-row">
          {o.to.map((p) => (
            <span key={p} className="resp">
              {names(p)}: {o.responses[p] ?? '…'}
              {legal.canConfirmTradeWith.includes(p) && (
                <button
                  className="primary"
                  onClick={() => act({ type: 'confirmTrade', player: seat, with: p })}
                >
                  Trade with {names(p)}
                </button>
              )}
            </span>
          ))}
          {legal.canCancelTrade && (
            <button onClick={() => act({ type: 'cancelTrade', player: seat })}>Withdraw</button>
          )}
        </div>
      )}
    </div>
  );
}

function PickDialog({
  title,
  picks,
  bank,
  onDone,
  onClose,
}: {
  title: string;
  picks: number;
  bank?: ResourceCounts;
  onDone: (rs: Resource[]) => void;
  onClose: () => void;
}) {
  const [sel, setSel] = useState<Resource[]>([]);
  const left = (r: Resource) => (bank ? bank[r] - sel.filter((x) => x === r).length : Infinity);
  return (
    <div className="overlay" onClick={onClose}>
      <div className="dialog" onClick={(e) => e.stopPropagation()}>
        <h3>{title}</h3>
        <div className="pick-row">
          {RESOURCES.map((r) => (
            <button
              key={r}
              disabled={sel.length >= picks || left(r) <= 0}
              onClick={() => setSel([...sel, r])}
            >
              {RESOURCE_ICON[r]} {RESOURCE_NAME[r]}
            </button>
          ))}
        </div>
        <p>Chosen: {sel.map((r) => RESOURCE_ICON[r]).join(' ') || 'nothing yet'}</p>
        <div className="pick-row">
          <button className="primary" disabled={sel.length !== picks} onClick={() => onDone(sel)}>
            Play
          </button>
          <button onClick={() => setSel([])}>Clear</button>
          <button onClick={onClose}>Cancel</button>
        </div>
      </div>
    </div>
  );
}

function LogButtons({ session }: { session: Session }) {
  const [msg, setMsg] = useState('');
  const getText = async () => JSON.stringify(await session.getLog(), null, 1);
  return (
    <div className="log-buttons">
      <button
        className="ghost"
        title="Copy the game log (paste it to report a bug)"
        onClick={async () => {
          const text = await getText();
          try {
            await navigator.clipboard.writeText(text);
            setMsg('Copied!');
          } catch {
            download(text);
            setMsg('Downloaded');
          }
          setTimeout(() => setMsg(''), 2000);
        }}
      >
        📋 Copy log
      </button>
      <button className="ghost" title="Download the game log" onClick={async () => download(await getText())}>
        ⬇
      </button>
      {msg && <span className="hint">{msg}</span>}
    </div>
  );
}

function download(text: string) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  a.download = `webtan-log-${Date.now()}.json`;
  a.click();
  URL.revokeObjectURL(a.href);
}
