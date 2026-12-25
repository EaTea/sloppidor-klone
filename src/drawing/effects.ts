/**
 * Short-lived visual reactions to game events. They belong to drawing, not to
 * the game state: they never change how a run plays. Pure, so unit tested.
 * Their randomness comes from their own source, never the one waves are made of.
 */
import { DEMONS } from '../rules/demons';
import type { GameEvent } from '../rules/game';
import type { RandomSource } from '../rules/random';
import type { FloorPoint } from '../rules/events';
import { BONE, FIRE, INK, TEAL, VENOM } from './colours';
import { offerText } from './gateText';
import { HIT_STYLES } from './hitStyles';
import { between, burst, moveParticles, type Particle, type ParticleShape } from './particleBursts';

export { MAX_PARTICLES, type Particle } from './particleBursts';

/** How fast the recoil dies away: fully gone in a ninth of a second. */
const RECOIL_FADE_PER_SECOND = 9;

/** How long a demon shows pale after being hit. */
const FLASH_SECONDS = 0.07;

/**
 * A boss stays pale this long after a hit, which is longer than most weapons
 * take to fire again, so that steady fire shows steadily; then it fades over the
 * last part of it.
 */
const GLOW_SECONDS = 0.65;
const GLOW_FADE_SECONDS = 0.2;

/** How long a boss's name stays up, and how long its fall is marked. */
export const BOSS_NAME_SECONDS = 2.2;
export const FALL_SECONDS = 1.2;
const BOSS_KILL_SHAKE = 18;

/** Shake strengths in CSS pixels, and how much of it goes each second. */
const BRUTE_KILL_SHAKE = 7;
const BREAKTHROUGH_SHAKE = 10;
const SHAKE_FADE_PER_SECOND = 30;

/** How much of the hurt flash goes each second, and how pale it gets. */
const HURT_FADE_PER_SECOND = 2.5;
const HURT_FLASH_ALPHA = 0.35;
const CALM_HURT_FLASH_ALPHA = 0.1;

/** How long the words naming a taken upgrade stay up. */
export const NOTE_SECONDS = 1.2;

/** How long a kill's pop, a gate's pulse and a taken gate's flash last. */
export const POP_SECONDS = 0.18;
export const PULSE_SECONDS = 0.3;
export const TAKE_SECONDS = 0.45;
export const MAX_POPS = 10;
export const MAX_PULSES = 6;
export const MAX_TAKES = 2;

/** How long the marks of a burst and of a jump stay, and the most of each. */
export const BLAST_SECONDS = 0.35;
export const ARC_SECONDS = 0.18;
export const MAX_BLASTS = 12;
export const MAX_ARCS = 40;
/** How long a splitter is seen coming apart, and the most such marks. */
export const SPLIT_SECONDS = 0.4;
export const MAX_SPLITS = 6;

/** Words floating up from where the hero took a gate. */
export interface Note {
  text: string;
  /** The hero's x at the time, in world units. */
  x: number;
  secondsLeft: number;
  /** True for a boss's name, which is written large and higher up. */
  isTitle?: boolean;
}

/** Where a boss has just died. */
export interface Fall {
  x: number;
  distance: number;
  secondsLeft: number;
}

/** The patch of floor a burst reached. */
export interface Blast {
  x: number;
  distance: number;
  /** How far across it reaches. */
  radius: number;
  secondsLeft: number;
}

/** The line of one jump between demons. */
export interface Arc {
  from: FloorPoint;
  to: FloorPoint;
  secondsLeft: number;
}

/** Where a splitter has just broken apart. */
export interface Split {
  x: number;
  distance: number;
  secondsLeft: number;
}

/** Where a demon has just died, with its size. */
export interface Pop {
  x: number;
  distance: number;
  radius: number;
  colour: string;
  secondsLeft: number;
}

/** A gate panel that has just gained a level: which side, and how far it was. */
export interface GatePulse {
  side: -1 | 1;
  distance: number;
  secondsLeft: number;
}

/** What sort of gate was taken, which colours its flash. */
export type TakeSort = 'good' | 'penalty' | 'weapon' | 'special';

/** A gate just taken, about where the hero was. */
export interface Take {
  x: number;
  sort: TakeSort;
  secondsLeft: number;
}

/** The effects currently showing. Changed in place. */
export interface Effects {
  /** 1 just after a shot, fading to 0. */
  recoil: number;
  /** How hard the picture shakes, in CSS pixels. */
  shake: number;
  /** 1 just after the hero is hurt, fading to 0. */
  hurt: number;
  /** Seconds of hit flash left, by demon id. */
  flashes: Map<number, number>;
  /** Seconds each boss being hit stays pale, by demon id: see `glowsOf`. */
  glows: Map<number, number>;
  falls: Fall[];
  particles: Particle[];
  notes: Note[];
  blasts: Blast[];
  arcs: Arc[];
  splits: Split[];
  pops: Pop[];
  pulses: GatePulse[];
  takes: Take[];
  random: RandomSource;
}

/** No effects showing. */
export function createEffects(random: RandomSource): Effects {
  return {
    recoil: 0,
    shake: 0,
    hurt: 0,
    flashes: new Map(),
    glows: new Map(),
    falls: [],
    particles: [],
    notes: [],
    blasts: [],
    arcs: [],
    splits: [],
    pops: [],
    pulses: [],
    takes: [],
    random,
  };
}

/** The big burst of a boss dying: a great many bits, a shake and a ring. */
function fallOf(effects: Effects, at: { x: number; distance: number }): void {
  effects.falls.push({ x: at.x, distance: at.distance, secondsLeft: FALL_SECONDS });
  effects.shake = Math.max(effects.shake, BOSS_KILL_SHAKE);
  for (const bit of [
    { shape: 'shard', colour: BONE },
    { shape: 'spark', colour: FIRE },
    { shape: 'splinter', colour: INK },
  ] as const) {
    burst(effects.particles, effects.random, at, 40, bit, 1.4);
  }
}

/** The burst of any other demon dying, bigger for a brute, in its kind's bits. */
function killOf(effects: Effects, event: Extract<GameEvent, { type: 'demonKilled' }>): void {
  const { particles, random, pops, splits } = effects;
  const { kind, x, distance } = event;
  const style = HIT_STYLES[kind];
  const force = kind === 'brute' ? 1.35 : 1;

  pops.push({
    x,
    distance,
    radius: DEMONS[kind].radius,
    colour: style.popColour,
    secondsLeft: POP_SECONDS,
  });
  pops.splice(0, pops.length - MAX_POPS);

  // A splitter comes apart in its own colour, and so do its pieces.
  if (kind === 'splitter' || kind === 'splitling') {
    burst(particles, random, event, kind === 'splitter' ? 26 : 9, style.body);
    if (kind === 'splitter') {
      splits.push({ x, distance, secondsLeft: SPLIT_SECONDS });
      splits.splice(0, splits.length - MAX_SPLITS);
    }
    return;
  }
  burst(particles, random, event, kind === 'brute' ? 34 : 11, style.body, force);
  burst(particles, random, event, 4, style.extra, force);
  if (kind === 'brute') {
    effects.shake = Math.max(effects.shake, BRUTE_KILL_SHAKE);
  }
}

/** The sort of a taken gate, from what it offered. */
function takeSortOf(event: Extract<GameEvent, { type: 'gateTaken' }>): TakeSort {
  if (event.kind === 'weapon' || event.kind === 'special') {
    return event.kind;
  }
  return event.amount < 0 ? 'penalty' : 'good';
}

/**
 * Fades the flashes, glows, shake, recoil, hurt, notes and falls, and moves the
 * particles on.
 */
function ageEffects(effects: Effects, secondsPassed: number): void {
  effects.recoil = Math.max(0, effects.recoil - secondsPassed * RECOIL_FADE_PER_SECOND);
  effects.shake = Math.max(0, effects.shake - secondsPassed * SHAKE_FADE_PER_SECOND);
  effects.hurt = Math.max(0, effects.hurt - secondsPassed * HURT_FADE_PER_SECOND);

  for (const [demonId, secondsLeft] of effects.flashes) {
    if (secondsLeft <= secondsPassed) {
      effects.flashes.delete(demonId);
    } else {
      effects.flashes.set(demonId, secondsLeft - secondsPassed);
    }
  }

  for (const [demonId, glow] of effects.glows) {
    const left = glow - secondsPassed;
    if (left <= 0) {
      effects.glows.delete(demonId);
    } else {
      effects.glows.set(demonId, left);
    }
  }

  for (const fall of effects.falls) {
    fall.secondsLeft -= secondsPassed;
  }
  effects.falls = effects.falls.filter((fall) => fall.secondsLeft > 0);

  effects.particles = moveParticles(effects.particles, secondsPassed);

  for (const note of effects.notes) {
    note.secondsLeft -= secondsPassed;
  }
  effects.notes = effects.notes.filter((note) => note.secondsLeft > 0);

  const marks = [effects.blasts, effects.arcs, effects.splits, effects.pops, effects.pulses, effects.takes];
  for (const mark of marks.flat()) {
    mark.secondsLeft -= secondsPassed;
  }
  effects.blasts = effects.blasts.filter((blast) => blast.secondsLeft > 0);
  effects.arcs = effects.arcs.filter((arc) => arc.secondsLeft > 0);
  effects.splits = effects.splits.filter((split) => split.secondsLeft > 0);
  effects.pops = effects.pops.filter((pop) => pop.secondsLeft > 0);
  effects.pulses = effects.pulses.filter((pulse) => pulse.secondsLeft > 0);
  effects.takes = effects.takes.filter((take) => take.secondsLeft > 0);
}

/**
 * Moves effects on by one step: fades the old ones, then starts new ones for
 * that step's events. Called by src/main.ts after each `advanceGame`.
 */
export function updateEffects(
  effects: Effects,
  events: readonly GameEvent[],
  secondsPassed: number,
): void {
  ageEffects(effects, secondsPassed);

  /** Throws bits from a spot, up to the cap. */
  const spray = (
    at: { x: number; distance: number },
    count: number,
    shape: ParticleShape,
    colour: string,
  ): void => burst(effects.particles, effects.random, at, count, { shape, colour });

  for (const event of events) {
    switch (event.type) {
      case 'shotFired':
        effects.recoil = 1;
        break;
      case 'shotJumped':
        effects.arcs.push({ from: event.from, to: event.to, secondsLeft: ARC_SECONDS });
        // The newest are kept.
        effects.arcs.splice(0, effects.arcs.length - MAX_ARCS);
        break;
      case 'shotBurst':
        if (event.radius !== undefined) {
          const { x, distance, radius } = event;
          effects.blasts.push({ x, distance, radius, secondsLeft: BLAST_SECONDS });
          effects.blasts.splice(0, effects.blasts.length - MAX_BLASTS);
          spray(event, 6, 'spark', FIRE);
        }
        break;
      case 'demonHit': {
        // A boss glows instead of flashing, which fast fire would make flicker.
        if (DEMONS[event.kind].boss) {
          effects.glows.set(event.demonId, GLOW_SECONDS);
        } else {
          effects.flashes.set(event.demonId, FLASH_SECONDS);
        }
        const { shape, colour } = HIT_STYLES[event.kind].hit;
        spray(event, 2, shape, colour);
        break;
      }
      case 'bossArrived':
        effects.notes.push({
          text: DEMONS[event.kind].boss!.name,
          x: 0,
          secondsLeft: BOSS_NAME_SECONDS,
          isTitle: true,
        });
        break;
      case 'demonScattered':
        spray(event, 6, 'shard', BONE);
        break;
      case 'demonKilled':
        if (DEMONS[event.kind].boss) {
          fallOf(effects, event);
        } else {
          killOf(effects, event);
        }
        break;
      case 'enemyShotFired':
        spray(event, 5, 'spark', VENOM);
        break;
      // Getting hurt looks the same, whatever did it.
      case 'demonReachedHero':
      case 'enemyShotHitHero':
        effects.shake = BREAKTHROUGH_SHAKE;
        // A new flash only once the last has gone, so that there are never more
        // than three in a second however often the hero is hit.
        if (effects.hurt === 0) {
          effects.hurt = 1;
        }
        break;
      case 'gateLevelledUp':
        spray(event, 8, 'spark', TEAL);
        effects.pulses.push({
          side: event.x < 0 ? -1 : 1,
          distance: event.distance,
          secondsLeft: PULSE_SECONDS,
        });
        effects.pulses.splice(0, effects.pulses.length - MAX_PULSES);
        break;
      case 'gateTaken':
        effects.notes.push({
          text: offerText(event),
          x: event.x,
          secondsLeft: NOTE_SECONDS,
        });
        effects.takes.push({ x: event.x, sort: takeSortOf(event), secondsLeft: TAKE_SECONDS });
        effects.takes.splice(0, effects.takes.length - MAX_TAKES);
        break;
    }
  }
}

/**
 * How strongly each boss shows its hits, 0 to 1, by demon id: steady while it is
 * being hit, then fading. Called by renderer.ts.
 */
export function glowsOf(effects: Effects): Map<number, number> {
  return new Map(
    [...effects.glows].map(([demonId, left]) => [demonId, Math.min(1, left / GLOW_FADE_SECONDS)]),
  );
}

/**
 * How far to move the picture this frame. Always still for people who ask for
 * less motion (`calm`). Called by renderer.ts.
 */
export function shakeOffset(effects: Effects, calm: boolean): { x: number; y: number } {
  if (calm || effects.shake === 0) {
    return { x: 0, y: 0 };
  }

  return {
    x: between(effects.random, -effects.shake, effects.shake),
    y: between(effects.random, -effects.shake, effects.shake),
  };
}

/**
 * How opaque to draw the pale frame round the picture after the hero is hurt.
 * Much gentler for people who ask for less motion (`calm`). Called by
 * renderer.ts.
 */
export function hurtFlashAlpha(effects: Effects, calm: boolean): number {
  return effects.hurt * (calm ? CALM_HURT_FLASH_ALPHA : HURT_FLASH_ALPHA);
}
