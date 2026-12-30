/**
 * The weapon the hero holds, each a different silhouette above the right
 * shoulder. Drawn by hero.ts in the hero's own units: (0, 0) is between the
 * feet, negative y is up, and the body's top is at about -2.5. Weapon gates
 * show the same drawings, laid on their side.
 */
import type { WeaponKind } from '../rules/weapons';
import { drawBones, type End } from './boneShape';
import { BELL_BOUNDS, BELL_GRIP_Y, drawBellShape } from './bell';
import { BONE, FIRE, INK, TEAL } from './colours';
import { fillOval, fillPolygon } from './shapes';
import { drawSickleShape, SICKLE_BOUNDS } from './sickle';

/**
 * Draws one weapon, moved down by `kick`. `onPale` is true for a picture on a
 * card or gate, where a bone part must be drawn dark to show.
 */
type Drawing = (context: CanvasRenderingContext2D, kick: number, onPale?: boolean) => void;

/**
 * Where the sickle is held, how big, and how far it leans out. Its blade curls
 * away from the hero: curling in over the helmet, it looked like a question mark.
 */
const HELD_SICKLE = { x: 1.05, y: -2.35, size: 1, lean: 0.35 };

/**
 * Where the bell is held, how big, how far its mouth swings out at rest, and how
 * much farther for each unit of recoil kick: it tips as it is rung.
 */
const HELD_BELL = { x: 1.3, y: -2.3, size: 0.66, lean: 0.2, tip: 1.1 };

/**
 * The sling is a forked bone: where its handle ends, forks and reaches, how big
 * its knobs are, and how far the dark edge reaches past it in the hand.
 */
const SLING_FOOT = { x: 0.8, y: -1.05 };
const SLING_FORK = { x: 0.8, y: -2.1 };
const SLING_TIPS = [
  { x: 0.1, y: -3.25 },
  { x: 1.5, y: -3.25 },
] as const;
const SLING_KNOB = 0.15;
const SLING_EDGE = 0.12;
/** Where the pouch hangs at rest, and how far up it snaps for each unit of kick. */
const POUCH_REST_Y = -2.6;
const POUCH_SNAP = 1.8;

/** An upright bar in the given colour, from its top left corner. */
function bar(
  context: CanvasRenderingContext2D,
  colour: string,
  [x, y, width, height]: readonly [number, number, number, number],
): void {
  context.fillStyle = colour;
  context.fillRect(x, y, width, height);
}

const DRAWINGS: Record<WeaponKind, Drawing> = {
  // A stock with a teal nose and the bow swept back from it.
  crossbow: (context, kick) => {
    bar(context, INK, [0.42, -2.35 + kick, 0.3, 1.4]);
    context.strokeStyle = INK;
    context.lineWidth = 0.18;
    context.beginPath();
    context.moveTo(0.07, -1.85 + kick);
    context.quadraticCurveTo(0.57, -2.75 + kick, 1.07, -1.85 + kick);
    context.stroke();
    bar(context, TEAL, [0.42, -2.45 + kick, 0.3, 0.18]);
  },
  // Short and wide, flaring into a broad mouth.
  scattergun: (context, kick) => {
    bar(context, INK, [0.45, -1.9 + kick, 0.45, 1]);
    fillPolygon(context, INK, [
      { x: 0.45, y: -1.85 + kick },
      { x: 0.1, y: -2.55 + kick },
      { x: 1.55, y: -2.55 + kick },
      { x: 0.9, y: -1.85 + kick },
    ]);
    bar(context, TEAL, [0.1, -2.68 + kick, 1.45, 0.18]);
  },
  // A pole far taller than the hero, with a pointed head.
  lance: (context, kick) => {
    bar(context, INK, [0.58, -3.9 + kick, 0.18, 3]);
    fillPolygon(context, TEAL, [
      { x: 0.67, y: -4.85 + kick },
      { x: 1.02, y: -3.95 + kick },
      { x: 0.67, y: -3.65 + kick },
      { x: 0.32, y: -3.95 + kick },
    ]);
  },
  // A round bottle of fire held up in a raised hand.
  fireFlask: (context, kick) => {
    bar(context, INK, [0.55, -1.9 + kick, 0.3, 0.9]);
    bar(context, INK, [0.68, -3 + kick, 0.34, 0.5]);
    fillOval(context, INK, { x: 0.85, y: -2.2 + kick }, 0.55, 0.55);
    fillOval(context, FIRE, { x: 0.85, y: -2.2 + kick }, 0.4, 0.4);
    bar(context, BONE, [0.68, -3.1 + kick, 0.34, 0.16]);
  },
  // A two-pronged fork with a jagged spark between the tips.
  chainBolt: (context, kick) => {
    bar(context, INK, [0.6, -2 + kick, 0.24, 1.1]);
    bar(context, INK, [0.25, -2.2 + kick, 0.95, 0.24]);
    bar(context, INK, [0.25, -3.1 + kick, 0.2, 1]);
    bar(context, INK, [1, -3.1 + kick, 0.2, 1]);
    context.strokeStyle = TEAL;
    context.lineWidth = 0.14;
    context.beginPath();
    context.moveTo(0.35, -3.1 + kick);
    context.lineTo(0.62, -2.75 + kick);
    context.lineTo(0.8, -3.2 + kick);
    context.lineTo(1.1, -3.1 + kick);
    context.stroke();
  },
  // A sickle held out to the side, its blade curling away from the hero.
  graveSickle: (context, kick, onPale) => {
    context.save();
    context.translate(HELD_SICKLE.x, HELD_SICKLE.y + kick);
    if (!onPale) {
      context.rotate(HELD_SICKLE.lean);
    }
    // Mirrored, as the shape itself curls to the left.
    context.scale(-HELD_SICKLE.size, HELD_SICKLE.size);
    // A heavier edge than in flight, so that it stands out beside the hero; on a
    // card the blade is dark already, and an edge would fill in its curve.
    drawSickleShape(context, onPale ? 0.02 : 0.19, onPale ? INK : BONE);
    context.restore();
  },
  // A hand bell held out to the side, tipping about its handle as it tolls. On a
  // card it is turned a quarter back, so that the icon's own turn leaves it
  // upright: on its side it looked like a horn.
  funeralBell: (context, kick, onPale) => {
    context.save();
    if (onPale) {
      context.translate(HELD_BELL.x, HELD_BELL.y);
      context.rotate(-Math.PI / 2);
    } else {
      context.translate(HELD_BELL.x, HELD_BELL.y + BELL_GRIP_Y * HELD_BELL.size);
      // Anticlockwise, which takes the mouth away from the hero.
      context.rotate(-HELD_BELL.lean - kick * HELD_BELL.tip);
      context.translate(0, -BELL_GRIP_Y * HELD_BELL.size);
    }
    context.scale(HELD_BELL.size, HELD_BELL.size);
    // A card's bell is dark already, and needs little edge.
    drawBellShape(context, onPale ? 0.03 : 0.19, onPale ? INK : BONE);
    context.restore();
  },
  // A forked bone with a teal cord and a dark pouch holding the next bone. As
  // it is let go, the fork kicks down and the pouch snaps up.
  boneSling: (context, kick, onPale) => {
    const moved = (end: End): End => ({ x: end.x, y: end.y + kick * 0.5 });
    const [fork, tips] = [moved(SLING_FORK), SLING_TIPS.map(moved)];
    const pouch = { x: SLING_FORK.x, y: POUCH_REST_Y - kick * POUCH_SNAP };

    // On a card the bone is dark already, and needs little edge.
    drawBones(
      context,
      [[moved(SLING_FOOT), fork], ...tips.map((tip) => [fork, tip] as const)],
      SLING_KNOB,
      onPale ? 0.02 : SLING_EDGE,
      onPale ? INK : BONE,
    );

    context.lineCap = 'round';
    context.lineJoin = 'round';
    for (const [colour, width] of [
      [INK, 0.2],
      [TEAL, 0.1],
    ] as const) {
      context.strokeStyle = colour;
      context.lineWidth = width;
      context.beginPath();
      context.moveTo(tips[0]!.x, tips[0]!.y);
      context.lineTo(pouch.x, pouch.y);
      context.lineTo(tips[1]!.x, tips[1]!.y);
      context.stroke();
    }

    fillOval(context, INK, pouch, 0.28, 0.17);
    // Only a loaded sling holds a bone: none just after it has been let go.
    if (kick === 0) {
      const loaded = [
        { x: pouch.x - 0.2, y: pouch.y - 0.2 },
        { x: pouch.x + 0.2, y: pouch.y - 0.2 },
      ] as const;
      drawBones(context, [loaded], 0.08, 0.06);
    }
  },
};

/** Draws the weapon of a kind. Called by hero.ts, behind the cloak. */
export function drawHeldWeapon(
  context: CanvasRenderingContext2D,
  weapon: WeaponKind,
  kick: number,
): void {
  DRAWINGS[weapon](context, kick);
}

/** The box the sling at rest fills, knobs and dark edge included. */
function slingBounds(): readonly [number, number, number, number] {
  const reach = SLING_KNOB * 1.8 + SLING_EDGE;
  const [leftTip, rightTip] = SLING_TIPS;
  const left = leftTip.x - reach;
  const top = leftTip.y - reach;

  return [left, top, rightTip.x + reach - left, SLING_FOOT.y + reach - top];
}

/** The box each drawing fills, in the hero's units: left, top, width, height. */
const BOUNDS: Record<WeaponKind, readonly [number, number, number, number]> = {
  crossbow: [0, -2.45, 1.14, 1.5],
  scattergun: [0.1, -2.68, 1.45, 1.78],
  lance: [0.32, -4.85, 0.7, 3.95],
  fireFlask: [0.3, -3.1, 1.1, 2.2],
  chainBolt: [0.25, -3.2, 0.95, 2.3],
  graveSickle: [
    // Its right edge is on the left, being mirrored.
    HELD_SICKLE.x - (SICKLE_BOUNDS[0] + SICKLE_BOUNDS[2]) * HELD_SICKLE.size,
    HELD_SICKLE.y + SICKLE_BOUNDS[1] * HELD_SICKLE.size,
    SICKLE_BOUNDS[2] * HELD_SICKLE.size,
    SICKLE_BOUNDS[3] * HELD_SICKLE.size,
  ],
  // As drawn for a card, turned a quarter: its height runs across.
  funeralBell: [
    HELD_BELL.x + BELL_BOUNDS[1] * HELD_BELL.size,
    HELD_BELL.y - (BELL_BOUNDS[0] + BELL_BOUNDS[2]) * HELD_BELL.size,
    BELL_BOUNDS[3] * HELD_BELL.size,
    BELL_BOUNDS[2] * HELD_BELL.size,
  ],
  // Its tips' knobs reach farthest to the sides and up, its foot's down.
  boneSling: slingBounds(),
};

/**
 * Draws a weapon on its side, pointing right, as large as fits in a box centred
 * on (x, y). Called by gates.ts for a weapon gate.
 */
export function drawWeaponIcon(
  context: CanvasRenderingContext2D,
  weapon: WeaponKind,
  box: { x: number; y: number; width: number; height: number },
): void {
  const [left, top, width, height] = BOUNDS[weapon];
  // On its side, the drawing's height runs across the box.
  const size = Math.min(box.width / height, box.height / width);

  context.save();
  context.translate(box.x, box.y);
  context.rotate(Math.PI / 2);
  context.scale(size, size);
  context.translate(-(left + width / 2), -(top + height / 2));
  DRAWINGS[weapon](context, 0, true);
  context.restore();
}
