# HCIS Statistics Session 1: live sampling demos

Three interactive demos for Statistics Session 1 of the HCIS Level 7 apprenticeship (JGA Group). Each one replaces a placeholder slide and is run live over a screen share.

All three use one simulated GP practice: days from booking an appointment to being seen. **The data are made up.** Each wait is 0 days with probability 0.42, otherwise geometric on 1, 2, 3, ... with p = 0.116, which gives a true average of exactly 5.0 days and a true SD of 7.497 days.

**Live site:** https://tbhowe.github.io/JGA_HCIS_stats_demo/

## Slides and links

| Slide | Demo | Link |
|---|---|---|
| 1.7 | Drawing Random Samples | https://tbhowe.github.io/JGA_HCIS_stats_demo/#/sampling?n=50&seed=7 |
| 2.19 | Building the Sampling Distribution | https://tbhowe.github.io/JGA_HCIS_stats_demo/#/sampling-distribution?n=50&seed=7 |
| 3.11 | The Null Distribution of a Difference | https://tbhowe.github.io/JGA_HCIS_stats_demo/#/null-distribution?seed=7 |

The link sets the demo's whole starting state, so the same link and the same key presses always give the same run. Swap `7` for the seed you rehearse with. Without `seed`, a page starts with a fresh random seed, shown at the top right so a good run can be repeated.

### Other settings a link can carry

| Setting | Demo | Values |
|---|---|---|
| `n` | 1 | `50` (default) or `1000` |
| `n` | 2 | `50` (default) or `200` |
| `overlay` | 2, 3 | `1` to start with the normal curve on |
| `mark` | 3 | `1` to start with our gap marked |
| `na`, `nb` | 3 | the two sample sizes, 2 to 20,000 (default 510 and 1,970) |
| `obs` | 3 | our gap in days, 0 to 1.5 (default 0.6) |

Anything else in a link, including settings from earlier versions, is ignored.

## How to run it live

At every step, what you point out is visible at 1280 × 630 without any explanatory text on screen.

### Demo 1 (slide 1.7)

Opens at n = 50, nothing drawn.

1. Do nothing yet. Point to the population chart. Say it's a practice we simulated, so we know the true average: 5.0 days. Point out the tall same-day bar (42%) and the long tail of waits of weeks.
2. Press **Space**. Point to the sample panel: 50 random appointments, a rough copy of the population's shape. Read out its average: that's our estimate of the true average. Point to its dot landing in the samples-of-50 row.
3. Press **Space** twice more. Point out that each sample gives a different estimate, and none is wrong: they're all fair estimates from random samples.
4. Press **M** (draw 40). Notice: the dots cluster around the dashed true-average line, with some a day or more away on either side. Read the row's spread readout.
5. Switch to samples of 1,000 (**2**) and press **Space**. Point out that this sample looks much more like the population.
6. Press **M**. Ask them to compare the two rows: the 1,000 row bunches tightly around 5.0. Read both spread readouts side by side.
7. Ask: "If you could only take one sample, which row would you want it to come from?"

### Demo 2 (slide 2.19)

Opens at n = 50, overlays off.

1. Press **Space**. Point out the chain: population, one sample of 50, its average, one dot in the bottom panel. The bottom panel counts averages, not waits.
2. Press **Space** a few more times, then **R**, and let it run for about 10 seconds. Press **R** to stop. Notice: a hump forming around 5, although the waits are heavily skewed.
3. Press **M** (add 1,000). Notice: symmetrical and bell-shaped. Read the average of the averages (about 5.0) and the SD of the averages next to the formula's SE (1.06).
4. Switch to n = 200 (**2**) and press **M**. Notice: narrower than the faded n = 50 ghost. Read the SE: 0.53, half of 1.06, because four times the sample gives half the spread.
5. Press **T**. Notice: the normal curve fits the pile, and about 95% of averages fall inside the band.
6. Ask: "Why is this pile so much narrower than the waits it came from?"

### Demo 3 (slide 3.11)

Opens with our gap hidden and the curve off.

1. Point to the population. Say both samples come from this one population, so there's no real difference between them by design.
2. Press **Space**. Point to Sample A (510) and Sample B (1,970), each with its average, and read the difference, A minus B. Point to its dot landing near zero.
3. Press **Space** twice more. Point out that the difference changes size and sign each time, purely by chance.
4. Press **M** twice (about 2,000 repeats). Notice: the pile centres on zero, and chance alone often gives gaps of a few tenths of a day.
5. Press **G** to mark our gap. Point to the red lines at +0.6 and −0.6 and the shaded tails. Read the readout: about 11% of differences are at least 0.6 from zero, in either direction, so p is about 0.11.
6. Press **T**. Notice: the normal curve fits the pile and gives the same p, 0.11. That's the two-sample t-test.
7. Ask: "If there were no real difference, how surprising would a gap of 0.6 be?" Answer: about 1 time in 9, so not very.

## Keyboard shortcuts

### Demo 1: Drawing Random Samples

| Key | Action |
|---|---|
| Space | Draw one sample |
| M | Draw 40 samples |
| C | Clear |
| 1, 2 | Samples of 50 or 1,000 |

### Demo 2: Building the Sampling Distribution

| Key | Action |
|---|---|
| Space | Take one sample |
| M | Add 1,000 samples |
| R | Run or pause (it speeds up as it runs) |
| C | Clear |
| 1, 2 | Samples of 50 or 200 (the earlier run stays as a faded ghost) |
| T | Normal curve and 95% band |

### Demo 3: The Null Distribution of a Difference

| Key | Action |
|---|---|
| Space | Repeat: two new samples |
| M | Add 1,000 repeats |
| C | Clear |
| G | Mark our gap |
| T | Normal curve and its p-value |

### Every demo

| Key | Action |
|---|---|
| P | Presenter mode: only the visuals and readouts |
| ? | Show or hide the shortcut list |
| Esc | Close the shortcut list, leave presenter mode |

## Run locally

Needs Node 22 or later.

```sh
npm install
npm run dev        # http://localhost:5173/JGA_HCIS_stats_demo/
npm test           # engine and layout tests (Vitest)
npm run build      # production build in dist/
```

The browser tests follow the presenter sequences above, one screenshot per step (seed 7, at 1280 × 630 and 1920 × 1080). At every step they also check for console errors, layout shifts, the tab title and requests outside the site. The deep-link tests check every link in this README, and that old or unknown settings are ignored.

```sh
npx playwright install chromium          # once
npx playwright test                      # against a local dev server; screenshots in screenshots/<size>/

# The same tests against the live site, in the installed Chrome or Edge:
SITE_URL=https://tbhowe.github.io/JGA_HCIS_stats_demo/ BROWSER=chrome npx playwright test
SITE_URL=https://tbhowe.github.io/JGA_HCIS_stats_demo/ BROWSER=msedge npx playwright test
```

## How it deploys

Every push to `main` runs `.github/workflows/deploy.yml`: install, run the tests, build, and publish `dist/` to GitHub Pages. The site uses hash routing, so deep links work without a server fallback. It makes no calls to any external service: the Poppins font is bundled with the site.

## Code layout

- `src/engine/`: the seeded PRNG, the population sampler, statistics, histogram bins, and their tests.
- `src/anim/`: the animation loop for falling dots, and the batch player for big batches.
- `src/components/`: the page shell, controls, and the shared chart pieces (SVG for axes and labels, canvas for dots).
- `src/demos/`: one folder per demo, each with a model (plain TypeScript) and a page, plus `meta.ts` with each demo's name and caption.
- `tests/e2e/`: the Playwright browser tests.

## Licence

GPL-3.0. See `LICENSE`.
