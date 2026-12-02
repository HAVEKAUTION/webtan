/**
 * The ranked leaderboard (D149): the top 50 ratings from the server, players with 3+ ranked games. Tap a name for
 * their player card.
 */
import { useEffect, useState } from 'react';
import { call } from '../account/account';
import { PlayerCard } from './profile/PlayerCard';
import { CloseButton } from './CloseButton';

interface Row {
  name: string;
  friendCode: string;
  rating: number;
  games: number;
  wins: number;
}

export function Leaderboard({ onClose }: { onClose: () => void }) {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [card, setCard] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    call<{ players: Row[] }>('/api/leaderboard').then(
      (d) => live && setRows(d.players),
      (e: unknown) => live && setError(e instanceof Error ? e.message : 'Could not load the leaderboard.'),
    );
    return () => {
      live = false;
    };
  }, []);
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && !card && onClose();
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [onClose, card]);
  return (
    <div className="overlay" onClick={onClose}>
      <div
        className="dialog leaderboard"
        role="dialog"
        aria-label="Leaderboard"
        onClick={(e) => e.stopPropagation()}
      >
        <CloseButton onClose={onClose} />
        <h3>Ranked leaderboard</h3>
        {error && <p className="hint">{error}</p>}
        {!error && !rows && <p className="hint">Loading…</p>}
        {rows && rows.length === 0 && (
          <p className="hint">
            Nobody yet. Play 3 ranked games to appear here: create a table online and switch Ranked on.
          </p>
        )}
        {rows && rows.length > 0 && (
          <ol className="lb-list">
            {rows.map((r, i) => (
              <li key={r.friendCode}>
                <span className="lb-rank">{i + 1}</span>
                <button className="link-btn lb-name" onClick={() => setCard(r.friendCode)}>
                  {r.name}
                </button>
                <span className="lb-games">
                  {r.wins}/{r.games} won
                </span>
                <b className="lb-rating">{r.rating}</b>
              </li>
            ))}
          </ol>
        )}
        {card && <PlayerCard code={card} onClose={() => setCard(null)} />}
      </div>
    </div>
  );
}
