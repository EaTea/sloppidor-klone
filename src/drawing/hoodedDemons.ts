/**
 * The looks of the three plainest demons: a hooded figure with arms, a face and
 * something of its own standing out, which tells the kinds apart:
 *
 *      grunt: \_/   two short horns       runner:  |   one tall spike, thin
 *             (_)                                  (|)  violet
 *
 *      brute: <(___)>   spiked shoulders of bone, horns out sideways, blue
 */
import { BONE, INK, TEAL } from './colours';
import type { DemonLook, DemonPose } from './demonPose';
import { fillOval, fillPolygon } from './shapes';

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
  /** A second flat shade, down the left side of the body and on the left arm. */
  shadeColour: string;
  eyeColour: string;
  /** Draws what stands out from the body, behind it, in `colour`. */
  drawOutline: (context: CanvasRenderingContext2D, tall: number, colour: string) => void;
}

/** The hooded body, and the second shade on it, which follows its left edge. */
function drawHoodedBody(
  context: CanvasRenderingContext2D,
  { tall, wide }: Readonly<HoodedLook>,
  body: string,
  shade: string,
): void {
  context.fillStyle = body;
  context.beginPath();
  context.moveTo(-0.8 * wide, -0.3);
  context.quadraticCurveTo(-1.05 * wide, -tall, 0, -tall);
  context.quadraticCurveTo(1.05 * wide, -tall, 0.8 * wide, -0.3);
  context.fill();

  context.fillStyle = shade;
  context.beginPath();
  context.moveTo(-0.8 * wide, -0.3);
  context.quadraticCurveTo(-1.05 * wide, -tall, 0, -tall);
  context.quadraticCurveTo(-0.75 * wide, -tall * 0.82, -0.45 * wide, -0.3);
  context.fill();
}

/**
 * The face in the hood: a slanted eye each side under a heavy brow, and a mouth
 * of teeth that chomps as it walks. `blink` shuts the eyes to slits.
 */
function drawHoodedFace(
  context: CanvasRenderingContext2D,
  tall: number,
  eyes: string,
  { step, blink }: Readonly<DemonPose>,
): void {
  /** How far open an eye is. */
  const open = blink ? 0.15 : 1;
  /** A height in the eye, squeezed towards its middle while blinking. */
  const lid = (up: number): number => -tall + 0.68 + (up - 0.68) * open;
  for (const side of [-1, 1]) {
    fillPolygon(context, eyes, [
      { x: side * 0.1, y: lid(0.76) },
      { x: side * 0.62, y: lid(0.4) },
      { x: side * 0.54, y: lid(0.88) },
      { x: side * 0.3, y: lid(0.94) },
    ]);
    fillOval(context, INK, { x: side * 0.33, y: lid(0.74) }, 0.07, 0.11 * open);
  }

  // The mouth opens and shuts with the walk; the teeth stay.
  const gape = Math.abs(step) * 0.16;
  fillPolygon(context, INK, [
    { x: -0.5, y: -tall + 1.05 },
    { x: 0.5, y: -tall + 1.05 },
    { x: 0.28, y: -tall + 1.42 + gape },
    { x: -0.28, y: -tall + 1.42 + gape },
  ]);
  const upper = Array.from({ length: 7 }, (_unused, index) => ({
    x: -0.42 + index * 0.14,
    y: -tall + (index % 2 === 0 ? 1.06 : 1.3),
  }));
  fillPolygon(context, eyes, upper);
  const lower = Array.from({ length: 5 }, (_unused, index) => ({
    x: -0.28 + index * 0.14,
    y: -tall + gape + (index % 2 === 0 ? 1.43 : 1.27),
  }));
  fillPolygon(context, eyes, lower);
}

/** The hooded figure: what stands out, legs, body, arms and face. */
function hooded(look: Readonly<HoodedLook>): DemonLook['draw'] {
  return (context, pose) => {
    const { step, isFlashing, tint } = pose;
    const { tall, drawOutline } = look;
    const body = tint(look.bodyColour);
    const shade = tint(look.shadeColour);

    // What stands out, then the legs and the hooded body.
    drawOutline(context, tall, body);
    context.fillStyle = body;
    context.fillRect(-0.6, -0.5 + step * 0.14, 0.4, 0.5);
    context.fillRect(0.2, -0.5 - step * 0.14, 0.4, 0.5);
    drawHoodedBody(context, look, body, shade);

    // An arm each side, swinging in turn, with a claw.
    for (const side of [-1, 1]) {
      const swing = step * side * 0.22;
      fillPolygon(context, side < 0 ? shade : body, [
        { x: side * 0.75, y: -1.25 },
        { x: side * 1.35, y: -0.75 + swing },
        { x: side * 1.2, y: -0.45 + swing },
        { x: side * 1.1, y: -0.68 + swing },
        { x: side * 0.75, y: -0.7 },
      ]);
    }
    drawHoodedFace(context, tall, isFlashing ? INK : look.eyeColour, pose);
  };
}

export const HOODED_LOOKS: Record<'grunt' | 'runner' | 'brute', DemonLook> = {
  grunt: {
    draw: hooded({
      tall: 1.9,
      wide: 1,
      bodyColour: INK,
      shadeColour: '#270910',
      eyeColour: '#ffd34d',
      drawOutline: drawHorns,
    }),
  },
  runner: {
    draw: hooded({
      tall: 2.5,
      wide: 0.8,
      bodyColour: '#6230a8',
      shadeColour: '#8d52d6',
      eyeColour: '#ffffff',
      drawOutline: drawSpike,
    }),
  },
  brute: {
    draw: hooded({
      tall: 1.9,
      wide: 1.15,
      bodyColour: '#17384f',
      shadeColour: '#112b40',
      eyeColour: TEAL,
      drawOutline: drawShoulders,
    }),
    healthBarHeight: 3.1,
  },
};
