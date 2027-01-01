# Plan: sloppidor-klone

Status: milestones 1 to 4 done, milestone 5 in progress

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
behaviour changes, except those marked as internal refactors, which come before
the work that needs them and get a pull request of their own, or a commit of
their own where the plan says so.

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
- [x] Finished original art, second half: characters, shots, gates and hit
      effects. Learnt: making demons once as pictures and stamping them pays for
      their outlines only if small ones are copied without resizing (resized they
      blur, and lose contrast) and only a picture or so is made each frame;
      otherwise a late crowd cost more than drawing it afresh. Particles cost more
      than expected once shaped, so fewer are kept
- [x] Sound and music, with a mute button. Synthesised in the browser, with
      limits on how much a heavy wave is heard. Levels were set from offline
      renders; nobody has listened to it yet, so the owner's ear decides. Muting
      stops the audio clock, and a sound set-up that fails is made afresh
- [x] Smooth movement on 90 Hz and 144 Hz screens
- [x] Final tuning of touch controls and difficulty: looked at again and left as
      they are. The owner played both on a phone after milestone 3 and was happy
      with them, and the prices of later unlocks rest on the present balance
- **Open PR: version 1**

### 5. Unlocks between runs

Status: agreed with the owner; the unlock screen, relics, vows and the Grave
sickle and the Funeral bell are merged. The relic Thin veil and the Bone sling are
built, each in its own PR.

Demons drop bones in every run, and bones are kept between runs. Once the Ossuary
King has been beaten for the first time, they can be spent on permanent unlocks
before the next run. "Run again" is always there too.

    run --> bones --> kept when the run ends --> unlock screen --> next run
                      (won or lost)              (after a first win)

**Bones**
- They fly to the hero by themselves as a demon dies. Nothing has to be picked up,
  so steering stays about demons and gates.
- Grunts and runners give 1; brutes, shield bearers, splitters and spitters 3;
  summoners 5; a mid boss 30; the King 300. Splitlings give none.
- They are kept whether the run is won or lost, so a lost run is worth playing. A
  run left unfinished gives none, as with best scores, nor does one started with
  `?weapon=` or `?boss=`, or with `?seed=`, since a good seed could be played over
  and over.
- Until the first win at most 3,000 are kept, or ten long losing runs could buy
  most of the list at once. The first win adds all of its own on top.
- Before the first win, the game over panel shows the bones saved and says that
  beating the King opens the unlocks. A fastest win already remembered counts as
  having beaten him.

**What they buy.** In 120 simulated runs of today's game, a won run would give
about 1,900 bones and a typical lost one about 1,500. At the prices below
everything takes some ten to thirteen full runs, the cheapest less than one.

| Unlock          | Kind    | Price | What it does                                                      |
| --------------- | ------- | ----- | ----------------------------------------------------------------- |
| Lancer          | Loadout | 800   | Start with the lance, with a perk and drawback of its own.        |
| Stormcaller     | Loadout | 800   | The same for the chain bolt.                                      |
| Grave sickle    | Weapon  | 2,000 | Flies out and comes back to wherever the hero is, cutting both ways. |
| Funeral bell    | Weapon  | 2,500 | A short-range wave the width of the corridor that pushes back.    |
| Cracked shields | Relic   | 1,200 | A shield that breaks shatters and hurts the demons around it.     |
| Hollow bones    | Relic   | 1,200 | Splitters are frail (30% health) and leave one splitling.         |
| Faint call      | Relic   | 1,500 | Summoners are frail (30% health) and call one grunt, frail too.   |
| First rites     | Relic   | 1,500 | Every gate arrives strengthened twice, or as far as it goes.       |
| Second breath   | Relic   | 2,500 | Once a run, a fatal hit leaves 25 health. Not if the King gets in. |
| Thin veil       | Relic   | 1,500 | Shots still fill an upgrade gate, then fly on through it at half damage. |
| Bone sling      | Weapon  | 2,000 | Sprays bones outwards at random angles, which bounce off the walls. |
| Second relic    | Slot    | 3,000 | Carry two relics instead of one.                                  |
| Restless dead   | Vow     | 1,000 | Harder: grunts weave, 15% faster and with 35% more health. A quarter more bones. |
| Crowned in rage | Vow     | 1,500 | Harder: the King's frenzy starts at the first hit, and he comes on faster in it. A quarter more bones. |

- A new weapon brings a loadout, and joins those that weapon gates can offer. The
  five weapons of today stay open to everyone.
- **Relics** help. Only one can be carried, two with the second slot, so unlocking
  more gives more choice rather than ever more power.
- **Vows** make a run harder and pay more. They need no slot and are switched on
  or off before a run.
- With nothing unlocked, the game plays exactly as it does without this milestone.
  The recorded runs in `replay.test.ts` hold it to that.

**How it fits the code**
- `createGame` is handed what the run was started with (weapons that gates may
  offer, relics, vows). The rules never read what is saved. Demons read their
  changes from the run, not from altered entries in `DEMONS`.
- What is saved is a type of its own with a version, as for best scores, and is
  read again before each write so that two open tabs do not lose bones or spend
  them twice. New fields can be added to version 1: a page still open from before
  an update keeps those it does not know. Damaged data counts as nothing unlocked.
- The unlock screen is a panel like the others, for keyboard, mouse and touch.

**Steps**
- [x] Internal refactor: give each run its own weapon pool, standard for now
- [x] Internal refactor: give each run its own numbers for what demons do, standard
      for now. What relics change about the hero and the first gates comes with the
      relics: it needs a rule for joining a relic's changes to the loadout's, and
      Second breath has to remember that it was used
- **Open PR: no change to how the game plays**
- [x] Bones: what each demon is worth, and the count during a run
- [x] Keeping them when a run ends, and showing the count and the total
- [x] Bones flying to the hero
- [x] Making that plain to see, after Ed played it and missed it: bigger, slower,
      gold-trailed bones, and a count that lights gold as they arrive
- **Open PR: bones are earned and kept, with nothing to buy yet**
- [x] Lancer and Stormcaller, the first things to buy
- [x] Saving what is bought, and spending bones safely with two tabs open
- [x] A loadout picker with room for more than three on a phone
- [x] Unlock screen, opened by the first win. Until then the game over panel says
      that beating the King opens it, which would have promised too much before
- **Open PR: a reason to beat the King**
- [x] Internal refactor: let a breaking shield hurt the demons around it. Shared
      numbers are not enough for that, since a hit does not know of the run
- **Open PR: no change to how the game plays**
- [x] Internal refactor: drawing reads the run's own numbers (places of splitlings
      and called grunts, the King's frenzy), not the standard ones
- [x] The five relics in the rules, each measured over 300 seeds with the Vigil. A
      test keeps watch on the strongest pair only, as each run takes a while
- [x] Buying relics and the second slot, and remembering which are carried
- [x] The choice of them on the unlock screen, shown before a run
- **Open PR: relics, on their own, since they are whole without the vows and the two
  together would be too much to review at once**
- [x] The two vows in the rules, made harsher than first described (see the risks)
- [x] Buying vows, remembering which are on, and the extra bones as a run ends
- [x] The choice of them on the unlock screen, shown before a run
- Each relic and vow gets its balance check in the step that adds it, and is tried
  out before its price is settled; pairs of relics are checked once all are in
- **Open PR: vows, a harder run for more bones**
- [x] Internal refactor: let a shot fly back towards the hero. A commit of its own
      but not a pull request, as it is small and nothing would use it yet
- [x] Grave sickle in the rules, with its special upgrade, loadout and balance check
- [x] Its look and sound
- [x] Buying it, which opens its loadout and lets gates offer it
- **Open PR: the Grave sickle.** One weapon at a time, so that each can be played
  and judged before the next
- [x] Funeral bell in the rules, with its special upgrade, loadout and balance check
- [x] Its look and sound
- [x] Buying it, which opens its loadout and lets gates offer it
- **Open PR: the Funeral bell**
- [x] Thin veil, asked for by the owner since. With it an unfinished gate takes the
      hits of a shot as before, but the shot flies on with half its damage, halved
      once however many gates it passes, and without its pierce. Such a gate then
      shields nothing behind it from bursts and jumps either. Measured with every
      weapon, as it helps some far more. A sickle that hits nothing there strengthens
      the gate again on its way back
- [x] Buying and carrying it, and showing a shot that has gone through as thinner
- **Open PR: Thin veil**
- [x] Bone sling, asked for by the owner too, in the rules: bones spray outwards
      and bounce off the walls, down the whole corridor. Upgrades add bones and pierce.
      Its special makes a bone hit harder after each bounce. It brings a loadout, as
      the other bought weapons do
- [x] After the owner tried it: each bone now leaves at a random angle, wherever the
      hero stands. Fixed angles left a gap straight ahead, so bones met demons only
      far off. The angles have a random source of their own, so that waves, gates and
      bosses stay as they were for a seed
- [x] Its look and sound, which must make plain where a bone came from and
      where it bounced
- [x] Buying it, which opens its loadout and lets gates offer it
- **Open PR: the Bone sling**
- [ ] Final prices, measured again, with every loadout and not the Vigil alone. After
      those two, since they too have to be priced against the rest
      (First rites with the Sexton won 74% of 100 runs that kept the bell, near the
      75% limit. A Jester who keeps the sling wins 53% with no relic, 83% with First
      rites and 87% with the Thin veil too. Weaker slings hardly changed that, so it is
      First rites that has to change or cost more)
- **Open PR: final prices**

It is built on milestone 4, whose art, sound and tuning touch the same files. The
first pull request can go ahead alongside it; the rest waits until it is merged.

Balance aim: the simple bot wins 35 to 60% of runs with nothing unlocked, as now;
at most about 75% with the strongest two relics; and at least about 20% with both
vows and no relic.

Found by the review of the groundwork, to settle with the owner before the steps
they touch:
- The vows as first described hardly cost the simple bot anything, so the extra bones
  would have been free. With the harsher ones the Vigil wins 44% with none,
  38% with Restless dead, 37% with Crowned in rage and 29% with both (300 seeds).
  With both the Alchemist wins 26% and the Lancer 21%.
  Weaving alone, and an early frenzy alone, made no clear difference.
- Hollow bones, Faint call and First rites made little difference as first
  described, so each now does more. Over 300 seeds with the Vigil the simple bot
  wins 44% with no relic, 48 to 51% with those three or Second breath, 58% with
  Cracked shields, and 61% with the best pairs.
- Thin veil at first left shots their pierce, and a Reaper who kept the sickle won 88%
  of runs with it (none: 45%). Without the pierce that is 63%. A bot that swaps wins
  45 to 57% with it, about 5 more than without, and 68% with the Butcher, who wins
  67% anyway (60 seeds each, 180 for the Vigil)
- For the final prices, and perhaps more: bots that KEEP their first weapon win more.
  The Butcher then wins 75% with no relic, 83% with Cracked shields and 93% with Thin
  veil too; the Reaper wins 71% with Cracked shields and 82% with both. The aims above
  were measured with bots that swap, where the best pair (these two, with the
  Alchemist) wins 72%
- Kept as it is by the owner when vows were merged: most bones come before the
  King, so even runs lost to a vow pay more than runs without, and Crowned in rage
  pays a quarter more in runs that never reach him.
- To settle with the owner, from the review of the relics: Cracked shields helps
  most yet is among the cheapest, and First rites takes away penalty gates and the
  shooting that shots and pierce gates ask for.
- The unlock screen fits a phone with two things for sale. With all twelve it
  scrolls, and Back would be at the very bottom, so it should then stay in view.
- Cracked shields: only a shield bearer's shield shatters, not the Bulwark's, which
  grows back. A demon killed by the shards must count once, even where one
  shield breaks another. A chain bolt must not jump to one the shards killed.
- With different unlocks the same `?seed=` no longer gives two players the same
  gates. So seeded runs carry no relics or vows, as they already give no bones.

Alternatives considered:
- Plain power to buy (more damage, more health). Simple, but it soon makes the
  gates, the heart of the game, matter less.
- Bones lying on the floor to be collected. It pulls the hero away from the demons
  for every kill, and would need the whole game balanced again.
- Carrying on after the King with the same weapon, ever harder. It could follow
  later, but runs were given an end on purpose.

## How the work is done

As the project rules set out: a lower-cost agent implements one step at a time,
the lead reviews and commits it, and a separate reviewer challenges each PR
before it is opened. The owner approves every PR.

## Decided with the owner

- The game is published with GitHub Pages.
- Runs have bosses and an end, rather than going on forever.

## Assumptions

- Unfinished gates shield demons from every weapon, bursts and jumps included,
  unless the run carries the Thin veil.
- All hits of one shot do the same damage (the Thin veil aside, past a gate), so
  jumps and bursts do not fade. This keeps weapons simple, and can change if one of
  them needs it.
- The three first loadouts are open from the start. Milestone 5 adds more to unlock.
- Bones are kept after a lost run too, and spending them opens with the first win.
- Weapons and demons are described as data plus small behaviour functions. The
  review of milestone 1 showed that this is not enough by itself for the planned
  weapons and demons, hence the refactors that open milestones 2 and 3.
