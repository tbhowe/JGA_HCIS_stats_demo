import { useEffect, useRef } from 'react';

/** Continuous run: starts at one step every 450 ms and speeds up to every 40 ms (25 a second) over 4 seconds. */
export const RUN_START_MS = 450;
export const RUN_END_MS = 40;
export const RUN_RAMP_MS = 4000;

/** Interval between steps, t ms after the run started: an even, geometric speed-up. */
export function runInterval(t: number): number {
  const f = Math.min(1, Math.max(0, t / RUN_RAMP_MS));
  return RUN_START_MS * Math.pow(RUN_END_MS / RUN_START_MS, f);
}

export function useRun(running: boolean, step: () => void): void {
  const stepRef = useRef(step);
  stepRef.current = step;
  useEffect(() => {
    if (!running) return;
    const start = performance.now();
    let id = 0;
    const tick = () => {
      stepRef.current();
      id = window.setTimeout(tick, runInterval(performance.now() - start));
    };
    id = window.setTimeout(tick, RUN_START_MS);
    return () => window.clearTimeout(id);
  }, [running]);
}
