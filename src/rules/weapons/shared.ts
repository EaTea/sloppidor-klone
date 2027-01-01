/**
 * What every weapon is made of: the types, and the flight and volley helpers
 * that more than one of them uses. Each weapon has a file of its own beside this
 * one, and `../weapons.ts` lists them. Weapon files import from here only, never
 * from the list, so that the files do not import each other in a circle.
 */
import { DEMONS, type Demon } from '../demons';
import type { GatePair } from '../gates';
import type { RandomSource } from '../random';
import { FAR_DISTANCE, SHOT_SPACING, SHOT_START_DISTANCE } from '../world';

/** The name of a weapon in `WEAPONS`. */
export type WeaponKind =
  | 'crossbow'
  | 'scattergun'
  | 'lance'
  | 'fireFlask'
  | 'chainBolt'
  | 'graveSickle'
  | 'funeralBell'
  | 'boneSling';

/**
 * The numbers of a weapon. Upgrades change a run's own copy of these. `pierce`
 * is the weapon's "special" number: a flask widens its burst with it and a chain
 * bolt gains jumps, as each weapon's upgrade labels say.
 */
export interface WeaponStats {
  damage: number;
  shotsPerSecond: number;
  /** How many shots leave each time the weapon fires (pellets, for a scattergun). */
  shotsPerVolley: number;
  /** See above; for a plain bolt, how many targets it passes through. */
  pierce: number;
  /** World units a second. */
  shotSpeed: number;
}

/**
 * How a shot of a weapon with its special upgrade differs from a plain one.
 * Behaviour (`Weapon.special`) and drawing (drawing/shots.ts) both go by it.
 */
export type ShotForm =
  | 'splitting'
  | 'splinter'
  | 'knocking'
  | 'echo'
  | 'kindling'
  | 'patch'
  | 'bursting'
  | 'harvesting'
  | 'knell'
  | 'rattling';

/** One shot in flight. The optional fields are only set by weapons that need them. */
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
  /**
   * Set on shots changed by a weapon's special upgrade. Like `weapon`, it is
   * kept on the shot, so shots in flight stay as they were fired.
   */
  form?: ShotForm;
  /**
   * Seconds left, for something that stays where it is, like burning ground, or
   * a sickle that circles before it comes back.
   */
  secondsLeft?: number;
  /** Sideways movement for each unit of distance travelled. */
  drift?: number;
  /** Walls bounced off so far, counted only for a shot that grows by them. */
  bounces?: number;
  /** Where the flight ends, for shots with a short or chosen range. */
  endDistance?: number;
  /** How far across a burst reaches, in x units. */
  burstRadius?: number;
  /** How many further demons the shot jumps to after the one it strikes. */
  jumps?: number;
  /** How many gate hits this shot is worth; 1 if absent. */
  gateStrength?: number;
  /** Set once a shot that comes back has turned for the hero. */
  isReturning?: boolean;
  /** The pierce a shot that comes back gets again as it turns. */
  piercesPerLeg?: number;
  /**
   * The unfinished gates the shot has gone on through, and for one that crosses
   * over the full ones too (see hits.ts), so that it does nothing to them twice.
   * Shots are copied by spreading, so the list is replaced, never added to.
   */
  passedGates?: readonly GatePair[];
  /** Set once going through a gate has cost the shot damage and its pierce. */
  isWeakened?: boolean;
}

/**
 * How shots behave after they are fired. Weapons start from `PLAIN_BOLT` and
 * replace what differs. A hook that needs more about a shot than `Shot` holds
 * adds an optional field there. Called by hits.ts.
 */
export interface ShotBehaviour {
  /**
   * Moves a shot on by one step, changing it in place. `heroX` is where the hero
   * stands now, which may not be where the shot was fired from. Everything
   * between the old and the new distance is then in its way, at its new x. The
   * new distance may be less than the old one, for a shot flying back (see
   * hits.ts), but one step goes one way: a shot that turns stops where it turns
   * until the next. A shot that must end at an exact distance has to stop itself
   * there, or it will overshoot by part of a step before `hasExpired` is asked.
   */
  move: (shot: Shot, secondsPassed: number, heroX: number) => void;
  /** Asked after what was in the way: true if the shot has run its course. */
  hasExpired: (shot: Readonly<Shot>) => boolean;
  /**
   * Further demons hit at once when the shot strikes `struck` in its path, which
   * has taken its damage by then and may be dead. They are returned in the order
   * the shot travels between them. `targets` are the demons it may choose from:
   * alive, not yet hit by this shot, and not shielded by a gate.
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
  /**
   * New shots made when the shot strikes `struck` in its path. Being new, they
   * have their own list of demons hit, which should start as a copy of this
   * shot's so that they do not hit `struck` again.
   */
  shotsOnStrike?: (shot: Readonly<Shot>, struck: Readonly<Demon>) => Shot[];
  /** New shots made when the shot ends, after `struckOnEnd`. */
  shotsOnEnd?: (shot: Readonly<Shot>) => Shot[];
  /** Extra sideways reach for a shot wider than a bolt, so that it hits what it touches. */
  contactMargin?: number;
  /**
   * The part of the shot's damage and push that a demon struck in the path gets,
   * for a shot that is not as strong all along its width. All of it if absent.
   */
  strengthShare?: (shot: Readonly<Shot>, struck: Readonly<Demon>) => number;
  /** How far a demon struck in the path, and not killed, is pushed back. */
  pushBack?: number;
  /**
   * For a shot that no demon or shield stops: it goes on past every demon in its
   * path, whatever its pierce. Unfinished gates stop it as they do any shot.
   */
  rollsOn?: boolean;
  /**
   * For a shot that often moves from one half of the corridor to the other. Once by
   * the full side of a pair of gates it is past them, and does not run into the
   * unfinished side if it crosses over at once.
   */
  crossesOver?: boolean;
  /**
   * A demon struck in the path and left with no more than this part of its full
   * health dies at once. Bosses and standing shields are spared.
   */
  finishShare?: number;
  /**
   * Demons hit by a burst where the last of the demons struck (or jumped to)
   * stands, chosen from `targets` as above. `shot.burstRadius` must be set.
   */
  burstAfterStrike?: (
    shot: Readonly<Shot>,
    last: Readonly<Demon>,
    targets: readonly Demon[],
  ) => readonly Demon[];
  /**
   * For something that lies where it is and hurts whatever comes to it. Asked
   * every step for the demons to hit. Nothing is in such a shot's way: it
   * neither hits demons in its path nor strengthens gates.
   */
  scorches?: (shot: Readonly<Shot>, targets: readonly Demon[]) => readonly Demon[];
}

/** A weapon's one special upgrade, which changes how it behaves. */
export interface WeaponSpecial {
  /** Short enough to fit on a gate on a phone. */
  name: string;
  /** Turns one shot of a volley into what the upgraded weapon fires. */
  arm: (shot: Shot) => Shot[];
  /** How shots of each form behave. A form not listed behaves as usual. */
  behaviours: Partial<Record<ShotForm, ShotBehaviour>>;
}

/** The weapon numbers that gates can upgrade (health is not a weapon's). */
export type WeaponStatKind = 'damage' | 'fireRate' | 'shots' | 'pierce';

/** How big a gate offer of one kind is. */
export interface UpgradeSizes {
  /** What a gate offers before anyone has strengthened it. */
  baseAmount: number;
  /** How much each gate level adds to the offer. */
  amountPerLevel: number;
  /** The most levels a gate can gain. */
  maxLevel: number;
}

/** One upgrade as it applies to one weapon. */
export interface WeaponUpgrade extends UpgradeSizes {
  /**
   * The stat stays within these. A penalty never takes it below `lowest`, and
   * no upgrade is offered once it has reached `highest`.
   */
  lowest: number;
  highest: number;
  /** What the number counts on a gate, singular and plural. */
  one: string;
  many: string;
}

/** Everything that makes one kind of weapon what it is. */
export interface Weapon {
  /** The name shown to the player. */
  name: string;
  /** The stats a run starts with. Copied, never changed in place. */
  baseStats: Readonly<WeaponStats>;
  /**
   * The upgrades that do something for this weapon, and their sizes. Gates only
   * offer these (and health). Every weapon must take damage and shots, which the
   * first pair of gates always offers.
   */
  upgrades: Partial<Record<WeaponStatKind, WeaponUpgrade>>;
  /** How the bottom of the screen words the shots and pierce numbers. */
  shotsLabel: string;
  specialLabel: string;
  specialText: (stats: Readonly<WeaponStats>) => string;
  /**
   * Makes the shots of one volley, fired by a hero standing at `heroX`. `random` is
   * for a weapon that leaves some of its aim to chance; most take no notice of it.
   */
  createVolley: (
    stats: Readonly<WeaponStats>,
    heroX: number,
    random: RandomSource,
  ) => Shot[];
  /** How those shots behave in flight and on hitting. */
  shotBehaviour: ShotBehaviour;
  special: WeaponSpecial;
}

/** How many times longer along the corridor a burst is than it is wide. */
export const BURST_STRETCH = 6;

/**
 * The demons inside a burst's ellipse on the floor, counting their size. The
 * ellipse is centred on `at` and `radius` across. Used by the fire flask's
 * burst and burning ground, and the chain bolt's last burst.
 */
export function caughtInEllipse(
  at: Readonly<{ x: number; distance: number }>,
  radius: number,
  targets: readonly Demon[],
): Demon[] {
  return targets.filter((demon) => {
    const across = (demon.x - at.x) / (radius + DEMONS[demon.kind].radius);
    const along = (demon.distance - at.distance) / (radius * BURST_STRETCH);

    return across * across + along * along <= 1;
  });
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

/** The x beyond which nothing can fly: the corridor's walls. */
export const WALL_X = 1;

/**
 * Flies on, drifting sideways, and stops exactly at `endDistance` (which must be
 * set). Shared by shots with a short or chosen range.
 */
export function flyToEnd(shot: Shot, secondsPassed: number): void {
  const end = shot.endDistance!;
  const advance = Math.min(shot.speed * secondsPassed, end - shot.distance);
  const x = shot.x + (shot.drift ?? 0) * advance;

  shot.distance += advance;
  shot.x = Math.max(-WALL_X, Math.min(WALL_X, x));
}

/** True once a shot with a chosen range has got there. */
export function hasReachedEnd(shot: Readonly<Shot>): boolean {
  return shot.distance >= shot.endDistance!;
}

/**
 * Plain shots side by side, centred on the hero and `spacing` apart. The base of
 * every volley: callers add what is special about their own shots.
 */
export function createRow(
  weapon: WeaponKind,
  stats: Readonly<WeaponStats>,
  heroX: number,
  spacing: number = SHOT_SPACING,
): Shot[] {
  const middleIndex = (stats.shotsPerVolley - 1) / 2;

  return Array.from({ length: stats.shotsPerVolley }, (_unused, index) => ({
    x: heroX + (index - middleIndex) * spacing,
    distance: SHOT_START_DISTANCE,
    speed: stats.shotSpeed,
    damage: stats.damage,
    piercesLeft: stats.pierce,
    hitDemonIds: [],
    weapon,
  }));
}
