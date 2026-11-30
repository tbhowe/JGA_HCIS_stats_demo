import { useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { parseSeed } from '../engine/prng';

/** Read deep-link settings from the hash query, e.g. #/sampling?n=50&seed=7. */
export function useQuery() {
  const [params] = useSearchParams();
  return useMemo(
    () => ({
      raw: params,
      int(name: string, allowed?: readonly number[], min = 1, max = 100_000): number | null {
        const s = params.get(name);
        if (s == null || !/^\d+$/.test(s.trim())) return null;
        const v = Number(s);
        if (allowed && !allowed.includes(v)) return null;
        return v >= min && v <= max ? v : null;
      },
      num(name: string, min: number, max: number): number | null {
        const s = params.get(name);
        if (s == null || s.trim() === '') return null;
        const v = Number(s);
        return Number.isFinite(v) && v >= min && v <= max ? v : null;
      },
      bool(name: string): boolean | null {
        const s = params.get(name);
        if (s == null) return null;
        return ['1', 'true', 'on', 'yes'].includes(s.toLowerCase());
      },
      oneOf<T extends string>(name: string, options: readonly T[]): T | null {
        const s = params.get(name) as T | null;
        return s && options.includes(s) ? s : null;
      },
      seed: parseSeed(params.get('seed')),
    }),
    [params],
  );
}
