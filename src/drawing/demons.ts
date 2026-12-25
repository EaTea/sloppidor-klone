/**
 * Demons seen from the front, pale all over for a moment when hit. The first
 * three are a hooded figure with horns, arms, glowing eyes and teeth; the others
 * are in specialDemons.ts and the bosses in bossLooks.ts. Each kind has an outline of its own
 * as well as a colour, so it can be told far off and without seeing colour:
 *
 *      grunt: \_/   two short horns       runner:  |   one tall spike, thin
 *             (_)                                  (|)  violet
 *
 *      brute: <(___)>   spiked shoulders of bone, horns out sideways, blue
 */
import { DEMONS, type Demon, type DemonKind } from '../rules/demons';
import { GRUNT } from '../rules/demons/grunt';
import { summonPlaces } from '../rules/demons/summoner';
import { BOSS_LOOKS } from './bossLooks';
import { BONE, INK, paler, TEAL } from './colours';
import type { DemonLook } from './demonPose';
import { project, type View } from './projection';
import { fillOval, fillPolygon } from './shapes';
import { SPECIAL_LOOKS } from './specialDemons';

/** Two short upright horns: a grunt's. */
function drawHorns(context: CanvasRenderingContext2D, tall: number, colour: string): void {
  context.fillStyle = colour;
  for (const side of [-1, 1]) {
    context.beginPath();
    context.moveTo(side * 0.3, -tall + 0.15);
    context.quadraticCurveTo(side * 1.05, -tall - 0.05, side * 0.85, -tall - 0.8);
    context.quadraticCurveTo(side * 1.4, -tall + 0.1, side * 0.7, -tall + 0.5);
    context.fill();
  }
}

/** One tall spike on the crown, and streamers to the sides: a runner's. */
function drawSpike(context: CanvasRenderingContext2D, tall: number, colour: string): void {
  fillPolygon(context, colour, [
    { x: -0.32, y: -tall + 0.3 },
    { x: 0, y: -tall - 1.3 },
    { x: 0.32, y: -tall + 0.3 },
  ]);
  for (const side of [-1, 1]) {
    fillPolygon(context, colour, [
      { x: side * 0.4, y: -tall + 0.9 },
      { x: side * 1.5, y: -tall + 0.6 },
      { x: side * 0.5, y: -tall + 1.4 },
    ]);
  }
}

/** Horns straight out to the sides and spiked bone shoulders: a brute's. */
function drawShoulders(context: CanvasRenderingContext2D, tall: number, colour: string): void {
  for (const side of [-1, 1]) {
    fillPolygon(context, colour, [
      { x: side * 0.35, y: -tall + 0.1 },
      { x: side * 1.45, y: -tall - 0.35 },
      { x: side * 0.6, y: -tall + 0.5 },
    ]);
    fillPolygon(context, BONE, [
      { x: side * 0.6, y: -1.35 },
      { x: side * 0.95, y: -1.75 },
      { x: side * 1.1, y: -1.4 },
      { x: side * 1.55, y: -1.45 },
      { x: side * 1.25, y: -0.9 },
      { x: side * 0.75, y: -0.85 },
    ]);
  }
}

/** What sets the first three kinds apart on their shared hooded body. */
interface HoodedLook {
  /** Height of the body, in radii. */
  tall: number;
  /** Width of the body, as a multiple of the usual. */
  wide: number;
  bodyColour: string;
  eyeColour: string;
  /** Draws what stands out from the body, behind it, in `colour`. */
  drawOutline: (context: CanvasRenderingContext2D, tall: number, colour: string) => void;
}

/** The hooded figure: what stands out, legs, body, arms, eyes and teeth. */
function hooded(look: Readonly<HoodedLook>): DemonLook['draw'] {
  return (context, { step, isFlashing, tint }) => {
    const { tall, wide, drawOutline } = look;
    const body = tint(look.bodyColour);
    const eyes = isFlashing ? INK : look.eyeColour;

    // What stands out, then the legs and the hooded body.
    drawOutline(context, tall, body);
    context.fillStyle = body;
    context.fillRect(-0.55, -0.5 + step * 0.1, 0.35, 0.5);
    context.fillRect(0.2, -0.5 - step * 0.1, 0.35, 0.5);
    context.beginPath();
    context.moveTo(-0.8 * wide, -0.3);
    context.quadraticCurveTo(-1.05 * wide, -tall, 0, -tall);
    context.quadraticCurveTo(1.05 * wide, -tall, 0.8 * wide, -0.3);
    context.fill();

    // An arm and an eye on each side.
    for (const side of [-1, 1]) {
      fillPolygon(context, body, [
        { x: side * 0.75, y: -1.25 },
        { x: side * 1.35, y: -0.75 + step * side * 0.2 },
        { x: side * 0.75, y: -0.7 },
      ]);
      fillPolygon(context, eyes, [
        { x: side * 0.14, y: -tall + 0.72 },
        { x: side * 0.58, y: -tall + 0.45 },
        { x: side * 0.5, y: -tall + 0.85 },
      ]);
    }

    // A jagged row of teeth.
    const teeth = Array.from({ length: 7 }, (_unused, index) => ({
      x: -0.4 + index * 0.133,
      y: -tall + (index % 2 === 0 ? 1.08 : 1.32),
    }));
    fillPolygon(context, eyes, teeth);
  };
}

const LOOKS: Record<DemonKind, DemonLook> = {
  grunt: {
    draw: hooded({
      tall: 1.9,
      wide: 1,
      bodyColour: INK,
      eyeColour: '#ffd34d',
      drawOutline: drawHorns,
    }),
  },
  runner: {
    draw: hooded({
      tall: 2.5,
      wide: 0.8,
      bodyColour: '#6230a8',
      eyeColour: '#ffffff',
      drawOutline: drawSpike,
    }),
  },
  brute: {
    draw: hooded({
      tall: 1.9,
      wide: 1.15,
      bodyColour: '#17384f',
      eyeColour: TEAL,
      drawOutline: drawShoulders,
    }),
    healthBarHeight: 3.1,
  },
  ...SPECIAL_LOOKS,
  ...BOSS_LOOKS,
};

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

/** Rings on the floor where a summoner's grunts are about to appear. */
function drawSummonMarks(
  context: CanvasRenderingContext2D,
  view: View,
  demon: Readonly<Demon>,
  windUp: number,
): void {
  for (const place of summonPlaces(demon)) {
    const at = project(view, place.x, place.distance);
    const radius = GRUNT.radius * view.halfWidth * at.scale * (1 + windUp);

    fillOval(context, '#ffe27a', at, radius * 1.2, radius * 0.45);
    fillOval(context, INK, at, radius * 0.7, radius * 0.26);
  }
}

/** A bar over a tough demon that has been hurt, showing what health is left. */
function drawHealthBar(
  context: CanvasRenderingContext2D,
  demon: Readonly<Demon>,
  left: number,
  top: number,
  width: number,
): void {
  const height = Math.max(3, width * 0.08);

  context.fillStyle = INK;
  context.fillRect(left, top, width, height);
  context.fillStyle = BONE;
  context.fillRect(left, top, width * (demon.health / demon.fullHealth), height);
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
  const isFlashing = motion.flashes.has(demon.id);
  const windUp = windUpOf(demon, motion.calm ?? false);

  fillOval(context, '#1c050955', feet, radius * 1.05, radius * 0.28); // shadow
  if (demon.kind === 'summoner' && windUp > 0) {
    drawSummonMarks(context, view, demon, windUp);
  }

  // A boss has no flash, only its own colours a little paler: see effects.ts.
  const paling = (motion.glows?.get(demon.id) ?? 0) * BOSS_PALING;

  context.save();
  context.translate(feet.x, feet.y - Math.abs(step) * radius * 0.16);
  context.scale(radius, radius);
  look.draw(context, {
    demon,
    isFlashing,
    step,
    windUp,
    tint: (colour) => {
      if (isFlashing) {
        return BONE;
      }
      return paling > 0 ? paler(colour, paling) : colour;
    },
  });
  context.restore();

  if (look.healthBarHeight !== undefined && demon.health < demon.fullHealth) {
    const top = feet.y - radius * look.healthBarHeight;
    drawHealthBar(context, demon, feet.x - radius, top, radius * 2);
  }
}
