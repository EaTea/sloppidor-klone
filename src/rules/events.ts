/**
 * What can happen during a rules step. The rules only report; drawing (and later
 * sound, and the hero's health) decide what to do about it.
 */
import type { DemonKind } from './demons';

/** Where something happened to which demon. */
export interface DemonLocation {
  demonId: number;
  kind: DemonKind;
  x: number;
  distance: number;
}

/**
 * One thing that happened. `demonHit` is a hit the demon survived; the hit that
 * kills it is reported as `demonKilled` only. `hurt` is the damage the player
 * should take from a demon that got through.
 */
export type GameEvent =
  | { type: 'shotFired'; x: number }
  | ({ type: 'demonHit' } & DemonLocation)
  | ({ type: 'demonKilled' } & DemonLocation)
  | ({ type: 'demonReachedHero'; hurt: number } & DemonLocation);
