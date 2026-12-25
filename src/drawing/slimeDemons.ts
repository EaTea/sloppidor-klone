/**
 * The looks of the splitter and the splitlings it breaks into: yellow-green lumps
 * with a face each. specialDemons.ts puts them among its looks.
 *
 *   splitter: oOo, three joined lumps      splitling: o, one of them on feet
 */
import { INK, SLIME } from './colours';
import type { DemonLook, DemonPose } from './demonPose';
import { drawLegs, fillOval, fillPolygon } from './shapes';

/** The splitter's dark edge and the light that shows between its parts. */
const SLIME_EDGE = '#2f3a00';
const SEAM = '#fbffc4';
/** Where the light falls on slime. */
const SLIME_LIT = '#d6f53c';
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

/** A patch of light on the upper left of a lump. */
function drawShine(context: CanvasRenderingContext2D, x: number, y: number, radius: number): void {
  context.fillStyle = SLIME_LIT;
  context.beginPath();
  context.ellipse(x - radius * 0.4, y - radius * 0.45, radius * 0.38, radius * 0.24, -0.6, 0, 7);
  context.fill();
}

/** Two dark eyes and a gaping mouth, `size` across a half, centred on a spot. */
function drawLumpFace(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  blink: boolean,
): void {
  for (const side of [-1, 1]) {
    const eye = { x: x + side * size * 0.42, y: y - size * 0.22 };
    fillOval(context, INK, eye, size * 0.22, size * (blink ? 0.07 : 0.27));
    if (!blink) {
      // A glint, which makes each eye look somewhere.
      fillOval(context, SEAM, { x: eye.x - size * 0.06, y: eye.y - size * 0.08 }, size * 0.07, size * 0.08);
    }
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
    drawLump(context, slime, side * 0.98, -0.85 + pose.step * side * 0.1, 0.66, 5);
    if (!pose.isFlashing) {
      drawShine(context, side * 0.98, -0.85 + pose.step * side * 0.1, 0.66);
    }
  }
  drawLump(context, slime, 0, -1.45, 0.82, 7);
  if (!pose.isFlashing) {
    drawShine(context, 0, -1.45, 0.82);
  }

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

  drawLumpFace(context, -1.12, -0.82, 0.42, pose.blink);
  drawLumpFace(context, 0, -1.5, 0.55, pose.blink);
  drawLumpFace(context, 1.12, -0.82, 0.42, pose.blink);
}

/** The splitling: one of those lumps on its own, on two stubby feet. */
function drawSplitling(context: CanvasRenderingContext2D, pose: Readonly<DemonPose>): void {
  const slime = pose.tint(SLIME);

  drawLegs(context, slime, pose.step * 2);
  drawLump(context, slime, 0, -1.2, 1.05, 4);
  if (!pose.isFlashing) {
    drawShine(context, 0, -1.2, 1.05);
  }
  drawLumpFace(context, 0, -1.2, 0.85, pose.blink);
}

/** Read by specialDemons.ts, and through it by demons.ts. */
export const SLIME_LOOKS: Record<'splitter' | 'splitling', DemonLook> = {
  splitter: { draw: drawSplitter, healthBarHeight: 2.7 },
  splitling: { draw: drawSplitling },
};
