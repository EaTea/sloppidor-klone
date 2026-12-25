/**
 * The stones of the corridor: the floor's slabs and the arched ribs. Called by
 * corridor.ts, which lays the flat surfaces first and then these on them, far
 * to near.
 */
import { GLOW, mixColours } from './colours';
import { EYE_DISTANCE, project, type View } from './projection';
import type { SlicePlan } from './scenery';
import { fillPolygon } from './shapes';

/** The nearest distance that is still safely in front of the eye. */
export const NEAREST_DISTANCE = -EYE_DISTANCE * 0.8;
/** The walls sit a little outside x = 1, so nothing touches them. */
export const WALL_X = 1.12;
/** The floor's joints stop short of the walls. */
const FLOOR_EDGE_X = 1.04;
/** How far the ribs' pillars stand out from the walls. */
const PILLAR_X = 1.03;
/** Slabs farther than this have no lengthwise joints. */
const FLOOR_JOINT_DISTANCE = 12;

/** One slice of corridor about to be drawn. */
export interface Slice {
  number: number;
  plan: SlicePlan;
  nearDistance: number;
  farDistance: number;
  /** 0 up close to 1 at the far end: how much the glow takes over. */
  haze: number;
  /** Which of the two alternating shades this slice uses. */
  shade: 0 | 1;
}

/** Fills the upright or level rectangle between two corners on screen. */
function fillBox(
  context: CanvasRenderingContext2D,
  colour: string,
  from: { x: number; y: number },
  to: { x: number; y: number },
): void {
  context.fillStyle = colour;
  // On whole pixels, which fills much quicker than soft edges do.
  context.fillRect(
    Math.round(Math.min(from.x, to.x)),
    Math.round(Math.min(from.y, to.y)),
    Math.round(Math.abs(to.x - from.x)),
    Math.max(1, Math.round(Math.abs(to.y - from.y))),
  );
}

/** Draws the floor's slab joints in one slice. */
export function drawFloorStones(context: CanvasRenderingContext2D, view: View, slice: Slice): void {
  const { farDistance, haze, plan } = slice;
  const nearDistance = Math.max(NEAREST_DISTANCE, slice.nearDistance);
  const joint = mixColours([104, 10, 24], GLOW, haze);

  // Across the floor at the slice's near edge.
  fillBox(
    context,
    joint,
    project(view, -FLOOR_EDGE_X, nearDistance),
    project(view, FLOOR_EDGE_X, nearDistance + 0.12),
  );
  // And along it, in places that change from slab to slab.
  for (const x of slice.nearDistance < FLOOR_JOINT_DISTANCE ? plan.floorJoints : []) {
    fillPolygon(context, joint, [
      project(view, x - 0.007, nearDistance),
      project(view, x + 0.007, nearDistance),
      project(view, x + 0.007, farDistance),
      project(view, x - 0.007, farDistance),
    ]);
  }
}

/**
 * Draws the rib at a slice's near edge: a pillar up each wall, joined by a
 * pointed arch under the ceiling.
 */
export function drawRib(context: CanvasRenderingContext2D, view: View, slice: Slice): void {
  const { nearDistance, haze } = slice;
  const depth = 0.7;
  const ceiling = view.ceilingHeight;
  const spring = ceiling * 0.66;
  const face = mixColours([112, 26, 40], GLOW, haze);
  const flank = mixColours([50, 6, 18], GLOW, haze);

  for (const side of [-1, 1]) {
    const inner = side * PILLAR_X;
    const outer = side * WALL_X;
    fillPolygon(context, flank, [
      project(view, inner, nearDistance),
      project(view, inner, nearDistance, spring),
      project(view, inner, nearDistance + depth, spring),
      project(view, inner, nearDistance + depth),
    ]);
    fillBox(context, face, project(view, inner, nearDistance), project(view, outer, nearDistance, spring));
  }

  const rise = ceiling - spring;
  /** A point of the arch: `x` across, `part` of the way from spring to ceiling. */
  const at = (x: number, part: number) => project(view, x, nearDistance, spring + rise * part);
  // Two straight blocks of stone meeting in a point.
  for (const side of [-1, 1]) {
    fillPolygon(context, face, [
      at(side * WALL_X, 0),
      at(0, 0.8),
      at(0, 0.98),
      at(side * WALL_X, 0.18),
    ]);
  }
}
