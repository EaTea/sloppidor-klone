# Plan: sloppidor-klone

Status: draft, waiting for the owner's approval. No implementation starts before that.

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

Each milestone is one or more small commits and ends in a pull request. Each
is a behaviour change.

### 1. Playable core
- [ ] Skeleton that builds and runs, with README, unit and end-to-end test set-up
- [ ] Publish to GitHub Pages on merge
- [ ] Hero movement and automatic fire
- [ ] Three demon types and waves that get harder
- [ ] Upgrade gates, including shooting a gate to strengthen it
- [ ] Health, game over, restart and pause
- **Open PR: a complete, endless game with simple shapes**

### 2. Weapons and loadouts
- [ ] Weapons that behave differently, not just with bigger numbers. First set:
  - Crossbow: steady single shots, the prototype's weapon
  - Scattergun: a wide, short-range blast
  - Lance: slow, heavy, and goes through a whole column
  - Fire flask: lobbed, and bursts over an area
  - Chain bolt: jumps between nearby demons
- [ ] Weapon gates that swap your weapon mid-run, and upgrades that change how a
      weapon behaves
- [ ] Loadout screen before a run. Each loadout is a weapon plus one perk and one
      drawback. Three to start with, all available from the first run
- **Open PR: runs that play differently depending on what you pick**

### 3. Enemies and bosses
- [ ] Four more demon types, each asking for a different response:
  - Shield bearer: blocks shots from the front until its shield breaks
  - Splitter: breaks into smaller demons when killed
  - Spitter: stops at a distance and fires shots you must dodge
  - Summoner: calls in more demons until you kill it
- [ ] Two mid-run bosses, one picked at random at about two and a half minutes
- [ ] A final boss that ends the run at about five minutes
- [ ] Saved high score, with its stored format kept separate from game state
- **Open PR: a run with a middle, an end and a reason to replay**

### 4. Look and feel
- [ ] Finished original art and effects
- [ ] Sound and music, with a mute button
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

- Loadouts are all open from the start. Unlocking them over time could come
  later, and would need saved progress.
- Weapons and demons are described as data plus small behaviour functions from
  milestone 1, so milestones 2 and 3 add to the code instead of reworking it.
