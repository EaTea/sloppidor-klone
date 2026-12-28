/**
 * Shots in flight, each weapon's with a shape of its own: a bolt is a pale
 * streak, pellets are dots, a lance is a long shaft with a head, a flask tumbles
 * as it flies and a chain bolt is jagged. All have a dark edge, so they show
 * on any floor. Heights here are decoration: the rules have no height.
 *
 * A special upgrade changes the look too: a splitting bolt is forked and its
 * halves teal, knocking pellets are bigger and teal, the lance's echo is faint, a
 * kindling flask trails embers, a bursting chain bolt carries a spark, and
 * burning ground lies flat on the floor, drawn apart, under the demons.
 *
 * Each leaves a faint trail of its own behind it (nearer the hero), and grows
 * bolder as damage is upgraded.
 */
import { BURST_STRETCH, WEAPONS, type Shot, type WeaponKind } from '../rules/weapons';
import { FAR_DISTANCE, SHOT_START_DISTANCE } from '../rules/world';
import { BONE, FIRE, INK, TEAL } from './colours';
import { project, type ScreenPoint, type View } from './projection';
import { fillOval, fillPolygon } from './shapes';

/** Height above the floor that shots fly at, and the length of a streak. */
const SHOT_HEIGHT = 0.22;
const STREAK_LENGTH = 1.1;
const LANCE_LENGTH = 3.6;
const BOLT_LENGTH = 2.2;
/** How far a jagged bolt steps to either side. */
const JAG_WIDTH = 0.05;
const EDGE = '#1c050988';
/** How solid the echo of a lance is. */
const ECHO_ALPHA = 0.55;
/** The most a shot is drawn thicker for doing more damage. */
const BOLDEST = 1.7;
/** How solid a trail is. */
const TRAIL_ALPHA = 0.42;
/** Points round a patch of burning ground, and flames standing in it. */
const PATCH_POINTS = 18;
const FLAMES = 5;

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

/**
 * How much thicker to draw a shot than one of a weapon that has had no damage
 * upgrade: it grows with the damage, more and more slowly, up to a limit.
 */
export function boldnessOf(shot: Readonly<Shot>): number {
  const usual = WEAPONS[shot.weapon].baseStats.damage;

  return Math.max(1, Math.min(BOLDEST, Math.pow(shot.damage / usual, 0.3)));
}

/**
 * A faint streak left behind a shot, `length` long, towards the hero. One plain
 * line, which costs little.
 */
function trail(
  brush: Brush,
  shot: Readonly<Shot>,
  colour: string,
  length: number,
  width: number,
): void {
  const { context, view } = brush;
  const head = along(brush, shot, 0);
  const tail = along(brush, shot, -Math.min(length, shot.distance));

  context.globalAlpha = TRAIL_ALPHA;
  context.lineCap = 'butt';
  context.strokeStyle = colour;
  context.lineWidth = Math.max(1, view.halfWidth * width * boldnessOf(shot) * head.scale);
  context.beginPath();
  context.moveTo(head.x, head.y);
  context.lineTo(tail.x, tail.y);
  context.stroke();
  context.globalAlpha = 1;
}

/** A crossbow bolt: a short pale streak, forked if it will split. */
function drawBolt(brush: Brush, shot: Readonly<Shot>): void {
  const bold = boldnessOf(shot);

  if (shot.form === 'splinter') {
    stroke(brush, [along(brush, shot, 0), along(brush, shot, STREAK_LENGTH * 1.6)], TEAL, 0.045);
    return;
  }
  trail(brush, shot, BONE, 2, 0.022);
  stroke(brush, [along(brush, shot, 0), along(brush, shot, STREAK_LENGTH)], BONE, 0.028 * bold);
  // A barbed head.
  const barb = along(brush, shot, STREAK_LENGTH * 0.72, 0.028 * bold);
  const other = along(brush, shot, STREAK_LENGTH * 0.72, -0.028 * bold);
  stroke(brush, [barb, along(brush, shot, STREAK_LENGTH * 1.05), other], BONE, 0.016 * bold);
  if (shot.form === 'splitting') {
    const neck = along(brush, shot, STREAK_LENGTH * 0.6);

    for (const side of [-0.06, 0.06]) {
      stroke(brush, [neck, along(brush, shot, STREAK_LENGTH * 1.3, side)], TEAL, 0.02);
    }
  }
}

/**
 * The pellets: a volley is many of them, so their trails are stroked as one
 * shape, which costs less and does not pile up into a solid block. Each is then
 * a round dot with a dark ring, bigger and teal if it knocks back.
 */
function drawPellets(brush: Brush, pellets: readonly Readonly<Shot>[]): void {
  const { context, view } = brush;
  const dots = pellets.map((shot) => {
    const isKnocking = shot.form === 'knocking';
    const centre = along(brush, shot, 0);
    const size = (isKnocking ? 0.036 : 0.025) * boldnessOf(shot);

    return {
      shot,
      centre,
      isKnocking,
      radius: Math.max(2, view.halfWidth * size * centre.scale),
    };
  });
  // Short sparks of trails, in one stroke, as wide as the first pellet.
  context.globalAlpha = TRAIL_ALPHA;
  context.lineCap = 'butt';
  context.strokeStyle = FIRE;
  context.lineWidth = Math.max(1, (dots[0]?.radius ?? 0) * 0.9);
  context.beginPath();
  for (const { shot, centre } of dots) {
    const tail = along(brush, shot, -Math.min(0.7, shot.distance));
    context.moveTo(centre.x, centre.y);
    context.lineTo(tail.x, tail.y);
  }
  context.stroke();
  context.globalAlpha = 1;

  // Ring and dot for one pellet at a time, so that pellets flying shoulder to
  // shoulder stay separate beads and do not run together into a bar.
  for (const { centre, radius, isKnocking } of dots) {
    fillOval(context, INK, centre, radius * 1.5, radius * 1.5);
    fillOval(context, isKnocking ? TEAL : BONE, centre, radius, radius);
  }
}

/** A lance: a long thick shaft with a broad teal head. */
function drawLance(brush: Brush, shot: Readonly<Shot>): void {
  const neck = along(brush, shot, LANCE_LENGTH * 0.75);
  const headHalfWidth = 0.075 * boldnessOf(shot);

  const bold = boldnessOf(shot);

  // A broad wake, as of something heavy going fast.
  if (shot.form !== 'echo') {
    trail(brush, shot, BONE, 3.5, 0.07);
  }
  brush.context.globalAlpha = shot.form === 'echo' ? ECHO_ALPHA : 1;
  stroke(brush, [along(brush, shot, 0), neck], shot.form === 'echo' ? TEAL : BONE, 0.045 * bold);
  fillPolygon(brush.context, TEAL, [
    along(brush, shot, LANCE_LENGTH * 0.68, -headHalfWidth),
    along(brush, shot, LANCE_LENGTH),
    along(brush, shot, LANCE_LENGTH * 0.68, headHalfWidth),
    neck,
  ]);
  brush.context.globalAlpha = 1;
}

/** A flask: a round bottle of fire, turning over as it flies straight ahead. */
function drawFlask(brush: Brush, shot: Readonly<Shot>): void {
  const { context, view, calm } = brush;
  const centre = project(view, shot.x, shot.distance, SHOT_HEIGHT);
  const size = Math.max(4, view.halfWidth * 0.07 * boldnessOf(shot) * centre.scale);

  trail(brush, shot, FIRE, 1.6, 0.06);
  if (shot.form === 'kindling') {
    // Embers left behind it.
    for (const [back, part] of [[0.7, 0.55], [1.4, 0.4], [2.1, 0.28]] as const) {
      const at = Math.max(SHOT_START_DISTANCE, shot.distance - back);
      const trail = project(view, shot.x, at, SHOT_HEIGHT);
      fillOval(context, FIRE, trail, size * part, size * part);
    }
  }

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

  const bold = boldnessOf(shot);

  trail(brush, shot, TEAL, 1.8, 0.07);
  stroke(brush, points, TEAL, 0.034 * bold);
  // A white-hot core.
  brush.context.strokeStyle = BONE;
  brush.context.lineWidth = Math.max(1, brush.view.halfWidth * 0.012 * bold * points[0]!.scale);
  brush.context.beginPath();
  for (const point of points) {
    brush.context.lineTo(point.x, point.y);
  }
  brush.context.stroke();
  if (shot.form === 'bursting') {
    const head = along(brush, shot, BOLT_LENGTH);
    const radius = Math.max(3, brush.view.halfWidth * 0.04 * head.scale);

    fillOval(brush.context, INK, head, radius * 1.4, radius * 1.4);
    fillOval(brush.context, FIRE, head, radius, radius);
  }
}

/**
 * A grave sickle, for now a plain bent stroke: a placeholder until it is given a
 * look of its own.
 */
function drawSickle(brush: Brush, shot: Readonly<Shot>): void {
  const points = [
    along(brush, shot, 0, -0.06),
    along(brush, shot, STREAK_LENGTH),
    along(brush, shot, 0, 0.06),
  ];

  stroke(brush, points, BONE, 0.028 * boldnessOf(shot));
}

/** How the shots that are drawn one by one look; pellets go all together. */
const DRAWINGS: Record<
  Exclude<WeaponKind, 'scattergun'>,
  (brush: Brush, shot: Readonly<Shot>) => void
> = {
  crossbow: drawBolt,
  lance: drawLance,
  fireFlask: drawFlask,
  chainBolt: drawChain,
  graveSickle: drawSickle,
};

/**
 * Draws the burning ground among the shots: a glowing patch with low flames,
 * which flicker unless less motion is asked for, fading as it burns out. Called
 * by renderer.ts before the demons, so that they walk over it.
 */
export function drawBurningGround(
  context: CanvasRenderingContext2D,
  view: View,
  shots: readonly Shot[],
  calm: boolean,
): void {
  for (const patch of shots) {
    if (patch.form !== 'patch') {
      continue;
    }
    const radius = patch.burstRadius!;
    const fade = Math.max(0, Math.min(1, patch.secondsLeft! * 2));
    /** A point of the floor, `across` and `along` as parts of the radius. */
    const floor = (across: number, along: number, up = 0): ScreenPoint => {
      const distance = patch.distance + along * radius * BURST_STRETCH;

      return project(view, patch.x + across * radius, Math.max(0, distance), up);
    };
    const corners = Array.from({ length: PATCH_POINTS }, (_unused, index) => {
      const angle = (index / PATCH_POINTS) * Math.PI * 2;

      return floor(Math.cos(angle), Math.sin(angle));
    });

    context.globalAlpha = fade * 0.55;
    fillPolygon(context, '#e2541a', corners);
    context.globalAlpha = fade * 0.9;
    for (let flame = 0; flame < FLAMES; flame += 1) {
      const across = (flame - (FLAMES - 1) / 2) * 0.36;
      const along = flame % 2 === 0 ? -0.3 : 0.35;
      const flicker = calm ? 1 : 0.75 + 0.25 * Math.sin(patch.secondsLeft! * 25 + flame * 2);

      fillPolygon(context, FIRE, [
        floor(across - 0.14, along),
        floor(across, along, radius * 0.6 * flicker),
        floor(across + 0.14, along),
      ]);
    }
  }
  context.globalAlpha = 1;
}

/** Draws every shot in flight. Called by renderer.ts. */
export function drawShots(
  context: CanvasRenderingContext2D,
  view: View,
  shots: readonly Shot[],
  calm: boolean,
): void {
  const brush = { context, view, calm };

  const pellets: Shot[] = [];

  for (const shot of shots) {
    if (shot.form === 'patch') {
      continue;
    }
    if (shot.weapon === 'scattergun') {
      pellets.push(shot);
    } else {
      DRAWINGS[shot.weapon](brush, shot);
    }
  }
  if (pellets.length > 0) {
    drawPellets(brush, pellets);
  }
}
