/**
 * The flash at the business end of the held weapon just after it fires, each
 * weapon's its own. Drawn by hero.ts in the hero's units (see heldWeapons.ts),
 * over the weapon. It is small and near the hero, and there is none for people
 * who ask for less motion, since renderer.ts then reports no recoil.
 */
import type { WeaponKind } from '../rules/weapons';
import { BONE, FIRE, TEAL } from './colours';
import { fillOval, fillPolygon } from './shapes';

/** A flash shows only while more than this much of the kick is left. */
const SHOWS_ABOVE = 0.35;

/** A star of thin rays about (x, y), one for each `[angle, length]`; angles in radians. */
function rays(
  context: CanvasRenderingContext2D,
  colour: string,
  x: number,
  y: number,
  spread: readonly (readonly [number, number])[],
  width: number,
): void {
  for (const [angle, length] of spread) {
    const along = { x: Math.sin(angle), y: -Math.cos(angle) };

    fillPolygon(context, colour, [
      { x: x - along.y * width, y: y + along.x * width },
      { x: x + along.x * length, y: y + along.y * length },
      { x: x + along.y * width, y: y - along.x * width },
    ]);
  }
}

/** What each weapon's flash looks like, `size` being 0 to 1. */
const FLASHES: Record<WeaponKind, (context: CanvasRenderingContext2D, size: number) => void> = {
  // A quick teal snap as the string lets go.
  crossbow: (context, size) => {
    rays(context, TEAL, 0.57, -2.5, [[-0.9, 0.8 * size], [0.9, 0.8 * size]], 0.13);
    rays(context, BONE, 0.57, -2.5, [[0, 1.1 * size]], 0.14);
  },
  // A wide fan of fire from the broad mouth.
  scattergun: (context, size) => {
    const fan = [-1.1, -0.55, 0, 0.55, 1.1].map(
      (angle) => [angle, (angle === 0 ? 1.5 : 1.15) * size] as const,
    );
    rays(context, FIRE, 0.82, -2.68, fan, 0.28);
    fillOval(context, BONE, { x: 0.82, y: -2.75 }, 0.45 * size, 0.22 * size);
  },
  // A long spear of light off the point, with a bar across.
  lance: (context, size) => {
    rays(context, TEAL, 0.67, -4.6, [[0, 1.9 * size]], 0.3);
    rays(context, BONE, 0.67, -4.6, [[0, 1.4 * size], [-1.57, 0.8 * size], [1.57, 0.8 * size]], 0.12);
  },
  // A puff of flame where the flask left the hand.
  fireFlask: (context, size) => {
    fillOval(context, FIRE, { x: 0.85, y: -2.9 }, 0.62 * size, 0.62 * size);
    rays(context, FIRE, 0.85, -2.9, [[-0.8, 1.2 * size], [0, 1.4 * size], [0.8, 1.2 * size]], 0.2);
    fillOval(context, BONE, { x: 0.85, y: -2.9 }, 0.27 * size, 0.27 * size);
  },
  // Sparks cracking between and above the tips.
  chainBolt: (context, size) => {
    context.strokeStyle = BONE;
    context.lineWidth = 0.13;
    context.beginPath();
    for (const side of [-1, 1]) {
      context.moveTo(0.72, -3.1);
      context.lineTo(0.72 + side * 0.4 * size, -3.1 - 0.25 * size);
      context.lineTo(0.72 + side * 0.25 * size, -3.1 - 0.55 * size);
      context.lineTo(0.72 + side * 0.75 * size, -3.1 - 0.85 * size);
    }
    context.stroke();
    fillOval(context, TEAL, { x: 0.72, y: -3.15 }, 0.3 * size, 0.3 * size);
  },
  // The sweep of a throw: two arcs swung over the top of the blade.
  graveSickle: (context, size) => {
    context.lineCap = 'round';
    for (const [colour, radius, width] of [
      [BONE, 1.55, 0.2],
      [TEAL, 1.95, 0.13],
    ] as const) {
      context.strokeStyle = colour;
      context.lineWidth = width * size;
      context.beginPath();
      context.arc(1, -2.5, radius, Math.PI * (1.75 - 0.6 * size), Math.PI * 1.85);
      context.stroke();
    }
  },
  // The toll: two arcs of sound beside the bell's mouth.
  funeralBell: (context, size) => {
    context.strokeStyle = BONE;
    context.lineCap = 'round';
    context.lineWidth = 0.17 * size;
    context.beginPath();
    for (const radius of [1.05, 1.5]) {
      const start = -0.55 * size;

      context.moveTo(1.95 + radius * Math.cos(start), -1.6 + radius * Math.sin(start));
      context.arc(1.95, -1.6, radius, start, -start);
    }
    context.stroke();
  },
  // The snap of the cord: three dashes flung up from between the prongs.
  boneSling: (context, size) => {
    context.lineCap = 'round';
    context.lineWidth = 0.17 * size;
    for (const [colour, angle] of [
      [TEAL, -0.7],
      [BONE, 0],
      [TEAL, 0.7],
    ] as const) {
      const along = { x: Math.sin(angle), y: -Math.cos(angle) };

      context.strokeStyle = colour;
      context.beginPath();
      context.moveTo(0.8 + along.x * 0.6, -3.2 + along.y * 0.6);
      context.lineTo(0.8 + along.x * (0.6 + 0.9 * size), -3.2 + along.y * (0.6 + 0.9 * size));
      context.stroke();
    }
  },
};

/** Draws the flash, if the last shot was recent enough. `recoil` is 0 to 1. */
export function drawMuzzleFlash(
  context: CanvasRenderingContext2D,
  weapon: WeaponKind,
  recoil: number,
): void {
  if (recoil > SHOWS_ABOVE) {
    FLASHES[weapon](context, 0.4 + recoil * 0.6);
  }
}
