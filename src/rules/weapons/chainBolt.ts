/**
 * The chain bolt: strikes one demon, then leaps to the nearest other within
 * reach, and on from there, a limited number of times.
 *
 *     H ----> A ~~> B ~~> C        each leap starts where the last one ended
 */
import type { Demon } from '../demons';
import { caughtInEllipse, createRow, PLAIN_BOLT, type Shot, type Weapon } from './shared';

/** Leaps after the first strike, before upgrades. */
export const BASE_JUMPS = 2;
/** How far one leap goes, in distance units. */
export const JUMP_REACH = 4;
/** What one unit across the corridor counts as, in distance units. */
const ACROSS_SCALE = 7;
const CHAIN_GATE_STRENGTH = 1.8;
/** How far across the burst after the last jump reaches (the special upgrade). */
export const CHAIN_BURST_RADIUS = 0.45;

/** How far apart two demons are, for a leap. */
function leapLength(from: Readonly<Demon>, to: Readonly<Demon>): number {
  return Math.hypot((to.x - from.x) * ACROSS_SCALE, to.distance - from.distance);
}

/** The demons the bolt leaps to, in order. */
function followChain(
  shot: Readonly<Shot>,
  struck: Readonly<Demon>,
  targets: readonly Demon[],
): Demon[] {
  const chain: Demon[] = [];
  const left = new Set(targets.filter((demon) => demon !== struck));
  let from = struck;

  while (chain.length < shot.jumps!) {
    let nearest: Demon | undefined;
    for (const demon of left) {
      if (!nearest || leapLength(from, demon) < leapLength(from, nearest)) {
        nearest = demon;
      }
    }
    if (!nearest || leapLength(from, nearest) > JUMP_REACH) {
      break;
    }
    chain.push(nearest);
    left.delete(nearest);
    from = nearest;
  }
  return chain;
}

export const CHAIN_BOLT: Weapon = {
  name: 'Chain bolt',
  baseStats: {
    damage: 10,
    shotsPerSecond: 2.6,
    shotsPerVolley: 1,
    pierce: 0,
    shotSpeed: 42,
  },
  upgrades: {
    damage: {
      baseAmount: 5, amountPerLevel: 1, maxLevel: 4,
      lowest: 5, highest: Infinity, one: 'damage', many: 'damage',
    },
    fireRate: {
      baseAmount: 12, amountPerLevel: 4, maxLevel: 4,
      lowest: 1.2, highest: 9.5, one: 'fire rate', many: 'fire rate',
    },
    shots: {
      baseAmount: 1, amountPerLevel: 1, maxLevel: 1,
      lowest: 1, highest: 5, one: 'bolt', many: 'bolts',
    },
    pierce: {
      baseAmount: 1, amountPerLevel: 1, maxLevel: 1,
      lowest: 0, highest: 5, one: 'jump', many: 'jumps',
    },
  },
  shotsLabel: 'Bolts',
  specialLabel: 'Jumps',
  specialText: (stats) => String(BASE_JUMPS + stats.pierce),
  createVolley: (stats, heroX) =>
    createRow('chainBolt', stats, heroX).map((shot) => ({
      ...shot,
      piercesLeft: 0,
      jumps: BASE_JUMPS + stats.pierce,
      gateStrength: CHAIN_GATE_STRENGTH,
    })),
  shotBehaviour: { ...PLAIN_BOLT, alsoStruck: followChain },
  special: {
    name: 'Chain burst',
    arm: (shot) => [{ ...shot, form: 'bursting', burstRadius: CHAIN_BURST_RADIUS }],
    behaviours: {
      bursting: {
        ...PLAIN_BOLT,
        alsoStruck: followChain,
        burstAfterStrike: (shot, last, targets) =>
          caughtInEllipse(last, shot.burstRadius!, targets),
      },
    },
  },
};
