# HCIS Statistics Session 1: live sampling demos

Three interactive demos for Statistics Session 1 of the HCIS Level 7 apprenticeship (JGA Group). Each one replaces a placeholder slide and is run live over a screen share.

All three use one simulated GP practice: days from booking an appointment to being seen. **The data are made up.** Each wait is 0 days with probability 0.42, otherwise geometric on 1, 2, 3, ... with p = 0.116, which gives a true average of exactly 5.0 days and a true SD of 7.497 days.

**Live site:** https://tbhowe.github.io/JGA_HCIS_stats_demo/

## Slides and deep links

| Slide | Demo | Link |
|---|---|---|
| 1.7 | Drawing Random Samples | https://tbhowe.github.io/JGA_HCIS_stats_demo/#/sampling?n=50 |
| 2.19 | Building the Sampling Distribution | https://tbhowe.github.io/JGA_HCIS_stats_demo/#/sampling-distribution?n=50 |
| 3.11 | The Null Distribution of a Difference | https://tbhowe.github.io/JGA_HCIS_stats_demo/#/null-distribution?na=510&nb=1970&obs=0.6 |

### Settings you can put in a link

| Setting | Pages | Values |
|---|---|---|
| `seed` | all | any whole number; the same seed and the same key presses give the same run |
| `speed` | all | `slow`, `normal`, `fast` |
| `n` | sampling | `20`, `50`, `200`, `1000` |
| `n` | sampling-distribution | `2`, `10`, `50`, `200` |
| `axis` | sampling-distribution | `wide` (0 to 30 days, the default) or `zoom` (0 to 15 days) |
| `overlay` | sampling-distribution, null-distribution | `1` to start with the normal curve on |
| `na`, `nb` | null-distribution | sample sizes, 2 to 20,000 |
| `obs` | null-distribution | our gap in days, 0 to 1.5 |
| `mark` | null-distribution | `1` to start with our gap marked |

Without `seed`, each page starts with a fresh random seed, shown in small text at the top right so a good run can be repeated.

## Keyboard shortcuts

| Key | Action |
|---|---|
| Space | Draw once |
| R | Demos 2 and 3: run or pause continuous drawing |
| M | Add many at once (40 samples in Demo 1, 1,000 in Demos 2 and 3) |
| C | Clear |
| 1 to 4 | Sample-size presets (1 to 3 in Demo 3: ×1, ×2, ×4) |
| T | Show or hide the overlays |
| A | Demo 2: switch the axis between 0 to 30 days and 0 to 15 days |
| G | Demo 3: mark our gap, or hide it |
| P | Presenter mode: only the visuals and readouts |
| ? | Show or hide the shortcut list |
| Esc | Close the shortcut list, leave presenter mode |

## Run locally

Needs Node 22 or later.

```sh
npm install
npm run dev        # http://localhost:5173/JGA_HCIS_stats_demo/
npm test           # engine tests (Vitest)
npm run build      # production build in dist/
```

Layout screenshots at 1280 × 630 (Chrome at 1280 × 720 minus its toolbars) and 1920 × 1080:

```sh
npx playwright install chromium   # once
npx playwright test screenshots   # writes screenshots/<size>/<frame>.png
```

## How it deploys

Every push to `main` runs `.github/workflows/deploy.yml`: install, run the tests, build, and publish `dist/` to GitHub Pages. The site uses hash routing, so deep links work without a server fallback, and makes no calls to any external service.

## Code layout

- `src/engine/`: the seeded PRNG, the population sampler, statistics, histogram bins, and their tests.
- `src/components/`: the page shell, controls, and the shared chart pieces (SVG for axes and labels, canvas for dots).
- `src/demos/`: one folder per demo, each with a model (plain TypeScript) and a page.

## Licence

GPL-3.0. See `LICENSE`.
