/**
 * Draws one demon where it stands: its shadow, its look (from a stored picture
 * where there is one, see demonSprites.ts) and its health bar. Demons are seen
 * from the front, pale all over for a moment when hit. The looks of the first
 * three kinds are in hoodedDemons.ts, the other small ones in specialDemons.ts
 * (the splitter's family in slimeDemons.ts) and the bosses in bossLooks.ts. Each kind has an outline of its own as well as
 * a colour, so it can be told far off and without seeing colour.
 */
import { DEMONS, type Demon, type DemonKind, type DemonTraits } from '../rules/demons';
import { GRUNT } from '../rules/demons/grunt';
import { summonPlaces } from '../rules/demons/summoner';
import { BOSS_LOOKS } from './bossLooks';
import { shieldLeft, SHIELD_SHARE } from '../rules/demons/shieldBearer';
import { BONE, INK, paler } from './colours';
import type { DemonLook, DemonPose } from './demonPose';
import type { DemonSprites, Outline } from './demonSprites';
import { drawHealthBar } from './healthBar';
import { HOODED_LOOKS } from './hoodedDemons';
import { project, type View } from './projection';
import { fillOval } from './shapes';
import { SPECIAL_LOOKS } from './specialDemons';

const LOOKS: Record<DemonKind, DemonLook> = {
  ...HOODED_LOOKS,
  ...SPECIAL_LOOKS,
  ...BOSS_LOOKS,
};

/** A dark edge, and a light along the top of a dark body. */
const lit = (rim: string): Outline => ({ isEdged: true, rim });
/** A dark edge alone, for a pale body. */
const EDGED: Outline = { isEdged: true };

/**
 * The edges of each kind that is stamped from a stored picture, and the room its
 * picture needs, in radii. Bosses are not here: they are drawn afresh.
 */
const SPRITES: Partial<Record<DemonKind, { side: number; top: number; outline: Outline }>> = {
  grunt: { side: 1.45, top: 2.75, outline: lit('#ffd2b0') },
  runner: { side: 1.6, top: 3.9, outline: lit('#d9a8ff') },
  brute: { side: 1.6, top: 2.4, outline: lit('#c4e8f8') },
  shieldBearer: { side: 1.6, top: 3.45, outline: EDGED },
  splitter: { side: 2, top: 2.6, outline: EDGED },
  splitling: { side: 1.4, top: 2.4, outline: EDGED },
  spitter: { side: 2.05, top: 3.15, outline: lit('#ff9ac4') },
  summoner: { side: 2.1, top: 4.85, outline: lit('#c2f7da') },
};

/** The legs and arms are shown in this many places each side of standing, so pictures repeat. */
const WALK_FRAMES = 1;
/** A wind-up is shown in this many steps. */
const WIND_UP_FRAMES = 6;
/** Each demon blinks this often, for this long. */
const BLINK_EVERY_SECONDS = 3.7;
const BLINK_SECONDS = 0.13;

/** The most a boss's colours go towards bone while it is being hit. */
const BOSS_PALING = 0.22;

/** What drawing needs besides the demons themselves. */
export interface DemonMotion {
  /** Time used for the walking motion; hold it still to stop the motion. */
  walkSeconds: number;
  /** Demons showing a hit, by id (from effects.ts). */
  flashes: ReadonlyMap<number, number>;
  /** How strongly a boss shows the hits on it, 0 to 1, by id. */
  glows?: ReadonlyMap<number, number>;
  /** True for people who ask for less motion: a wind-up shows without swelling. */
  calm?: boolean;
  /** Stored pictures to stamp; absent, every demon is drawn shape by shape. */
  sprites?: DemonSprites;
  /** The run's own numbers for what demons do, which some looks and marks show. */
  traits: Readonly<DemonTraits>;
}

/** How far a demon's wind-up has got: see `DemonPose.windUp`. */
function windUpOf(demon: Readonly<Demon>, calm: boolean): number {
  const { windUpSeconds } = DEMONS[demon.kind];
  const left = demon.secondsToNext;
  if (windUpSeconds === undefined || left === undefined || left >= windUpSeconds) {
    return 0;
  }
  return calm ? 1 : 1 - Math.max(0, left) / windUpSeconds;
}

/**
 * Rings on the floor where a summoner's grunts are about to appear, one for each
 * of the `count` it calls in this run. Called by `drawDemon` during a wind-up.
 */
function drawSummonMarks(
  context: CanvasRenderingContext2D,
  view: View,
  demon: Readonly<Demon>,
  windUp: number,
  count: number,
): void {
  for (const place of summonPlaces(demon, count)) {
    const at = project(view, place.x, place.distance);
    const radius = GRUNT.radius * view.halfWidth * at.scale * (1 + windUp);

    fillOval(context, '#ffe27a', at, radius * 1.2, radius * 0.45);
    fillOval(context, INK, at, radius * 0.7, radius * 0.26);
  }
}

/** How much of a shield bearer's shield shows: 2 whole, 1 cracked, 0 gone. */
function shieldStage(demon: Readonly<Demon>): number {
  if (demon.kind !== 'shieldBearer') {
    return 0;
  }
  const left = shieldLeft(demon);
  if (left <= 0) {
    return 0;
  }
  return left < (demon.fullHealth * SHIELD_SHARE) / 2 ? 1 : 2;
}

/** How a demon stands, with its walk and wind-up rounded so that pictures repeat. */
function poseOf(demon: Readonly<Demon>, motion: DemonMotion, step: number): DemonPose {
  const isFlashing = motion.flashes.has(demon.id);
  // A boss has no flash, only its own colours a little paler: see effects.ts.
  const paling = (motion.glows?.get(demon.id) ?? 0) * BOSS_PALING;
  const windUp = windUpOf(demon, motion.calm ?? false);
  // Time held still (less motion) means no blinking either.
  const blink =
    motion.walkSeconds > 0 &&
    (motion.walkSeconds + demon.phase) % BLINK_EVERY_SECONDS < BLINK_SECONDS;

  return {
    demon,
    isFlashing,
    step: Math.round(step * WALK_FRAMES) / WALK_FRAMES,
    windUp: Math.ceil(windUp * WIND_UP_FRAMES) / WIND_UP_FRAMES,
    blink,
    traits: motion.traits,
    tint: (colour) => {
      if (isFlashing) {
        return BONE;
      }
      return paling > 0 ? paler(colour, paling) : colour;
    },
  };
}

/** Draws one demon. Called by renderer.ts in depth order. */
export function drawDemon(
  context: CanvasRenderingContext2D,
  view: View,
  demon: Readonly<Demon>,
  motion: DemonMotion,
): void {
  const feet = project(view, demon.x, demon.distance);
  const radius = DEMONS[demon.kind].radius * view.halfWidth * feet.scale;
  const look = LOOKS[demon.kind];
  // One that has stopped to act stands still.
  const isStanding = demon.secondsToNext !== undefined;
  const step = isStanding ? 0 : Math.sin(motion.walkSeconds * 9 + demon.phase);
  const pose = poseOf(demon, motion, step);

  fillOval(context, '#1c050955', feet, radius * 1.05, radius * 0.28); // shadow
  if (demon.kind === 'summoner' && pose.windUp > 0) {
    drawSummonMarks(context, view, demon, pose.windUp, motion.traits.gruntsPerCall);
  }

  // A hop with each step, and a slow breath while standing.
  const lift = Math.abs(step) * radius * 0.16;
  const breath =
    isStanding && motion.walkSeconds > 0
      ? Math.sin(motion.walkSeconds * 3 + demon.phase) * 0.025
      : 0;
  const stored = SPRITES[demon.kind];

  if (motion.sprites && stored) {
    const key = [
      demon.kind,
      pose.step,
      pose.windUp,
      Number(pose.isFlashing),
      Number(pose.blink),
      shieldStage(demon),
    ].join('|');

    motion.sprites.stamp(
      context,
      {
        key,
        bounds: stored,
        outline: stored.outline,
        draw: (picture) => look.draw(picture, pose),
      },
      { x: feet.x, y: feet.y - lift, radius, wide: 1 - breath, tall: 1 + breath },
    );
  } else {
    context.save();
    context.translate(feet.x, feet.y - lift);
    context.scale(radius * (1 - breath), radius * (1 + breath));
    look.draw(context, pose);
    context.restore();
  }

  if (look.healthBarHeight !== undefined && demon.health < demon.fullHealth) {
    const top = feet.y - radius * look.healthBarHeight;
    drawHealthBar(context, demon.health / demon.fullHealth, feet.x - radius, top, radius * 2);
  }
}
