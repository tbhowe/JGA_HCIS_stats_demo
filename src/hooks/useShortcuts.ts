import { useEffect, useRef } from 'react';

export type ShortcutMap = Record<string, () => void>;

/** Normalise a key event to the names used in shortcut maps: 'Space', 'r', '1', '?', 'Escape'. */
function keyName(e: KeyboardEvent): string {
  if (e.key === ' ' || e.code === 'Space') return 'Space';
  if (e.key.length === 1) return e.key.toLowerCase();
  return e.key;
}

/**
 * Global keyboard shortcuts. Ignored while typing in a field, and Space on a
 * focused button is left to the button, so keyboard users still get standard
 * behaviour. Buttons drop focus after a mouse click (see blurOnPointer), so a
 * later Space press draws rather than re-clicking that button.
 */
export function useShortcuts(map: ShortcutMap): void {
  const ref = useRef(map);
  ref.current = map;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)) {
        if (e.key === 'Escape') t.blur();
        return;
      }
      const name = keyName(e);
      if (name === 'Space' && t && t.tagName === 'BUTTON') return;
      const fn = ref.current[name];
      if (fn) {
        e.preventDefault();
        if (!e.repeat || name === 'Space') fn();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
}

/** Drop focus after a mouse click so the next Space press goes to the shortcut, not the button. */
export function blurOnPointer(e: React.PointerEvent<HTMLElement>): void {
  if (e.pointerType === 'mouse') e.currentTarget.blur();
}
