/** End-of-game panels: the story, the stats tab, XP and achievements gained, and the fair-dice proof. Split out of Game.tsx (D270). */
import { useEffect, useState, useSyncExternalStore } from 'react';
import { ACHIEVEMENT_REWARDS, VOYAGE, rewardName } from '../progress/cosmetics';
import { NetSession } from '../session/net';
import { verifyFairness } from '@webtan/protocol';
import { levelOf, type Opponent } from '../progress/progress';
import { recordGame } from '../progress/store';
import { loadProfile } from '../profile';
import type { SeatInfo } from '../session/types';
import { LocalSession } from '../session/local';
import { replay, type BotLevel } from '@webtan/engine';
import { gameStory } from './story';
import { gameStats, highlights, type PlayerStats } from './gameStats';
import type { Session } from '../session/types';
import { StarIcon } from './icons';
import { playerColor } from './theme';
import { XpClimb } from './XpClimb';

/** The story of the finished game (story.ts), worked out from the full log once the game is over. */
export function GameStory({ session, names }: { session: Session; names: (p: number) => string }) {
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
export function GameStatsPanel({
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

/**
 * Which seat is "you" for XP and achievements: your online seat; locally the only human seat, or (pass-and-play)
 * the human seat with your profile name. Otherwise nobody: spectators and all-bot games earn nothing.
 */
export function youAre(session: Session, mySeat: number | null, seats: SeatInfo[]): number | null {
  if (session.mode === 'net') return mySeat;
  const humans = seats.map((s, i) => (s.kind === 'human' ? i : -1)).filter((i) => i >= 0);
  if (humans.length === 1) return humans[0]!;
  const mine = loadProfile().name.trim();
  const named = humans.filter((i) => mine && seats[i]!.name.trim() === mine);
  return named.length === 1 ? named[0]! : null;
}

/** XP and any achievements this game earned you (counted once, even if the win screen reopens). */
/** Who you played against, for the XP weighting (progress.ts gameWeight). */
export function opponentsOf(session: Session, seats: SeatInfo[], me: number): Opponent[] {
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

export function ProgressGain({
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
 * Provable fairness (D96): once an online game is over, the server reveals the secret it committed to before the
 * game. We check the commitment, that our own random string was mixed in, and that the log used that seed.
 */
export function FairDice({ session, rolls }: { session: NetSession; rolls: number[] }) {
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
