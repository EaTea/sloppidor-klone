/**
 * Three short marks made by effects.ts: the pop where a demon dies, the pulse of
 * a gate that has grown, and the flash of a gate as it is taken. Each only fades
 * and spreads once, and for people who ask for less motion does not spread.
 */
import { GATE_SPEED } from '../rules/gates';
import { BONE, TEAL, VIOLET } from './colours';
import {
  POP_SECONDS,
  PULSE_SECONDS,
  TAKE_SECONDS,
  type GatePulse,
  type Pop,
  type Take,
  type TakeSort,
} from './effects';
import { GATE_HEIGHT, LEFT_EDGES, RIGHT_EDGES } from './gateShape';
import { project, type View } from './projection';

/** Spikes of a pop. */
const POP_SPIKES = 6;
/** The colour of each sort of gate as it is taken. */
const TAKE_COLOURS: Record<TakeSort, string> = {
  good: TEAL,
  penalty: '#ff8a6a',
  weapon: '#ffc04d',
  special: '#c78bff',
};

/** How far a mark has spread: all of the way at once if motion is held down. */
function spreadOf(left: number, calm: boolean): number {
  return calm ? 1 : Math.min(1, 0.35 + (1 - left) * 1.3);
}

/** Draws each kill's pop: thin spikes bursting from where the demon stood. */
export function drawPops(
  context: CanvasRenderingContext2D,
  view: View,
  pops: readonly Pop[],
  calm: boolean,
): void {
  for (const pop of pops) {
    const left = pop.secondsLeft / POP_SECONDS;
    const centre = project(view, pop.x, pop.distance, pop.radius * 1.2);
    const reach = view.halfWidth * pop.radius * centre.scale * 2.3 * spreadOf(left, calm);

    context.globalAlpha = Math.min(0.85, left * 1.6);
    context.fillStyle = pop.colour;
    context.beginPath();
    for (let spike = 0; spike < POP_SPIKES; spike += 1) {
      const angle = (spike / POP_SPIKES) * Math.PI * 2 + pop.x * 9;
      const inner = reach * 0.4;

      context.moveTo(centre.x + Math.cos(angle - 0.15) * inner, centre.y + Math.sin(angle - 0.15) * inner);
      context.lineTo(centre.x + Math.cos(angle) * reach, centre.y + Math.sin(angle) * reach);
      context.lineTo(centre.x + Math.cos(angle + 0.15) * inner, centre.y + Math.sin(angle + 0.15) * inner);
      context.closePath();
    }
    context.fill();
  }
  context.globalAlpha = 1;
}

/**
 * Draws a bright outline spreading from a panel that has just gained a level.
 * The gate has come nearer since, at its own speed, which the outline follows.
 */
export function drawGatePulses(
  context: CanvasRenderingContext2D,
  view: View,
  pulses: readonly GatePulse[],
  calm: boolean,
): void {
  for (const pulse of pulses) {
    const left = pulse.secondsLeft / PULSE_SECONDS;
    const distance = pulse.distance - (PULSE_SECONDS - pulse.secondsLeft) * GATE_SPEED;
    if (distance <= 0) {
      continue;
    }
    const [leftX, rightX] = pulse.side < 0 ? LEFT_EDGES : RIGHT_EDGES;
    const foot = project(view, leftX, distance);
    const top = project(view, rightX, distance, GATE_HEIGHT);
    const grow = view.halfWidth * foot.scale * 0.14 * (spreadOf(left, calm) - 0.35);

    context.globalAlpha = left;
    context.strokeStyle = BONE;
    context.lineWidth = Math.max(2, view.halfWidth * foot.scale * 0.05 * left);
    context.strokeRect(foot.x - grow, top.y - grow, top.x - foot.x + grow * 2, foot.y - top.y + grow * 2);
  }
  context.globalAlpha = 1;
}

/**
 * Draws the flash of a taken gate: two rings on the floor about the hero and
 * short rising strokes, in the gate's colour. It stays about the hero and never
 * covers the whole screen.
 */
export function drawTakes(
  context: CanvasRenderingContext2D,
  view: View,
  takes: readonly Take[],
  calm: boolean,
): void {
  for (const take of takes) {
    const left = take.secondsLeft / TAKE_SECONDS;
    const centre = project(view, take.x, 0);
    const reach = view.halfWidth * 0.34 * spreadOf(left, calm);
    const rise = calm ? 0 : (1 - left) * view.halfWidth * 0.22;

    context.globalAlpha = left;
    context.lineCap = 'round';
    for (const [colour, width, size] of [
      [take.sort === 'special' ? VIOLET : '#1c0509', 0.045, 1],
      [TAKE_COLOURS[take.sort], 0.024, 1],
      [BONE, 0.012, 0.65],
    ] as const) {
      context.strokeStyle = colour;
      context.lineWidth = Math.max(2, view.halfWidth * width);
      context.beginPath();
      context.ellipse(centre.x, centre.y, reach * size, reach * size * 0.32, 0, 0, Math.PI * 2);
      context.stroke();
    }
    context.strokeStyle = TAKE_COLOURS[take.sort];
    context.lineWidth = Math.max(2, view.halfWidth * 0.018);
    context.beginPath();
    for (const [across, up] of [[-1, 0.1], [-0.65, 0.5], [0.65, 0.5], [1, 0.1]] as const) {
      const x = centre.x + across * reach;
      const y = centre.y - up * reach - rise;
      // A penalty's strokes point down, a good thing's up.
      context.moveTo(x, y);
      context.lineTo(x, y + (take.sort === 'penalty' ? 1 : -1) * view.halfWidth * 0.08);
    }
    context.stroke();
  }
  context.globalAlpha = 1;
}
