/** The in-game screen: board + HUD. All legality comes from the engine's LegalSummary. */
import { count } from '../playCounts';
import { ChatPicker, useSpeech } from './QuickChat';
import { LocalChat } from '../session/localChat';
import type { Chatter } from '../session/types';
import { PauseBar } from './PauseBar';
import { useCloseToWin } from '../audio/closeToWin';
import { isDiscord, showPresence } from '../discord/discord';
import { gameSince, type Mode } from '../discord/presence';
import { CardsPanel } from './CardsPanel';
import {
  lazy,
  Suspense,
  useContext,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactElement,
} from 'react';
import { MAX_SEAT_BID } from '@webtan/engine';
import {
  emptyCounts,
  totalCards,
  type Action,
  type DevCard,
  type LegalSummary,
  type PlayerView,
} from '@webtan/engine';
import { HelpBook } from './HelpBook';
import { ACHIEVEMENT_REWARDS, VOYAGE, rewardName } from '../progress/cosmetics';
import { CloseButton } from './CloseButton';
import { autoRoll, costs, tips } from './prefs';
import { GameMenu } from './GameMenu';
import { NetSession } from '../session/net';
import { verifyFairness } from '@webtan/protocol';
import { beginnerTip } from './tips';
import { myRates } from './rates';
import { levelOf, type Opponent } from '../progress/progress';
import { recordGame } from '../progress/store';
import { loadProfile } from '../profile';
import type { SeatInfo } from '../session/types';
import { ReplaySession } from '../session/replay';
import { LocalSession } from '../session/local';
import { replay, type BotLevel, type Resource } from '@webtan/engine';
import { gameStory } from './story';
import { gameStats, highlights, type PlayerStats } from './gameStats';
import type { Session, Snapshot } from '../session/types';
import { TheatreBar } from './Theatre';
import { Board, type BoardTargets, type Ghost } from './Board';
import { Camera } from './Camera';
import { webglAvailable } from '../render/webgl';

const Board3D = lazy(() => Promise.all([import('../render/Board3D'), boardFontsReady()]).then(([m]) => m));
import { boardFontsReady } from '../fontsReady';
const VIEW_KEY = 'webtan.boardView';
import { BankDialog, DiscardDialog, OfferPanel, PickDialog, StealDialog, TradeDialog } from './dialogs';
import { ClockDial, ClockRing } from './TurnTimer';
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
  BankIcon,
  CheckIcon,
  CrossIcon,
  BookIcon,
  CardBackIcon,
  HelpIcon,
  CityIcon,
  DieFace,
  EndTurnIcon,
  MenuIcon,
  RoadIcon,
  ScrollIcon,
  SettlementIcon,
  StarIcon,
  TradeIcon,
} from './icons';
import { RESOURCE_NAME, playerColor, setSeatColors } from './theme';
import { CopyBoardCode } from './BoardCode';
import { XpClimb } from './XpClimb';

/** 'devCard': the Card button was pressed once and waits for the confirming second press (owner 2026-12-01). */
type BuildMode = 'road' | 'settlement' | 'city' | 'devCard' | null;
type Dialog = 'bank' | 'trade' | 'yearOfPlenty' | 'monopoly' | null;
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
    if (freshStart) count('gameStart', `start:${playKey}`);
    if (phaseKind !== 'gameOver') seenPlaying.current = true;
    else if (seenPlaying.current) count('gameFinish', `finish:${playKey}`);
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

  // inside Discord: "Solo vs 3 bots · Turn 12 · 7 points" on your profile (discord/presence.ts, D262)
  const presenceSeat = snap ? actingSeat(snap) : null;
  const presenceTurn = snap?.view.turn.number ?? 0;
  const presencePoints =
    snap && presenceSeat !== null ? (snap.view.players[presenceSeat]?.publicPoints ?? null) : null;
  const presenceWinner = snap?.view.winner ?? null;
  const presencePeople = snap ? snap.seats.filter((s) => s.kind === 'human').length : 0;
  const presenceSeats = snap?.seats.length ?? 0;
  const netLobby =
    session.mode === 'net'
      ? (
          session as unknown as {
            lobby?: { gameId: number; options: { ranked: boolean; cup?: string } } | null;
          }
        ).lobby
      : null;
  const presenceGame = netLobby?.gameId ?? 0;
  const presenceMode: Mode =
    session.mode === 'net'
      ? netLobby?.options.cup
        ? 'cup'
        : netLobby?.options.ranked
          ? 'ranked'
          : 'casual'
      : presencePeople > 1
        ? 'pass'
        : 'solo';
  useEffect(() => {
    if (!isDiscord() || session.mode === 'replay' || !presenceTurn) return;
    showPresence({
      at: 'game',
      mode: presenceMode,
      turn: presenceTurn,
      points: presencePoints,
      people: presencePeople,
      seats: presenceSeats,
      since: gameSince(session, presenceGame),
      ...(presenceWinner === null ? {} : { result: presenceWinner === presenceSeat ? 'won' : 'over' }),
    });
  }, [
    session,
    presenceTurn,
    presencePoints,
    presenceWinner,
    presenceMode,
    presencePeople,
    presenceSeats,
    presenceSeat,
    presenceGame,
  ]);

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
    } else if (phase.kind === 'main') {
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
  // ("Too close: settlements must be at least two roads apart.") shows in the toast. The engine decides.
  const placing: 'road' | 'settlement' | 'city' | null =
    phase.kind === 'setup'
      ? legal?.settlementVertices.length
        ? 'settlement'
        : 'road'
      : phase.kind === 'roadBuilding'
        ? 'road'
        : phase.kind === 'main' && build !== 'devCard'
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

function RailButton({
  title,
  icon,
  onClick,
  on,
  help,
}: {
  help?: string;
  title: string;
  icon: ReactElement;
  onClick: () => void;
  on?: boolean;
}) {
  return (
    <button className={`rail-btn ${on ? 'on' : ''}`} aria-label={title} data-help={help} onClick={onClick}>
      {icon}
      <span className="rail-tip">{title}</span>
    </button>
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
  const mine = seat === active;
  const who = mine ? (hotSeat ? names(active) : 'You') : names(active);
  switch (ph.kind) {
    case 'bidding':
      return legal?.canBid
        ? 'Bid for the first seat: how many extra points would you play to, to go first?'
        : 'Waiting for the other bid…';
    case 'setup':
      return mine
        ? `${who}: place a ${ph.step === 'settlement' ? 'settlement' : 'road next to it'} (round ${ph.round} of 2)`
        : `${who} is placing a ${ph.step}`;
    case 'preRoll':
      return mine ? `${who}: roll the dice` : `${who} is about to roll`;
    case 'discard':
      return legal && legal.discardCount > 0
        ? `Discard ${legal.discardCount} cards`
        : 'Waiting for players to discard…';
    case 'moveRobber':
      return mine
        ? `${who}: move the robber to a glowing tile, or let fate decide`
        : ph.source === 'knight'
          ? `${who} is playing a Knight`
          : `${who} is moving the robber`;
    case 'steal':
      return mine ? `${who}: choose who to rob` : `${who} is choosing who to rob`;
    case 'main':
      return mine ? `${who}: build, trade, or end your turn` : `${who}'s turn`;
    case 'roadBuilding':
      return mine
        ? `Road Building: place ${ph.remaining} road${ph.remaining > 1 ? 's' : ''}`
        : `${who} is playing Road Building`;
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
  act,
  clock,
}: {
  clock: Snapshot['clock'];
  legal: LegalSummary;
  view: PlayerView;
  seat: number;
  build: BuildMode;
  setBuild: (b: BuildMode) => void;
  openDialog: (d: Dialog) => void;
  act: (a: Action) => void;
}) {
  const main = legal.phase === 'main' && view.turn.active === seat && !view.tradeOffer;
  const toggle = (b: Exclude<BuildMode, null>) => setBuild(build === b ? null : b);
  const hand = view.players[seat]!.resources ?? emptyCounts();
  const supply = view.players[seat]!.supply; // pieces left (owner idea, D259)
  const hasCards = totalCards(hand) > 0;
  // quicker turns (D229): repeat your last bank trade in one tap, while you can still pay for it
  const last = lastBank.get(seat);
  const repeat =
    main && last && legal.canTrade && hand[last.give] >= legal.tradeRates[last.give]
      ? {
          label: `${legal.tradeRates[last.give]} ${RESOURCE_NAME[last.give]} for 1 ${RESOURCE_NAME[last.get]}`,
          run: () => act({ type: 'bankTrade', player: seat, give: last.give, get: last.get }),
        }
      : undefined;
  // and End turn glows when there is nothing left you could build, buy, trade or play
  const nothingLeft =
    main &&
    !legal.canBuyDevCard &&
    !legal.roadEdges.length &&
    !legal.settlementVertices.length &&
    !legal.cityVertices.length &&
    !legal.canTrade &&
    !Object.values(legal.playable).some(Boolean);
  if (legal.canBid) {
    // RULES §3.5 (D221): a secret bid; the higher one starts and plays to that many more points
    return (
      <div className="actions seat-bid">
        <ClockRing clock={clock}>
          <span className="seat-bid-row" role="group" aria-label="Bid for the first seat">
            {Array.from({ length: MAX_SEAT_BID + 1 }, (_, n) => (
              <button
                key={n}
                title={
                  n === 0
                    ? 'No bid: go first only if the other player bids 0 too and wins the coin'
                    : `Play to ${view.config.victoryPoints + n} if you go first`
                }
                onClick={() => act({ type: 'bidSeat', player: seat, points: n })}
              >
                +{n}
              </button>
            ))}
          </span>
        </ClockRing>
      </div>
    );
  }
  if (legal.canRoll) {
    return (
      <div className="actions">
        <ClockRing clock={clock}>
          <button className="roll" data-help="roll" onClick={() => act({ type: 'rollDice', player: seat })}>
            <DieFace value={5} size={34} />
            <DieFace value={2} size={34} />
            <span>Roll</span>
          </button>
        </ClockRing>
      </div>
    );
  }
  if (legal.robberHexes.length > 0 && view.phase.kind === 'moveRobber' && view.phase.source !== 'knight') {
    return (
      <div className="actions">
        <button
          className="end-turn"
          data-help="random-robber"
          title="Let fate decide: the robber goes to a random tile and robs a random player there"
          onClick={() => act({ type: 'randomRobber', player: seat })}
        >
          <DieFace value={6} size={30} />
          <span>Random robber</span>
        </button>
      </div>
    );
  }
  if (!main && !legal.canEndTurn) return null;
  return (
    <div className="actions">
      {main && (
        <>
          <div className="act-group">
            {/* First and away from Trade / End turn, and two presses to buy: players bought cards by accident. */}
            <ActionButton
              label={build === 'devCard' ? 'Buy?' : 'Card'}
              help="devcard"
              title={
                build === 'devCard'
                  ? 'Press again to buy a development card (1 Wool, 1 Grain, 1 Ore)'
                  : 'Buy a development card'
              }
              on={build === 'devCard'}
              disabled={!legal.canBuyDevCard}
              onClick={() =>
                build === 'devCard' ? act({ type: 'buyDevCard', player: seat }) : toggle('devCard')
              }
              icon={<ScrollIcon size={34} />}
            />
            <ActionButton
              label="Road"
              help="road"
              title={`Build a road (${supply.roads} left)`}
              left={supply.roads}
              on={build === 'road'}
              disabled={legal.roadEdges.length === 0}
              onClick={() => toggle('road')}
              icon={<RoadIcon size={34} />}
            />
            <ActionButton
              label="Settlement"
              help="settlement"
              title={`Build a settlement (${supply.settlements} left)`}
              left={supply.settlements}
              on={build === 'settlement'}
              disabled={legal.settlementVertices.length === 0}
              onClick={() => toggle('settlement')}
              icon={<SettlementIcon size={34} />}
            />
            <ActionButton
              label="City"
              help="city"
              title={`Upgrade to a city (${supply.cities} left)`}
              left={supply.cities}
              on={build === 'city'}
              disabled={legal.cityVertices.length === 0}
              onClick={() => toggle('city')}
              icon={<CityIcon size={34} />}
            />
          </div>
          <TradeButton
            repeat={repeat}
            canBank={legal.canTrade}
            canPlayers={hasCards}
            onBank={() => openDialog('bank')}
            onPlayers={() => openDialog('trade')}
          />
        </>
      )}
      {legal.canEndTurn && (
        <ClockRing clock={clock}>
          <button
            className={`end-turn ${nothingLeft ? 'nothing-left' : ''}`}
            data-help="end-turn"
            title={nothingLeft ? 'Nothing left you can do this turn: end it' : 'End your turn'}
            onClick={() => act({ type: 'endTurn', player: seat })}
          >
            <EndTurnIcon size={30} />
            <span>End turn</span>
          </button>
        </ClockRing>
      )}
    </div>
  );
}

/** Each seat's last bank trade on this device, for "Again" in the Trade menu (D229). */
const lastBank = new Map<number, { give: Resource; get: Resource }>();

/** Roll for me (D229): rolls a moment after your turn starts, unless you hold a Knight you might play first. */
function AutoRoller({ legal, seat, act }: { legal: LegalSummary; seat: number; act: (a: Action) => void }) {
  const on = useSyncExternalStore(autoRoll.subscribe, () => autoRoll.on);
  const knight = legal.playable.knight;
  useEffect(() => {
    if (!on || knight) return;
    const t = setTimeout(() => act({ type: 'rollDice', player: seat }), 700);
    return () => clearTimeout(t);
    // act changes every render; the roll is keyed on the seat and the switch
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [on, knight, seat]);
  return null;
}

/** One Trade button; its little menu holds "With players" and "With the bank" (owner: less crowded). */
function TradeButton({
  repeat,
  canBank,
  canPlayers,
  onBank,
  onPlayers,
}: {
  /** Your last bank trade again, in one tap (D229). */
  repeat?: { label: string; run: () => void };
  canBank: boolean;
  canPlayers: boolean;
  onBank: () => void;
  onPlayers: () => void;
}) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return;
    const close = (e: PointerEvent) => {
      if (!(e.target as Element).closest?.('.trade-wrap')) setOpen(false);
    };
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('pointerdown', close);
    window.addEventListener('keydown', esc);
    return () => {
      window.removeEventListener('pointerdown', close);
      window.removeEventListener('keydown', esc);
    };
  }, [open]);
  const pick = (f: () => void) => () => {
    setOpen(false);
    f();
  };
  return (
    <div className="trade-wrap">
      {open && (
        <div className="trade-menu" role="menu">
          <button role="menuitem" disabled={!canPlayers} onClick={pick(onPlayers)}>
            <TradeIcon size={30} />
            <span>
              <b>With players</b>
              <small>Offer cards to the table</small>
            </span>
          </button>
          {repeat && (
            <button role="menuitem" onClick={pick(repeat.run)} title="Make the same bank trade again">
              <BankIcon size={30} />
              <span>
                <b>Again</b>
                <small>{repeat.label}</small>
              </span>
            </button>
          )}
          <button role="menuitem" disabled={!canBank} onClick={pick(onBank)}>
            <BankIcon size={30} />
            <span>
              <b>With the bank</b>
              <small>4:1, or better at your harbours</small>
            </span>
          </button>
        </div>
      )}
      <ActionButton
        label="Trade"
        help="trade"
        title="Trade with players or the bank"
        on={open}
        disabled={!canBank && !canPlayers}
        onClick={() => setOpen(!open)}
        icon={<TradeIcon size={34} />}
      />
    </div>
  );
}

function ActionButton({
  label,
  title,
  icon,
  onClick,
  disabled,
  on,
  help,
  left,
}: {
  help?: string;
  /** pieces of this kind still in your supply (D259) */
  left?: number;
  label: string;
  title: string;
  icon: ReactElement;
  onClick: () => void;
  disabled?: boolean;
  on?: boolean;
}) {
  const explaining = useContext(ExplainingContext);
  return (
    <button
      className={`action-btn ${on ? 'on' : ''} ${disabled ? 'is-disabled' : ''}`}
      data-help={help}
      title={title}
      aria-label={title}
      disabled={disabled && !explaining}
      onClick={onClick}
    >
      {icon}
      <span className="act-label">{label}</span>
      {left !== undefined && (
        <span className={`pieces-left ${left === 0 ? 'none' : left <= 1 ? 'low' : ''}`} aria-hidden>
          {left}
        </span>
      )}
    </button>
  );
}

/** The story of the finished game (story.ts), worked out from the full log once the game is over. */
function GameStory({ session, names }: { session: Session; names: (p: number) => string }) {
  const [lines, setLines] = useState<string[]>([]);
  useEffect(() => {
    let live = true;
    session
      .getLog()
      .then((log) => live && setLines(gameStory(replay(log).events, names)))
      .catch(() => {});
    return () => {
      live = false;
    };
    // names only change with seats, which are fixed once the game is over
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session]);
  if (!lines.length) return null;
  return (
    <div className="story">
      <h3>The story of the game</h3>
      <ul>
        {lines.map((l) => (
          <li key={l}>{l}</li>
        ))}
      </ul>
    </div>
  );
}

/** End-of-game stats (D225): highlights in the players' colours, then every player's numbers. */
function GameStatsPanel({
  session,
  names,
  players,
}: {
  session: Session;
  names: (p: number) => string;
  players: number;
}) {
  const [stats, setStats] = useState<PlayerStats[] | null>(null);
  useEffect(() => {
    let live = true;
    session
      .getLog()
      .then((log) => live && setStats(gameStats(replay(log).events, players)))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [session, players]);
  if (!stats) return null;
  const rows: [keyof PlayerStats, string][] = [
    ['fromDice', 'Cards from the dice'],
    ['built', 'Pieces built'],
    ['trades', 'Trades with players'],
    ['bankTrades', 'Trades with the bank'],
    ['cardsPlayed', 'Development cards played'],
    ['stole', 'Cards stolen'],
    ['robbedOf', 'Cards lost to the robber'],
    ['discarded', 'Cards discarded on a 7'],
    ['sevens', '7s rolled'],
  ];
  return (
    <div className="game-stats">
      <div className="gs-highlights">
        {highlights(stats).map((h) => (
          <div
            key={h.title}
            className="gs-highlight"
            style={{ ['--pc' as string]: playerColor(h.players[0]!) }}
          >
            <small>{h.title}</small>
            <b>{h.players.map(names).join(' and ')}</b>
            <span>{h.text}</span>
          </div>
        ))}
      </div>
      <table className="gs-table">
        <thead>
          <tr>
            <th />
            {stats.map((_, p) => (
              <th key={p} style={{ ['--pc' as string]: playerColor(p) }}>
                {names(p)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map(([k, label]) => {
            const top = Math.max(...stats.map((s) => s[k]));
            return (
              <tr key={k}>
                <th scope="row">{label}</th>
                {stats.map((s, p) => (
                  <td key={p} className={top > 0 && s[k] === top ? 'top' : ''}>
                    {s[k]}
                  </td>
                ))}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/** Small UI preferences; storage may be blocked (some iframes, private modes), so failures are ignored. */
function readPref(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}
function writePref(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // not remembered, still applied
  }
}

/**
 * Which seat is "you" for XP and achievements: your online seat; locally the only human seat, or (pass-and-play)
 * the human seat with your profile name. Otherwise nobody: spectators and all-bot games earn nothing.
 */
function youAre(session: Session, mySeat: number | null, seats: SeatInfo[]): number | null {
  if (session.mode === 'net') return mySeat;
  const humans = seats.map((s, i) => (s.kind === 'human' ? i : -1)).filter((i) => i >= 0);
  if (humans.length === 1) return humans[0]!;
  const mine = loadProfile().name.trim();
  const named = humans.filter((i) => mine && seats[i]!.name.trim() === mine);
  return named.length === 1 ? named[0]! : null;
}

/** XP and any achievements this game earned you (counted once, even if the win screen reopens). */
/** Who you played against, for the XP weighting (progress.ts gameWeight). */
function opponentsOf(session: Session, seats: SeatInfo[], me: number): Opponent[] {
  const level: BotLevel =
    session instanceof LocalSession
      ? session.level
      : session instanceof NetSession
        ? (session.lobby?.options.botLevel ?? 'normal')
        : 'normal';
  return seats.flatMap((s, i): Opponent[] =>
    i === me
      ? []
      : [
          s.kind === 'bot'
            ? session instanceof LocalSession
              ? session.levelOf(i)
              : session instanceof NetSession
                ? (session.lobby?.seats[i]?.level ?? level)
                : level
            : session.mode === 'net'
              ? 'online'
              : 'sameDevice',
        ],
  );
}

function ProgressGain({
  session,
  me,
  names,
  opponents,
}: {
  session: Session;
  me: number | null;
  names: string[];
  opponents: Opponent[];
}) {
  const [gain, setGain] = useState<ReturnType<typeof recordGame>>(null);
  useEffect(() => {
    if (me === null) return;
    let live = true;
    session
      .getLog()
      .then((log) => {
        const r = recordGame(log, me, names, opponents);
        if (live && r) setGain(r);
      })
      .catch(() => {});
    return () => {
      live = false;
    };
    // the game is over: seat and names are fixed
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session, me]);
  if (!gain) return null;
  const { result, progress } = gain;
  const lv = levelOf(progress.xp);
  const before = levelOf(progress.xp - result.xp).level;
  return (
    <div className="gain">
      <XpClimb from={progress.xp - result.xp} to={progress.xp} />
      {result.weight < 1 && (
        <small className="gain-weight">
          This game counted {Math.round(result.weight * 100)}%: games against bots (and a second player on the
          same device) earn less than games against people online. Achievements always count in full.
        </small>
      )}
      {result.unlocked.map((a) => {
        const r = ACHIEVEMENT_REWARDS[a.id];
        return (
          <div key={a.id} className="gain-ach">
            <StarIcon size={20} /> Achievement: <b>{a.title}</b>{' '}
            <small>{r ? `Unlocked: ${rewardName(r)}` : a.how}</small>
          </div>
        );
      })}
      {lv.level > before && VOYAGE.some((v) => v.level > before && v.level <= lv.level) && (
        <div className="gain-ach">
          <StarIcon size={20} /> A new reward is waiting on your <b>Voyage</b>: claim it from your profile.
        </div>
      )}
    </div>
  );
}

/**
 * Keyboard shortcuts for the seat you control (accessibility pass): R or Space rolls, E ends the turn, 1/2/3 pick
 * road/settlement/city (the list is in HelpBook SHORTCUTS). Keys only suggest: every action still goes through the engine.
 */
function Shortcuts({
  legal,
  seat,
  view,
  build,
  setBuild,
  act,
}: {
  legal: LegalSummary;
  seat: number;
  view: PlayerView;
  build: BuildMode;
  setBuild: (b: BuildMode) => void;
  act: (a: Action) => void;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target;
      if (t instanceof HTMLInputElement || t instanceof HTMLTextAreaElement || t instanceof HTMLSelectElement)
        return;
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
      const k = e.key.toLowerCase();
      const main = legal.phase === 'main' && view.turn.active === seat && !view.tradeOffer;
      if ((k === 'r' || k === ' ') && legal.canRoll) {
        e.preventDefault();
        act({ type: 'rollDice', player: seat });
      } else if (k === 'e' && legal.canEndTurn) {
        act({ type: 'endTurn', player: seat });
      } else if (main && (k === '1' || k === '2' || k === '3')) {
        const b = (['road', 'settlement', 'city'] as const)[Number(k) - 1]!;
        setBuild(build === b ? null : b);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [legal, seat, view, build, setBuild, act]);
  return null;
}

const CURTAIN_KEY = 'webtan.curtain';
/** Pass-and-play curtain preference (New game screen); on unless switched off. */
export function curtainOn(): boolean {
  return readPref(CURTAIN_KEY) !== '0';
}
export function setCurtainOn(on: boolean) {
  writePref(CURTAIN_KEY, on ? '1' : '0');
}

/** Full-screen cover between two humans sharing one device, so nobody sees the next player's hand. */
function PassCurtain({ name, color, onReady }: { name: string; color: string; onReady: () => void }) {
  return (
    <div className="pass-curtain" style={{ ['--pc' as string]: color }}>
      <div>
        <p>Pass the device to</p>
        <h2>{name}</h2>
        <button className="primary" autoFocus onClick={onReady}>
          I'm {name}: show my cards
        </button>
      </div>
    </div>
  );
}

/** On phones the tip is one line until tapped, so it never hides the board (owner 2026-12-01). */
function TipBubble({ text, onHide }: { text: string | null; onHide: () => void }) {
  const [open, setOpen] = useState(false);
  if (!text) return null;
  return (
    <div className={open ? 'tip-bubble open' : 'tip-bubble'} role="status">
      <b>Tip</b>{' '}
      <span className="tip-text" onClick={() => setOpen(!open)}>
        {text}
      </span>
      <button onClick={onHide} aria-label="Hide tips" title="Turn tips off (back on in Settings)">
        Hide<span className="tip-more"> tips</span>
      </button>
    </div>
  );
}

/**
 * Provable fairness (D96): once an online game is over, the server reveals the secret it committed to before the
 * game. We check the commitment, that our own random string was mixed in, and that the log used that seed.
 */
function FairDice({ session, rolls }: { session: NetSession; rolls: number[] }) {
  const lobby = useSyncExternalStore(session.subscribe, () => session.lobby);
  const proof = lobby?.fairness.last ?? null;
  const [result, setResult] = useState<{ ok: boolean; reason: string } | null>(null);
  useEffect(() => {
    if (!proof || proof.gameId !== lobby?.gameId) return;
    let live = true;
    session
      .getLog()
      .then((log) => {
        if (!live) return;
        const r = verifyFairness(proof, log.seed, session.myEntropy(proof.commit));
        // and the dice we watched are the ones that seed produces
        const re = replay(log);
        const same = !re.error && JSON.stringify(re.state.stats.rolls) === JSON.stringify(rolls);
        setResult(
          r.ok && !same
            ? { ok: false, reason: 'Replaying the game gives different dice from the ones shown.' }
            : r,
        );
      })
      .catch(() => {});
    return () => {
      live = false;
    };
    // rolls are final once the game is over
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session, proof, lobby?.gameId]);
  if (!result) return null;
  return (
    <p className={result.ok ? 'fair ok' : 'fair bad'} title={result.reason}>
      {result.ok ? 'Fair dice: checked' : 'Fair dice check failed'}: {result.reason}
    </p>
  );
}
