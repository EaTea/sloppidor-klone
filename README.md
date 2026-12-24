# sloppidor-klone: Ossuary Run

A small corridor shooter for the browser, played on desktop or phone. See
[PLAN.md](PLAN.md) for what is being built. So far the hero moves along a
scrolling corridor, firing a weapon (a crossbow, unless you ask for another)
automatically at waves of grunts, runners and brutes that get harder, and takes upgrade gates on the way. A demon that
reaches the hero costs health; at none left the run is over. Runs have no end
otherwise yet.

## Weapons

A run starts with the crossbow. To try another, add `?weapon=` and its name to
the address, for example `?weapon=lance` or `?seed=123&weapon=chainBolt`. Names
are written exactly as below; anything else is ignored.

| Name          | What it does                                                        |
| ------------- | ------------------------------------------------------------------- |
| `crossbow`    | Steady single bolts.                                                |
| `scattergun`  | A fan of pellets that reaches a third of the way. Deadly close up.  |
| `lance`       | Slow and heavy. Goes through a whole column of demons.              |
| `fireFlask`   | Lobbed over demons at the nearest ahead of you. Bursts over an area.|
| `chainBolt`   | Hits a demon, then jumps to others nearby.                          |

Gates offer each weapon only the upgrades it can use, in its own words (pellets,
jumps, burst size), in sizes that suit it.

## Gates

A pair of gates comes down the corridor every so often; you take the one on your
half when it reaches you. Shooting a gate strengthens its offer, level by level,
until it is full and lets shots through. It also shields the demons behind it.
Some later gates start as a penalty (dark, with a minus sign), which shrinks and
then turns good once strengthened twice.

## Controls

A run starts from the title panel. A panel's button has the focus, so Enter or
Space continues.

- **Pause:** the Pause button, Escape or P, and the same to carry on. Leaving the
  window or tab pauses too.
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
address (for example `?seed=123`) to get the same waves every time, including
after **Run again**. The gates are the same too if you play the same way: what
they offer depends on your health and weapon.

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

One of them, `tests/unit/balance.test.ts`, has a simple bot play ten seeded runs
with each weapon. It checks that a typical crossbow run lasts 3 to 8 minutes,
that the other weapons' typical runs are 75% to 130% as long, and that a player
who does nothing is soon overrun. It takes about 15 seconds.
Another, `replay.test.ts`, replays recorded runs and fails if anything in them
happens differently; its header says what to do when that is intended.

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
src/app/          title, playing, paused and game over, and their panel
src/rules/        game rules (demons, waves, gates, hits): no DOM access
src/rules/weapons/  one file for each weapon; src/rules/weapons.ts lists them
src/input/        keyboard, mouse and touch
src/loop/         fixed 60-a-second steps from animation frames
src/drawing/      perspective view, canvas drawing and effects
src/hud.ts        health, counters and weapon stats, as HTML over the canvas
src/seed.ts       reads the seed from the page address
src/weaponChoice.ts  reads the weapon from the page address
src/testView.ts   data attributes on the canvas, for the end-to-end tests
tests/unit/       Vitest
tests/e2e/        Playwright, against the built site
```
