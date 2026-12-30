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
 * A slung bone is a little bone tumbling end over end, with a short trail that
 * bends where it has bounced and a spark left on that wall. A Rattled one has a
 * teal band, and grows and rattles more at every bounce.
 *
 * A funeral bell's wave is a shallow arc across the floor, thick and bright
 * straight ahead of where the hero stood and thin and faint to the sides, as its
 * strength is. renderer.ts draws it on the floor, under the demons.
 *
 * A grave sickle spins, out and back. Each shot but a wave leaves a faint trail
 * of its own behind it (nearer the hero, but farther off for a sickle coming
 * back), and every shot grows bolder as damage is upgraded. One weakened by
 * going through a gate (the Thin veil) is drawn thinner.
 */
import { BURST_STRETCH, WEAPONS, type Shot, type WeaponKind } from '../rules/weapons';
import { WAVE_FADE_WIDTH, waveStrength } from '../rules/weapons/funeralBell';
import { SICKLE_RANGE } from '../rules/weapons/graveSickle';
import { FAR_DISTANCE, SHOT_START_DISTANCE } from '../rules/world';
import { drawBones } from './boneShape';
import { boneTrail } from './boneTrail';
import { BONE, FIRE, INK, TEAL } from './colours';
import { project, type ScreenPoint, type View } from './projection';
import { fillOval, fillPolygon } from './shapes';
import { drawSickleShape } from './sickle';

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
/** How thick a shot weakened by a gate is drawn, as a part of one that is not. */
const THINNED = 0.6;
/** How solid a trail is. */
const TRAIL_ALPHA = 0.42;
/**
 * A sickle's half width, as a part of the corridor's, and the part of that it
 * keeps however far off it is: it shrinks less than the corridor does, to stay
 * a sickle at its range on a phone.
 */
const SICKLE_SIZE = 0.1;
const SICKLE_FAR_PART = 0.2;
/** How much bigger a Harvest moon sickle is. */
const HARVEST_SIZE = 1.3;
/** How solid a circling sickle is: a full volley hangs there, over the demons. */
const CIRCLING_ALPHA = 0.5;
/** How far a sickle turns for each unit flown, and for each second it circles. */
const SPIN_PER_UNIT = 0.65;
const SPIN_PER_SECOND = 20;
/** The tilt of a sickle held still for those who ask for less motion. */
const CALM_TILT = 0.45;
/** A sickle's trail going out and coming back, and its most sideways reach. */
const SICKLE_TRAIL = 2.6;
const RETURN_TRAIL = 1.8;
const TRAIL_REACH = 0.3;
/** Height of a wave above the floor: just clear of it. */
const WAVE_HEIGHT = 0.04;
/**
 * A wave bows away from the hero: this is how much it lags, for the square of
 * half the distance to the side, so its crest is where the rules have it.
 */
const WAVE_BOW = 3;
/** Half a wave's thickness, as parts of the corridor's half width. */
const WAVE_THIN = 0.007;
const WAVE_SWELL = 0.036;
/** How solid a wave is at its faintest, and how much more straight ahead. */
const WAVE_FAINT = 0.35;
const WAVE_BRIGHTER = 0.45;
/** The part of its range after which a wave fades, and by how much. */
const WAVE_FADES_FROM = 0.6;
const WAVE_RANGE_FADE = 0.4;
/** How far behind its wave a knell's second line rolls, and how thin it is. */
const KNELL_GAP = 0.9;
const KNELL_WIDTH = 0.55;
/** How far apart, sideways, the points are that a wave's curve is drawn through. */
const WAVE_STEP = 0.125;
/**
 * A slung bone's half length, as a part of the corridor's half width, and the
 * part of that it keeps however far off it is: it shrinks less than the corridor
 * does, to stay a bone at the far end on a phone.
 */
const SLUNG_SIZE = 0.064;
const SLUNG_FAR_PART = 0.22;
/** How far a slung bone turns for each unit flown. */
const TUMBLE_PER_UNIT = 1.1;
/** How far back a slung bone's trail reaches, and how solid it is. */
const BONE_TRAIL = 3;
const BONE_TRAIL_ALPHA = 0.35;
/** How much bigger a Rattled bone is for each bounce, and the most that count. */
const RATTLE_SWELL = 0.18;
const MOST_RATTLES = 3;
/** The half length, in pixels, below which a Rattled bone shows no marks. */
const LEAST_RATTLING_SIZE = 6;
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
 * How thin a gate has made a shot: less than 1 once it has been weakened. For
 * the sizes that take only part of the boldness, or none; `boldnessOf` has it.
 */
function thinnessOf(shot: Readonly<Shot>): number {
  return shot.isWeakened ? THINNED : 1;
}

/**
 * How much thicker a shot is for its damage: it grows with the damage, more and
 * more slowly, from 1 up to a limit.
 */
function damageBoldnessOf(shot: Readonly<Shot>): number {
  const usual = WEAPONS[shot.weapon].baseStats.damage;

  return Math.max(1, Math.min(BOLDEST, Math.pow(shot.damage / usual, 0.3)));
}

/**
 * How much thicker to draw a shot than one of a weapon that has had no damage
 * upgrade and been through no gate.
 */
export function boldnessOf(shot: Readonly<Shot>): number {
  return damageBoldnessOf(shot) * thinnessOf(shot);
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
    const tip = along(brush, shot, STREAK_LENGTH * 1.6);
    stroke(brush, [along(brush, shot, 0), tip], TEAL, 0.045 * thinnessOf(shot));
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
      const prong = along(brush, shot, STREAK_LENGTH * 1.3, side);
      stroke(brush, [neck, prong], TEAL, 0.02 * thinnessOf(shot));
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
      radius: Math.max(2 * thinnessOf(shot), view.halfWidth * size * centre.scale),
    };
  });
  // Short sparks of trails, in one stroke, as wide as the widest pellet: those that
  // a gate has weakened must not thin the trails of the rest.
  context.globalAlpha = TRAIL_ALPHA;
  context.lineCap = 'butt';
  context.strokeStyle = FIRE;
  context.lineWidth = Math.max(1, Math.max(...dots.map((dot) => dot.radius)) * 0.9);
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
  const size = Math.max(
    4 * thinnessOf(shot),
    view.halfWidth * 0.07 * boldnessOf(shot) * centre.scale,
  );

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
    const wide = Math.max(3, brush.view.halfWidth * 0.04 * head.scale);
    const radius = wide * thinnessOf(shot);

    fillOval(brush.context, INK, head, radius * 1.4, radius * 1.4);
    fillOval(brush.context, FIRE, head, radius, radius);
  }
}

/**
 * The pale sweep of a Harvest moon sickle circling at its range: a crescent
 * about it, going round, or held over its far side if less motion is asked for.
 */
function drawSweep(brush: Brush, shot: Readonly<Shot>, centre: ScreenPoint, size: number): void {
  const { context, calm } = brush;
  const start = calm ? Math.PI * 1.05 : -shot.secondsLeft! * SPIN_PER_SECOND * 0.8;
  const end = start + Math.PI * (calm ? 0.9 : 1.35);
  const radius = size * 1.75;

  context.globalAlpha = 0.3;
  context.fillStyle = BONE;
  context.beginPath();
  context.arc(centre.x, centre.y, radius, start, end);
  // Back along a tighter curve, which leaves a crescent with pointed ends.
  const middle = (start + end) / 2;
  const half = (end - start) / 2;
  context.quadraticCurveTo(
    centre.x + Math.cos(middle) * radius * (2 * 0.62 - Math.cos(half)),
    centre.y + Math.sin(middle) * radius * (2 * 0.62 - Math.cos(half)),
    centre.x + Math.cos(start) * radius,
    centre.y + Math.sin(start) * radius,
  );
  context.fill();
  context.globalAlpha = 1;
}

/**
 * The streak a sickle leaves. Going out it lies towards the hero, as for other
 * shots. Coming back it is on the far side, teal, and leans with the sickle's
 * sideways movement (`drift`, set by the rules), so that it reads as coming
 * home. It never reaches past where the sickle turned.
 */
function sickleTrail(brush: Brush, shot: Readonly<Shot>): void {
  if (!shot.isReturning) {
    trail(brush, shot, BONE, SICKLE_TRAIL, 0.035);
    return;
  }

  const { context, view } = brush;
  // A sudden sideways move near the hero makes a steep drift: keep it short.
  const length = Math.min(
    RETURN_TRAIL,
    SICKLE_RANGE - shot.distance,
    TRAIL_REACH / Math.abs(shot.drift || 1e-9),
  );
  const head = along(brush, shot, 0);
  const tail = along(brush, shot, Math.max(0, length));

  context.globalAlpha = TRAIL_ALPHA * 1.8;
  context.lineCap = 'butt';
  context.strokeStyle = TEAL;
  const width = Math.max(2, view.halfWidth * 0.045 * head.scale);
  context.lineWidth = width * thinnessOf(shot);
  context.beginPath();
  context.moveTo(head.x, head.y);
  context.lineTo(tail.x, tail.y);
  context.stroke();
  context.globalAlpha = 1;
}

/**
 * A grave sickle, spinning as it flies. With less motion it is held still, its
 * blade leading: up going out, and turned over coming back.
 */
function drawSickle(brush: Brush, shot: Readonly<Shot>): void {
  const { context, view, calm } = brush;
  const centre = along(brush, shot, 0);
  const isHarvest = shot.form === 'harvesting';
  const size =
    view.halfWidth *
    SICKLE_SIZE *
    (SICKLE_FAR_PART + (1 - SICKLE_FAR_PART) * centre.scale) *
    (isHarvest ? HARVEST_SIZE : 1) *
    // Only part of the boldness, as a much bigger sickle would hide its row.
    (1 + (damageBoldnessOf(shot) - 1) * 0.35) *
    thinnessOf(shot);

  sickleTrail(brush, shot);
  // It has got to its range and not yet turned: it is circling there.
  const isCircling = isHarvest && !shot.isReturning && shot.distance >= shot.endDistance!;
  if (isCircling) {
    drawSweep(brush, shot, centre, size);
  }

  let angle = CALM_TILT + (shot.isReturning ? Math.PI : 0);
  if (!calm) {
    angle = shot.distance * SPIN_PER_UNIT - (shot.secondsLeft ?? 0) * SPIN_PER_SECOND;
  }

  context.save();
  context.globalAlpha = isCircling ? CIRCLING_ALPHA : 1;
  context.translate(centre.x, centre.y);
  context.rotate(angle);
  context.scale(size, size);
  drawSickleShape(context, 0.17);
  context.restore();
}

/**
 * How far to the side of where the hero stood each cut of a wave lies, from one
 * wall to the other. The same on both sides, so that the wave fades alike, with one
 * on each side where its strength stops changing.
 */
function waveCuts(from: number): number[] {
  const offsets = [-WAVE_FADE_WIDTH, WAVE_FADE_WIDTH];

  // Farther than 2 is past the far wall, wherever the hero stands.
  for (let offset = -2; offset <= 2; offset += WAVE_STEP) {
    offsets.push(offset);
  }
  offsets.sort((first, second) => first - second);

  // Those past a wall are brought to it, and then the doubles are dropped.
  const inside = offsets.map((offset) => Math.max(-1 - from, Math.min(1 - from, offset)));

  return [...new Set(inside)];
}

/** A colour with this much of its solidity, as the canvas takes it. */
function seeThrough(colour: string, solid: number): string {
  return `${colour}${Math.round(solid * 255).toString(16).padStart(2, '0')}`;
}

/**
 * One line of a wave, `behind` its crest and `width` times as thick: a see-through
 * ribbon with a dark edge, as thick and as solid at each cut as the wave is strong
 * there. One shape with a gradient across it, as pieces side by side showed their
 * seams. It moves only as the wave rolls.
 */
function waveLine(
  brush: Brush,
  shot: Readonly<Shot>,
  colour: string,
  behind: number,
  width: number,
): void {
  const { context, view } = brush;
  const end = shot.endDistance!;
  const spent = (shot.distance - end * WAVE_FADES_FROM) / (end * (1 - WAVE_FADES_FROM));
  const fade = 1 - WAVE_RANGE_FADE * Math.max(0, Math.min(1, spent));
  // Only part of the boldness, as a thick wave would hide what it rolls over.
  const bold = (1 + (damageBoldnessOf(shot) - 1) * 0.5) * thinnessOf(shot);

  const cuts = waveCuts(shot.x).map((offset) => {
    const lag = behind + WAVE_BOW * (offset / 2) ** 2;
    const at = project(view, shot.x + offset, Math.max(-1, shot.distance - lag), WAVE_HEIGHT);
    const strength = waveStrength(offset);
    const thickness = view.halfWidth * (WAVE_THIN + WAVE_SWELL * strength) * width * bold;

    return {
      x: at.x,
      y: at.y,
      half: Math.max(0.75, thickness * at.scale),
      solid: (WAVE_FAINT + WAVE_BRIGHTER * strength) * fade,
    };
  });

  const [first, last] = [cuts[0]!, cuts.at(-1)!];
  /** The colour across the wave, as solid as it is strong. */
  const across = (paint: string): CanvasGradient => {
    const gradient = context.createLinearGradient(first.x, 0, last.x, 0);
    for (const cut of cuts) {
      const along = (cut.x - first.x) / (last.x - first.x);
      gradient.addColorStop(along, seeThrough(paint, cut.solid));
    }
    return gradient;
  };

  // Along the far side and back along the near one.
  context.beginPath();
  for (const cut of cuts) {
    context.lineTo(cut.x, cut.y - cut.half);
  }
  for (const cut of [...cuts].reverse()) {
    context.lineTo(cut.x, cut.y + cut.half);
  }
  context.closePath();
  // The dark edge first, so that it reads on the red floor. The ribbon then
  // covers the inner half of it.
  context.strokeStyle = across(INK);
  context.lineJoin = 'round';
  context.lineWidth = Math.max(2, view.halfWidth * 0.012 * width);
  context.stroke();
  context.fillStyle = across(colour);
  context.fill();
}

/** A toll's wave. One that carries the death knell has a teal line behind it. */
function drawWave(brush: Brush, shot: Readonly<Shot>): void {
  if (shot.form === 'knell') {
    waveLine(brush, shot, TEAL, KNELL_GAP, KNELL_WIDTH);
  }
  waveLine(brush, shot, BONE, 0, 1);
}

/**
 * The short faint line behind a slung bone, bent at any wall it has just bounced
 * off, with a spark left on that wall. Neither moves by itself, so both stay for
 * those who ask for less motion.
 */
function slungTrail(brush: Brush, shot: Readonly<Shot>): void {
  const { context, view } = brush;
  const length = Math.max(0, Math.min(BONE_TRAIL, shot.distance - SHOT_START_DISTANCE));
  const path = boneTrail(shot.x, shot.drift ?? 0, shot.distance, length).map((point) => ({
    ...project(view, point.x, point.distance, SHOT_HEIGHT),
    isBounce: point.isBounce,
  }));

  context.globalAlpha = BONE_TRAIL_ALPHA;
  context.lineCap = 'round';
  context.lineJoin = 'round';
  context.strokeStyle = BONE;
  context.lineWidth = Math.max(1, view.halfWidth * 0.018 * boldnessOf(shot) * path[0]!.scale);
  context.beginPath();
  for (const point of path) {
    context.lineTo(point.x, point.y);
  }
  context.stroke();
  context.globalAlpha = 1;

  for (const point of path.filter((each) => each.isBounce)) {
    wallSpark(brush, point);
  }
}

/** A small four-pointed spark where a bone struck a wall. */
function wallSpark(brush: Brush, at: ScreenPoint): void {
  const { context, view } = brush;
  const reach = Math.max(3, view.halfWidth * 0.045 * at.scale);
  // Turned a little from upright, so that it does not read as a cross.
  const rays = [0.4, 0.4 + Math.PI / 2, 0.4 + Math.PI, 0.4 + Math.PI * 1.5];

  context.lineCap = 'round';
  for (const [colour, width] of [
    [INK, 3.5],
    [FIRE, 1.8],
  ] as const) {
    context.strokeStyle = colour;
    context.lineWidth = width;
    context.beginPath();
    for (const angle of rays) {
      context.moveTo(at.x, at.y);
      context.lineTo(at.x + Math.cos(angle) * reach, at.y + Math.sin(angle) * reach);
    }
    context.stroke();
  }
}

/**
 * Which way a slung bone lies on the screen: turning end over end as it flies,
 * or with less motion lying along the way it is going.
 */
function slungAngle(brush: Brush, shot: Readonly<Shot>): number {
  if (!brush.calm) {
    return shot.distance * TUMBLE_PER_UNIT * Math.sign(shot.drift ?? 1);
  }

  const here = along(brush, shot, 0);
  // Behind it, as `along` goes no farther than the far end.
  const before = along(brush, shot, -0.5);

  return Math.atan2(here.y - before.y, here.x - before.x);
}

/**
 * The rattle marks of a Rattled bone that has bounced: one short arc beside it
 * for each bounce, up to a few, turning with it.
 */
function rattleMarks(
  brush: Brush,
  centre: ScreenPoint,
  reach: number,
  angle: number,
  count: number,
): void {
  const { context } = brush;

  context.lineCap = 'round';
  context.strokeStyle = TEAL;
  context.lineWidth = Math.max(1.2, reach * 0.16);
  for (let mark = 0; mark < count; mark += 1) {
    // Beside the shaft first, then the other side, then off one end.
    const middle = angle + [Math.PI / 2, -Math.PI / 2, Math.PI][mark]!;

    context.beginPath();
    context.arc(centre.x, centre.y, reach * 1.35, middle - 0.5, middle + 0.5);
    context.stroke();
  }
}

/**
 * A slung bone: small, so that a full volley hides no demon. A Rattled one is
 * marked by a teal band, and is bigger and has more rattle marks for every
 * bounce, so that its strength shows by more than colour.
 */
function drawSlungBone(brush: Brush, shot: Readonly<Shot>): void {
  const { context, view } = brush;
  const centre = along(brush, shot, 0);
  const rattles = Math.min(MOST_RATTLES, shot.bounces ?? 0);
  const half =
    view.halfWidth *
    SLUNG_SIZE *
    (SLUNG_FAR_PART + (1 - SLUNG_FAR_PART) * centre.scale) *
    // Only part of the boldness, as much bigger bones would hide the demons.
    (1 + (damageBoldnessOf(shot) - 1) * 0.5) *
    // Far off it hardly swells: the demons there are smaller than the bones.
    (1 + RATTLE_SWELL * rattles * centre.scale) *
    thinnessOf(shot);
  const angle = slungAngle(brush, shot);
  const reach = { x: Math.cos(angle) * half * 0.8, y: Math.sin(angle) * half * 0.8 };
  const ends = [
    { x: centre.x - reach.x, y: centre.y - reach.y },
    { x: centre.x + reach.x, y: centre.y + reach.y },
  ] as const;

  slungTrail(brush, shot);
  drawBones(context, [ends], half * 0.27, Math.max(1, half * 0.17));
  if (shot.form === 'rattling') {
    fillOval(context, TEAL, centre, half * 0.24, half * 0.24);
    if (half >= LEAST_RATTLING_SIZE) {
      rattleMarks(brush, centre, half, angle, rattles);
    }
  }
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
  funeralBell: drawWave,
  boneSling: drawSlungBone,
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
