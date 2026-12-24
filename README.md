# sloppidor-klone: Ossuary Run

A small corridor shooter for the browser, played on desktop or phone. See
[PLAN.md](PLAN.md) for what is being built. So far the hero moves along a
scrolling corridor, firing a crossbow automatically at waves of grunts, runners
and brutes that get harder, and takes upgrade gates on the way. There is no
losing yet: a demon that gets past only shakes the screen.

## Gates

A pair of gates comes down the corridor every so often; you take the one on your
half when it reaches you. Shooting a gate strengthens its offer, level by level,
until it is full and lets shots through. It also shields the demons behind it.
Some later gates start as a penalty (dark, with a minus sign) and turn good once
strengthened twice.

## Controls

- **Keyboard:** left and right arrows, or A and D.
- **Mouse:** the hero heads for the pointer.
- **Touch:** drag left or right anywhere on the screen.

## Prerequisites

- [Node.js](https://nodejs.org/) 22.12 or newer (22.x, 24.x, or 26 and later),
  which includes npm.

## Install

```sh
npm ci
```

## Run

```sh
npm run dev
```

Then open the address it prints.

Each visit plays different waves and gates. Add `?seed=` and a whole number to the
address (for example `?seed=123`) to get the same ones every time.

## Build

```sh
npm run build
```

Type-checks the code and writes the static site to `dist/`. To try the built
site:

```sh
npm run preview
```

To only type-check:

```sh
npm run typecheck
```

## Unit tests

```sh
npm test
```

## End-to-end tests

These use Playwright with Chromium. If you do not have that browser yet, install
it once:

```sh
npx playwright install chromium
```

Then:

```sh
npm run test:e2e
```

This builds the site, serves it on port 4173 and runs the tests as a desktop and
as a phone. The port must be free: stop any `npm run preview` first.

## Publishing

Merging to `main` publishes the game to
<https://eatea.github.io/sloppidor-klone/>, once the unit and end-to-end tests
pass. Pull requests run the same tests but publish nothing. The workflow is
[`.github/workflows/ci-and-publish.yml`](.github/workflows/ci-and-publish.yml).

The repository owner must do this once: set **Settings > Pages > Source** to
**GitHub Actions**. Until then the publishing step fails.

## Layout

```
index.html        the page
src/main.ts       entry point: connects input, rules and drawing
src/rules/        game rules (weapons, demons, waves, gates, hits): no DOM access
src/input/        keyboard, mouse and touch
src/loop/         fixed 60-a-second steps from animation frames
src/drawing/      perspective view, canvas drawing and effects
src/hud.ts        counters and weapon stats, as HTML over the canvas
src/seed.ts       reads the seed from the page address
src/testView.ts   data attributes on the canvas, for the end-to-end tests
tests/unit/       Vitest
tests/e2e/        Playwright, against the built site
```
