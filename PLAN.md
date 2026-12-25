# Plan: sloppidor-klone

Status: milestone 4 in progress

## What we are building

A browser game in the style of Korridor, for low-effort fun in runs of about
five minutes on desktop and phone. You slide left and right along a corridor,
fire automatically at demon hordes, and choose between upgrade gates that
snowball your power. You pick a starting loadout, and each run builds to a final
boss. The name, art and music are our own. "Ossuary Run" is the
working title.

## Where we are

A single-file prototype exists outside this repository. It was
written before the project rules (`CLAUDE.md`) were available, so it has no
unit tests and does not meet them. It answers one question: is the core fun? The owner's verdict was
"pretty good", with too few weapons, enemies and bosses. It is a reference for
feel and numbers, and is rebuilt in the milestones below, not committed as is.

## Approach

- TypeScript, built with Vite into static files. Drawing is plain canvas 2D,
  with no game engine: the game is small, and the prototype shows canvas is
  enough.
- The rules of the game are kept apart from drawing and input, so they can be
  unit tested without a browser. Randomness is passed in, so tests repeat.
- Unit tests use Vitest. End-to-end tests use Playwright and play the real page
  by keyboard, mouse and touch.
- Published with GitHub Pages from the public repository.

    input (keys, mouse, touch) --> game rules --> drawing
                                       |
                                       +--> events (hit, kill, gate) --> effects, sound

Alternatives considered: keeping one plain HTML file (simplest, but hard to
test and review), and a game engine such as Phaser (more than this needs).

## Milestones

Each milestone is one or more small commits and ends in a pull request. All are
behaviour changes, except the two marked as internal refactors, which come first
in their milestone and get a pull request of their own.

### 1. Playable core
- [x] Skeleton that builds and runs, with README, unit and end-to-end test set-up
- [x] Publish to GitHub Pages on merge
- [x] Hero movement and automatic fire
- [x] Three demon types and waves that get harder
- [x] Upgrade gates, including shooting a gate to strengthen it
- [x] Health, game over, restart and pause
- **Open PR: a complete, endless game with simple shapes**

### 2. Weapons and loadouts
- [x] Internal refactor: let each weapon decide how its shots fly and what happens
      when they hit, so range, bursts and jumps have somewhere to live
- **Open PR: no change to how the game plays**
- [x] Upgrade sizes and limits that belong to the weapon. One set for all would,
      for example, make a slow lance faster when it is given a penalty
- [x] Weapons that behave differently, not just with bigger numbers. First set:
  - Crossbow: steady single shots, the prototype's weapon
  - Scattergun: a wide, short-range blast
  - Lance: slow, heavy, and goes through a whole column
  - Fire flask: flies straight ahead and bursts on the first demon, over an area.
    It aimed for itself at first, which was unpredictable to play on a phone
  - Chain bolt: jumps between nearby demons

  Until the loadout screen, `?weapon=` in the address picks one. Shots carry how
  much they count against a gate, so that slow, many-pelleted and short-range
  weapons can all strengthen gates.
- [x] Weapon gates that swap your weapon mid-run, and upgrades that change how a
      weapon behaves. Progress carries over by applying the gates taken to the new
      weapon, and wave health now climbs a little differently to keep runs about
      as long as before
- [x] After review: weapons brought level with each other, and a swap made worth
      two upgrades. Keeping the first weapon had been the best play by far
- [x] After the owner played it: the fire flask no longer aims for itself, the
      scattergun reaches farther and hits harder, and each kind of demon has an
      outline and colour of its own. New kinds in milestone 3 need the same, the
      splitter above all
- [x] Loadout screen before a run. Each loadout is a weapon plus one perk and one
      drawback. Three to start with, all available from the first run. The choice
      sits on the title and game over panels and is remembered between visits
- **Open PR: runs that play differently depending on what you pick**

### 3. Enemies and bosses
- [x] Internal refactor: let each demon decide how it walks, takes a hit and dies,
      and let the corridor hold enemy shots
- **Open PR: no change to how the game plays**
- [x] Four more demon types, each asking for a different response:
  - Shield bearer: blocks shots from the front until its shield breaks
  - Splitter: breaks into smaller demons when killed
  - Spitter: stops at a distance and fires shots you must dodge
  - Summoner: calls in more demons until you kill it

  Learnt: a demon that stops must do so within the scattergun's reach, or that
  weapon can do nothing about it. A shield stops shots, but a flask's burst still
  reaches round it.
- [x] Two mid-run bosses, one picked at random at about two and a half minutes:
      the Bonecaller and the Bulwark. They resist knockback. `?boss=` tries one
- [x] A final boss, the Ossuary King, that ends the run at about five minutes;
      a run is now won or lost
- [x] Retune for runs that end: waves toughen a little faster late on, and boss
      health is set from the simple bot's runs.

  Learnt: how far runs get is very sensitive to late wave growth (a hundredth
  moves it by some twenty points), and a longer mid boss fight makes runs easier,
  since no waves come during it
- [x] Make new weapons worth taking. Refusing every one won about half as often
      again as taking them, which the checks missed because they compared how long
      runs last. A run's special now carries over to a new weapon, the kept fire
      flask is tamer and the chain bolt stronger, and the checks compare wins.
      Weapon gates also fill as far as damage gates: with the loadouts, whose
      Vigil fills gates faster, refusing still won far more often until then
- [x] Saved high score, with its stored format kept separate from game state
- **Open PR: a run with a middle, an end and a reason to replay**

### 4. Look and feel
- [x] Finished original art, first half: lettering, page and corridor. Our own
      skull icon, self-hosted fonts, a corridor of slabs, ribs, niches
      and torches. Learnt: on a software canvas one large shape made of many
      slivers costs far more than the slivers filled one by one, and a
      full-screen vignette was too dear, so near walls are shaded instead. Stone
      courses on the walls hardly showed and cost too much, so they were left out
- [ ] Finished original art, second half: characters, shots, gates and hit effects
- [x] Sound and music, with a mute button. Synthesised in the browser, with
      limits on how much a heavy wave is heard. Levels were set from offline
      renders; nobody has listened to it yet, so the owner's ear decides
- [x] Smooth movement on 90 Hz and 144 Hz screens
- [ ] Final tuning of touch controls and difficulty
- **Open PR: version 1**

## How the work is done

As the project rules set out: a lower-cost agent implements one step at a time,
the lead reviews and commits it, and a separate reviewer challenges each PR
before it is opened. The owner approves every PR.

## Decided with the owner

- The game is published with GitHub Pages.
- Runs have bosses and an end, rather than going on forever.

## Assumptions

- Unfinished gates shield demons from every weapon, bursts and jumps included.
- All hits of one shot do the same damage, so jumps and bursts do not fade. This
  keeps weapons simple, and can change if one of them needs it.
- Loadouts are all open from the start. Unlocking them over time could come
  later, and would need saved progress.
- Weapons and demons are described as data plus small behaviour functions. The
  review of milestone 1 showed that this is not enough by itself for the planned
  weapons and demons, hence the refactors that open milestones 2 and 3.
