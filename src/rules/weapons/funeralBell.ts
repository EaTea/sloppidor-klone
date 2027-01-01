/**
 * The funeral bell: each toll sends a wave the width of the corridor rolling out
 * from the hero to a short range. It hits every demon it meets, once each,
 * wherever they stand sideways, and pushes the living back. It is loudest straight
 * ahead, so it still pays to steer at demons.
 *
 *     distance
 *        ^
 *      range  - - - - - - - - - - -   the wave is gone here
 *        |      d         D     d     each hit once, then pushed farther off
 *        |    ======================  a wave, rolling away from the hero
 *        0 -----------H----------->  x
 *
 * Only an unfinished gate stops a wave, not a demon or a raised shield, though
 * the shield still takes the blow. As for every shot, the gate is the one in
 * front of where the hero stood, so a wave is stopped or let through whole. Having
 * no use for pierce, one let through weakened (see hits.ts) still hits every demon.
 */
import type { Demon } from '../demons';
import { createRow, flyToEnd, hasReachedEnd } from './shared';
import type { Shot, ShotBehaviour, Weapon } from './shared';

/** How far a wave rolls with no reach upgrade. Bosses stand at 15. */
export const BELL_RANGE = 17;
/**
 * How much farther each level of reach (the pierce stat) takes a wave. All five
 * won the simple bot about 15 more runs in a hundred than none.
 */
export const BELL_REACH_PER_LEVEL = 1.5;
/** How much slower each later wave of a volley is, as a part of the first. */
export const BELL_SLOWER_PER_WAVE = 0.14;
/** How far a wave pushes back a demon it does not kill. */
export const BELL_PUSH = 0.8;
/** The death knell fells a demon left with no more than this part of its health. */
export const KNELL_SHARE = 0.3;
/**
 * Extra sideways reach that makes a wave the width of the corridor: the walls
 * are 2 apart, so this covers a demon by one wall from a wave by the other.
 */
const WAVE_CONTACT_MARGIN = 2;
/**
 * How weak a wave is at its weakest, `WAVE_FADE_WIDTH` or more to the side of
 * where the hero stood, as a part of its damage and push straight ahead.
 */
export const WAVE_EDGE_SHARE = 0.1;
/** How far to the side a wave has faded to its weakest. */
export const WAVE_FADE_WIDTH = 0.5;
/** How many gate hits one wave is worth. */
const BELL_GATE_STRENGTH = 6;

/**
 * One wave for each of the volley's tolls, all starting where the hero stands.
 * Each is slower than the one before, so that they spread out as they roll.
 * Called through `Weapon.createVolley` when the hero fires.
 */
function createWaves(...[stats, heroX]: Parameters<Weapon['createVolley']>): Shot[] {
  // No spacing: the waves lie on each other sideways.
  return createRow('funeralBell', stats, heroX, 0).map((wave, index) => ({
    ...wave,
    speed: stats.shotSpeed * (1 - BELL_SLOWER_PER_WAVE * index),
    endDistance: BELL_RANGE + BELL_REACH_PER_LEVEL * stats.pierce,
    gateStrength: BELL_GATE_STRENGTH,
  }));
}

/**
 * How strong a wave is this far to either side of where the hero stood, from 1
 * straight ahead down to `WAVE_EDGE_SHARE`. The rules weigh each hit by it, and
 * drawing/shots.ts draws the wave as thick and bright, so the two cannot differ.
 */
export function waveStrength(sideways: number): number {
  const faded = Math.min(1, Math.abs(sideways) / WAVE_FADE_WIDTH);

  return 1 - (1 - WAVE_EDGE_SHARE) * faded;
}

/**
 * A wave is strongest straight ahead of where the hero stood and fades evenly to
 * the sides. If it did not, there would be no need to steer at demons at all: a
 * player who only chose gates got to the King in two simulated runs of three.
 */
function strengthAt(wave: Readonly<Shot>, demon: Readonly<Demon>): number {
  return waveStrength(demon.x - wave.x);
}

const BELL_WAVE: ShotBehaviour = {
  move: flyToEnd,
  hasExpired: hasReachedEnd,
  contactMargin: WAVE_CONTACT_MARGIN,
  strengthShare: strengthAt,
  pushBack: BELL_PUSH,
  rollsOn: true,
};

export const FUNERAL_BELL: Weapon = {
  name: 'Funeral bell',
  baseStats: {
    damage: 14,
    shotsPerSecond: 1.3,
    shotsPerVolley: 1,
    // Not used to pass through demons, which a wave always does: it is reach.
    pierce: 0,
    shotSpeed: 26,
  },
  upgrades: {
    damage: {
      baseAmount: 3, amountPerLevel: 1, maxLevel: 4,
      lowest: 5, highest: Infinity, one: 'damage', many: 'damage',
    },
    fireRate: {
      baseAmount: 12, amountPerLevel: 4, maxLevel: 4,
      lowest: 0.6, highest: 3.2, one: 'fire rate', many: 'fire rate',
    },
    shots: {
      baseAmount: 1, amountPerLevel: 1, maxLevel: 1,
      lowest: 1, highest: 4, one: 'toll', many: 'tolls',
    },
    pierce: {
      baseAmount: 1, amountPerLevel: 1, maxLevel: 1,
      lowest: 0, highest: 5, one: 'reach', many: 'reach',
    },
  },
  shotsLabel: 'Tolls',
  specialLabel: 'Reach',
  specialText: (stats) => String(stats.pierce),
  createVolley: createWaves,
  shotBehaviour: BELL_WAVE,
  special: {
    name: 'Death knell',
    arm: (wave) => [{ ...wave, form: 'knell' }],
    behaviours: {
      knell: { ...BELL_WAVE, finishShare: KNELL_SHARE },
    },
  },
};
