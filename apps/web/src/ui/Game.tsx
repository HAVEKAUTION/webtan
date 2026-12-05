/** The in-game screen: board + HUD. All legality comes from the engine's LegalSummary. */
import { countGame } from '../comeback';
import { count } from '../playCounts';
import { ChatPicker, useSpeech } from './QuickChat';
import { LocalChat } from '../session/localChat';
import type { Chatter } from '../session/types';
import { PauseBar } from './PauseBar';
import { useCloseToWin } from '../audio/closeToWin';
import { useGamePresence } from '../discord/useGamePresence';
import { CardsPanel } from './CardsPanel';
import { lazy, Suspense, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { emptyCounts, type Action, type DevCard, type LegalSummary } from '@webtan/engine';
import { HelpBook } from './HelpBook';
import { CloseButton } from './CloseButton';
import { costs, tips } from './prefs';
import { GameMenu } from './GameMenu';
import { NetSession } from '../session/net';
import { beginnerTip } from './tips';
import { myRates } from './rates';
import { ReplaySession } from '../session/replay';
import { LocalSession } from '../session/local';
import type { Session, Snapshot } from '../session/types';
import { TheatreBar } from './Theatre';
import { Board, type BoardTargets, type Ghost } from './Board';
import { Camera } from './Camera';
import { webglAvailable } from '../render/webgl';
import { boardFontsReady } from '../fontsReady';
import { BankDialog, DiscardDialog, OfferPanel, PickDialog, StealDialog, TradeDialog } from './dialogs';
import { ClockDial } from './TurnTimer';
import { YourTurn } from './YourTurn';
import { Victory } from './Victory';
import { ResourceFlights } from './flights';
import { CardMoves } from './CardFlights';
import { useGameSounds } from '../audio/useGameSounds';
import { LoadingScreen } from './Brand';
import { TableShow } from './TableShow';
import { RankedResult } from './RankedResult';
import { CostsCard, DiceStats, EventLog, HandBar, PlayerBanners, nameFn } from './Hud';
import {
  ExplainingContext,
  explain,
  explainEdge,
  explainHex,
  explainVertex,
  type ExplainContext,
  type Explanation,
} from './explain';
import {
  CheckIcon,
  CrossIcon,
  BookIcon,
  CardBackIcon,
  HelpIcon,
  DieFace,
  MenuIcon,
  SettlementIcon,
} from './icons';
import { playerColor, setSeatColors } from './theme';
import { CopyBoardCode } from './BoardCode';
import {
  type BuildMode,
  type Dialog,
  statusLine,
  ActionBar,
  lastBank,
  AutoRoller,
  Shortcuts,
} from './GameActions';
import { GameStory, GameStatsPanel, youAre, opponentsOf, ProgressGain, FairDice } from './GameEnd';
import { RailButton, readPref, writePref, curtainOn, PassCurtain, TipBubble } from './GameBits';
export { curtainOn, setCurtainOn } from './GameBits';

const Board3D = lazy(() => Promise.all([import('../render/Board3D'), boardFontsReady()]).then(([m]) => m));
const VIEW_KEY = 'webtan.boardView';

type Panel = 'log' | 'stats' | 'cards' | null;

/** Which seat this screen acts for. Online: yours. Local: the human the game is waiting on. */
function actingSeat(snap: Snapshot): number | null {
  return snap.mySeat;
}

export function Game({
  session,
  onExit,
  onWatch,
  onRematch,
}: {
  session: Session;
  onExit: () => void;
  /** Opens the theatre on this game's log (from the game-over card). */
  onWatch?: (s: ReplaySession) => void;
  /** Local games: start the rematch session. */
  onRematch?: (s: LocalSession) => void;
}) {
  const snap = useSyncExternalStore(session.subscribe, session.getSnapshot);
  // anonymous play counts (playCounts.ts): a game counts as started when it is seen at its first setup step, and
  // as finished when it is seen ending (so reopening a saved or finished game counts nothing)
  const phaseKind = snap?.view.phase.kind;
  const freshStart =
    phaseKind === 'setup' && snap?.view.phase.kind === 'setup' && snap.view.phase.round === 1;
  const seenPlaying = useRef(false);
  const [playKey] = useState(() => Math.random().toString(36).slice(2));
  useEffect(() => {
    if (session.mode === 'replay' || !phaseKind) return;
    if (freshStart && count('gameStart', `start:${playKey}`)) countGame('start');
    if (phaseKind !== 'gameOver') seenPlaying.current = true;
    else if (seenPlaying.current && count('gameFinish', `finish:${playKey}`)) countGame('finish');
  }, [phaseKind, freshStart, session.mode, playKey]);
  const [buildSel, setBuildSel] = useState<{ mode: BuildMode; key: string }>({ mode: null, key: '' });
  const [dialog, setDialog] = useState<Dialog>(null);
  const [panel, setPanel] = useState<Panel>(session.mode === 'replay' ? 'log' : null);
  const [dismissed, setDismissed] = useState<number | null>(null);
  // Explain mode (owner request): clicks explain things instead of doing them.
  const [explaining, setExplaining] = useState(false);
  const [card, setCard] = useState<Explanation | null>(null);
  const ctxNow = (): ExplainContext | null => {
    const s = session.getSnapshot();
    if (!s) return null;
    const seat = actingSeat(s);
    return {
      view: s.view,
      legal: seat === null ? null : (s.legal[seat] ?? null),
      seat,
      names: nameFn(s.seats),
    };
  };
  const show = (f: (c: ExplainContext) => Explanation | null) => {
    const c = ctxNow();
    const e = c && f(c);
    if (e) setCard(e);
  };
  useEffect(() => {
    if (!explaining) return;
    const onClick = (e: MouseEvent) => {
      const t = e.target as Element | null;
      if (!t?.closest || t.closest('.explain-card, [data-help="explain"]')) return;
      // The 3D board explains through its own picking (see boardProps below).
      if (t.closest('.board3d canvas')) return;
      // The flat board's highlighted pieces and spots explain themselves through their own handlers too.
      if (t.closest('svg.board .target, svg.board .miss-spots')) return;
      e.preventDefault();
      e.stopPropagation();
      const tagged = t.closest('[data-help]');
      const hex = t.closest('[data-hex]');
      if (tagged) show((c) => explain(c, tagged.getAttribute('data-help')!));
      else if (hex) show((c) => explainHex(c, Number(hex.getAttribute('data-hex'))));
      else
        setCard({
          title: 'Explain mode',
          lines: ['Nothing to explain there. Try a button, a card, a player banner or a tile.'],
        });
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setExplaining(false);
        setCard(null);
      }
    };
    document.addEventListener('click', onClick, true);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('click', onClick, true);
      window.removeEventListener('keydown', onKey);
    };
    // show/ctxNow only read the session, which never changes for this table.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [explaining]);

  // Trade blocking (owner request): a choice of this player, so the UI auto-declines on their behalf.
  const [blocked, setBlocked] = useState<{ all: boolean; from: number[] }>({ all: false, from: [] });

  // Errors show for a few seconds.
  const errorId = snap?.error?.id ?? null;
  useEffect(() => {
    if (errorId === null) return;
    const t = setTimeout(() => setDismissed(errorId), 3500);
    return () => clearTimeout(t);
  }, [errorId]);
  const toast = snap?.error && snap.error.id !== dismissed ? snap.error.message : null;

  // Auto-decline offers this player has blocked. The engine still decides whether declining is legal.
  const offer = snap?.view.tradeOffer ?? null;
  const replySeat = snap?.mySeat ?? null;
  const mustReply =
    offer !== null &&
    replySeat !== null &&
    (snap?.legal[replySeat]?.canRespondToTrade ?? false) &&
    (blocked.all || blocked.from.includes(offer.from));
  useEffect(() => {
    if (mustReply && replySeat !== null)
      session.dispatch({ type: 'respondTrade', player: replySeat, accept: false });
  }, [mustReply, replySeat, session]);

  // Build mode lasts until anything happens in the game.
  const buildKey = snap ? `${snap.view.turn.active}:${snap.view.phase.kind}:${snap.view.actionCount}` : '';
  const build: BuildMode = buildSel.key === buildKey ? buildSel.mode : null;
  const setBuild = (mode: BuildMode) => setBuildSel({ mode, key: buildKey });
  // Every build waits for a confirm click (owner request); like build mode, it lapses when anything happens.
  const [pendingSel, setPendingSel] = useState<{ ghost: Ghost; key: string } | null>(null);
  const pending = pendingSel && pendingSel.key === buildKey ? pendingSel.ghost : null;
  const propose = (ghost: Ghost | null) => setPendingSel(ghost ? { ghost, key: buildKey } : null);

  // 3D board by default when the device can draw it; the flat board stays one click (or the D key) away.
  const [book, setBook] = useState(false);
  /** Pass-and-play: the human who last confirmed they're at the screen (curtain hides the next player's hand). */
  const [cleared, setCleared] = useState<number | null>(null);
  const tipsShown = useSyncExternalStore(tips.subscribe, () => tips.on);
  const costsOn = useSyncExternalStore(costs.subscribe, () => costs.on);
  const [use3d, setUse3d] = useState(() => readPref(VIEW_KEY) !== '2d' && webglAvailable());
  const toggleView = () =>
    setUse3d((on) => {
      const next = !on && webglAvailable();
      writePref(VIEW_KEY, next ? '3d' : '2d');
      return next;
    });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (
        (e.key === 'd' || e.key === 'D') &&
        !(e.target instanceof HTMLInputElement) &&
        !(e.target instanceof HTMLTextAreaElement) &&
        !e.ctrlKey &&
        !e.metaKey &&
        !e.altKey
      )
        toggleView();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useGameSounds(snap?.feed);
  const closeAlert = useCloseToWin(
    snap?.view,
    snap?.mySeat ?? null,
    (p) => snap?.seats[p]?.name ?? `Player ${p + 1}`,
  );
  const [chatOpen, setChatOpen] = useState(false);
  // quick chat (D169, D192, D193): online through the server, on this device with the bots answering
  const [localChat] = useState(() =>
    session instanceof LocalSession
      ? new LocalChat((snap?.seats ?? []).flatMap((x, i) => (x.kind === 'bot' ? [i] : [])))
      : null,
  );
  const chatter: Chatter | null = session instanceof NetSession ? session : localChat;
  const speech = useSpeech(chatter);
  useEffect(() => localChat?.setMe(snap?.mySeat ?? null), [localChat, snap?.mySeat]);
  const [menuOpen, setMenuOpen] = useState(false);
  /** Upright phones fold the toolbar to the menu and a Tools button, so the island gets the whole width (D231). */
  const [railOpen, setRailOpen] = useState(false);
  // Esc opens the game menu when nothing else is open (open panels and dialogs close on Esc themselves).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.repeat) return;
      if (document.querySelector('.close-x, .overlay, .explain-card, .helpbook, .qc')) return;
      setMenuOpen(true);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // inside Discord: what you're doing, on your profile (D262)
  useGamePresence(session, snap, snap ? actingSeat(snap) : null);

  if (!snap) return <div className="center-msg">Waiting for the game…</div>;
  const { view, seats } = snap;
  const table = snap.table ?? { cardTracker: false, showBank: true };
  setSeatColors(seats.map((s) => s.color));
  const names = nameFn(seats);
  const seat = actingSeat(snap);
  const legal: LegalSummary | null = seat === null ? null : (snap.legal[seat] ?? null);
  const me = seat === null ? null : view.players[seat]!;
  const hand = me?.resources ?? emptyCounts();
  const act = (a: Action) => {
    if (a.type === 'bankTrade') lastBank.set(a.player, { give: a.give, get: a.get });
    session.dispatch(a);
  };
  const phase = view.phase;

  // ---- board targets
  const targets: BoardTargets = {};
  if (legal) {
    if (phase.kind === 'setup' || phase.kind === 'roadBuilding') {
      targets.vertices = legal.settlementVertices;
      targets.edges = legal.roadEdges;
      if (tipsShown) targets.blocked = legal.blockedVertices;
    } else if (phase.kind === 'main' || phase.kind === 'specialBuild') {
      if (build === 'road') targets.edges = legal.roadEdges;
      if (build === 'settlement') {
        targets.vertices = legal.settlementVertices;
        if (tipsShown) targets.blocked = legal.blockedVertices;
      }
      if (build === 'city') targets.vertices = legal.cityVertices;
    } else if (phase.kind === 'moveRobber') {
      targets.hexes = legal.robberHexes;
    }
  }
  const onVertex = (v: number) => {
    if (seat === null) return;
    if (phase.kind === 'setup' || build === 'settlement') propose({ kind: 'settlement', id: v });
    else if (build === 'city') propose({ kind: 'city', id: v });
  };
  const onEdge = (e: number) => seat !== null && propose({ kind: 'road', id: e });
  // Build feedback (owner 2026-12-01): clicking a spot you can't build on asks the engine, whose error
  // ("Too close: no settlement may be right next to another...") shows in the toast. The engine decides.
  const placing: 'road' | 'settlement' | 'city' | null =
    phase.kind === 'setup'
      ? legal?.settlementVertices.length
        ? 'settlement'
        : 'road'
      : phase.kind === 'roadBuilding'
        ? 'road'
        : (phase.kind === 'main' || phase.kind === 'specialBuild') && build !== 'devCard'
          ? build
          : null;
  const onMiss =
    seat === null || placing === null
      ? undefined
      : (spot: { kind: 'vertex' | 'edge'; id: number }) => {
          if (placing === 'road' && spot.kind === 'edge') {
            if (targets.edges?.includes(spot.id)) propose({ kind: 'road', id: spot.id });
            else act({ type: 'buildRoad', player: seat, edge: spot.id });
          } else if (placing !== 'road' && spot.kind === 'vertex') {
            if (targets.vertices?.includes(spot.id)) propose({ kind: placing, id: spot.id });
            else if (placing === 'settlement')
              act({ type: 'buildSettlement', player: seat, vertex: spot.id });
            else act({ type: 'buildCity', player: seat, vertex: spot.id });
          }
        };
  const onHexClick = (h: number) => seat !== null && act({ type: 'moveRobber', player: seat, hex: h });
  const onVictimClick = (p: number) => seat !== null && act({ type: 'steal', player: seat, victim: p });

  const confirmBuild = () => {
    if (seat === null || !pending) return;
    if (pending.kind === 'road') act({ type: 'buildRoad', player: seat, edge: pending.id });
    else if (pending.kind === 'settlement')
      act({ type: 'buildSettlement', player: seat, vertex: pending.id });
    else act({ type: 'buildCity', player: seat, vertex: pending.id });
    propose(null);
  };

  // Explain mode (owner 2026-12-01): everything you can ask about pulses: tiles, buildings, roads, harbours.
  const explainTargets: BoardTargets = explaining
    ? {
        hexes: view.board.hexes.map((_, h) => h),
        vertices: view.vertices.flatMap((b, v) => (b || view.board.vertexPort[v] ? [v] : [])),
        edges: view.edges.flatMap((o, e) => (o === null || o === undefined ? [] : [e])),
      }
    : {};
  const boardProps = explaining
    ? {
        view,
        targets: explainTargets,
        activeColor: playerColor(seat ?? view.turn.active),
        onVertex: (v: number) => show((c) => explainVertex(c, v)),
        onEdge: (e: number) => show((c) => explainEdge(c, e)),
        onHex: (h: number) => show((c) => explainHex(c, h)),
        onVictim: (p: number) => show((c) => explain(c, `player:${p}`)),
        onTile: (h: number) => show((c) => explainHex(c, h)),
        onMiss: (spot: { kind: 'vertex' | 'edge'; id: number }) =>
          show((c) => (spot.kind === 'vertex' ? explainVertex(c, spot.id) : explainEdge(c, spot.id))),
        ghost: pending,
      }
    : {
        view,
        targets,
        activeColor: playerColor(seat ?? view.turn.active),
        onVertex,
        onEdge,
        onHex: onHexClick,
        onVictim: onVictimClick,
        onMiss,
        ghost: pending,
      };
  const viewSwitch = (
    <button
      className="view-switch"
      data-help="view-switch"
      title="Switch between the 3D and flat board (D)"
      onClick={toggleView}
    >
      {use3d ? '2D' : '3D'}
    </button>
  );

  return (
    <ExplainingContext.Provider value={explaining}>
      <div className={`table ${explaining ? 'explaining' : ''}`}>
        {use3d ? (
          <Suspense fallback={<LoadingScreen />}>
            <Board3D {...boardProps} extra={viewSwitch} feed={snap.feed} />
          </Suspense>
        ) : (
          <Camera extra={viewSwitch}>
            <Board {...boardProps} />
          </Camera>
        )}

        <PlayerBanners
          view={view}
          seats={seats}
          mySeat={seat}
          feed={snap.feed}
          names={names}
          speech={speech}
          onChat={chatter && snap.mySeat !== null ? () => setChatOpen(!chatOpen) : undefined}
          chatOpen={chatOpen}
          onMute={(p) => chatter?.mute(p)}
        />
        <TableShow feed={snap.feed} names={names} boardDice={use3d} />
        {chatter && chatOpen && <ChatPicker chatter={chatter} onClose={() => setChatOpen(false)} />}
        {snap.pause && session instanceof NetSession && (
          <PauseBar pause={snap.pause} me={snap.mySeat} name={names} session={session} />
        )}
        {closeAlert && (
          <div className="close-alert" role="status">
            {closeAlert}
          </div>
        )}
        {session.mode === 'local' &&
          seat !== null &&
          seat !== cleared &&
          curtainOn() &&
          seats.filter((x) => x.kind === 'human').length >= 2 && (
            <PassCurtain name={names(seat)} color={playerColor(seat)} onReady={() => setCleared(seat)} />
          )}
        {session instanceof NetSession &&
          seat !== null &&
          !seats[seat]?.connected &&
          view.winner === null && (
            <div className="im-back" role="alert">
              <p>You ran out of time a few turns in a row, so a bot is playing for you.</p>
              <button className="primary" autoFocus onClick={() => session.back()}>
                I'm back
              </button>
            </div>
          )}
        <div className="status" data-help="status">
          {statusLine(view, legal, names, seat, session.mode === 'local')}
          <ClockDial clock={snap.clock} />
        </div>
        <ResourceFlights feed={snap.feed} view={view} />
        <CardMoves feed={snap.feed} />
        {session.mode !== 'replay' && (
          <YourTurn
            view={view}
            legal={legal}
            seat={seat}
            owner={
              session.mode === 'local' && seats.filter((x) => x.kind === 'human').length >= 2 && seat !== null
                ? `${names(seat)}'s`
                : 'Your'
            }
          />
        )}
        {toast && <div className="error-toast">{toast}</div>}
        {tipsShown && !toast && !panel && !explaining && session.mode !== 'replay' && (
          <TipBubble
            key={beginnerTip(view, legal, seat) ?? 'none'}
            text={beginnerTip(view, legal, seat)}
            onHide={() => tips.set(false)}
          />
        )}
        {book && <HelpBook onClose={() => setBook(false)} />}
        {menuOpen && !book && (
          <GameMenu
            session={session}
            names={seats.map((x) => x.name)}
            onResume={() => setMenuOpen(false)}
            onRules={() => setBook(true)}
            onLeave={onExit}
            blockAll={blocked.all || blocked.from.length > 0}
            setBlockAll={(on) => setBlocked(on ? { ...blocked, all: true } : { all: false, from: [] })}
          />
        )}

        <nav className={`rail ${railOpen ? 'open' : ''}`}>
          <RailButton
            title="Game menu (Esc)"
            help="menu"
            on={menuOpen}
            onClick={() => setMenuOpen(true)}
            icon={<MenuIcon size={30} />}
          />
          <button
            type="button"
            className={`rail-fold ${railOpen ? 'on' : ''}`}
            aria-label={railOpen ? 'Hide tools' : 'Tools'}
            aria-expanded={railOpen}
            onClick={() => setRailOpen(!railOpen)}
          >
            <svg width={20} height={20} viewBox="0 0 20 20" aria-hidden>
              <path
                d={railOpen ? 'M5 12.5 L10 7.5 L15 12.5' : 'M5 7.5 L10 12.5 L15 7.5'}
                fill="none"
                stroke="currentColor"
                strokeWidth={2.6}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            <span>Tools</span>
          </button>
          <div className="rail-sep" />
          <RailButton
            title="Game log and dice"
            help="log"
            on={panel === 'log' || panel === 'stats'}
            onClick={() => setPanel(panel === 'log' || panel === 'stats' ? null : 'log')}
            icon={<BookIcon size={30} />}
          />
          {(table.cardTracker || table.showBank) && (
            <RailButton
              title={table.cardTracker ? 'Cards: the bank, and what everyone is holding' : 'The bank'}
              help="cards"
              on={panel === 'cards'}
              onClick={() => setPanel(panel === 'cards' ? null : 'cards')}
              icon={<CardBackIcon size={30} />}
            />
          )}
          <RailButton
            title={costsOn ? 'Hide building costs' : 'Building costs'}
            help="costs"
            on={costsOn}
            onClick={() => costs.set(!costsOn)}
            icon={<SettlementIcon size={30} />}
          />
          <div className="rail-sep" />
          <RailButton
            title={
              explaining
                ? 'Explain mode is on: click anything (Esc to stop)'
                : 'Explain: click this, then anything'
            }
            help="explain"
            on={explaining}
            onClick={() => {
              setExplaining(!explaining);
              setCard(explaining ? null : explain(ctxNow()!, 'explain'));
            }}
            icon={<HelpIcon size={30} />}
          />
        </nav>
        {explaining && (
          <div className="explain-card" role="dialog" aria-live="polite">
            {card ? (
              <>
                <div className="explain-title">{card.title}</div>
                {card.lines.map((l, i) => (
                  <p key={i}>{l}</p>
                ))}
              </>
            ) : (
              <p>Click anything to learn about it.</p>
            )}
            <button
              className="link-btn"
              onClick={() => {
                setExplaining(false);
                setCard(null);
              }}
            >
              Done explaining
            </button>
          </div>
        )}
        {panel && (
          <aside className="side-panel">
            <CloseButton onClose={() => setPanel(null)} />
            {panel === 'cards' && (
              <CardsPanel
                view={view}
                feed={snap.feed}
                mySeat={snap.mySeat ?? seat}
                names={names}
                table={table}
              />
            )}
            {(panel === 'log' || panel === 'stats') && (
              <>
                {/* the log and the dice share one toolbar button (owner 2026-12-04: a lighter toolbar) */}
                <div className="panel-tabs" role="tablist">
                  <button role="tab" aria-selected={panel === 'log'} onClick={() => setPanel('log')}>
                    Game log
                  </button>
                  <button role="tab" aria-selected={panel === 'stats'} onClick={() => setPanel('stats')}>
                    Dice
                  </button>
                </div>
                {panel === 'log' ? (
                  <EventLog feed={snap.feed} names={names} />
                ) : (
                  <DiceStats
                    rolls={view.stats.rolls}
                    rollsBy={view.stats.rollsBy}
                    recent={view.stats.recent}
                    names={names}
                    last={view.turn.dice ? view.turn.dice[0] + view.turn.dice[1] : null}
                  />
                )}
              </>
            )}
          </aside>
        )}

        {pending && (
          <div className="confirm-build" role="dialog" aria-label="Confirm build">
            <span>
              {pending.kind === 'road'
                ? 'Build a road here?'
                : pending.kind === 'settlement'
                  ? 'Build a settlement here?'
                  : 'Upgrade to a city here?'}
            </span>
            <button className="icon-btn" title="Cancel (Esc)" onClick={() => propose(null)}>
              <CrossIcon size={28} />
            </button>
            <button className="icon-btn confirm" title="Build (Enter)" onClick={confirmBuild} autoFocus>
              <CheckIcon size={28} />
            </button>
          </div>
        )}

        {/* One bottom row: costs card | your cards | dice and actions, so they can never collide (owner 2026-12-01). */}
        <div className="bottom-hud">
          <CostsCard supply={me?.supply} />
          {me && seat !== null && (
            <HandBar
              rates={myRates(view, seat)}
              hand={hand}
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
          )}

          <div className="corner">
            {view.turn.dice && (
              <div className="dice" data-help="dice">
                <DieFace value={view.turn.dice[0]} />
                <DieFace value={view.turn.dice[1]} />
                <span
                  className={`dice-total ${view.turn.dice[0] + view.turn.dice[1] === 7 ? 'seven' : ''}`}
                  aria-label={`Rolled ${view.turn.dice[0] + view.turn.dice[1]}`}
                >
                  {view.turn.dice[0] + view.turn.dice[1]}
                </span>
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
                act={act}
                clock={snap.clock}
              />
            )}
            {legal?.canRoll && seat !== null && <AutoRoller legal={legal} seat={seat} act={act} />}
            {legal && seat !== null && (
              <Shortcuts legal={legal} seat={seat} view={view} build={build} setBuild={setBuild} act={act} />
            )}
          </div>
        </div>

        {legal && seat !== null && view.tradeOffer && (
          <OfferPanel
            view={view}
            legal={legal}
            seat={seat}
            names={names}
            act={act}
            hidden={
              view.tradeOffer.from !== seat && (blocked.all || blocked.from.includes(view.tradeOffer.from))
            }
            onBlock={(p) => setBlocked({ ...blocked, from: [...blocked.from, p] })}
            onBlockAll={() => setBlocked({ ...blocked, all: true })}
          />
        )}
        {legal && seat !== null && legal.discardCount > 0 && (
          <DiscardDialog
            key={`d${view.actionCount}`}
            hand={hand}
            count={legal.discardCount}
            name={names(seat)}
            onDone={(resources) => act({ type: 'discard', player: seat, resources })}
          />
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
            onPropose={(give, get, to, getAny) => {
              act({ type: 'proposeTrade', player: seat, give, get, to, ...(getAny ? { getAny } : {}) });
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
        {legal &&
          seat !== null &&
          phase.kind === 'steal' &&
          legal.stealCandidates.length > 0 &&
          !explaining && (
            <StealDialog
              view={view}
              candidates={legal.stealCandidates}
              names={names}
              onSteal={(p) => act({ type: 'steal', player: seat, victim: p })}
              onRandom={
                phase.source === 'knight' ? undefined : () => act({ type: 'stealRandom', player: seat })
              }
            />
          )}
        {session instanceof ReplaySession && <TheatreBar session={session} />}
        {view.winner !== null && session.mode !== 'replay' && (
          <Victory
            view={view}
            names={names}
            me={youAre(session, snap.mySeat, seats)}
            story={<GameStory session={session} names={names} />}
            stats={<GameStatsPanel session={session} names={names} players={view.players.length} />}
            progress={
              <>
                <RankedResult session={session} me={youAre(session, snap.mySeat, seats)} />
                <ProgressGain
                  session={session}
                  me={youAre(session, snap.mySeat, seats)}
                  names={seats.map((x) => x.name)}
                  opponents={opponentsOf(session, seats, youAre(session, snap.mySeat, seats) ?? -1)}
                />
              </>
            }
            dice={
              <DiceStats
                rolls={view.stats.rolls}
                rollsBy={view.stats.rollsBy}
                recent={view.stats.recent}
                names={names}
                last={view.turn.dice ? view.turn.dice[0] + view.turn.dice[1] : null}
              />
            }
            fair={
              session instanceof NetSession ? <FairDice session={session} rolls={view.stats.rolls} /> : null
            }
            actions={
              <>
                {onWatch && (
                  <button
                    onClick={async () =>
                      onWatch(
                        new ReplaySession(
                          await session.getLog(),
                          seats.map((x) => x.name),
                        ),
                      )
                    }
                  >
                    Watch the replay
                  </button>
                )}
                <CopyBoardCode getMap={async () => (await session.getLog()).map} />
                {session instanceof LocalSession && onRematch && (
                  <button onClick={() => onRematch(session.rematch())}>Rematch on this island</button>
                )}
                <button className="primary" onClick={onExit}>
                  {session.mode === 'net' ? 'Back to the table' : 'Back to menu'}
                </button>
              </>
            }
          />
        )}
      </div>
    </ExplainingContext.Provider>
  );
}
