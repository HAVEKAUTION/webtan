import type { ReactNode } from 'react';
/** A tab with nothing in it yet (D234): a picture, one line in bold, what will appear here, and a way to start. */
export function EmptyPanel({
  title,
  art,
  lead,
  text,
  onPlay,
  action,
}: {
  title: string;
  art: ReactNode;
  lead: string;
  text: string;
  onPlay?: () => void;
  action?: ReactNode;
}) {
  return (
    <section className="pf-panel pf-empty">
      <h2>{title}</h2>
      <div className="pf-empty-body">
        <div className="pf-empty-art" aria-hidden>
          {art}
        </div>
        <b>{lead}</b>
        <p>{text}</p>
        {action ??
          (onPlay && (
            <button className="primary" onClick={onPlay}>
              Play a game
            </button>
          ))}
      </div>
    </section>
  );
}
