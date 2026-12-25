/**
 * The looks of the demons that ask something of the player. Each has a shape and
 * a colour of its own, and keeps the shape while it shows a hit:
 *
 *   shield bearer: |‾‾|   splitter: oOo      splitling: o
 *   helm over a    |  |   three joined       one lump,
 *   tower shield    \/    lumps, green       one face
 *
 *   spitter: >(O)<        summoner:  (|)  staff, halo,
 *   frills, a mouth that             /_\  long robe
 *   swells and glows
 */
import { shieldLeft, SHIELD_SHARE } from '../rules/demons/shieldBearer';
import { BONE, INK, SLIME, VENOM } from './colours';
import type { DemonLook, DemonPose } from './demonPose';
import { fillOval, fillPolygon } from './shapes';

/** Iron of the shield bearer, and the pale stone of its shield. */
const IRON = '#4f6070';
const SHIELD_STONE = '#d5cfb8';
const SHIELD_RIM = '#3b362a';
/** The splitter's dark edge and the light that shows between its parts. */
const SLIME_EDGE = '#2f3a00';
const SEAM = '#fbffc4';
const SPITTER_HIDE = '#b01660';
const ROBE = '#12664c';
const HALO = '#ffe27a';

/** Two legs, swinging with the walk. */
function drawLegs(context: CanvasRenderingContext2D, colour: string, step: number): void {
  context.fillStyle = colour;
  context.fillRect(-0.55, -0.5 + step * 0.1, 0.35, 0.5);
  context.fillRect(0.2, -0.5 - step * 0.1, 0.35, 0.5);
}

/** A tower shield held in front, cracked once less than half of it is left. */
function drawShield(context: CanvasRenderingContext2D, pose: Readonly<DemonPose>): void {
  const left = shieldLeft(pose.demon);
  if (left <= 0) {
    return;
  }

  context.beginPath();
  context.moveTo(-1.15, -1.95);
  context.quadraticCurveTo(0, -2.2, 1.15, -1.95);
  context.lineTo(1.15, -0.6);
  context.lineTo(0, 0.05);
  context.lineTo(-1.15, -0.6);
  context.closePath();
  context.fillStyle = pose.tint(SHIELD_STONE);
  context.fill();
  context.strokeStyle = SHIELD_RIM;
  context.lineWidth = 0.18;
  context.stroke();

  // A raised band down the middle and across, with a boss where they meet.
  context.fillStyle = '#8d8670';
  context.fillRect(-0.11, -1.95, 0.22, 1.8);
  context.fillRect(-1.05, -1.38, 2.1, 0.2);
  fillOval(context, SHIELD_RIM, { x: 0, y: -1.28 }, 0.3, 0.3);

  if (left < (pose.demon.fullHealth * SHIELD_SHARE) / 2) {
    context.strokeStyle = INK;
    context.lineWidth = 0.13;
    context.beginPath();
    context.moveTo(-0.55, -2.05);
    context.lineTo(-0.2, -1.55);
    context.lineTo(-0.7, -1.05);
    context.lineTo(-0.15, -0.65);
    context.lineTo(-0.35, -0.25);
    context.moveTo(-0.2, -1.55);
    context.lineTo(0.55, -1.2);
    context.lineTo(0.4, -0.75);
    context.lineTo(1.1, -0.7);
    context.stroke();
  }
}

/** The shield bearer: a crested flat helm above, a tower shield before it. */
function drawShieldBearer(context: CanvasRenderingContext2D, pose: Readonly<DemonPose>): void {
  const iron = pose.tint(IRON);

  drawLegs(context, iron, pose.step);
  fillPolygon(context, iron, [
    { x: -1, y: -0.3 },
    { x: -0.95, y: -2 },
    { x: 0.95, y: -2 },
    { x: 1, y: -0.3 },
  ]);
  // Arms and broad shoulder plates, mostly hidden while the shield is whole.
  for (const side of [-1, 1]) {
    fillPolygon(context, iron, [
      { x: side * 0.8, y: -2.15 },
      { x: side * 1.45, y: -1.9 },
      { x: side * 1.2, y: -1.5 },
      { x: side * 1.5, y: -0.75 },
      { x: side * 1.05, y: -0.7 },
      { x: side * 0.8, y: -1.4 },
    ]);
  }
  // The helm and its crest, which stand above the shield.
  fillPolygon(context, iron, [
    { x: -0.7, y: -1.8 },
    { x: -0.7, y: -2.85 },
    { x: -0.12, y: -2.85 },
    { x: -0.12, y: -3.3 },
    { x: 0.12, y: -3.3 },
    { x: 0.12, y: -2.85 },
    { x: 0.7, y: -2.85 },
    { x: 0.7, y: -1.8 },
  ]);
  // A slit of a visor.
  context.fillStyle = pose.isFlashing ? INK : '#ff5a3c';
  context.fillRect(-0.55, -2.52, 1.1, 0.2);

  drawShield(context, pose);
}

/**
 * A lumpy round body: `lumps` bulges about a centre, with a dark edge so that
 * lumps that touch still read as separate.
 */
function drawLump(
  context: CanvasRenderingContext2D,
  colour: string,
  centreX: number,
  centreY: number,
  radius: number,
  lumps: number,
): void {
  /** A point `reach` radii out, at `turns` of the way round. */
  const at = (turns: number, reach: number): [number, number] => [
    centreX + Math.cos(turns * Math.PI * 2) * radius * reach,
    centreY + Math.sin(turns * Math.PI * 2) * radius * reach,
  ];

  context.beginPath();
  context.moveTo(...at(0, 0.92));
  for (let lump = 0; lump < lumps; lump += 1) {
    context.quadraticCurveTo(...at((lump + 0.5) / lumps, 1.28), ...at((lump + 1) / lumps, 0.92));
  }
  context.closePath();
  context.strokeStyle = SLIME_EDGE;
  context.lineWidth = 0.22;
  context.stroke();
  context.fillStyle = colour;
  context.fill();
}

/** Two dark eyes and a gaping mouth, `size` across a half, centred on a spot. */
function drawLumpFace(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
): void {
  for (const side of [-1, 1]) {
    fillOval(context, INK, { x: x + side * size * 0.42, y: y - size * 0.22 }, size * 0.22, size * 0.27);
  }
  fillPolygon(context, INK, [
    { x: x - size * 0.6, y: y + size * 0.22 },
    { x, y: y + size * 0.36 },
    { x: x + size * 0.6, y: y + size * 0.22 },
    { x, y: y + size * 0.75 },
  ]);
}

/** The splitter: three lumps with a face each, and light between them. */
function drawSplitter(context: CanvasRenderingContext2D, pose: Readonly<DemonPose>): void {
  const slime = pose.tint(SLIME);

  context.fillStyle = slime;
  for (const x of [-1.05, -0.15, 0.75]) {
    context.fillRect(x, -0.35, 0.3, 0.35);
  }
  // The outer two first, the taller middle one over them.
  for (const side of [-1, 1]) {
    drawLump(context, slime, side * 0.98, -0.85 + pose.step * side * 0.06, 0.66, 5);
  }
  drawLump(context, slime, 0, -1.45, 0.82, 7);

  // The seams where it will come apart: a dark crack with a bright core.
  for (const pass of [
    { colour: SLIME_EDGE, width: 0.34 },
    { colour: pose.isFlashing ? INK : SEAM, width: 0.17 },
  ]) {
    context.strokeStyle = pass.colour;
    context.lineWidth = pass.width;
    context.lineCap = 'round';
    for (const side of [-1, 1]) {
      context.beginPath();
      context.moveTo(side * 0.6, -2.05);
      context.lineTo(side * 0.82, -1.6);
      context.lineTo(side * 0.55, -1.15);
      context.lineTo(side * 0.7, -0.75);
      context.lineTo(side * 0.4, -0.35);
      context.stroke();
    }
  }

  drawLumpFace(context, -1.12, -0.82, 0.42);
  drawLumpFace(context, 0, -1.5, 0.55);
  drawLumpFace(context, 1.12, -0.82, 0.42);
}

/** The splitling: one of those lumps on its own, on two stubby feet. */
function drawSplitling(context: CanvasRenderingContext2D, pose: Readonly<DemonPose>): void {
  const slime = pose.tint(SLIME);

  drawLegs(context, slime, pose.step * 2);
  drawLump(context, slime, 0, -1.2, 1.05, 4);
  drawLumpFace(context, 0, -1.2, 0.85);
}

/** The spitter: a pot belly, frills like a lizard's and a great round mouth. */
function drawSpitter(context: CanvasRenderingContext2D, pose: Readonly<DemonPose>): void {
  const hide = pose.tint(SPITTER_HIDE);

  drawLegs(context, hide, pose.step);
  // Frills, three points to a side.
  for (const side of [-1, 1]) {
    fillPolygon(context, hide, [
      { x: side * 0.4, y: -2.4 },
      { x: side * 1.7, y: -3 },
      { x: side * 1.1, y: -2.2 },
      { x: side * 1.9, y: -1.95 },
      { x: side * 1.1, y: -1.6 },
      { x: side * 1.65, y: -1.05 },
      { x: side * 0.6, y: -1.2 },
    ]);
  }
  context.beginPath();
  context.moveTo(-0.55, -2.55);
  context.quadraticCurveTo(0, -2.95, 0.55, -2.55);
  context.quadraticCurveTo(1.5, -0.3, 0, -0.3);
  context.quadraticCurveTo(-1.5, -0.3, -0.55, -2.55);
  context.fillStyle = hide;
  context.fill();

  for (const side of [-1, 1]) {
    fillOval(context, pose.isFlashing ? INK : BONE, { x: side * 0.32, y: -2.35 }, 0.17, 0.2);
  }

  // The mouth swells and glows as it gets ready to spit.
  const mouth = { x: 0, y: -1.35 };
  const radius = 0.34 + pose.windUp * 0.56;
  if (pose.windUp > 0) {
    fillOval(context, `${VENOM}55`, mouth, radius * 1.7, radius * 1.7);
  }
  fillOval(context, INK, mouth, radius * 1.18, radius * 1.18);
  fillOval(context, pose.windUp > 0 ? VENOM : '#4a0628', mouth, radius * 0.9, radius * 0.9);
  if (pose.windUp > 0) {
    fillOval(context, '#ffe3f4', mouth, radius * 0.4, radius * 0.4);
  }
}

/** The summoner: tall, robed to the floor, a staff raised and a halo behind. */
function drawSummoner(context: CanvasRenderingContext2D, pose: Readonly<DemonPose>): void {
  const robe = pose.tint(ROBE);
  const halo = pose.tint(HALO);
  const lift = pose.windUp * 0.6;
  const head = { x: 0, y: -3.05 };

  // The halo, which widens and fills with light during a call.
  const haloRadius = 1.05 + pose.windUp * 0.45;
  fillOval(context, pose.windUp > 0 ? `${HALO}77` : `${HALO}33`, head, haloRadius, haloRadius);
  context.strokeStyle = halo;
  context.lineWidth = 0.16 + pose.windUp * 0.12;
  context.beginPath();
  context.ellipse(head.x, head.y, haloRadius, haloRadius, 0, 0, Math.PI * 2);
  context.stroke();

  // The staff in one hand, with an orb at its head.
  context.fillStyle = halo;
  context.fillRect(1.25, -3.5 - lift, 0.16, 3.4);
  fillOval(context, halo, { x: 1.33, y: -3.7 - lift }, 0.34, 0.34);

  // The robe, with a ragged hem.
  context.beginPath();
  context.moveTo(-1.15, 0);
  context.quadraticCurveTo(-0.6, -1.3, -0.55, -2.6);
  context.quadraticCurveTo(-0.6, -3.65, 0, -3.75);
  context.quadraticCurveTo(0.6, -3.65, 0.55, -2.6);
  context.quadraticCurveTo(0.6, -1.3, 1.15, 0);
  context.lineTo(0.6, -0.3);
  context.lineTo(0, 0);
  context.lineTo(-0.6, -0.3);
  context.closePath();
  context.fillStyle = robe;
  context.fill();

  // Arms: one to the staff, the other raised higher as it calls.
  fillPolygon(context, robe, [
    { x: 0.45, y: -2.4 },
    { x: 1.4, y: -2.2 - lift },
    { x: 0.5, y: -1.7 },
  ]);
  fillPolygon(context, robe, [
    { x: -0.45, y: -2.4 },
    { x: -1.6, y: -2.3 - lift * 1.8 },
    { x: -0.5, y: -1.7 },
  ]);

  // A dark face under the hood, with two eyes.
  fillOval(context, INK, { x: 0, y: -2.95 }, 0.38, 0.46);
  for (const side of [-1, 1]) {
    fillOval(context, pose.isFlashing ? BONE : HALO, { x: side * 0.16, y: -3 }, 0.09, 0.12);
  }
  // A pale stripe down the front.
  context.fillStyle = halo;
  context.fillRect(-0.09, -2.4, 0.18, 1.9);
}

export const SPECIAL_LOOKS: Record<
  'shieldBearer' | 'splitter' | 'splitling' | 'spitter' | 'summoner',
  DemonLook
> = {
  shieldBearer: { draw: drawShieldBearer, healthBarHeight: 3.6 },
  splitter: { draw: drawSplitter, healthBarHeight: 2.7 },
  splitling: { draw: drawSplitling },
  spitter: { draw: drawSpitter },
  summoner: { draw: drawSummoner, healthBarHeight: 4.5 },
};
