/**
 * The looks of the three bosses, far bigger than any other demon and each with
 * an outline and colours of its own:
 *
 *   Bonecaller: \Y/ /Y\    Bulwark: _n_n_n_       Ossuary King:  o O o
 *     branching antlers,     |      |  a wall         a crown of skulls
 *     a bone mask, a         |[####]|  with           over a great skull,
 *     rust-brown robe        |______|  battlements    a wide violet cloak
 *
 * A boss does not flash when hit: its main colours turn a little paler (through
 * `pose.tint`), which holds steady under fast fire and so does not flicker.
 */
import { bulwarkShieldLeft, BULWARK_SHIELD_SHARE } from '../rules/demons/bulwark';
import { BONE, INK, VENOM } from './colours';
import type { DemonLook, DemonPose } from './demonPose';
import { fillOval, fillPolygon } from './shapes';

/** The Bonecaller's robe, and the darker folds in it. */
export const CALLER_ROBE = '#a4511c';
const CALLER_FOLD = '#6c300d';
/** Each boss's second shade, on the side the light falls. */
const CALLER_LIT = '#b45d22';
const WALL_LIT = '#6e6a82';
const SHIELD_LIT = '#cbe3e6';
const KING_LIT = '#31105c';
const GOLD_LIT = '#ffdc6a';
/** The Bulwark's stone, its shield and the fire inside it. */
export const WALL_STONE = '#4d4a5c';
export const WALL_SHIELD = '#a9c4c9';
const SHIELD_DARK = '#5d7c83';
const CORE = '#ff8a1e';
/** The Ossuary King's cloak and gold. */
export const KING_CLOAK = '#3d1470';
export const KING_GOLD = '#f0b81f';
const KING_SIZE = 0.85;
/** Every boss is edged in this, to stand out from the corridor behind. */
const RIM = '#fff0d0';

/** A list of corners given as `[x, y]` pairs. */
function corners(pairs: readonly (readonly [number, number])[]): { x: number; y: number }[] {
  return pairs.map(([x, y]) => ({ x, y }));
}

/** Fills a shape and edges it, pale outside dark, so that it reads anywhere. */
function fillEdged(
  context: CanvasRenderingContext2D,
  colour: string,
  points: readonly (readonly [number, number])[],
): void {
  context.beginPath();
  context.moveTo(...(points[0] as [number, number]));
  for (const point of points.slice(1)) {
    context.lineTo(...(point as [number, number]));
  }
  context.closePath();
  context.lineJoin = 'round';
  context.strokeStyle = RIM;
  context.lineWidth = 0.2;
  context.stroke();
  context.strokeStyle = INK;
  context.lineWidth = 0.09;
  context.stroke();
  context.fillStyle = colour;
  context.fill();
}

/** A skull: a round top, a narrow jaw, two sockets and a nose. */
function drawSkull(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  eyeColour: string,
): void {
  fillOval(context, INK, { x, y }, size * 1.12, size * 1.08);
  fillOval(context, BONE, { x, y }, size, size * 0.95);
  context.fillStyle = BONE;
  context.fillRect(x - size * 0.55, y + size * 0.6, size * 1.1, size * 0.65);
  for (const side of [-1, 1]) {
    fillOval(context, INK, { x: x + side * size * 0.42, y: y + size * 0.05 }, size * 0.32, size * 0.34);
    fillOval(context, eyeColour, { x: x + side * size * 0.42, y: y + size * 0.1 }, size * 0.14, size * 0.14);
  }
  fillPolygon(context, INK, corners([
    [x, y + size * 0.3],
    [x + size * 0.14, y + size * 0.62],
    [x - size * 0.14, y + size * 0.62],
  ]));
  context.fillStyle = INK;
  for (const tooth of [-0.28, 0, 0.28]) {
    context.fillRect(x + (tooth - 0.04) * size, y + size * 0.85, size * 0.08, size * 0.4);
  }
}

/** The glow that gathers as a boss winds up an attack. */
function drawWindUp(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  windUp: number,
  size: number,
): void {
  if (windUp <= 0) {
    return;
  }
  const radius = size * (0.6 + windUp * 0.6);
  fillOval(context, `${VENOM}66`, { x, y }, radius * 1.6, radius * 1.6);
  fillOval(context, VENOM, { x, y }, radius * 0.8, radius * 0.8);
  fillOval(context, '#ffe3f4', { x, y }, radius * 0.35, radius * 0.35);
}

/** One branching antler, to the left (-1) or right (1). */
function drawAntler(context: CanvasRenderingContext2D, side: number): void {
  context.lineCap = 'round';
  context.lineJoin = 'round';
  for (const [colour, width] of [[INK, 0.34], [BONE, 0.2]] as const) {
    context.strokeStyle = colour;
    context.lineWidth = width;
    context.beginPath();
    context.moveTo(side * 0.35, -3.6);
    context.lineTo(side * 1.2, -4.2);
    context.lineTo(side * 1.4, -5);
    context.moveTo(side * 1.2, -4.2);
    context.lineTo(side * 2, -4.25);
    context.moveTo(side * 0.75, -3.9);
    context.lineTo(side * 0.7, -4.75);
    context.stroke();
  }
}

/** The Bonecaller: antlers, a skull mask, a long robe and a bone in each hand. */
function drawBonecaller(context: CanvasRenderingContext2D, pose: Readonly<DemonPose>): void {
  drawAntler(context, -1);
  drawAntler(context, 1);

  // Arms held out, swinging a little with the walk.
  for (const side of [-1, 1]) {
    fillEdged(context, pose.tint(CALLER_ROBE), [
      [side * 0.5, -2.8],
      [side * 1.75, -2.2 + pose.step * side * 0.15],
      [side * 1.6, -1.65 + pose.step * side * 0.15],
      [side * 0.6, -1.9],
    ]);
    // The bone it rattles: a shaft with a knob at each end.
    context.fillStyle = BONE;
    context.fillRect(side * 1.65 - 0.09, -2.85, 0.18, 1.4);
    for (const y of [-2.85, -1.45]) {
      fillOval(context, BONE, { x: side * 1.65, y }, 0.2, 0.17);
    }
  }

  fillEdged(context, pose.tint(CALLER_ROBE), [
    [-1.35, 0],
    [-0.75, -1.6],
    [-0.8, -3.1],
    [0, -3.5],
    [0.8, -3.1],
    [0.75, -1.6],
    [1.35, 0],
    [0.7, -0.35],
    [0.35, 0],
    [0, -0.35],
    [-0.35, 0],
    [-0.7, -0.35],
  ]);
  fillPolygon(context, pose.tint(CALLER_LIT), corners([
    [-1.25, -0.12],
    [-0.68, -1.6],
    [-0.72, -3.05],
    [-0.3, -3.3],
    [-0.35, -1.6],
    [-0.75, -0.35],
  ]));
  for (const side of [-1, 1]) {
    fillPolygon(context, CALLER_FOLD, corners([
      [side * 0.25, -2.2],
      [side * 0.75, -0.4],
      [side * 0.45, -0.3],
    ]));
  }
  // A necklace of bones.
  for (const x of [-0.45, -0.15, 0.15, 0.45]) {
    fillOval(context, BONE, { x, y: -2.2 + Math.abs(x) * -0.3 + 0.2 }, 0.11, 0.2);
  }

  // The skull nods as it walks.
  drawSkull(context, 0, -3.2 + Math.abs(pose.step) * 0.09, 0.66, '#ffb52e');
  drawWindUp(context, 0, -1.55, pose.windUp, 0.5);
}

/** Cracks across the Bulwark's shield, more of them the less is left. */
function drawCracks(context: CanvasRenderingContext2D, share: number): void {
  const cracks: readonly (readonly (readonly [number, number])[])[] = [
    [[-1.1, -2.55], [-0.55, -2], [-0.85, -1.45], [-0.3, -1.05]],
    [[1.2, -1.95], [0.6, -1.55], [0.85, -0.95], [0.2, -0.5]],
    [[-0.3, -1.05], [0.6, -1.55], [0.3, -2.6]],
  ];
  const shown = share > 0.66 ? 0 : share > 0.33 ? 1 : cracks.length;

  context.strokeStyle = INK;
  context.lineWidth = 0.1;
  for (const crack of cracks.slice(0, shown)) {
    context.beginPath();
    context.moveTo(...(crack[0] as [number, number]));
    for (const point of crack.slice(1)) {
      context.lineTo(...(point as [number, number]));
    }
    context.stroke();
  }
}

/**
 * The Bulwark: a block of stone with battlements and a small fiery-eyed head,
 * behind a wide shield. With the shield broken, the fire in its chest shows.
 */
function drawBulwark(context: CanvasRenderingContext2D, pose: Readonly<DemonPose>): void {
  // Stumps of legs.
  context.fillStyle = INK;
  context.fillRect(-1.2, -0.45 + pose.step * 0.05, 0.75, 0.45);
  context.fillRect(0.45, -0.45 - pose.step * 0.05, 0.75, 0.45);

  fillEdged(context, pose.tint(WALL_STONE), [
    [-1.45, -0.3],
    [-1.55, -3.6],
    [-1.05, -3.6],
    [-1.05, -3.15],
    [-0.62, -3.15],
    [-0.62, -3.85],
    [0.62, -3.85],
    [0.62, -3.15],
    [1.05, -3.15],
    [1.05, -3.6],
    [1.55, -3.6],
    [1.45, -0.3],
  ]);
  // The lit face of the stone, and the joints between its blocks.
  fillPolygon(context, pose.tint(WALL_LIT), corners([
    [-1.38, -0.4],
    [-1.46, -3.5],
    [-1.12, -3.5],
    [-1.12, -3.05],
    [-0.54, -3.05],
    [-0.54, -3.76],
    [-0.2, -3.76],
    [-0.55, -0.4],
  ]));
  context.fillStyle = INK;
  for (const [x, y, width] of [[-1.45, -3, 0.9], [0.55, -3, 0.9], [-1.45, -0.55, 2.9]] as const) {
    context.fillRect(x, y, width, 0.07);
  }
  // Eyes in a dark slot, high above the shield.
  context.fillStyle = INK;
  context.fillRect(-0.5, -3.55, 1, 0.45);
  for (const side of [-1, 1]) {
    fillOval(context, CORE, { x: side * 0.25, y: -3.33 }, 0.14, 0.12);
  }

  const share = bulwarkShieldLeft(pose.demon) / (pose.demon.fullHealth * BULWARK_SHIELD_SHARE);
  if (share <= 0) {
    // The furnace in its chest, open to fire while the shield is down.
    fillOval(context, INK, { x: 0, y: -1.7 }, 0.85, 0.95);
    fillOval(context, CORE, { x: 0, y: -1.7 }, 0.65, 0.75);
    fillOval(context, '#ffe27a', { x: 0, y: -1.55 }, 0.32, 0.38);
  } else {
    fillEdged(context, pose.tint(WALL_SHIELD), [
      [-1.35, -2.75],
      [1.35, -2.75],
      [1.35, -0.7],
      [0, -0.1],
      [-1.35, -0.7],
    ]);
    fillPolygon(context, pose.tint(SHIELD_LIT), corners([
      [-1.25, -2.65],
      [-0.13, -2.65],
      [-0.13, -0.3],
      [-1.25, -0.75],
    ]));
    context.fillStyle = SHIELD_DARK;
    context.fillRect(-0.13, -2.65, 0.26, 2.35);
    context.fillRect(-1.25, -1.85, 2.5, 0.24);
    for (const x of [-1.05, 1.05]) {
      for (const y of [-2.45, -0.95]) {
        fillOval(context, INK, { x, y }, 0.13, 0.13);
      }
    }
    drawCracks(context, share);
  }
  drawWindUp(context, 0, -3.85, pose.windUp, 0.55);
}

/**
 * The Ossuary King: a great skull crowned with three more, in a wide cloak. His
 * eyes turn once he is in the frenzy, from the share of health this run has for
 * it, as in the rules (../rules/demons/ossuaryKing.ts).
 */
function drawOssuaryKing(context: CanvasRenderingContext2D, pose: Readonly<DemonPose>): void {
  const isFrenzied = pose.demon.health < pose.demon.fullHealth * pose.traits.kingFrenzyFromShare;
  const eyes = isFrenzied ? VENOM : '#3fd0b4';
  const sway = pose.step * 0.1;

  // Drawn a little smaller than its corners say, so that on a phone on its side
  // its crown stays clear of the bars at the top.
  context.scale(KING_SIZE, KING_SIZE);
  fillEdged(context, pose.tint(KING_CLOAK), [
    [-2.2, 0],
    [-1.6, -1.8],
    [-1.9, -3.4],
    [-1.05, -3],
    [-0.75, -3.6],
    [0.75, -3.6],
    [1.05, -3],
    [1.9, -3.4],
    [1.6, -1.8],
    [2.2, 0],
    [1.35, -0.4 + sway],
    [0.7, 0],
    [0, -0.45 - sway],
    [-0.7, 0],
    [-1.35, -0.4 + sway],
  ]);
  // The cloak's second shade, down one side.
  fillPolygon(context, pose.tint(KING_LIT), corners([
    [-2.05, -0.12],
    [-1.48, -1.8],
    [-1.72, -3.15],
    [-1.0, -2.85],
    [-0.72, -3.45],
    [-0.95, -1.7],
    [-1.35, -0.55],
  ]));
  // A ribcage down the front.
  context.fillStyle = BONE;
  context.fillRect(-0.1, -3, 0.2, 2.2);
  for (const [y, width] of [[-2.55, 0.8], [-2.05, 0.7], [-1.55, 0.55], [-1.1, 0.4]] as const) {
    context.fillRect(-width, y, width * 2, 0.17);
  }

  drawSkull(context, 0, -4.05, 0.88, eyes);

  // The crown: a gold band with points, and a small skull on three of them.
  fillEdged(context, pose.tint(KING_GOLD), [
    [-1.15, -4.55],
    [-1.35, -5.55],
    [-0.65, -5.05],
    [0, -5.85],
    [0.65, -5.05],
    [1.35, -5.55],
    [1.15, -4.55],
  ]);
  fillPolygon(context, pose.tint(GOLD_LIT), corners([
    [-1.05, -4.65],
    [-1.2, -5.3],
    [-0.65, -4.88],
    [-0.1, -5.55],
    [-0.45, -4.65],
  ]));
  drawSkull(context, -1.35, -5.65, 0.3, eyes);
  drawSkull(context, 0, -6, 0.36, eyes);
  drawSkull(context, 1.35, -5.65, 0.3, eyes);

  // Bony hands, raised as it winds up.
  for (const side of [-1, 1]) {
    drawSkull(context, side * 1.85, -2.1 - pose.windUp * 0.9, 0.36, eyes);
    drawWindUp(context, side * 1.85, -2.75 - pose.windUp * 0.9, pose.windUp, 0.45);
  }
}

export const BOSS_LOOKS: Record<'bonecaller' | 'bulwark' | 'ossuaryKing', DemonLook> = {
  bonecaller: { draw: drawBonecaller },
  bulwark: { draw: drawBulwark },
  ossuaryKing: { draw: drawOssuaryKing },
};
