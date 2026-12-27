/**
 * The marks left by bursts, jumps and splitting demons (made and aged by
 * effects.ts). Each only fades, never blinks, and under reduced motion none
 * grows or flies either.
 */
import { splitPlaces } from '../rules/demons/splitter';
import { BURST_STRETCH } from '../rules/weapons';
import { BONE, FIRE, SLIME, TEAL } from './colours';
import {
  ARC_SECONDS,
  BLAST_SECONDS,
  FALL_SECONDS,
  SPLIT_SECONDS,
  type Arc,
  type Blast,
  type Fall,
  type Split,
} from './effects';
import { project, type View } from './projection';
import { fillOval, fillPolygon } from './shapes';

/** Points round a burst's edge. */
const EDGE_POINTS = 20;
/** Height above the floor of a jump's arc, about a demon's chest. */
const ARC_HEIGHT = 0.25;
/**
 * Kinks of an arc, at these fractions of the way along. Each moves it sideways
 * and up or down, so that it is jagged whichever way the jump goes.
 */
const KINKS = [
  [0, 0],
  [0.25, 0.08],
  [0.5, -0.07],
  [0.75, 0.06],
  [1, 0],
] as const;

/**
 * A shield's shards round its reach: how far out each lies, as a part of that
 * reach. Uneven, so that they look flung and not laid out.
 */
const SHARD_REACHES = [0.95, 0.6, 0.85, 0.7, 1, 0.55, 0.9, 0.65, 0.8, 1, 0.6, 0.75] as const;

/** A point on the floor, `part` of the way from a blast's middle to its edge. */
function placeInBlast(
  view: View,
  blast: Readonly<Blast>,
  angle: number,
  part: number,
): ReturnType<typeof project> {
  const reach = blast.radius * part;
  const distance = blast.distance + Math.sin(angle) * reach * BURST_STRETCH;

  return project(view, blast.x + Math.cos(angle) * reach, Math.max(0, distance));
}

/**
 * Pointed bits of stone flying out from a broken shield, under a blast's rim.
 * Bits rather than a filled patch, since the reach is most of the corridor wide
 * and would hide it.
 */
function drawShards(
  context: CanvasRenderingContext2D,
  view: View,
  blast: Readonly<Blast>,
  spread: number,
): void {
  for (const [index, reach] of SHARD_REACHES.entries()) {
    const angle = ((index + 0.5) / SHARD_REACHES.length) * Math.PI * 2;
    const part = reach * spread;

    // The tip points outwards, and the blunt end trails behind it.
    fillPolygon(context, BONE, [
      placeInBlast(view, blast, angle, part),
      placeInBlast(view, blast, angle + 0.12, part * 0.8),
      placeInBlast(view, blast, angle - 0.12, part * 0.74),
    ]);
  }
}

/**
 * Draws each burst as the patch of floor it reaches, under demons' feet: filled
 * with fire, or for a broken shield a faint patch with shards of stone in it.
 * Called by renderer.ts.
 */
export function drawBlasts(
  context: CanvasRenderingContext2D,
  view: View,
  blasts: readonly Blast[],
  calm: boolean,
): void {
  for (const blast of blasts) {
    const left = blast.secondsLeft / BLAST_SECONDS;
    // Spreads out in the first third of its life.
    const spread = calm ? 1 : Math.min(1, 0.5 + (1 - left) * 1.5);
    const corners = Array.from({ length: EDGE_POINTS }, (_unused, index) =>
      placeInBlast(view, blast, (index / EDGE_POINTS) * Math.PI * 2, spread),
    );

    context.globalAlpha = left * (blast.isShards ? 0.12 : 0.75);
    fillPolygon(context, blast.isShards ? BONE : FIRE, corners);
    if (blast.isShards) {
      context.globalAlpha = left * 0.8;
      drawShards(context, view, blast, spread);
    }
    context.globalAlpha = left * (blast.isShards ? 0.5 : 1);
    context.strokeStyle = BONE;
    context.lineWidth = Math.max(1.5, view.halfWidth * 0.012);
    context.beginPath();
    for (const corner of corners) {
      context.lineTo(corner.x, corner.y);
    }
    context.closePath();
    context.stroke();
  }
  context.globalAlpha = 1;
}

/** Draws each jump as a jagged line from one demon to the next. */
export function drawArcs(
  context: CanvasRenderingContext2D,
  view: View,
  arcs: readonly Arc[],
): void {
  for (const arc of arcs) {
    const points = KINKS.map(([part, kink]) =>
      project(
        view,
        arc.from.x + (arc.to.x - arc.from.x) * part + kink,
        arc.from.distance + (arc.to.distance - arc.from.distance) * part,
        ARC_HEIGHT + kink * 2,
      ),
    );

    context.globalAlpha = Math.min(1, (arc.secondsLeft / ARC_SECONDS) * 1.5);
    // With a smallest width, since most jumps are far off, where they would
    // otherwise be too thin to see.
    for (const [colour, width, smallest] of [
      ['#1c0509', 0.04, 5],
      [TEAL, 0.022, 3],
      [BONE, 0.008, 1],
    ] as const) {
      context.strokeStyle = colour;
      context.lineWidth = Math.max(smallest, view.halfWidth * width * points[0]!.scale);
      context.beginPath();
      for (const point of points) {
        context.lineTo(point.x, point.y);
      }
      context.stroke();
    }
  }
  context.globalAlpha = 1;
}

/** Directions, as across and up, that bits of a splitter fly off in. */
const SPRAY = [
  [-1, 0.2],
  [-0.75, 0.85],
  [0, 1.15],
  [0.75, 0.85],
  [1, 0.2],
] as const;

/**
 * A splitter coming apart: a ring bursting from where it was, bits thrown up and
 * out, and gobs arcing over to where its pieces are: as many as the run's
 * `splitlingCount`, which renderer.ts passes on (with none, only ring and bits).
 * For people who ask for less motion all of it is drawn at its full reach and
 * only fades.
 */
export function drawSplits(
  context: CanvasRenderingContext2D,
  view: View,
  splits: readonly Split[],
  splitlingCount: number,
  calm: boolean,
): void {
  for (const split of splits) {
    const left = split.secondsLeft / SPLIT_SECONDS;
    const flung = calm ? 1 : Math.min(1, (1 - left) * 1.8);
    const from = project(view, split.x, split.distance, 0.3);
    const size = Math.max(3, view.halfWidth * 0.1 * from.scale);
    const ring = size * (1.5 + 2.5 * flung);

    context.globalAlpha = Math.min(1, left * 1.8);
    context.lineCap = 'round';
    context.strokeStyle = '#fbffc4';
    context.lineWidth = Math.max(2, size * 0.5 * left);
    context.beginPath();
    context.ellipse(from.x, from.y, ring, ring * 0.7, 0, 0, Math.PI * 2);
    context.stroke();

    for (const [across, up] of SPRAY) {
      const tip = { x: from.x + across * ring * 1.35, y: from.y - up * ring * 1.35 };
      fillOval(context, SLIME, tip, size * 0.45, size * 0.45);
    }

    for (const place of splitPlaces(split.x, split.distance, splitlingCount)) {
      const to = project(view, place.x, place.distance, 0.12);
      // Half way over, a gob is at its highest.
      const hop = calm ? 0 : Math.sin(flung * Math.PI) * size * 3;
      const at = {
        x: from.x + (to.x - from.x) * flung,
        y: from.y + (to.y - from.y) * flung - hop,
      };

      context.strokeStyle = SLIME;
      context.lineWidth = Math.max(2, size * 0.6 * left);
      context.beginPath();
      context.moveTo(from.x, from.y);
      context.quadraticCurveTo((from.x + at.x) / 2, at.y - size, at.x, at.y);
      context.stroke();
      fillOval(context, SLIME, at, size * 0.8, size * 0.7);
    }
  }
  context.globalAlpha = 1;
}

/**
 * A boss's death: two rings spreading from where it stood, and a light that
 * fades. For people who ask for less motion they are at full size from the start.
 */
export function drawFalls(
  context: CanvasRenderingContext2D,
  view: View,
  falls: readonly Fall[],
  calm: boolean,
): void {
  for (const fall of falls) {
    const left = fall.secondsLeft / FALL_SECONDS;
    const spread = calm ? 1 : Math.min(1, 0.3 + (1 - left) * 1.4);
    const centre = project(view, fall.x, fall.distance, 0.8);
    const size = view.halfWidth * centre.scale * 2.2 * spread;

    context.globalAlpha = left * 0.5;
    fillOval(context, BONE, centre, size * 0.7, size * 0.7);
    context.globalAlpha = Math.min(1, left * 1.5);
    context.lineWidth = Math.max(2, view.halfWidth * 0.03 * left);
    for (const [colour, reach] of [[BONE, 1], [FIRE, 0.65]] as const) {
      context.strokeStyle = colour;
      context.beginPath();
      context.ellipse(centre.x, centre.y, size * reach, size * reach * 0.8, 0, 0, Math.PI * 2);
      context.stroke();
    }
  }
  context.globalAlpha = 1;
}
