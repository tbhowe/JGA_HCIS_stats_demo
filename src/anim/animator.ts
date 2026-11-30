import { easeQuadIn, easeSinInOut } from 'd3-ease';
import { useEffect, useRef } from 'react';

/** Timings, ms. */
export const T_MS = {
  /** A sample's bars grow into place. */
  waits: 500,
  /** Pause with the average showing before it drops. */
  avgHold: 300,
  /** The drop itself: eased gravity. */
  drop: 450,
  /** A small settle after landing. */
  settle: 120,
  /** Reduced motion: dots fade in where they land. */
  fade: 250,
  /** Launch spacing in a batch. */
  batchGap: 60,
  /** Smallest spacing between any two launches, so dots land in the order they were drawn. */
  launchGap: 30,
  /** The sample panel updates at most this often during fast batches (about 3 times a second). */
  panel: 333,
} as const;

/** Largest rebound on landing, px at u = 1. */
export const SETTLE_PX = 3;

export interface Point {
  x: number;
  y: number;
  r: number;
}

export interface FlightSpec {
  /** Where the dot starts, read at launch. */
  from: () => Point | null;
  /** Where it lands, read every frame so it follows any change of layout. Null: off the axis. */
  to: () => Point | null;
  colour: string;
  /** ms from now until launch. */
  delay: number;
  onLand: () => void;
}

interface Flight extends FlightSpec {
  start: number;
  origin: Point | null;
  landed: boolean;
  linger: number;
}

/**
 * One animation loop per page. Draws flying dots on a top canvas (sized to
 * devicePixelRatio), runs timed events, and calls back when each dot lands
 * so React can draw it in the pile. The loop only runs while there is work.
 */
export class Animator {
  private flights: Flight[] = [];
  private events: Array<{ t: number; fn: () => void }> = [];
  private tweens: Array<{ start: number; ms: number; fn: (p: number) => void }> = [];
  private raf = 0;
  private lastLaunch = 0;
  canvas: HTMLCanvasElement | null = null;
  u = 1;
  reduced = false;

  now(): number {
    return performance.now();
  }

  /** Run fn after ms. */
  after(ms: number, fn: () => void): void {
    this.events.push({ t: this.now() + ms, fn });
    this.events.sort((a, b) => a.t - b.t);
    this.kick();
  }

  /** Call fn(p) every frame for ms, with p running from 0 to 1 (eased). ms = 0 calls fn(1) once. */
  ramp(ms: number, fn: (p: number) => void): void {
    this.tweens.push({ start: this.now(), ms, fn });
    this.kick();
  }

  /**
   * Reserve a launch time no earlier than `desired` and after every earlier
   * launch, so dots always land in the order they were drawn.
   */
  reserveLaunch(desired: number): number {
    const t = Math.max(desired, this.lastLaunch + T_MS.launchGap);
    this.lastLaunch = t;
    return t;
  }

  fly(spec: FlightSpec): void {
    this.flights.push({ ...spec, start: this.now() + spec.delay, origin: null, landed: false, linger: 0 });
    this.kick();
  }

  /** How long a flight takes from launch to landing. */
  get flightMs(): number {
    return this.reduced ? T_MS.fade : T_MS.drop + T_MS.settle;
  }

  clear(): void {
    this.flights = [];
    this.events = [];
    this.tweens = [];
    this.lastLaunch = 0;
    if (this.raf) cancelAnimationFrame(this.raf);
    this.raf = 0;
    this.paint(this.now());
    setBusy(false);
  }

  private kick(): void {
    if (!this.raf) this.raf = requestAnimationFrame(this.loop);
    setBusy(true);
  }

  private loop = (now: number) => {
    this.raf = 0;
    while (this.events.length && this.events[0].t <= now) this.events.shift()!.fn();
    if (this.tweens.length) {
      const live = this.tweens;
      this.tweens = [];
      for (const tw of live) {
        const p = tw.ms > 0 ? Math.min(1, (now - tw.start) / tw.ms) : 1;
        tw.fn(easeSinInOut(p));
        if (p < 1) this.tweens.push(tw);
      }
    }
    this.paint(now);
    if (this.flights.length || this.events.length || this.tweens.length) this.kick();
    else setBusy(false);
  };

  private paint(now: number): void {
    const canvas = this.canvas;
    const ctx = canvas?.getContext('2d');
    if (canvas && ctx) {
      const dpr = window.devicePixelRatio || 1;
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      if (canvas.width !== Math.round(w * dpr)) canvas.width = Math.round(w * dpr);
      if (canvas.height !== Math.round(h * dpr)) canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
    }
    const keep: Flight[] = [];
    for (const f of this.flights) {
      const t = now - f.start;
      if (t < 0) {
        keep.push(f);
        continue;
      }
      if (!f.origin) f.origin = f.from();
      const to = f.to();
      const total = this.flightMs;
      if (t >= total && !f.landed) {
        f.landed = true;
        f.linger = 2; // keep drawing for two frames while React draws the landed dot
        f.onLand();
      }
      if (f.landed) {
        if (f.linger-- <= 0) continue;
        keep.push(f);
        if (ctx && to) dot(ctx, to.x, to.y, to.r, f.colour, 1, 0);
        continue;
      }
      keep.push(f);
      if (!ctx || !to) continue;
      if (this.reduced || !f.origin) {
        dot(ctx, to.x, to.y, to.r, f.colour, Math.min(1, t / T_MS.fade), 0);
        continue;
      }
      const o = f.origin;
      if (t < T_MS.drop) {
        const p = t / T_MS.drop;
        const px = easeSinInOut(p);
        const py = easeQuadIn(p);
        const r = o.r + (to.r - o.r) * p;
        dot(ctx, o.x + (to.x - o.x) * px, o.y + (to.y - o.y) * py, r, f.colour, 1, 3 * this.u * (1 - p));
      } else {
        const q = (t - T_MS.drop) / T_MS.settle;
        dot(ctx, to.x, to.y - SETTLE_PX * this.u * Math.sin(Math.PI * Math.min(1, q)), to.r, f.colour, 1, 0);
      }
    }
    this.flights = keep;
  }
}

/** Marks the page while anything is moving, so tests can wait for it to settle. */
function setBusy(busy: boolean): void {
  document.documentElement.dataset.animating = busy ? 'true' : 'false';
}

function dot(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, fill: string, alpha: number, ring: number): void {
  ctx.globalAlpha = alpha;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
  if (ring > 0.2) {
    ctx.lineWidth = ring;
    ctx.strokeStyle = '#FFFFFF';
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

export function useAnimator(u: number, reduced: boolean): Animator {
  const ref = useRef<Animator | null>(null);
  if (!ref.current) ref.current = new Animator();
  ref.current.u = u;
  ref.current.reduced = reduced;
  useEffect(() => {
    const a = ref.current!;
    return () => a.clear();
  }, []);
  return ref.current;
}
