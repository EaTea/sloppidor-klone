/**
 * What can happen during a rules step. The rules only report; drawing (and later
 * sound) decide what to do about it.
 */
import type { DemonKind } from './demons';
import type { UpgradeKind } from './upgrades';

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

/**
 * One thing that happened. `shotJumped` and `shotBurst` come just before the hits
 * they cause; `radius` is how far across a burst reaches. `demonHit` is a hit the
 * demon survived; the hit that kills it is reported as `demonKilled` only. `hurt`
 * is the damage done by a demon that got through, which game.ts takes off the
 * hero's health. `runEnded` comes once, in the step the health reaches 0. For
 * gates, `amount` is what the gate offers (negative for a penalty): after the
 * level was gained, or as taken.
 */
export type GameEvent =
  | { type: 'shotFired'; x: number }
  | { type: 'shotJumped'; from: FloorPoint; to: FloorPoint }
  | { type: 'shotBurst'; x: number; distance: number; radius?: number }
  | ({ type: 'demonHit' } & DemonLocation)
  | ({ type: 'demonKilled' } & DemonLocation)
  | ({ type: 'demonReachedHero'; hurt: number } & DemonLocation)
  | { type: 'gateLevelledUp'; kind: UpgradeKind; amount: number; x: number; distance: number }
  | { type: 'gateTaken'; kind: UpgradeKind; amount: number; x: number }
  | { type: 'runEnded' };
