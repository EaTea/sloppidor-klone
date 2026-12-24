/**
 * Shots in flight, each weapon's with a shape of its own: a bolt is a pale
 * streak, pellets are dots, a lance is a long shaft with a head, a flask tumbles
 * through an arc and a chain bolt is jagged. All have a dark edge, so they show
 * on any floor. Heights here are decoration: the rules have no height.
 */
import type { Shot, WeaponKind } from '../rules/weapons';
import { FAR_DISTANCE, SHOT_START_DISTANCE } from '../rules/world';
import { BONE, FIRE, INK, TEAL } from './colours';
import { project, type ScreenPoint, type View } from './projection';
import { fillOval, fillPolygon } from './shapes';

/** Height above the floor that shots fly at, and the length of a streak. */
const SHOT_HEIGHT = 0.22;
const STREAK_LENGTH = 1.1;
const LANCE_LENGTH = 3.6;
const BOLT_LENGTH = 2.2;
/** How high a flask's arc rises above the flying height, for each unit lobbed. */
const ARC_PER_DISTANCE = 0.045;
const HIGHEST_ARC = 0.8;
/** How far a jagged bolt steps to either side. */
const JAG_WIDTH = 0.05;
const EDGE = '#1c050988';

/** What drawing one shot needs. */
interface Brush {
  context: CanvasRenderingContext2D;
  view: View;
  /** True for people who ask for less motion: nothing tumbles. */
  calm: boolean;
}

/** A point of a shot's own line, `ahead` of it, kept inside the corridor. */
function along(brush: Brush, shot: Readonly<Shot>, ahead: number, across = 0): ScreenPoint {
  const distance = Math.min(FAR_DISTANCE, shot.distance + ahead);
  // Pellets drift as they fly, so their streaks lean the same way.
  const x = shot.x + (shot.drift ?? 0) * ahead + across;

  return project(brush.view, x, distance, SHOT_HEIGHT);
}

/**
 * Strokes a line through `points` twice: a wider dark edge, then the colour.
 * `width` is a fraction of the corridor's half width.
 */
function stroke(brush: Brush, points: readonly ScreenPoint[], colour: string, width: number): void {
  const { context, view } = brush;
  const scale = points[0]!.scale;

  context.lineCap = 'round';
  context.lineJoin = 'round';
  for (const pass of [
    { colour: EDGE, width: width * 1.9 },
    { colour, width },
  ]) {
    context.strokeStyle = pass.colour;
    context.lineWidth = Math.max(1, view.halfWidth * pass.width * scale);
    context.beginPath();
    for (const point of points) {
      context.lineTo(point.x, point.y);
    }
    context.stroke();
  }
}

/** A crossbow bolt: a short pale streak. */
function drawBolt(brush: Brush, shot: Readonly<Shot>): void {
  stroke(brush, [along(brush, shot, 0), along(brush, shot, STREAK_LENGTH)], BONE, 0.026);
}

/** A pellet: a round dot with a dark ring. */
function drawPellet(brush: Brush, shot: Readonly<Shot>): void {
  const centre = along(brush, shot, 0);
  const radius = Math.max(2, brush.view.halfWidth * 0.024 * centre.scale);

  fillOval(brush.context, INK, centre, radius * 1.5, radius * 1.5);
  fillOval(brush.context, BONE, centre, radius, radius);
}

/** A lance: a long thick shaft with a broad teal head. */
function drawLance(brush: Brush, shot: Readonly<Shot>): void {
  const neck = along(brush, shot, LANCE_LENGTH * 0.75);
  const headHalfWidth = 0.075;

  stroke(brush, [along(brush, shot, 0), neck], BONE, 0.045);
  fillPolygon(brush.context, TEAL, [
    along(brush, shot, LANCE_LENGTH * 0.68, -headHalfWidth),
    along(brush, shot, LANCE_LENGTH),
    along(brush, shot, LANCE_LENGTH * 0.68, headHalfWidth),
    neck,
  ]);
}

/** A flask: a round bottle of fire, turning over as it arcs towards where it lands. */
function drawFlask(brush: Brush, shot: Readonly<Shot>): void {
  const { context, view, calm } = brush;
  const flight = (shot.endDistance ?? FAR_DISTANCE) - SHOT_START_DISTANCE;
  const progress = Math.max(0, Math.min(1, (shot.distance - SHOT_START_DISTANCE) / flight));
  const rise = Math.min(HIGHEST_ARC, flight * ARC_PER_DISTANCE);
  const height = SHOT_HEIGHT * (1 - progress) + Math.sin(progress * Math.PI) * rise;
  const centre = project(view, shot.x, shot.distance, height);
  const size = Math.max(4, view.halfWidth * 0.07 * centre.scale);

  // Its shadow on the floor shows where it is over.
  fillOval(context, '#1c050966', project(view, shot.x, shot.distance), size * 0.9, size * 0.35);

  context.save();
  context.translate(centre.x, centre.y);
  context.rotate(calm ? 0 : shot.distance * 0.9);
  context.fillStyle = INK;
  context.fillRect(-size * 0.45, -size * 1.75, size * 0.9, size);
  fillOval(context, INK, { x: 0, y: 0 }, size * 1.2, size * 1.2);
  fillOval(context, FIRE, { x: 0, y: 0 }, size * 0.85, size * 0.85);
  context.fillStyle = BONE;
  context.fillRect(-size * 0.25, -size * 1.65, size * 0.5, size * 0.8);
  context.restore();
}

/** A chain bolt: a zigzag, the same shape all the way, so that it does not flicker. */
function drawChain(brush: Brush, shot: Readonly<Shot>): void {
  const points = [0, 1, 2, 3, 4].map((step) =>
    along(brush, shot, (step * BOLT_LENGTH) / 4, step % 2 === 0 ? 0 : JAG_WIDTH * (step - 2)),
  );

  stroke(brush, points, TEAL, 0.032);
}

const DRAWINGS: Record<WeaponKind, (brush: Brush, shot: Readonly<Shot>) => void> = {
  crossbow: drawBolt,
  scattergun: drawPellet,
  lance: drawLance,
  fireFlask: drawFlask,
  chainBolt: drawChain,
};

/** Draws every shot. Called by renderer.ts. */
export function drawShots(
  context: CanvasRenderingContext2D,
  view: View,
  shots: readonly Shot[],
  calm: boolean,
): void {
  const brush = { context, view, calm };

  for (const shot of shots) {
    DRAWINGS[shot.weapon](brush, shot);
  }
}
