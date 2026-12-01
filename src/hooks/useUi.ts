import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState } from 'react';

/**
 * The layout is designed at a 1280 × 630 viewport (Chrome at 1280 × 720 minus
 * its toolbars). On bigger screens everything scales up by u, so text stays
 * readable after a screen share downsizes the picture.
 */
export function computeUiScale(w: number, h: number): number {
  return Math.max(0.8, Math.min(2.2, Math.min(w / 1280, h / 630)));
}

/**
 * The UI scale u, also set as the CSS variable --u. The variable is set
 * straight away, before anything renders: if it waited for an effect, the
 * stage would measure itself at the wrong scale first and visibly jump.
 */
export function useUiScaleRoot(): number {
  const [u, setU] = useState(() => applyUiScale());
  useEffect(() => {
    const onResize = () => setU(applyUiScale());
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);
  return u;
}

function applyUiScale(): number {
  const u = computeUiScale(window.innerWidth, window.innerHeight);
  document.documentElement.style.setProperty('--u', String(u));
  return u;
}

export const UiScale = createContext(1);
export const useU = () => useContext(UiScale);

/** Size of an element, kept up to date with a ResizeObserver. */
export function useElementSize<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => {
      const r = el.getBoundingClientRect();
      setSize((s) => (s && s.w === Math.round(r.width) && s.h === Math.round(r.height) ? s : { w: Math.round(r.width), h: Math.round(r.height) }));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, size] as const;
}

/** devicePixelRatio, updated when the window moves to a screen with a different density. */
export function useDevicePixelRatio(): number {
  const [dpr, setDpr] = useState(() => window.devicePixelRatio || 1);
  useEffect(() => {
    const mq = window.matchMedia(`(resolution: ${dpr}dppx)`);
    const onChange = () => setDpr(window.devicePixelRatio || 1);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, [dpr]);
  return dpr;
}

export function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = () => setReduced(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);
  return reduced;
}
