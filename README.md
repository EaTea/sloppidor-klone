# sloppidor-klone: Ossuary Run

A small corridor shooter for the browser, played on desktop or phone. See
[PLAN.md](PLAN.md) for what is being built. So far the hero moves along a
scrolling corridor, firing a weapon (that of the loadout you pick) automatically at
waves of demons that get harder (see below), and takes gates on the way. A
demon that reaches the hero, or a shot one spits, costs health. A run lasts about
five or six minutes and ends one of two ways (see "Bosses").

## Loadouts

Before each run, on the title and game over panels, pick a loadout: a weapon with
one perk and one drawback. The choice is remembered in the browser (local storage,
if it allows). The perk and drawback stay when a gate swaps your weapon.

| Loadout   | Weapon     | Perk                                            | Drawback                                |
| --------- | ---------- | ----------------------------------------------- | --------------------------------------- |
| Vigil     | Crossbow   | Each hit on a gate counts half as much again.   | 20 less maximum health (80).            |
| Butcher   | Scattergun | Demons that get through hurt 40% less (rounded to whole health). | Moves 25% slower. |
| Alchemist | Fire flask | Heals 4 at the start of every wave but the first. | Starts at 60 health (maximum is 100). |
| Lancer    | Lance      | Moves 30% faster, and demons that get through hurt 30% less (rounded to whole health). | Each hit on a gate counts 10% less. |
| Stormcaller | Chain bolt | Starts with 130 health (also the maximum).    | Moves 20% slower.                       |
| Reaper    | Grave sickle | Moves 15% faster, and each hit on a gate counts 35% more. | Demons that get through hurt 10% more (rounded to whole health). |
| Sexton    | Funeral bell | Heals 3 at the start of every wave but the first, and demons that get through hurt 15% less (rounded to whole health). | Each hit on a gate counts 20% less. |
| Jester    | Bone sling | Moves 20% faster.                               | Demons that get through hurt 10% more (rounded to whole health). |

Lancer and Stormcaller are bought with bones on the unlock screen (see
"Bones"). The Reaper comes with the grave sickle, and the Sexton with the funeral
bell, both bought there too. Once bought, they are offered with the others. With
more than three loadouts, the choice shows as small tiles, with the chosen one's
weapon, perk and drawback below.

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
| `graveSickle` | Two sickles fly out, turn, and come back to wherever you are by then, cutting both ways. Each passes through a few demons each way. One stopped on the way out does not return. | **Harvest moon:** wider sickles that circle for a moment before coming back. |
| `funeralBell` | Each toll sends a wave the width of the corridor a short way out, hitting every demon once and pushing it back. It is strongest straight ahead of you and faint at the sides. Shields do not stop it; unfinished gates do, without the Thin veil. | **Death knell:** a demon left with 30% of its health or less falls at once, but never a boss or a shield bearer behind its shield. |
| `boneSling`   | Bones fly off at an angle to both sides, the whole length of the corridor, and bounce off the walls. More bones fly at steeper angles. | **Rattled bones:** a bone hits 40% harder after each bounce. |

The grave sickle (2,000 bones) and the funeral bell (2,500) are bought on the
unlock screen (see "Bones"), which also opens their loadouts, the Reaper and the
Sexton; only then do weapon gates offer them too. The others are open to
everyone (but see the bone sling below). Runs with `?weapon=`, `?boss=` or a
`?seed=` never offer the two, though `?weapon=graveSickle` or `?weapon=funeralBell` tries one.

The bone sling cannot be bought yet, so no gate offers it and its loadout, the
Jester, cannot be picked. For now it is tried with `?weapon=boneSling`.

Gates offer each weapon only the upgrades it can use, in its own words (pellets,
jumps, burst size), in sizes that suit it.

## Demons

| Demon         | Looks like                                            | What it does                                                                  | What it asks of you |
| ------------- | ----------------------------------------------------- | ----------------------------------------------------------------------------- | ------------------- |
| Grunt         | Small and black, two horns.                           | Walks straight at you (see also "Vows").                                       | Keep shooting. |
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
until it is full and lets shots through. It also shields the demons behind it
(but see the Thin veil under "Relics").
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
  with you. Shoot the gate to make them bigger, four times
  at most, as for a damage gate.
- Because of this, swapping away and back gives what staying and taking those
  would have: nothing is lost and nothing multiplies.
- Shots already in the air stay as they were fired.

**Special gates** (violet, with a star) appear from the fifth pair, now and then,
and change how the weapon you hold behaves (see the table above). Taking one is
for the whole run: swap weapon and the new one has its own special at once. Pass
one by, and it is not offered again until you hold another weapon. A special gate cannot be strengthened, so shots go through it.

## Bosses

Two bosses come in a run. About two and a half minutes in there is one of the two
mid bosses, picked by the seed; at five minutes, the final one. While a boss lives
no new wave starts (demons already on their way still come, and so do gates), and
waves resume a couple of seconds after it dies. A boss due while another lives
waits for it to go. Its health is that of the wave the run has reached, and its
name and health show under the top row while it lives.

Every boss walks in, stops at the same distance, which all weapons reach, and
ignores knockback. If it still lives 45 seconds later it walks on: a mid boss that
reaches the hero hurts 45 and is gone; the final boss reaching the hero ends the
run, whatever the loadout. In his frenzy the King comes sooner. Boss shots hurt 10. The floor shows where an attack is
going before it is fired, and every one can be dodged by the slowest loadout.

| Boss                   | Looks like                                   | What it does                                                                                             | What it asks of you |
| ---------------------- | -------------------------------------------- | -------------------------------------------------------------------------------------------------------- | ------------------- |
| The Bonecaller (mid)   | Branching antlers, skull mask, rust robe.    | Sways from side to side, calls three grunts every 5 s and spits down its own lane every 3.2 s.           | Follow it, and choose between it and its grunts. |
| The Bulwark (mid)      | A great grey wall with battlements.          | Its shield stops shots and grows back 8 s after breaking. Every 3.5 s it sends a row of shots with one gap. | Find the gap. |
| The Ossuary King (end) | Crown of skulls, violet cloak; the biggest.  | Above 60% health, three shots aimed around you. From 60%, rows with a gap, and two splitters, once. Below 30%, both in turn, faster, as it creeps forward (see also "Vows"). | Everything at once. |

Killing the Ossuary King wins the run: after a moment to watch it fall, in which
nothing can hurt you, the panel gives your kills and time. At no health left, or
when the King gets through, the run is lost. Either way **Run again** starts anew.

To try a boss without playing up to it, add `?boss=` and `bonecaller`, `bulwark`
or `ossuaryKing` to the address, for example `?boss=bulwark&weapon=lance`. It
comes after three seconds, with health to suit the start of a run; after a mid
boss the final one still comes at five minutes. Other names are ignored.

## Best scores

The game remembers the most kills in one run and the fastest win, and shows them
on the title, game over and win panels; a new one is marked "New". A run counts
once it ends, won or lost, and not if you leave it. Runs that try something with
`?weapon=` or `?boss=` do not count and show no scores; `?seed=` runs do.

They are kept in this browser's local storage, under the key
`ossuary-run:best-scores` (the loadout choice is under `ossuary-run:loadout`).
To clear them, delete that key in the browser's developer tools (Application or
Storage, then Local Storage), or clear the site's data. If the browser blocks
storage the game still plays, and remembers them only until the page is closed.

## Bones

Demons give bones: a grunt or runner 1; a brute, shield bearer, splitter or
spitter 3; a summoner 5; a mid boss 30; the Ossuary King 300. Splitlings give
none. The run's count shows under the wave. From each demon that gives some,
gold-rimmed bones hop up and then swoop to the hero (not if the system asks for
less motion), and the count flashes gold as they arrive. When a run ends, won or
lost, its bones are saved, and the panel shows what it gathered and how many are
saved. A run you leave unfinished gives none.

Once the Ossuary King has been beaten, an **Unlocks** button stands beside the
main button on the title and game over panels. It lists what is for sale: the
Lancer and Stormcaller loadouts at 800 bones each, the grave sickle (with the
Reaper) at 2,000, the funeral bell (with the Sexton) at 2,500, relics and a
second slot for them (see "Relics") and vows (see "Vows"), with how many more
bones you need for those you cannot afford. The list scrolls where the screen is
short. **Back** returns to where you were. A loadout you buy is picked for your
next run at once, as is the loadout that comes with a weapon you buy.

Until the Ossuary King has been beaten for the first time, no more than 3,000 are
saved. The run that first beats him adds all of its bones, and there is no such
cap afterwards. A fastest win already remembered counts as having beaten him.

Runs with `?weapon=`, `?boss=` or a `?seed=` give no bones and show none.

They are kept in local storage, apart from the best scores, under the key
`ossuary-run:progress`, with whether the King has been beaten (`hasBeatenKing`)
and what has been bought (`unlocked`). To clear them, delete that key as above
and reload (while a fastest win is remembered, the King still counts as beaten).
If the browser blocks storage, they are held only until the page is closed.

## Relics

Relics are helps that a run carries, bought with bones on the unlock screen.

| Relic           | Price | What it does |
| --------------- | ----- | ------------ |
| Cracked shields | 1,200 | A shield bearer's shield that breaks shatters: its shards do three times the shield's strength to the demons around (not to the bearer, nor past an unfinished gate), and can break other shields. The Bulwark's does not shatter. |
| Hollow bones    | 1,200 | Splitters have 30% of their health and leave one splitling, not three, frail too. |
| Faint call      | 1,500 | Summoners have 30% of their health and call one grunt at a time, not two, frail too. |
| First rites     | 1,500 | Every gate arrives already strengthened twice, or as far as it goes: one for shots or pierce arrives full, so it stops no shots. No gate is a penalty. |
| Second breath   | 2,500 | Once a run, a fatal hit leaves 25 health. It does not save you if the King gets through. |
| Thin veil       | 1,500 | A shot strengthens an unfinished gate as ever, then flies on with half its damage (halved once, however many gates it passes) and no pierce, so it stops at the next demon. A bell's wave still rolls through them all. Weakened shots are drawn thinner. Such gates shield nothing from bursts, jumps, shards or burning ground. A grave sickle that meets no demon there strengthens the gate again on its way back. |

A relic you buy is carried at once. After that **Carry** on its row picks it up
or puts it down. One relic can be carried into a run; the second slot (3,000
bones) makes it two. Picking up one too many puts down the one carried longest.
The title and game over panels say what the next run carries, and the paused
panel what this one does. Runs with `?weapon=`, `?boss=` or a `?seed=` carry
none, so that a seed plays the same for everyone.

The choice is kept in local storage under the key `ossuary-run:relics`.

## Vows

Vows make a run harder, and each pays a quarter more bones. They are bought on
the unlock screen.

| Vow             | Price | What it does |
| --------------- | ----- | ------------ |
| Restless dead   | 1,000 | Grunts weave, are 15% faster and have 35% more health. |
| Crowned in rage | 1,500 | The King's frenzy starts at the first hit, and he comes on faster in it: he reaches you, which ends the run, about 30 seconds after it. |

A vow you buy is switched on at once. After that **Take** on its row switches it
on or off. Vows need no slot, so both can be on together. As a run ends, each vow
it set out under adds a quarter of the bones gathered (rounded down once, over the
total), and the game over panel says how many that was. The count during the run
is of the bones gathered alone. The title and game over panels name the vows of
the next run, and the paused panel those of this one. Runs with `?weapon=`,
`?boss=` or a `?seed=` are under none.

The choice is kept in local storage under the key `ossuary-run:vows`.

## Controls

A run starts from the title panel. A panel's button has the focus, so Enter or
Space continues. To change loadout by keyboard, Shift+Tab to the choices and use
the arrow keys; Enter starts the run from there too.

- **Pause:** the Pause button, Escape or P, and the same to carry on. Leaving the
  window or tab pauses too.
- **Back from the unlock screen:** the Back button or Escape.
- **Keyboard:** left and right arrows, or A and D.
- **Sound off and on:** the speaker button, or M.
- **Mouse:** the hero heads for the pointer.
- **Touch:** drag left or right anywhere on the screen.

## Sound

All sound and music is made in the browser with Web Audio; there are no sound
files. The music is our own loop in D minor that plays during a run, with more
layers as the waves and bosses get harder, and stops when the game is paused or
over. The speaker button at the end of the row at the top of the screen, or M,
turns everything off and on; the choice is remembered (local storage, key
`ossuary-run:sound`, on at first). Turned off, the sound fades and the browser's
audio clock is then stopped, to spare the battery.

Browsers only allow sound after a press or key, so there is none before that. In
a browser without Web Audio the game plays silently. If the sound fails, the next
press or key starts it afresh, up to three times. An iPhone's silent switch may
silence the game too.

In `src/sound/`, `soundCues.ts` decides which events are heard (and holds back
most of them in a heavy wave), `music.ts` writes the music, `soundBank.ts` says
what each sound is made of and `soundPlayer.ts` makes it audible:

    game events --> soundCues --------------+
                                            +--> soundPlayer --> speakers
    screen, wave --> music + musicScheduler +

## Look

The game's art is our own and drawn in code, but for the skull icon
(`public/favicon.svg`, from which `apple-touch-icon.png` was rendered) and the
ornament under the title (`src/ornament.svg`). The corridor is drawn by
`src/drawing/corridor.ts`; `scenery.ts` decides what each stretch of it holds, by
its number, so that it scrolls past unchanged. Asking the system for less motion
also stops the torches flickering and takes away the embers.

Demons, the hero, shots, gates and the bits that fly off hits and kills are in
`src/drawing/` too. A crowd is not drawn shape by shape: `demonSprites.ts` makes a
picture of each pose once, gives it its edges, and stamps it from then on.
`effects.ts` turns the game's events into short-lived marks (their shapes are in
`effectShapes.ts`); enemy shots are always drawn over them.

    events --> effects.ts --> particles, pops, pulses, flashes --+
    state  --> demons, shots, gates, hero -----------------------+--> renderer.ts

Asking for less motion also holds demons, the hero and the marks still (they only
fade), with no shake, flinch or muzzle flash. The frame shown when the hero is
hurt keeps to the edges of the screen and comes at most three times a second.

The letters are [Grenze](https://github.com/Omnibus-Type/Grenze) and
[Grenze Gotisch](https://github.com/Omnibus-Type/Grenze-Gotisch), from the
`@fontsource` packages, and are served with the game. Both are under the SIL Open
Font License 1.1, whose text is published with them, from `public/licences/`.

## Smooth movement

The game moves in 60 steps a second whatever the screen. So that movement is
smooth on 90 Hz and 144 Hz screens too, each picture is drawn partway between the
last two steps (`src/drawing/smoothMotion.ts`), at most one step (17 ms) behind.
Only the picture is blended: the rules, steering and the numbers on screen are
not.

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

Some of them have a simple bot (`tests/unit/bot.ts`) play seeded runs, to guard
the balance numbers. There is a file for each weapon and each loadout in
`tests/unit/balance/`, holding it to the same limits (`balanceChecks.ts` says
which): that nearly every run meets a mid boss, how many meet the final boss and
how many win, how long those fights and a won run last, and that a player who does
nothing is soon overrun and never wins. `balance.test.ts` holds a player who takes
every weapon to the same, and `swapBalance.test.ts` checks that no weapon kept for
a whole run wins nearly always or hardly ever, for the loadouts players start
with, and that refusing every new weapon does not win much more often than taking them. The whole suite takes about a minute
and a half on four cores.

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
src/app/          title, playing, paused, game over and unlocks, and their panel
src/app/unlock*   what bones buy, and the screen that sells it
src/rules/        game rules (demons, bosses, waves, gates, hits): no DOM access
src/rules/weapons/  one file for each weapon; src/rules/weapons.ts lists them
src/rules/demons/   one file for each demon and boss; src/rules/demons.ts lists them
src/rules/bosses.ts  when each boss comes
src/rules/runSetup.ts  what a run is given besides its loadout
src/rules/relics.ts  the relics, each a change to that
src/rules/vows.ts  the vows, each a change to that too, and the extra bones they pay
src/input/        keyboard, mouse and touch
src/sound/        sound effects and music, synthesised with Web Audio
src/app/sound*    the mute button, M key and how the choice is remembered
src/loop/         fixed 60-a-second steps from animation frames, and the part step left over
src/drawing/      perspective view, canvas drawing, effects and smooth movement
src/styles/       the page's styles: base, what shows in a run, and the panel
public/           icons and font licences, copied into the site as they are
src/hud.ts        health, counters and weapon stats, as HTML over the canvas
src/app/loadout*  the loadout choice and how it is remembered
src/app/bestScores*  the best scores and how they are remembered
src/app/carriedRelics*  which relics are carried and how that is remembered
src/app/swornVows.ts  which vows may be on
src/app/vowsStorage.ts  how the vows taken are remembered
src/app/listStorage.ts  what those two remembered lists share
src/app/runChoices.ts  the relics and vows a run takes, together
src/app/progress*  the bones saved, whether the King is beaten, and how both are remembered
src/seed.ts       reads the seed from the page address
src/weaponChoice.ts  reads the weapon from the page address
src/bossChoice.ts  reads a boss to try from the page address
src/testView.ts   data attributes on the canvas, for the end-to-end tests
tests/unit/       Vitest
tests/e2e/        Playwright, against the built site
```
