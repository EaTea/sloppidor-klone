# sloppidor-klone: Ossuary Run

A small corridor shooter for the browser, played on desktop or phone. See
[PLAN.md](PLAN.md) for what is being built. So far the hero moves along a
scrolling corridor, firing a weapon (that of the loadout you pick) automatically at
waves of demons that get harder (see below), and takes gates on the way. A
demon that reaches the hero, or a shot one spits, costs health; at none left the
run is over. Runs have no end otherwise yet.

## Loadouts

Before each run, on the title and game over panels, pick a loadout: a weapon with
one perk and one drawback. The choice is remembered in the browser (local storage,
if it allows). The perk and drawback stay when a gate swaps your weapon.

| Loadout   | Weapon     | Perk                                            | Drawback                                |
| --------- | ---------- | ----------------------------------------------- | --------------------------------------- |
| Vigil     | Crossbow   | Each hit on a gate counts half as much again.   | 20 less maximum health (80).            |
| Butcher   | Scattergun | Demons that get through hurt 40% less (rounded to whole health). | Moves 25% slower. |
| Alchemist | Fire flask | Heals 4 at the start of every wave but the first. | Starts at 60 health (maximum is 100). |

## Weapons

Gates can swap your weapon (see below). To try any weapon with no loadout, perk or
drawback, which hides the loadout choice, add `?weapon=` and its name to
the address, for example `?weapon=lance` or `?seed=123&weapon=chainBolt`. Names
are written exactly as below; anything else is ignored.

| Name          | What it does                                                        | Its special upgrade |
| ------------- | ------------------------------------------------------------------- | ------------------- |
| `crossbow`    | Steady single bolts.                                                | **Split bolts:** on the first demon hit, a bolt throws off two halves at an angle, each doing half damage. |
| `scattergun`  | A fan of pellets that reaches almost halfway. Deadly close up.      | **Knockback:** each pellet pushes a demon back a little. |
| `lance`       | Slow and heavy. Goes through a whole column of demons.              | **Echo lance:** a second, slower lance follows, doing half damage. |
| `fireFlask`   | Flies straight ahead and bursts on the first demon, hurting all nearby. | **Burning ground:** the burst burns for a second, hurting demons that walk in. |
| `chainBolt`   | Hits a demon, then jumps to others nearby.                          | **Chain burst:** the last jump bursts over a small area. |

Gates offer each weapon only the upgrades it can use, in its own words (pellets,
jumps, burst size), in sizes that suit it.

## Demons

| Demon         | Looks like                                            | What it does                                                                  | What it asks of you |
| ------------- | ----------------------------------------------------- | ----------------------------------------------------------------------------- | ------------------- |
| Grunt         | Small and black, two horns.                           | Walks straight at you.                                                        | Keep shooting. |
| Runner        | Thin and violet, one spike.                           | Fast and frail, and weaves. From wave 2.                                      | Catch it early. |
| Brute         | Big and blue, bone shoulders.                         | Slow and tough, and hurts most. From wave 3.                                  | Give it time and fire. |
| Shield bearer | Iron helm behind a pale tower shield.                 | Its shield takes all damage and stops every shot, so those behind are safe. It cracks, then breaks. From wave 5. | Break the shield, or go round it with bursts and jumps. |
| Splitter      | Sickly yellow-green, three joined lumps, three faces. | Killed, it breaks into three quick splitlings (one lump, one face). From wave 4. | Kill it far off, while there is time for the pieces. |
| Spitter       | Raspberry, frilled, a round mouth.                    | Stops well back and spits five shots down its lane, its mouth swelling before each, then walks on. From wave 6. | Step out of the marked lane. |
| Summoner      | Tall green robe, staff and halo.                      | Stops well back and calls two grunts, four times, then walks on. Rings show where. From wave 7. | Kill it before the crowd grows. |

Each special demon (the last four) first comes alone, one in the wave named.
After that each wave from 4 has one of them picked at random, two from wave 9 and
three from wave 15, with at most one summoner and two spitters. They take the
places of grunts, so waves do not grow.

## Gates

A pair of gates comes down the corridor every so often; you take the one on your
half when it reaches you. Shooting a gate strengthens its offer, level by level,
until it is full and lets shots through. It also shields the demons behind it.
Some later gates start as a penalty (dark, with a minus sign), which shrinks and
then turns good once strengthened twice.

**Weapon gates** (pale, with the weapon's picture) appear from the fourth pair, on
one side of about one pair in four, never two pairs in a row. The other side is an
upgrade that is never a penalty. Taking one swaps your weapon:

- Your progress comes with you. Every weapon upgrade gate you have taken is
  applied again to the new weapon, in its own sizes and limits. An upgrade it
  cannot use (pierce, for the lance) waits for a weapon that can.
- The new weapon also brings a damage and a fire rate upgrade (or twice the damage,
  if it already fires as fast as it can), which count like gates you took and stay
  with you. Shoot the gate to make them bigger, twice at
  most.
- Because of this, swapping away and back gives what staying and taking those
  would have: nothing is lost and nothing multiplies.
- Shots already in the air stay as they were fired.

**Special gates** (violet, with a star) appear from the fifth pair, now and then,
and change how the weapon you hold behaves (see the table above). Each weapon's
special is offered once in a run. It stays with its weapon: swap away and back and
it is still there. A special gate cannot be strengthened, so shots go through it.

## Controls

A run starts from the title panel. A panel's button has the focus, so Enter or
Space continues. To change loadout by keyboard, Shift+Tab to the choices and use
the arrow keys; Enter starts the run from there too.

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
starting with each weapon, taking weapon and special gates as they come. It checks
that a typical crossbow run lasts 3.5 to 6 minutes, that runs starting with other
weapons, or taking every weapon offered, are 75% to 130% as long, and that a player
who does nothing is typically overrun within two minutes. `loadoutBalance.test.ts` does the same for the
three loadouts, holding each within 80% to 125% of their mean, and
`swapBalance.test.ts` checks that refusing every new weapon is not the best way to
play, and that no weapon stands out when kept for a whole run. They share a bot
(`bot.ts`) and take about half a minute, side by side.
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
src/rules/demons/   one file for each demon; src/rules/demons.ts lists them
src/input/        keyboard, mouse and touch
src/loop/         fixed 60-a-second steps from animation frames
src/drawing/      perspective view, canvas drawing and effects
src/hud.ts        health, counters and weapon stats, as HTML over the canvas
src/app/loadout*  the loadout choice and how it is remembered
src/seed.ts       reads the seed from the page address
src/weaponChoice.ts  reads the weapon from the page address
src/testView.ts   data attributes on the canvas, for the end-to-end tests
tests/unit/       Vitest
tests/e2e/        Playwright, against the built site
```
