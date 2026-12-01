/** JGA house colours. */
export const C = {
  red: '#D64226',
  teal: '#0C5266',
  blue: '#0DA6E0',
  ink: '#1A1A1A',
  muted: '#5A6570',
  axis: '#B8C0C6',
  grid: '#E3E6E8',
  card: '#F4F2EC',
  white: '#FFFFFF',
  /** Faded copy of an earlier run: a flat pale fill, no transparency. */
  ghostFill: '#D2DDE1',
  /** The ghost's outline: about 4:1 against the card, still well short of the teal pile. */
  ghostLine: '#5F7782',
} as const;

export const FONT = "'Poppins', system-ui, sans-serif";

/** Type scale in px at u = 1 (a 1280 × 630 viewport). Multiply by u. */
export const T = {
  label: 18,
  tick: 18,
  inPlot: 20,
} as const;
