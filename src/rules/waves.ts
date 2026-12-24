/**
 * Waves of demons. A wave is made all at once, as a schedule of spawns; game.ts
 * puts each demon in the corridor when its time comes.
 *
 *   time   1 s            12 s           23 s
 *          |-- wave 1 ----|-- wave 2 ----|-- wave 3 ...
 *            ^ group  ^ group   (each group has a shape; brutes from wave 3)
 *
 * The schedule depends only on the wave number, its start and the random source,
 * never on what the player does.
 */
import { DEMONS, type DemonKind } from './demons';
import type { RandomSource } from './random';
import { clamp } from './world';

export const FIRST_WAVE_SECONDS = 1;
export const SECONDS_BETWEEN_WAVES = 11;

/**
 * Each wave's demons have this many times the health of the wave before: a steep
 * climb up to `LAST_STEEP_WAVE`, gentler after it, so that runs in which some
 * gates go on another weapon still last about as long as intended.
 */
const HEALTH_GROWTH_PER_WAVE = 1.24;
const LATE_HEALTH_GROWTH_PER_WAVE = 1.18;
const LAST_STEEP_WAVE = 9;

/** Demons spawn no nearer the walls than this. */
const SPAWN_MAX_X = 0.88;

const FIRST_RUNNER_WAVE = 2;
const RUNNER_CHANCE = 0.3;
const FIRST_BRUTE_WAVE = 3;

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
  const healthScale =
    HEALTH_GROWTH_PER_WAVE ** (Math.min(waveNumber, LAST_STEEP_WAVE) - 1) *
    LATE_HEALTH_GROWTH_PER_WAVE ** Math.max(0, waveNumber - LAST_STEEP_WAVE);

  /** Adds one demon, `delaySeconds` into the wave. */
  const add = (kind: DemonKind, x: number, delaySeconds: number): void => {
    spawns.push({
      atSeconds: startSeconds + delaySeconds,
      kind,
      x: clamp(x, -SPAWN_MAX_X, SPAWN_MAX_X),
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

  return spawns;
}
