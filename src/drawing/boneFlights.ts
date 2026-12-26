/**
 * The bones that fly from a dead demon to the hero (made by effects.ts). Each is
 * a cartoon bone rimmed in gold, which no shot or bit of a burst looks like:
 *
 *        oo          oo        two knobs at each end of a shaft, pale with a
 *        ============          dark edge inside a gold one, so that it shows on
 *        oo          oo        any floor and among other pale marks
 *
 * It flies on screen rather than in the corridor, in two beats:
 *
 *        *  hang                1. it hops up out of the dead demon, clear of
 *        ^ `.                      the burst, and hangs there a moment
 *        |   `-.
 *        |      `--..           2. it swoops to the chest of the hero as drawn
 *      demon          ``--> H      now, ever faster and trailing gold, so that it
 *                                  follows a hero on the move
 *
 * A gold ring marks its arrival. renderer.ts draws all of this under the enemy
 * shots, never over them.
 */
import { clamp } from '../rules/world';
import { BONE, GOLD, INK } from './colours';
import {
  BONE_HOP_SECONDS,
  BONE_SWOOP_SECONDS,
  BONE_TRAVEL_SECONDS,
  BONES_GLOW_SECONDS,
  type BoneFlight,
} from './effects';
import { project, type View } from './projection';

/** Heights above the floor that a bone leaves from, and arrives at on the hero. */
const START_HEIGHT = 0.15;
const CHEST_HEIGHT = 0.2;
/** A bone's length beside the hero, as a fraction of the corridor's half width. */
const LENGTH = 0.2;
/** The shortest a far one is drawn, in CSS pixels, so it still reads as a bone. */
const SHORTEST = 22;
/** How much of the first beat is spent rising; it hangs for the rest. */
const RISING_SECONDS = BONE_HOP_SECONDS * 0.65;
/**
 * How high a bone hops, as a fraction of the half width beside the hero, and the
 * least in half widths however far off, so that it still clears the burst.
 */
const HOP_HEIGHT = 0.55;
const LEAST_HOP = 0.22;
/** The part of the swoop over which a bone shrinks into the hero. */
const SHRINKS_FROM = 0.8;
/** How far back in time the trail reaches, and in how many straight pieces. */
const TRAIL_SECONDS = 0.16;
const TRAIL_PIECES = 4;
/** The arrival ring's radius as it starts and ends, in half widths. */
const RING_FROM = 0.1;
const RING_TO = 0.22;

/** Where and how one bone is drawn, in CSS pixels and radians. */
export interface BonePose {
  x: number;
  y: number;
  length: number;
  angle: number;
}

/** Seconds since a bone hopped: less than none while it still waits to. */
function ageOf(flight: Readonly<BoneFlight>): number {
  return BONE_TRAVEL_SECONDS - flight.secondsLeft;
}

/**
 * Where a bone is at `age` seconds after hopping, on its way to a hero standing
 * at `heroX`. The two beats meet at the top of the hop, so the path is unbroken.
 */
function poseAt(view: View, flight: Readonly<BoneFlight>, heroX: number, age: number): BonePose {
  const from = project(view, flight.x, flight.distance, START_HEIGHT);
  const to = project(view, heroX, 0, CHEST_HEIGHT);

  // Up fast and slowing to a stop; the bones of one demon part as they rise.
  const rising = clamp(age / RISING_SECONDS, 0, 1);
  const risen = 1 - (1 - rising) ** 3;
  const hop = view.halfWidth * Math.max(LEAST_HOP, HOP_HEIGHT * from.scale);
  const topX = from.x + flight.bow * view.halfWidth * (0.1 + 0.35 * risen);
  const topY = from.y - hop * risen;

  // Slow to set off and then ever faster, as if drawn in.
  const gone = clamp((age - BONE_HOP_SECONDS) / BONE_SWOOP_SECONDS, 0, 1);
  const way = gone * gone;
  const bulge = Math.sin(way * Math.PI) * view.halfWidth * flight.bow;

  const scale = from.scale + (to.scale - from.scale) * way;
  const shrink = 1 - 0.35 * clamp((way - SHRINKS_FROM) / (1 - SHRINKS_FROM), 0, 1);

  return {
    x: topX + (to.x - topX) * way + bulge,
    y: topY + (to.y - topY) * way,
    length: Math.max(SHORTEST, view.halfWidth * LENGTH * scale) * shrink,
    angle: flight.bow * 12 + (rising + way) * (flight.bow < 0 ? -3 : 3),
  };
}

/** Where a bone is now. */
export function bonePoseOf(view: View, flight: Readonly<BoneFlight>, heroX: number): BonePose {
  return poseAt(view, flight, heroX, ageOf(flight));
}

/**
 * Draws the gold streak behind a swooping bone: one flat shape, as wide as half
 * the bone at its head and pointed at its tail, through places the bone has just
 * been. There is none before the swoop.
 */
function drawTrail(
  context: CanvasRenderingContext2D,
  view: View,
  flight: Readonly<BoneFlight>,
  heroX: number,
): void {
  const age = ageOf(flight);
  if (age <= BONE_HOP_SECONDS) {
    return;
  }

  // Head first. It never reaches back into the hop.
  const reach = Math.min(TRAIL_SECONDS, age - BONE_HOP_SECONDS);
  const spine = Array.from({ length: TRAIL_PIECES + 1 }, (_, piece) =>
    poseAt(view, flight, heroX, age - (reach * piece) / TRAIL_PIECES),
  );
  const head = spine[0]!;
  const tail = spine[TRAIL_PIECES]!;

  // One side of the shape, and the other side to be walked back along.
  const near: [number, number][] = [];
  const far: [number, number][] = [];
  for (let piece = 0; piece < TRAIL_PIECES; piece += 1) {
    const here = spine[piece]!;
    const next = spine[piece + 1]!;
    const run = Math.hypot(here.x - next.x, here.y - next.y) || 1;
    const half = head.length * 0.28 * (1 - piece / TRAIL_PIECES);
    const acrossX = (-(here.y - next.y) / run) * half;
    const acrossY = ((here.x - next.x) / run) * half;

    near.push([here.x + acrossX, here.y + acrossY]);
    far.unshift([here.x - acrossX, here.y - acrossY]);
  }

  context.beginPath();
  for (const [x, y] of [...near, [tail.x, tail.y] as const, ...far]) {
    context.lineTo(x, y);
  }
  context.closePath();
  context.fill();
}

/**
 * Draws one bone as a single shape: stroked wide in gold, then narrower and dark,
 * then filled pale over both, which leaves the two edges showing only round the
 * outside.
 */
function drawBone(context: CanvasRenderingContext2D, { x, y, length, angle }: BonePose): void {
  const knob = length * 0.15;
  const end = length / 2 - knob;
  const halfShaft = length * 0.09;

  context.save();
  context.translate(x, y);
  context.rotate(angle);

  context.beginPath();
  // The shaft, wound the same way as the knobs so that the fill has no holes.
  context.moveTo(-end, -halfShaft);
  context.lineTo(end, -halfShaft);
  context.lineTo(end, halfShaft);
  context.lineTo(-end, halfShaft);
  context.closePath();
  for (const along of [-end, end]) {
    for (const aside of [-knob * 0.8, knob * 0.8]) {
      context.moveTo(along + knob, aside);
      context.arc(along, aside, knob, 0, Math.PI * 2);
    }
  }
  const edge = Math.max(3, length * 0.14);
  context.lineWidth = edge + Math.max(4, length * 0.18);
  context.strokeStyle = GOLD;
  context.stroke();
  context.lineWidth = edge;
  context.strokeStyle = INK;
  context.stroke();
  context.fill();

  context.restore();
}

/** Draws the gold ring at the hero's chest, widening and fading as `glow` runs out. */
function drawArrivalRing(
  context: CanvasRenderingContext2D,
  view: View,
  heroX: number,
  glow: number,
): void {
  const chest = project(view, heroX, 0, CHEST_HEIGHT);
  const left = clamp(glow / BONES_GLOW_SECONDS, 0, 1);

  context.save();
  context.globalAlpha = left;
  context.strokeStyle = GOLD;
  context.lineWidth = 3;
  context.beginPath();
  context.arc(
    chest.x,
    chest.y,
    view.halfWidth * (RING_TO - (RING_TO - RING_FROM) * left),
    0,
    Math.PI * 2,
  );
  context.stroke();
  context.restore();
}

/**
 * Draws every flying bone, and the ring of those just arrived (`glow` is the
 * effects' `bonesGlow`). None of it for people who ask for less motion (`calm`):
 * the count under the wave, which still lights, tells them what they got.
 */
export function drawBoneFlights(
  context: CanvasRenderingContext2D,
  view: View,
  flights: readonly BoneFlight[],
  heroX: number,
  calm: boolean,
  glow = 0,
): void {
  if (calm) {
    return;
  }

  if (glow > 0) {
    drawArrivalRing(context, view, heroX, glow);
  }

  // All the trails first, so that none lies over another's bone.
  context.save();
  context.globalAlpha = 0.75;
  context.fillStyle = GOLD;
  for (const flight of flights) {
    drawTrail(context, view, flight, heroX);
  }
  context.restore();

  context.lineJoin = 'round';
  context.fillStyle = BONE;
  for (const flight of flights) {
    drawBone(context, bonePoseOf(view, flight, heroX));
  }
}
