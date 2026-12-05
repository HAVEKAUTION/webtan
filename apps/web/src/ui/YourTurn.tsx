/**
 * "Your turn" alert (owner 2026-12-01: it was hard to notice your own turn). When the game starts waiting on
 * you (your turn begins, you must discard, or someone offers you a trade) a short chime plays and a banner
 * slides in for a moment. If the tab is in the background its title says so until you come back.
 */
import { useEffect, useState } from 'react';
import type { LegalSummary, PlayerView } from '@webtan/engine';
import { sound } from '../audio/sound';

type Alert = { key: string; text: string; sfx: 'turn' | 'offer' };

function alertFor(
  view: PlayerView,
  legal: LegalSummary | null,
  seat: number | null,
  who: string,
): Alert | null {
  if (seat === null || !legal || view.winner !== null) return null;
  const ph = view.phase;
  if (legal.discardCount > 0)
    return { key: `discard:${view.turn.number}`, text: `Discard ${legal.discardCount} cards`, sfx: 'turn' };
  if (legal.canRespondToTrade && view.tradeOffer)
    return {
      key: `offer:${view.turn.number}:${JSON.stringify([view.tradeOffer.give, view.tradeOffer.get])}`,
      text: 'A trade offer for you',
      sfx: 'offer',
    };
  if (view.turn.active !== seat) return null;
  if (ph.kind === 'preRoll') return { key: `turn:${view.turn.number}`, text: `${who} turn`, sfx: 'turn' };
  // RULES §4.4 (D267): your moment to build between turns
  if (ph.kind === 'specialBuild')
    return { key: `build:${view.turn.number}:${seat}`, text: `${who} chance to build`, sfx: 'turn' };
  if (ph.kind === 'setup' && ph.step === 'settlement')
    return {
      key: `setup:${ph.round}:${view.turn.active}`,
      text: `${who} turn: place a settlement`,
      sfx: 'turn',
    };
  return null;
}

export function YourTurn({
  view,
  legal,
  seat,
  owner,
}: {
  view: PlayerView;
  legal: LegalSummary | null;
  seat: number | null;
  /** "Your", or "Ann's" at a pass-and-play table. */
  owner: string;
}) {
  const alert = alertFor(view, legal, seat, owner);
  const key = alert?.key ?? null;
  // A loaded or resumed game: no alert for what was already waiting when the screen opened.
  const [firstKey] = useState(key);
  const [doneKey, setDoneKey] = useState<string | null>(null);
  const fresh = alert !== null && key !== firstKey;

  useEffect(() => {
    if (!fresh || !alert) return;
    sound.play(alert.sfx);
    const t = setTimeout(() => setDoneKey(alert.key), 2200);
    return () => clearTimeout(t);
    // the key says everything that matters about the alert
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, fresh]);

  // A background tab: say it in the title until the player comes back.
  useEffect(() => {
    if (!alert || !document.hidden) return;
    const before = document.title;
    document.title = `• ${alert.text} | Webtan`;
    const back = () => {
      if (!document.hidden) document.title = before;
    };
    document.addEventListener('visibilitychange', back);
    return () => {
      document.removeEventListener('visibilitychange', back);
      document.title = before;
    };
  }, [alert?.key]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!fresh || !alert || doneKey === key) return null;
  return (
    <div className="your-turn" role="status" key={alert.key}>
      {alert.text}
    </div>
  );
}
