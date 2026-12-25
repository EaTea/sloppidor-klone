/**
 * What hangs on and sits in the corridor's walls: niches of bones, and torches
 * with a pool of warm light. Called by corridor.ts, slice by slice. All of it is
 * duller than anything in play, so that it never draws the eye from the game.
 */
import { GLOW, mixColours } from './colours';
import { project, type ScreenPoint, type View } from './projection';
import type { NicheContents } from './scenery';
import { createGlowSprite } from './sprites';
import { fillOval, fillPolygon } from './shapes';

/** Where on which wall something goes, and how far into the far glow it is. */
export interface WallPlace {
  wallX: number;
  /** The middle of the slice. */
  distance: number;
  haze: number;
}

/** The torches' light, made on first use: there is no canvas in unit tests. */
let torchLight: CanvasImageSource | undefined;

/**
 * Draws skulls facing the viewer, `radius` being half their height: all their
 * bone in one shape and all their holes in another, which is quick to fill.
 */
function drawSkulls(
  context: CanvasRenderingContext2D,
  bone: string,
  shadow: string,
  places: readonly { x: number; y: number }[],
  radius: number,
): void {
  /** Adds one oval to the shape being built, without joining it to the last. */
  const oval = (x: number, y: number, width: number, height: number): void => {
    context.moveTo(x + width, y);
    context.ellipse(x, y, width, height, 0, 0, Math.PI * 2);
  };

  context.fillStyle = bone;
  context.beginPath();
  for (const { x, y } of places) {
    oval(x, y, radius * 0.66, radius * 0.82);
    context.rect(x - radius * 0.34, y + radius * 0.4, radius * 0.68, radius * 0.72);
  }
  context.fill();

  context.fillStyle = shadow;
  context.beginPath();
  for (const { x, y } of places) {
    oval(x - radius * 0.27, y + radius * 0.12, radius * 0.18, radius * 0.24);
    oval(x + radius * 0.27, y + radius * 0.12, radius * 0.18, radius * 0.24);
    context.rect(x - radius * 0.07, y + radius * 0.46, radius * 0.14, radius * 0.18);
  }
  context.fill();
}

/** Draws one long bone, with a knob at each end, in the niche's plane. */
function drawBone(
  context: CanvasRenderingContext2D,
  colour: string,
  from: ScreenPoint,
  to: ScreenPoint,
  thickness: number,
): void {
  context.strokeStyle = colour;
  context.lineWidth = thickness;
  context.beginPath();
  context.moveTo(from.x, from.y);
  context.lineTo(to.x, to.y);
  context.stroke();
  for (const end of [from, to]) {
    fillOval(context, colour, end, thickness * 0.85, thickness * 0.85);
  }
}

/** Draws an arched niche in a wall, holding `contents`. */
export function drawNiche(
  context: CanvasRenderingContext2D,
  view: View,
  { wallX, distance, haze }: WallPlace,
  contents: NicheContents,
): void {
  const shadow = mixColours([26, 4, 9], GLOW, haze);
  const bone = mixColours([178, 140, 116], GLOW, haze);
  const stone = mixColours([124, 36, 46], GLOW, haze);
  /** A point of the niche: `along` in world units from its middle. */
  const at = (along: number, up: number): ScreenPoint =>
    project(view, wallX, distance + along, up);
  /** A pointed arch standing on `foot`, grown by `by` all round. */
  const arch = (foot: number, by: number): ScreenPoint[] => [
    at(-1 - by, foot),
    at(-1 - by, 0.98),
    at(-0.6, 1.2 + by * 0.6),
    at(0, 1.34 + by * 0.6),
    at(0.6, 1.2 + by * 0.6),
    at(1 + by, 0.98),
    at(1 + by, foot),
  ];

  // The dressed stone around it, which is its sill too, then the dark inside.
  fillPolygon(context, stone, arch(0.3, 0.18));
  fillPolygon(context, shadow, arch(0.4, 0));
  const unit = view.halfWidth * at(0, 0).scale;
  switch (contents) {
    case 'skull':
      drawSkulls(context, bone, shadow, [at(0, 0.68)], unit * 0.18);
      break;
    case 'skullPile':
      drawSkulls(context, bone, shadow, [at(-0.55, 0.53), at(0.55, 0.53), at(0, 0.82)], unit * 0.115);
      break;
    case 'longBones':
      // The ends of stacked bones, three rows of them, as one shape.
      context.fillStyle = bone;
      context.beginPath();
      for (let row = 0; row < 3; row += 1) {
        for (let column = 0; column < 4 - row; column += 1) {
          const end = at((column - (3 - row) / 2) * 0.46, 0.48 + row * 0.17);
          context.moveTo(end.x + unit * 0.045, end.y);
          context.ellipse(end.x, end.y, unit * 0.045, unit * 0.075, 0, 0, Math.PI * 2);
        }
      }
      context.fill();
      // The hollow in each.
      context.fillStyle = shadow;
      context.beginPath();
      for (let row = 0; row < 3; row += 1) {
        for (let column = 0; column < 4 - row; column += 1) {
          const end = at((column - (3 - row) / 2) * 0.46, 0.48 + row * 0.17);
          context.moveTo(end.x + unit * 0.016, end.y);
          context.ellipse(end.x, end.y, unit * 0.016, unit * 0.028, 0, 0, Math.PI * 2);
        }
      }
      context.fill();
      break;
    case 'crossedBones':
      drawBone(context, bone, at(-0.65, 0.52), at(0.65, 0.98), unit * 0.045);
      drawBone(context, bone, at(-0.65, 0.98), at(0.65, 0.52), unit * 0.045);
      drawSkulls(context, bone, shadow, [at(0, 0.74)], unit * 0.13);
      break;
  }
}

/**
 * Draws a torch on a wall: its light on the stones first, then the iron bracket
 * and the flame, `flame` times its usual height.
 */
export function drawTorch(
  context: CanvasRenderingContext2D,
  view: View,
  { wallX, distance, haze }: WallPlace,
  flame: number,
): void {
  const inward = wallX * 0.95;
  const bowl = project(view, inward, distance, 0.95);
  const unit = view.halfWidth * bowl.scale;

  torchLight ??= createGlowSprite([255, 140, 44], 64, 128);
  // Narrow, as a circle of light on a wall seen nearly edge on. Smoothing a soft
  // light stretched this much is not worth what it costs.
  context.imageSmoothingEnabled = false;
  context.globalAlpha = 0.45 * (1 - haze) * (0.6 + flame * 0.4);
  context.drawImage(torchLight, bowl.x - unit * 0.34, bowl.y - unit * 0.85, unit * 0.68, unit * 1.5);
  context.globalAlpha = 1;
  context.imageSmoothingEnabled = true;

  const iron = mixColours([28, 5, 9], GLOW, haze);
  fillPolygon(context, iron, [
    { x: bowl.x - unit * 0.09, y: bowl.y },
    { x: bowl.x + unit * 0.09, y: bowl.y },
    { x: bowl.x + unit * 0.035, y: bowl.y + unit * 0.12 },
    project(view, wallX, distance, 0.55),
    { x: bowl.x - unit * 0.035, y: bowl.y + unit * 0.12 },
  ]);

  /** A tongue of flame, `width` and `height` in units of the corridor there. */
  const tongue = (colour: string, width: number, height: number): void => {
    fillPolygon(context, colour, [
      { x: bowl.x - unit * width, y: bowl.y },
      { x: bowl.x - unit * width * 0.75, y: bowl.y - unit * height * 0.45 },
      { x: bowl.x + unit * width * 0.2, y: bowl.y - unit * height * flame },
      { x: bowl.x + unit * width * 0.85, y: bowl.y - unit * height * 0.4 },
      { x: bowl.x + unit * width, y: bowl.y },
    ]);
  };
  tongue(mixColours([255, 122, 30], GLOW, haze), 0.08, 0.3);
  tongue(mixColours([255, 214, 110], GLOW, haze), 0.042, 0.18);
}
