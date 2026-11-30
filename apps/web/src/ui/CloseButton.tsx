/** One close button for every panel (owner: every screen needs a clear way out). Esc also closes. */
import { useEffect } from 'react';
import { CrossIcon } from './icons';

export function CloseButton({ onClose, label = 'Close' }: { onClose: () => void; label?: string }) {
  useEffect(() => {
    const esc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [onClose]);
  return (
    <button className="close-x" onClick={onClose} title={`${label} (Esc)`} aria-label={label}>
      <CrossIcon size={20} />
    </button>
  );
}
