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

export type Speed = 'slow' | 'normal' | 'fast';
export const SPEEDS: readonly Speed[] = ['slow', 'normal', 'fast'];
export const SPEED_LABEL: Record<Speed, string> = { slow: 'Slow', normal: 'Normal', fast: 'Fast' };

export function SpeedControl({ value, onChange }: { value: Speed; onChange: (s: Speed) => void }) {
  return <Segmented label="Speed" options={SPEEDS} value={value} onChange={onChange} format={(s) => SPEED_LABEL[s]} />;
}
