/**
 * What can happen during a rules step. The rules only report; drawing (and later
 * sound) decide what to do about it.
 */
import type { BossKind, DemonKind } from './demons/shared';
import type { GateKind } from './gates';
import type { WeaponKind } from './weapons';

/** A place in the corridor. */
export interface FloorPoint {
  x: number;
  distance: number;
}

/** Where something happened to which demon. */
export interface DemonLocation {
  demonId: number;
  kind: DemonKind;
  x: number;
  distance: number;
}

/** What a gate offered, as events carry it. */
export interface GateOfferReport {
  kind: GateKind;
  weapon: WeaponKind;
  amount: number;
}

/**
 * One thing that happened. `shotJumped` and `shotBurst` come just before the
 * hits they cause; `radius` is how far across a burst reaches. `demonHit` is a
 * hit the demon survived (even one that did it no damage); the hit that kills
 * it is reported as `demonKilled` only. `hurt` is the damage done by a demon
 * that got through, or by an enemy shot that hit, which game.ts takes off the
 * hero's health. `enemyShotFired` is where a demon's shot started. `runEnded`
 * comes once: in the step the health reaches 0, or when the celebration after
 * the final boss's death is over. `bossArrived` is a boss appearing at the far
 * end. `shieldShattered` is a shield breaking into shards that hurt the demons
 * within `radius`; it comes just before the hits they cause. `secondBreath` is
 * the run's one rescue from a fatal hit, at the hero's `x`. `demonScattered` is a
 * demon swept away as the final boss dies, which is no kill. For gates, `amount` is what the
 * gate offers (negative for a penalty): after the level was gained, or as
 * taken; for a weapon gate it is the bonus damage. `weapon` is the one the
 * offer is about: the weapon offered, or the one the upgrade or special is for.
 */
export type GameEvent =
  | { type: 'shotFired'; x: number }
  | { type: 'shotJumped'; from: FloorPoint; to: FloorPoint }
  | { type: 'shotBurst'; x: number; distance: number; radius?: number }
  | ({ type: 'demonHit' } & DemonLocation)
  | ({ type: 'demonKilled' } & DemonLocation)
  | ({ type: 'demonReachedHero'; hurt: number } & DemonLocation)
  | { type: 'shieldShattered'; x: number; distance: number; radius: number }
  | { type: 'secondBreath'; x: number }
  | { type: 'enemyShotFired'; x: number; distance: number }
  | { type: 'enemyShotHitHero'; x: number; hurt: number }
  | ({ type: 'gateLevelledUp'; x: number; distance: number } & GateOfferReport)
  | ({ type: 'gateTaken'; x: number } & GateOfferReport)
  | ({ type: 'bossArrived'; kind: BossKind } & Omit<DemonLocation, 'kind'>)
  | ({ type: 'demonScattered' } & DemonLocation)
  | { type: 'runEnded' };
