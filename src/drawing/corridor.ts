/**
 * The corridor: a slabbed red floor, dark walls with niches of bones
 * and torches, arched ribs, and a molten glow at the far end. It is cut into
 * slices along its length which slide towards the viewer, giving the sense of
 * running. What each slice holds comes from scenery.ts, and the slabs and ribs
 * are drawn by stonework.ts.
 *
 *     slices, far to near --> far glow --> embers
 *
 * The walls and ceiling darken towards the viewer, which frames the far end as
 * a vignette would, at no cost in drawing.
 */
import { clamp } from '../rules/world';
import { drawEmbers, drawFarLight } from './atmosphere';
import { GLOW, mixColours, type Colour } from './colours';
import { project, type View } from './projection';
import { flameHeight, planSlice, SLICE_LENGTH, slicesAt } from './scenery';
import { fillPolygon } from './shapes';
import {
  drawFloorStones,
  drawRib,
  NEAREST_DISTANCE,
  WALL_X,
  type Slice,
} from './stonework';
import { drawNiche, drawTorch } from './wallDecor';

/** World units of corridor scrolled past per second of game time. */
export const SCROLL_SPEED = 5;

/**
 * Slices starting farther than these show too little of the detail to be worth
 * what it costs to draw: floor stones and ribs, then niches and torches.
 */
const DETAIL_DISTANCE = 16;
const DECOR_DISTANCE = 14;

/** The two shades each surface alternates between, slice by slice. */
const FLOOR_SHADES: readonly [Colour, Colour] = [[143, 20, 32], [160, 26, 34]];
const CEILING_SHADES: readonly [Colour, Colour] = [[55, 9, 22], [49, 7, 20]];
const WALL_SHADES: readonly [Colour, Colour] = [[84, 13, 28], [74, 11, 25]];

/** Draws the floor, ceiling and both walls of one slice, as flat shapes. */
function drawSurfaces(context: CanvasRenderingContext2D, view: View, slice: Slice): void {
  const { haze, shade } = slice;
  const nearDistance = Math.max(NEAREST_DISTANCE, slice.nearDistance);
  // Slightly over-long, to hide hairline seams between neighbouring slices.
  const farDistance = slice.farDistance + 0.1;
  const ceiling = view.ceilingHeight;

  /** This slice's shade of a surface, faded into the glow by its distance. */
  const colourOf = (shades: readonly [Colour, Colour]): string =>
    mixColours(shades[shade], GLOW, haze);
  // Near walls and ceiling fall into shadow. The floor does not, since the
  // demons on it have to stand out.
  const shadow = clamp(1 - nearDistance / 16, 0, 1) * 0.5;
  const shaded = (shades: readonly [Colour, Colour]): string =>
    mixColours(
      shades[shade].map((channel) => channel * (1 - shadow)) as unknown as Colour,
      GLOW,
      haze,
    );

  fillPolygon(context, colourOf(FLOOR_SHADES), [
    project(view, -WALL_X, nearDistance),
    project(view, WALL_X, nearDistance),
    project(view, WALL_X, farDistance),
    project(view, -WALL_X, farDistance),
  ]);
  fillPolygon(context, shaded(CEILING_SHADES), [
    project(view, -WALL_X, nearDistance, ceiling),
    project(view, WALL_X, nearDistance, ceiling),
    project(view, WALL_X, farDistance, ceiling),
    project(view, -WALL_X, farDistance, ceiling),
  ]);
  for (const wallX of [-WALL_X, WALL_X]) {
    fillPolygon(context, shaded(WALL_SHADES), [
      project(view, wallX, nearDistance),
      project(view, wallX, nearDistance, ceiling),
      project(view, wallX, farDistance, ceiling),
      project(view, wallX, farDistance),
    ]);
  }
}

/** Draws the niches or torches in the middle of a slice's walls. */
function drawDecor(
  context: CanvasRenderingContext2D,
  view: View,
  slice: Slice,
  seconds: number,
  calm: boolean,
): void {
  const { number, plan, haze, nearDistance } = slice;
  const distance = nearDistance + SLICE_LENGTH / 2 + 0.2;

  // On a narrow screen the nearest stretch of wall is off to the sides.
  if (project(view, -WALL_X, distance + 1).x < 0) {
    return;
  }

  for (const [index, wallX] of [-WALL_X, WALL_X].entries()) {
    const place = { wallX, distance, haze };
    if (plan.hasTorches) {
      // Each of the pair flickers to its own time.
      drawTorch(context, view, place, flameHeight(number * 2 + index, seconds, calm));
    } else if (plan.hasNiches) {
      drawNiche(context, view, place, plan.niches[index]!);
    }
  }
}

/**
 * Paints the whole corridor over the canvas, scrolled by `scrollDistance` world
 * units. `calm`, for people who ask for less motion, stops the flames flickering
 * and leaves out the embers. Called first each frame by renderer.ts, so it also
 * clears the last one.
 */
export function drawCorridor(
  context: CanvasRenderingContext2D,
  view: View,
  scrollDistance: number,
  calm: boolean,
): void {
  const seconds = scrollDistance / SCROLL_SPEED;
  const slices = slicesAt(scrollDistance);

  // Only the far end is filled: the slices cover all the rest, and painting the
  // whole screen twice would be wasted work.
  const farthest = slices[0]!.nearDistance + SLICE_LENGTH;
  const bottomLeft = project(view, -WALL_X, farthest);
  const topRight = project(view, WALL_X, farthest, view.ceilingHeight);
  context.fillStyle = mixColours(GLOW, GLOW, 0);
  context.fillRect(
    bottomLeft.x - 2,
    topRight.y - 2,
    topRight.x - bottomLeft.x + 4,
    bottomLeft.y - topRight.y + 4,
  );

  const inSight: Slice[] = slices
    .filter(({ nearDistance }) => nearDistance + SLICE_LENGTH > NEAREST_DISTANCE)
    .map(({ number, nearDistance }) => {
      const farDistance = nearDistance + SLICE_LENGTH;

      return {
        number,
        plan: planSlice(number),
        nearDistance,
        farDistance,
        haze: clamp((nearDistance + farDistance) / 2 / 46, 0, 1) ** 0.7,
        shade: number % 2 === 0 ? 1 : 0,
      };
    });

  // The flat surfaces first: they never overlap, so what stands on them can all
  // be drawn afterwards, far to near so that the nearer covers the farther.
  for (const slice of inSight) {
    drawSurfaces(context, view, slice);
  }
  for (const slice of inSight) {
    const { nearDistance } = slice;
    if (nearDistance >= DETAIL_DISTANCE) {
      continue;
    }
    drawFloorStones(context, view, slice);
    if (nearDistance < DECOR_DISTANCE && nearDistance > NEAREST_DISTANCE - SLICE_LENGTH / 2) {
      drawDecor(context, view, slice, seconds, calm);
    }
    if (slice.plan.hasRib && nearDistance > NEAREST_DISTANCE) {
      drawRib(context, view, slice);
    }
  }

  drawFarLight(context, view);
  drawEmbers(context, view, scrollDistance, seconds, calm);
}
