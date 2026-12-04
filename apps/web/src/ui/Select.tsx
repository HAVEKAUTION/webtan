/**
 * A dropdown in the game's own style (owner 2026-12-05: the browser's dropdown lists "take away from the UI
 * feeling"; D255). A real <select> stays underneath, so the value, the keyboard (arrow keys change it in place),
 * screen readers, forms and tests work exactly as before; only the list that opens is ours: parchment and wood,
 * the current choice marked, arrow keys, Enter, Escape, and a tap outside to close. Use it like <select>.
 */
import { useEffect, useLayoutEffect, useRef, useState, type SelectHTMLAttributes } from 'react';
import { createPortal } from 'react-dom';

interface Item {
  value: string;
  label: string;
  disabled: boolean;
}

/** Sets the real select's value the way a person would, so its onChange runs as usual. */
function choose(el: HTMLSelectElement, value: string) {
  if (el.value === value) return;
  const set = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value')?.set;
  set?.call(el, value);
  el.dispatchEvent(new Event('change', { bubbles: true }));
}

export function Select(props: SelectHTMLAttributes<HTMLSelectElement>) {
  const ref = useRef<HTMLSelectElement>(null);
  const [open, setOpen] = useState<{ items: Item[]; active: number; anchor: HTMLSelectElement } | null>(null);

  const show = () => {
    const el = ref.current;
    if (!el || el.disabled || el.multiple) return;
    const items = [...el.options].map((o) => ({ value: o.value, label: o.text, disabled: o.disabled }));
    setOpen({ items, active: Math.max(0, el.selectedIndex), anchor: el });
  };
  const close = (refocus = true) => {
    setOpen(null);
    if (refocus) ref.current?.focus();
  };

  // touch: stop the phone's own picker (a passive React listener can't), then open ours
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const touch = (e: TouchEvent) => {
      e.preventDefault();
      show();
    };
    el.addEventListener('touchstart', touch, { passive: false });
    return () => el.removeEventListener('touchstart', touch);
  });

  return (
    <>
      <select
        {...props}
        ref={ref}
        onMouseDown={(e) => {
          props.onMouseDown?.(e);
          if (e.button !== 0) return;
          e.preventDefault(); // no browser list
          ref.current?.focus();
          if (open) close();
          else show();
        }}
        onKeyDown={(e) => {
          props.onKeyDown?.(e);
          // these open the browser's list; open ours instead (plain arrows still change the value in place)
          if (e.key === 'Enter' || e.key === ' ' || e.key === 'F4' || (e.altKey && e.key === 'ArrowDown')) {
            e.preventDefault();
            show();
          }
        }}
      />
      {open && (
        <List
          anchor={open.anchor}
          items={open.items}
          active={open.active}
          setActive={(active) => setOpen({ ...open, active })}
          onPick={(v) => {
            choose(open.anchor, v);
            close();
          }}
          onClose={close}
        />
      )}
    </>
  );
}

function List({
  anchor,
  items,
  active,
  setActive,
  onPick,
  onClose,
}: {
  anchor: HTMLSelectElement;
  items: Item[];
  active: number;
  setActive: (i: number) => void;
  onPick: (value: string) => void;
  onClose: (refocus?: boolean) => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [place, setPlace] = useState<{ left: number; top: number; width: number; maxHeight: number } | null>(
    null,
  );

  // under the dropdown, or above it when there is more room there
  useLayoutEffect(() => {
    const r = anchor.getBoundingClientRect();
    const below = innerHeight - r.bottom - 8;
    const above = r.top - 8;
    const want = Math.min(box.current?.scrollHeight ?? 300, 320);
    const down = below >= want || below >= above;
    const maxHeight = Math.max(120, down ? below : above);
    const height = Math.min(want, maxHeight);
    setPlace({
      left: Math.max(8, Math.min(r.left, innerWidth - Math.max(r.width, 160) - 8)),
      top: down ? r.bottom + 4 : r.top - 4 - height,
      width: Math.max(r.width, 160),
      maxHeight,
    });
  }, [anchor]);

  useEffect(() => {
    box.current?.querySelector<HTMLElement>('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' });
  }, [active, place]);

  useEffect(() => {
    const outside = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node) && e.target !== anchor) onClose(false);
    };
    const gone = () => onClose(false);
    const scrolled = (e: Event) => {
      if (!box.current?.contains(e.target as Node)) onClose(false);
    };
    const keys = (e: KeyboardEvent) => {
      const step = (d: number) => {
        let i = active;
        for (let n = 0; n < items.length; n++) {
          i = (i + d + items.length) % items.length;
          if (!items[i]!.disabled) return setActive(i);
        }
      };
      if (e.key === 'Escape' || e.key === 'Tab') onClose(e.key === 'Escape');
      else if (e.key === 'ArrowDown') step(1);
      else if (e.key === 'ArrowUp') step(-1);
      else if (e.key === 'Home') setActive(items.findIndex((x) => !x.disabled));
      else if (e.key === 'End')
        setActive(items.length - 1 - [...items].reverse().findIndex((x) => !x.disabled));
      else if (e.key === 'Enter' || e.key === ' ') {
        const it = items[active];
        if (it && !it.disabled) onPick(it.value);
      } else return;
      e.preventDefault();
      e.stopPropagation();
    };
    addEventListener('pointerdown', outside, true);
    addEventListener('resize', gone);
    addEventListener('scroll', scrolled, true);
    addEventListener('keydown', keys, true);
    return () => {
      removeEventListener('pointerdown', outside, true);
      removeEventListener('resize', gone);
      removeEventListener('scroll', scrolled, true);
      removeEventListener('keydown', keys, true);
    };
  }, [anchor, items, active, setActive, onPick, onClose]);

  return createPortal(
    <div
      ref={box}
      className="gsel-list"
      role="listbox"
      aria-label={anchor.getAttribute('aria-label') ?? anchor.labels?.[0]?.textContent?.trim() ?? undefined}
      style={
        place
          ? { left: place.left, top: place.top, minWidth: place.width, maxHeight: place.maxHeight }
          : { visibility: 'hidden', left: 0, top: 0 }
      }
    >
      {items.map((it, i) => (
        <div
          key={`${it.value}-${i}`}
          role="option"
          aria-selected={i === active}
          aria-disabled={it.disabled || undefined}
          className={`gsel-option${anchor.value === it.value ? ' current' : ''}`}
          onPointerEnter={() => !it.disabled && setActive(i)}
          onClick={() => !it.disabled && onPick(it.value)}
        >
          {it.label}
        </div>
      ))}
    </div>,
    document.body,
  );
}
