/**
 * Shots the demons spit: a spiked magenta glob with a dark edge, unlike any of
 * the hero's shots, growing as it nears. Its lane is marked on the floor, as wide
 * as the hero must get clear of. Nothing about them flickers or spins.
 */
import type { Demon } from '../rules/demons';
import { BOSS_SHOT } from '../rules/demons/bossShared';
import { HERO_HALF_WIDTH, type EnemyShot } from '../rules/enemyShots';
import { INK, VENOM } from './colours';
import { project, type ScreenPoint, type View } from './projection';
import { fillOval, fillPolygon } from './shapes';

/** Height above the floor that they fly at. */
const HEIGHT = 0.22;
const SPIKES = 8;

/**
 * The lane from each shot to the hero's line, on the floor. Called by
 * renderer.ts before the demons, so that they stand on it.
 */
export function drawEnemyShotLanes(
  context: CanvasRenderingContext2D,
  view: View,
  shots: readonly EnemyShot[],
): void {
  for (const shot of shots) {
    const reach = shot.radius + HERO_HALF_WIDTH;
    const farLeft = project(view, shot.x - reach, shot.distance);
    const farRight = project(view, shot.x + reach, shot.distance);
    const nearLeft = project(view, shot.x - reach, 0);
    const nearRight = project(view, shot.x + reach, 0);

    fillPolygon(context, '#2a002866', [farLeft, farRight, nearRight, nearLeft]);
    context.strokeStyle = VENOM;
    context.lineWidth = Math.max(1, view.halfWidth * 0.012);
    for (const [far, near] of [[farLeft, nearLeft], [farRight, nearRight]] as const) {
      context.beginPath();
      context.moveTo(far.x, far.y);
      context.lineTo(near.x, near.y);
      context.stroke();
    }
  }
}

/**
 * The lanes of an attack a boss is winding up, filled in the colour of its shots,
 * strongly enough that the clear floor stands out as where to go. They do not blink. Called by
 * renderer.ts with the other lanes.
 */
export function drawMarkedLanes(
  context: CanvasRenderingContext2D,
  view: View,
  demons: readonly Demon[],
): void {
  const reach = BOSS_SHOT.radius + HERO_HALF_WIDTH;

  for (const demon of demons) {
    for (const x of demon.boss?.markedLanes ?? []) {
      // Kept inside the walls, which the lanes at the ends of a row go beyond.
      const left = Math.max(-1, x - reach);
      const right = Math.min(1, x + reach);
      const corners = [
        project(view, left, demon.distance),
        project(view, right, demon.distance),
        project(view, right, 0),
        project(view, left, 0),
      ];

      fillPolygon(context, `${VENOM}99`, corners);
      context.strokeStyle = VENOM;
      context.lineWidth = Math.max(1.5, view.halfWidth * 0.014);
      context.beginPath();
      context.moveTo(corners[0]!.x, corners[0]!.y);
      context.lineTo(corners[3]!.x, corners[3]!.y);
      context.moveTo(corners[1]!.x, corners[1]!.y);
      context.lineTo(corners[2]!.x, corners[2]!.y);
      context.stroke();
    }
  }
}

/** A star of `SPIKES` points about a centre. */
function spikedCorners(centre: ScreenPoint, radius: number): { x: number; y: number }[] {
  return Array.from({ length: SPIKES * 2 }, (_unused, index) => {
    const angle = (index / (SPIKES * 2)) * Math.PI * 2;
    const reach = index % 2 === 0 ? radius * 1.35 : radius * 0.95;

    return { x: centre.x + Math.cos(angle) * reach, y: centre.y + Math.sin(angle) * reach };
  });
}

/** How far behind a shot, up the corridor, its tail reaches. */
const TAIL_LENGTH = 1.8;

/**
 * The tail of a shot: a wedge of its own colour thinning away behind it, which
 * makes it plain which way it is coming.
 */
function drawTail(
  context: CanvasRenderingContext2D,
  view: View,
  shot: Readonly<EnemyShot>,
  centre: ScreenPoint,
  radius: number,
): void {
  const end = project(view, shot.x, shot.distance + TAIL_LENGTH, HEIGHT);

  // Dark outside and its own colour within, as the glob is.
  for (const [colour, width, past] of [
    [INK, 1.25, radius * 0.5],
    [VENOM, 0.75, 0],
  ] as const) {
    fillPolygon(context, colour, [
      { x: centre.x - radius * width, y: centre.y },
      { x: end.x, y: end.y - radius * 0.3 - past },
      { x: centre.x + radius * width, y: centre.y },
    ]);
  }
}

/** Draws every demon's shot in flight, with its shadow. Called by renderer.ts. */
export function drawEnemyShots(
  context: CanvasRenderingContext2D,
  view: View,
  shots: readonly EnemyShot[],
): void {
  for (const shot of shots) {
    const centre = project(view, shot.x, shot.distance, HEIGHT);
    // Never too small to see, however far off.
    const radius = Math.max(4, view.halfWidth * shot.radius * 1.5 * centre.scale);
    const floor = project(view, shot.x, shot.distance);

    fillOval(context, '#1c0509aa', floor, radius * 1.2, radius * 0.45);
    drawTail(context, view, shot, centre, radius);
    fillPolygon(context, INK, spikedCorners(centre, radius * 1.35));
    fillPolygon(context, VENOM, spikedCorners(centre, radius));
    fillOval(context, '#ffe3f4', centre, radius * 0.4, radius * 0.4);
  }
}
