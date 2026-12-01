/**
 * Each demo's name and caption, shared by its page, its browser tab title and
 * its landing card, so the three always match.
 */
export const DEMOS = {
  sampling: {
    path: '/sampling',
    title: 'Drawing Random Samples',
    caption: 'Random samples of appointment waits, and the average of each.',
  },
  samplingDistribution: {
    path: '/sampling-distribution',
    title: 'Building the Sampling Distribution',
    caption: 'Averages of many random samples, piled up into a distribution.',
  },
  nullDistribution: {
    path: '/null-distribution',
    title: 'The Null Distribution of a Difference',
    caption: 'Two random samples, repeated: the difference between their averages.',
  },
} as const;

export type DemoMeta = (typeof DEMOS)[keyof typeof DEMOS];

/** The landing page's title and caption, also its tab title. */
export const SITE = {
  title: 'Live Sampling Demos',
  caption: 'Days from booking a GP appointment to being seen.',
} as const;

/** Sets the browser tab title, which shows in Teams and Zoom when a window is shared. */
export function setTabTitle(title: string): void {
  document.title = title;
}
