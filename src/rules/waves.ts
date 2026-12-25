/**
 * Waves of demons. A wave is made all at once, as a schedule of spawns; game.ts
 * puts each demon in the corridor when its time comes.
 *
 *   time   1 s            12 s           23 s
 *          |-- wave 1 ----|-- wave 2 ----|-- wave 3 ...
 *            ^ group  ^ group   (each group has a shape; brutes from wave 3)
 *
 * From wave 4 a few special demons take the places of grunts. Each kind is
 * introduced by itself, one in the first wave it may appear:
 *
 *   wave      4         5              6         7          8+
 *          splitter  shield bearer  spitter  summoner   any of them
 *
 * The schedule depends only on the wave number, its start and the random source,
 * never on what the player does.
 */
import { DEMONS, type DemonKind } from './demons';
import type { RandomSource } from './random';
import { DEMON_MAX_X, clamp } from './world';

export const FIRST_WAVE_SECONDS = 1;
export const SECONDS_BETWEEN_WAVES = 11;

/**
 * Each wave's demons have this many times the health of the wave before: a steep
 * climb up to `LAST_STEEP_WAVE`, gentler after it, by when a weapon has reached
 * some of its limits and grows more slowly itself.
 */
const HEALTH_GROWTH_PER_WAVE = 1.24;
const LATE_HEALTH_GROWTH_PER_WAVE = 1.215;
const LAST_STEEP_WAVE = 9;

const FIRST_RUNNER_WAVE = 2;
const RUNNER_CHANCE = 0.3;
const FIRST_BRUTE_WAVE = 3;

/** A demon that asks something of the player, and when waves may bring it. */
interface SpecialDemon {
  kind: DemonKind;
  /** The wave that introduces it; no wave before has any. */
  firstWave: number;
  mostPerWave: number;
}

const SPECIAL_DEMONS: readonly SpecialDemon[] = [
  { kind: 'splitter', firstWave: 4, mostPerWave: Infinity },
  { kind: 'shieldBearer', firstWave: 5, mostPerWave: Infinity },
  { kind: 'spitter', firstWave: 6, mostPerWave: 2 },
  { kind: 'summoner', firstWave: 7, mostPerWave: 1 },
];

/** How many special demons a wave has, from the latest of these it has reached. */
const SPECIAL_COUNTS = [
  { fromWave: 15, count: 3 },
  { fromWave: 9, count: 2 },
  { fromWave: 4, count: 1 },
];

/** One demon that is due to appear. */
export interface Spawn {
  /** Game time at which it appears at the far end. */
  atSeconds: number;
  kind: DemonKind;
  x: number;
  health: number;
  phase: number;
}

/** The place of one demon within its group. */
interface Place {
  x: number;
  delaySeconds: number;
}

/** Where a demon stands in its group. */
interface Member {
  /** Position in the group counted from its middle: ..., -1, 0, 1, ... */
  offset: number;
  /** Position counted from the front, starting at 0. */
  index: number;
  groupSize: number;
  /** The x the group is centred on. */
  groupX: number;
}

/** A number somewhere from `lowest` to `highest`. */
function between(random: RandomSource, lowest: number, highest: number): number {
  return lowest + random() * (highest - lowest);
}

/** The shapes a group can come in, each giving every member its place. */
const FORMATIONS: readonly ((member: Member, random: RandomSource) => Place)[] = [
  // Row: side by side. A big one is spread across the whole corridor instead.
  ({ offset, groupSize, groupX }) => ({
    x: groupSize > 5 ? (offset * 1.7) / groupSize : groupX + offset * 0.28,
    delaySeconds: 0,
  }),
  // Column: one behind another.
  ({ index, groupX }) => ({ x: groupX, delaySeconds: index * 0.3 }),
  // Wedge: the middle leads.
  ({ offset, groupX }) => ({
    x: groupX + offset * 0.2,
    delaySeconds: Math.abs(offset) * 0.22,
  }),
  // Cluster: a loose huddle.
  ({ groupX }, random) => ({
    x: groupX + between(random, -0.3, 0.3),
    delaySeconds: between(random, 0, 0.9),
  }),
];

/**
 * The special demons of one wave. A wave that introduces a kind has that one
 * alone; after those, each is picked from the kinds open and not yet at their
 * most.
 */
function chooseSpecials(waveNumber: number, random: RandomSource): DemonKind[] {
  const introduced = SPECIAL_DEMONS.find((special) => special.firstWave === waveNumber);
  if (introduced) {
    return [introduced.kind];
  }

  const count = SPECIAL_COUNTS.find((step) => waveNumber >= step.fromWave)?.count ?? 0;
  const chosen: DemonKind[] = [];

  while (chosen.length < count) {
    const open = SPECIAL_DEMONS.filter(
      ({ kind, firstWave, mostPerWave }) =>
        firstWave <= waveNumber && chosen.filter((other) => other === kind).length < mostPerWave,
    );
    chosen.push(open[Math.floor(random() * open.length)]!.kind);
  }
  return chosen;
}

/**
 * Gives each special demon the place and time of a grunt picked at random, so
 * that a wave does not grow. A wave that happens to have only runners gives up
 * one of those instead. Changes `spawns` in place.
 */
function replaceWithSpecials(
  spawns: Spawn[],
  waveNumber: number,
  healthScale: number,
  random: RandomSource,
): void {
  for (const kind of chooseSpecials(waveNumber, random)) {
    const grunts = spawns.filter((spawn) => spawn.kind === 'grunt');
    const spare = grunts.length > 0 ? grunts : spawns.filter((spawn) => spawn.kind === 'runner');
    const replaced = spare[Math.floor(random() * spare.length)]!;

    replaced.kind = kind;
    replaced.health = DEMONS[kind].health * healthScale;
  }
}

/**
 * How many times their first health the demons of a wave have. Bosses go by it
 * too (bosses.ts); before the first wave it is that of the first.
 */
export function healthScaleOfWave(waveNumber: number): number {
  return (
    HEALTH_GROWTH_PER_WAVE ** (Math.max(1, Math.min(waveNumber, LAST_STEEP_WAVE)) - 1) *
    LATE_HEALTH_GROWTH_PER_WAVE ** Math.max(0, waveNumber - LAST_STEEP_WAVE)
  );
}

/**
 * Makes the schedule of one wave (numbered from 1) starting at `startSeconds`.
 * Later waves have more and bigger groups, tougher demons and more brutes.
 * Called by game.ts when a wave is due.
 */
export function createWave(
  waveNumber: number,
  startSeconds: number,
  random: RandomSource,
): Spawn[] {
  const spawns: Spawn[] = [];
  const healthScale = healthScaleOfWave(waveNumber);

  /** Adds one demon, `delaySeconds` into the wave. */
  const add = (kind: DemonKind, x: number, delaySeconds: number): void => {
    spawns.push({
      atSeconds: startSeconds + delaySeconds,
      kind,
      x: clamp(x, -DEMON_MAX_X, DEMON_MAX_X),
      health: DEMONS[kind].health * healthScale,
      phase: between(random, 0, 6),
    });
  };

  const groupCount = 2 + Math.min(4, Math.floor(waveNumber / 3));
  const groupSize = 3 + Math.min(6, Math.floor(waveNumber / 2));

  for (let group = 0; group < groupCount; group += 1) {
    // Groups are spread out, leaving the last two seconds of the wave quieter.
    const groupDelay = (group * (SECONDS_BETWEEN_WAVES - 2)) / groupCount;
    const groupX = between(random, -0.65, 0.65);
    const formation = FORMATIONS[Math.floor(random() * FORMATIONS.length)]!;
    const kind: DemonKind =
      waveNumber >= FIRST_RUNNER_WAVE && random() < RUNNER_CHANCE ? 'runner' : 'grunt';

    for (let index = 0; index < groupSize; index += 1) {
      const offset = index - (groupSize - 1) / 2;
      const place = formation({ offset, index, groupSize, groupX }, random);

      add(kind, place.x, groupDelay + place.delaySeconds);
    }
  }

  if (waveNumber >= FIRST_BRUTE_WAVE) {
    for (let brute = 0; brute < Math.floor(waveNumber / 3); brute += 1) {
      add('brute', between(random, -0.7, 0.7), between(random, 0, SECONDS_BETWEEN_WAVES - 3));
    }
  }

  replaceWithSpecials(spawns, waveNumber, healthScale, random);
  return spawns;
}
