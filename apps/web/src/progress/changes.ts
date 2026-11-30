/** "Something saved on this device changed" (progress, profile, showcase): the account sync listens for this. */
const listeners = new Set<() => void>();
export function notifyChanged() {
  for (const fn of listeners) fn();
}
export function onChanged(fn: () => void): () => void {
  listeners.add(fn);
  return () => void listeners.delete(fn);
}
