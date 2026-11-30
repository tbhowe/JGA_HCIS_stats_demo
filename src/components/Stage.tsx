import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { useDevicePixelRatio, useElementSize } from '../hooks/useUi';
import { FONT } from '../theme';

export interface Dot {
  x: number;
  y: number;
  r: number;
  fill: string;
  stroke?: string;
  strokeWidth?: number;
}

export interface StageContent {
  /** SVG drawn under the dots: cards, grids, axes, bars. */
  under: ReactNode;
  /** Dots drawn on canvas. */
  dots: Dot[];
  /** SVG drawn over the dots: reference lines, curves, labels. */
  over: ReactNode;
  /** HTML text blocks positioned over the stage. */
  html: ReactNode;
}

/**
 * The drawing area of a demo. One coordinate system for everything: SVG
 * under, a canvas for dots, SVG over, and absolutely positioned HTML text.
 */
export function Stage({
  render,
  flightCanvas,
}: {
  render: (w: number, h: number) => StageContent;
  /** Receives the top canvas that flying dots are drawn on. */
  flightCanvas?: (el: HTMLCanvasElement | null) => void;
}) {
  const [ref, size] = useElementSize<HTMLDivElement>();
  const content = size && size.w > 0 && size.h > 0 ? render(size.w, size.h) : null;
  return (
    <div className="stage" ref={ref}>
      {content && size && (
        <>
          <svg width={size.w} height={size.h} style={{ fontFamily: FONT }} aria-hidden="true">
            {content.under}
          </svg>
          <DotCanvas w={size.w} h={size.h} dots={content.dots} />
          <svg width={size.w} height={size.h} style={{ fontFamily: FONT }} aria-hidden="true">
            {content.over}
          </svg>
          <div className="stage-html">{content.html}</div>
          {flightCanvas && <canvas ref={flightCanvas} className="flights" style={{ width: size.w, height: size.h }} />}
        </>
      )}
    </div>
  );
}

/** A canvas sized to its CSS box times devicePixelRatio, so dots stay sharp on high-resolution screens. */
export function DotCanvas({ w, h, dots }: { w: number; h: number; dots: Dot[] }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const dpr = useDevicePixelRatio();
  useLayoutEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const pw = Math.round(w * dpr);
    const ph = Math.round(h * dpr);
    if (canvas.width !== pw) canvas.width = pw;
    if (canvas.height !== ph) canvas.height = ph;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    drawDots(ctx, dots);
  }, [w, h, dpr, dots]);
  return <canvas ref={ref} style={{ width: w, height: h }} />;
}

export function drawDots(ctx: CanvasRenderingContext2D, dots: Dot[]): void {
  for (const d of dots) {
    ctx.beginPath();
    ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
    ctx.fillStyle = d.fill;
    ctx.fill();
    if (d.stroke) {
      ctx.lineWidth = d.strokeWidth ?? 2;
      ctx.strokeStyle = d.stroke;
      ctx.stroke();
    }
  }
}
