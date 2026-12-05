/**
 * Keeps your Discord profile line up to date during a game (discord/presence.ts, D262): "Solo vs 3 bots",
 * "Ranked", "Turn 12 · 7 points", and the result at the end. Does nothing outside Discord or in a replay.
 */
import { useEffect } from 'react';
import type { LobbyState } from '@webtan/protocol';
import type { Session, Snapshot } from '../session/types';
import { isDiscord, showPresence } from './discord';
import { gameSince, type Mode } from './presence';

/** An online session's table, when it has one (NetSession keeps the lobby it was last sent). */
function lobbyOf(session: Session): LobbyState | null {
  return session.mode === 'net' && 'lobby' in session ? (session.lobby as LobbyState | null) : null;
}

function modeOf(session: Session, people: number): Mode {
  const lobby = lobbyOf(session);
  if (session.mode !== 'net') return people > 1 ? 'pass' : 'solo';
  if (lobby?.options.cup) return 'cup';
  return lobby?.options.ranked ? 'ranked' : 'casual';
}

export function useGamePresence(session: Session, snap: Snapshot | null, seat: number | null) {
  const turn = snap?.view.turn.number ?? 0;
  const points = snap && seat !== null ? (snap.view.players[seat]?.publicPoints ?? null) : null;
  const winner = snap?.view.winner ?? null;
  const people = snap ? snap.seats.filter((s) => s.kind === 'human').length : 0;
  const seats = snap?.seats.length ?? 0;
  const game = lobbyOf(session)?.gameId ?? 0;
  const mode = modeOf(session, people);

  useEffect(() => {
    if (!isDiscord() || session.mode === 'replay' || !turn) return;
    showPresence({
      at: 'game',
      mode,
      turn,
      points,
      people,
      seats,
      since: gameSince(session, game),
      ...(winner === null ? {} : { result: winner === seat ? 'won' : 'over' }),
    });
  }, [session, turn, points, winner, mode, people, seats, seat, game]);
}
