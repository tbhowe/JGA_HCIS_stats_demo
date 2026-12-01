import type { ReactNode } from 'react';
import { blurOnPointer } from '../hooks/useShortcuts';

export function Button({
  children,
  kbd,
  onClick,
  primary,
  active,
  reveal,
  title,
}: {
  children: ReactNode;
  kbd?: string;
  onClick: () => void;
  primary?: boolean;
  active?: boolean;
  reveal?: boolean;
  title?: string;
}) {
  const cls = ['btn', primary && 'primary', active && 'active', reveal && 'reveal'].filter(Boolean).join(' ');
  return (
    <button type="button" className={cls} onClick={onClick} onPointerUp={blurOnPointer} aria-pressed={active} title={title}>
      {children}
      {kbd && <span className="kbd">{kbd}</span>}
    </button>
  );
}

/**
 * A label that changes (Run / Pause) without changing the button's width: every
 * option sits in the same grid cell, and only the current one is visible.
 */
export function Swap({ show, options }: { show: string; options: readonly string[] }) {
  return (
    <span className="swap">
      {options.map((o) => (
        <span key={o} className={o === show ? undefined : 'swap-hidden'} aria-hidden={o !== show}>
          {o}
        </span>
      ))}
    </span>
  );
}

export function Segmented<T extends string | number>({
  label,
  options,
  value,
  onChange,
  format = String,
  kbdHint,
}: {
  label: string;
  options: readonly T[];
  value: T | null;
  onChange: (v: T) => void;
  format?: (v: T) => string;
  kbdHint?: string;
}) {
  return (
    <div className="segmented" role="group" aria-label={label || 'Sample sizes'}>
      {(label || kbdHint) && (
        <span className="segmented-label">
          {label}
          {kbdHint && (
            <>
              {label ? ' ' : ''}
              <span className="kbd">{kbdHint}</span>
            </>
          )}
        </span>
      )}
      <div className="segmented-group">
        {options.map((o) => (
          <button key={String(o)} type="button" aria-pressed={o === value} onClick={() => onChange(o)} onPointerUp={blurOnPointer}>
            {format(o)}
          </button>
        ))}
      </div>
    </div>
  );
}
