/**
 * Weapons are data (their numbers) plus small functions: what one volley looks
 * like, and how its shots behave. `WEAPONS` is the list; game.ts and hits.ts
 * only ever go through the hooks, so a new weapon is written here.
 *
 *   each step:  move --> meet what is in the way --> used up or expired?
 *                              |                              |
 *                    demon: damage, pierce,        struckOnEnd (e.g. a burst)
 *                    alsoStruck (e.g. a jump)
 *                    unfinished gate: absorb
 *
 * The hooks only CHOOSE which demons a shot hits. hits.ts does the hitting, so
 * that the shared rules hold for every weapon: nearest obstacle first, a demon
 * hit at most once by one shot, unfinished gates absorb shots and shield what is
 * behind them, and each kill is reported once. All of a shot's hits do the same
 * damage: a hook cannot make a jump or the edge of a burst weaker.
 */
import type { Demon } from './demons';
import { FAR_DISTANCE, SHOT_SPACING, SHOT_START_DISTANCE } from './world';

/** The name of a weapon in `WEAPONS`. */
export type WeaponKind = 'crossbow';

/** The numbers of a weapon. Upgrades change a run's own copy of these. */
export interface WeaponStats {
  damage: number;
  shotsPerSecond: number;
  /** How many shots leave side by side each time the weapon fires. */
  shotsPerVolley: number;
  /** How many targets a shot passes through before it stops at the next one. */
  pierce: number;
  /** World units a second. */
  shotSpeed: number;
}

/** One shot in flight. */
export interface Shot {
  x: number;
  distance: number;
  speed: number;
  damage: number;
  piercesLeft: number;
  /** Demons already hit, so that a shot hits each only once. */
  hitDemonIds: number[];
  /**
   * The weapon that fired it, whose behaviour it follows. Kept on the shot so
   * that swapping weapons does not change shots already in flight.
   */
  weapon: WeaponKind;
}

/**
 * How shots behave after they are fired. Weapons start from `PLAIN_BOLT` and
 * replace what differs. A hook that needs more about a shot than `Shot` holds
 * adds an optional field there. Called by hits.ts.
 */
export interface ShotBehaviour {
  /**
   * Moves a shot on by one step, changing it in place. Everything between the
   * old and the new distance is then in its way, at its new x. A shot that must
   * end at an exact distance has to stop itself there, or it will overshoot by
   * part of a step before `hasExpired` is asked.
   */
  move: (shot: Shot, secondsPassed: number) => void;
  /** Asked after what was in the way: true if the shot has run its course. */
  hasExpired: (shot: Readonly<Shot>) => boolean;
  /** True for a shot that no demon gets in the way of. Gates still do. */
  fliesOverDemons?: boolean;
  /**
   * Further demons hit at once when the shot strikes `struck` in its path, which
   * has taken its damage by then and may be dead. `targets` are the demons it may
   * choose from: alive, not yet hit by this shot, and not shielded by a gate.
   */
  alsoStruck?: (
    shot: Readonly<Shot>,
    struck: Readonly<Demon>,
    targets: readonly Demon[],
  ) => readonly Demon[];
  /**
   * Demons hit when the shot ends, whether used up or expired, chosen from
   * `targets` as above. `shot.distance` is then where it ended: at the obstacle
   * that stopped it, if one did.
   */
  struckOnEnd?: (shot: Readonly<Shot>, targets: readonly Demon[]) => readonly Demon[];
}

/** Everything that makes one kind of weapon what it is. */
export interface Weapon {
  /** The stats a run starts with. Copied, never changed in place. */
  baseStats: Readonly<WeaponStats>;
  /** Makes the shots of one volley, fired by a hero standing at `heroX`. */
  createVolley: (stats: Readonly<WeaponStats>, heroX: number) => Shot[];
  /** How those shots behave in flight and on hitting. */
  shotBehaviour: ShotBehaviour;
}

/** True if a demon is alive and this shot has not hit it before. */
export function canBeHit(demon: Readonly<Demon>, shot: Readonly<Shot>): boolean {
  return demon.health > 0 && !shot.hitDemonIds.includes(demon.id);
}

/** Straight ahead at the shot's speed. */
function flyStraight(shot: Shot, secondsPassed: number): void {
  shot.distance += shot.speed * secondsPassed;
}

/** True once a shot is past the far end of the corridor. */
function isPastFarEnd(shot: Readonly<Shot>): boolean {
  return shot.distance >= FAR_DISTANCE;
}

/** The simplest shot: flies straight to the far end unless something stops it. */
export const PLAIN_BOLT: ShotBehaviour = { move: flyStraight, hasExpired: isPastFarEnd };

/**
 * A volley of straight shots, side by side and centred on the hero. The
 * crossbow's behaviour; upgrades that add shots widen the row.
 */
function createStraightVolley(stats: Readonly<WeaponStats>, heroX: number): Shot[] {
  const middleIndex = (stats.shotsPerVolley - 1) / 2;

  return Array.from({ length: stats.shotsPerVolley }, (_unused, index) => ({
    x: heroX + (index - middleIndex) * SHOT_SPACING,
    distance: SHOT_START_DISTANCE,
    speed: stats.shotSpeed,
    damage: stats.damage,
    piercesLeft: stats.pierce,
    hitDemonIds: [],
    weapon: 'crossbow',
  }));
}

/**
 * Every weapon in the game, by name. The names are listed separately, in
 * `WeaponKind`: shots carry one, so working it out from this table would make
 * the types go round in a circle.
 */
export const WEAPONS: Record<WeaponKind, Weapon> = {
  crossbow: {
    baseStats: {
      damage: 10,
      shotsPerSecond: 4.5,
      shotsPerVolley: 1,
      pierce: 0,
      shotSpeed: 42,
    },
    createVolley: createStraightVolley,
    shotBehaviour: PLAIN_BOLT,
  },
};

/** The behaviour a shot follows. Called by game.ts for every shot every step. */
export function behaviourOf(shot: Readonly<Shot>): ShotBehaviour {
  return WEAPONS[shot.weapon].shotBehaviour;
}
