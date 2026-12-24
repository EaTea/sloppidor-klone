/**
 * The corridor: red floor, dark walls and ceiling, skulls in wall niches, and a
 * glow at the far end. It is cut into slices along its length which slide
 * towards the viewer and alternate in shade, giving the sense of running.
 */
import { clamp } from '../rules/world';
import { GLOW, mixColours, type Colour } from './colours';
import { EYE_DISTANCE, project, type View } from './projection';
import { fillOval, fillPolygon } from './shapes';

/** World units of corridor scrolled past per second of game time. */
export const SCROLL_SPEED = 5;

const SLICE_LENGTH = 4;
/** The walls sit a little outside x = 1, so nothing touches them. */
const WALL_X = 1.12;
/** The nearest distance that is still safely in front of the eye. */
const NEAREST_DISTANCE = -EYE_DISTANCE * 0.93;

/** The two shades each surface alternates between, slice by slice. */
const FLOOR_SHADES: readonly [Colour, Colour] = [[143, 20, 32], [160, 26, 34]];
const CEILING_SHADES: readonly [Colour, Colour] = [[58, 9, 22], [48, 7, 19]];
const WALL_SHADES: readonly [Colour, Colour] = [[84, 12, 27], [70, 10, 24]];

/** One slice of corridor about to be drawn. */
interface Slice {
  nearDistance: number;
  farDistance: number;
  /** 0 up close to 1 at the far end: how much the glow takes over. */
  haze: number;
  /** Which of the two alternating shades this slice uses. */
  shade: 0 | 1;
}

/** Draws the floor, ceiling and both walls of one slice. */
function drawSlice(context: CanvasRenderingContext2D, view: View, slice: Slice): void {
  const { nearDistance, haze, shade } = slice;
  // Slightly over-long, to hide hairline seams between neighbouring slices.
  const farDistance = slice.farDistance + 0.1;
  const ceiling = view.ceilingHeight;

  /** This slice's shade of a surface, faded into the glow by its distance. */
  const colourOf = (shades: readonly [Colour, Colour]): string =>
    mixColours(shades[shade], GLOW, haze);

  fillPolygon(context, colourOf(FLOOR_SHADES), [
    project(view, -WALL_X, nearDistance),
    project(view, WALL_X, nearDistance),
    project(view, WALL_X, farDistance),
    project(view, -WALL_X, farDistance),
  ]);
  fillPolygon(context, colourOf(CEILING_SHADES), [
    project(view, -WALL_X, nearDistance, ceiling),
    project(view, WALL_X, nearDistance, ceiling),
    project(view, WALL_X, farDistance, ceiling),
    project(view, -WALL_X, farDistance, ceiling),
  ]);
  for (const wallX of [-WALL_X, WALL_X]) {
    fillPolygon(context, colourOf(WALL_SHADES), [
      project(view, wallX, nearDistance),
      project(view, wallX, nearDistance, ceiling),
      project(view, wallX, farDistance, ceiling),
      project(view, wallX, farDistance),
    ]);
  }
}

/** Draws an arched niche holding a skull, in one wall of a slice. */
function drawNiche(
  context: CanvasRenderingContext2D,
  view: View,
  wallX: number,
  slice: Slice,
): void {
  const near = slice.nearDistance + 1;
  const far = slice.farDistance - 1;
  const middle = (near + far) / 2;
  const shadow = mixColours([28, 5, 9], GLOW, slice.haze);
  const bone = mixColours([214, 178, 150], GLOW, slice.haze);

  fillPolygon(context, shadow, [
    project(view, wallX, near, 0.45),
    project(view, wallX, near, 1.05),
    project(view, wallX, middle, 1.35),
    project(view, wallX, far, 1.05),
    project(view, wallX, far, 0.45),
  ]);

  const skull = project(view, wallX, middle, 0.62);
  const radius = 0.15 * view.halfWidth * skull.scale;

  // Cranium, then jaw, then two eye sockets.
  fillOval(context, bone, skull, radius * 0.6, radius);
  fillPolygon(context, bone, [
    { x: skull.x - radius * 0.35, y: skull.y },
    { x: skull.x + radius * 0.35, y: skull.y },
    { x: skull.x + radius * 0.3, y: skull.y + radius * 1.3 },
    { x: skull.x - radius * 0.3, y: skull.y + radius * 1.3 },
  ]);
  for (const side of [-1, 1]) {
    const socket = { x: skull.x + side * radius * 0.22, y: skull.y + radius * 0.15 };
    fillOval(context, shadow, socket, radius * 0.14, radius * 0.26);
  }
}

/**
 * Paints the whole corridor over the canvas, scrolled by `scrollDistance` world
 * units. Called first each frame by renderer.ts, so it also clears the last one.
 */
export function drawCorridor(
  context: CanvasRenderingContext2D,
  view: View,
  scrollDistance: number,
): void {
  context.fillStyle = mixColours(GLOW, GLOW, 0);
  context.fillRect(0, 0, view.width, view.height);

  // The shades alternate, so the pattern repeats every two slices.
  const offset = scrollDistance % (SLICE_LENGTH * 2);

  // Far to near, so that nearer slices cover farther ones.
  for (let index = 13; index >= -3; index -= 1) {
    const nearDistance = Math.max(NEAREST_DISTANCE, index * SLICE_LENGTH - offset);
    const farDistance = (index + 1) * SLICE_LENGTH - offset;
    if (farDistance <= -EYE_DISTANCE * 0.92) {
      continue; // wholly behind the eye
    }

    const isOdd = (index & 1) !== 0;
    const slice: Slice = {
      nearDistance,
      farDistance,
      haze: clamp((nearDistance + farDistance) / 2 / 46, 0, 1) ** 0.7,
      shade: isOdd ? 0 : 1,
    };
    drawSlice(context, view, slice);

    // Every other slice has niches, except ones too close to show properly.
    if (!isOdd && nearDistance >= -EYE_DISTANCE * 0.8) {
      drawNiche(context, view, -WALL_X, slice);
      drawNiche(context, view, WALL_X, slice);
    }
  }
}
