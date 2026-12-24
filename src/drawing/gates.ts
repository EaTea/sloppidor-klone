/**
 * Gates: two see-through panels standing across the corridor, each showing its
 * offer, with a bar along the foot filling towards its next level. Teal when
 * the offer is good, dark when it is a penalty.
 */
import { gateAmount, isGateFull, type Gate, type GatePair } from '../rules/gates';
import { BONE, INK, TEAL } from './colours';
import { amountText, upgradeName } from './gateText';
import { project, type View } from './projection';
import { fillPolygon } from './shapes';

/** Where each panel's edges are, leaving a gap down the middle. */
const LEFT_EDGES = [-1.08, -0.03] as const;
const RIGHT_EDGES = [0.03, 1.08] as const;

const GATE_HEIGHT = 0.8;

/** Draws one half of a pair. Sizes are in units of the corridor's half width there. */
function drawPanel(
  context: CanvasRenderingContext2D,
  view: View,
  pair: Readonly<GatePair>,
  gate: Readonly<Gate>,
  [leftX, rightX]: readonly [number, number],
): void {
  const footLeft = project(view, leftX, pair.distance);
  const footRight = project(view, rightX, pair.distance);
  const topLeft = project(view, leftX, pair.distance, GATE_HEIGHT);
  const topRight = project(view, rightX, pair.distance, GATE_HEIGHT);
  const unit = view.halfWidth * footLeft.scale;
  const width = footRight.x - footLeft.x;
  const middle = footLeft.x + width / 2;
  const amount = gateAmount(gate, pair.weapon);
  const isPenalty = amount < 0;

  context.globalAlpha = 0.82;
  fillPolygon(context, isPenalty ? INK : '#12705f', [footLeft, footRight, topRight, topLeft]);
  context.globalAlpha = 1;

  const progress = isGateFull(gate, pair.weapon) ? 1 : gate.hits / pair.hitsPerLevel;
  context.fillStyle = isPenalty ? BONE : TEAL;
  context.fillRect(footLeft.x, footLeft.y - unit * 0.07, width * progress, unit * 0.07);

  context.strokeStyle = isPenalty ? '#b98d7c' : TEAL;
  context.lineWidth = Math.max(1.5, unit * 0.03);
  context.strokeRect(topLeft.x, topLeft.y, width, footLeft.y - topLeft.y);

  context.fillStyle = BONE;
  context.textAlign = 'center';
  context.textBaseline = 'alphabetic';
  context.font = `bold ${unit * 0.36}px Georgia, serif`;
  context.fillText(amountText(gate.kind, amount), middle, footLeft.y - unit * 0.42);
  context.font = `bold ${unit * 0.19}px Georgia, serif`;
  // Squeezed if need be, so that a long name stays on its panel.
  const name = upgradeName(gate.kind, amount, pair.weapon);
  context.fillText(name, middle, footLeft.y - unit * 0.17, width * 0.94);
}

/** Draws both halves of a pair. Called by renderer.ts in depth order. */
export function drawGatePair(
  context: CanvasRenderingContext2D,
  view: View,
  pair: Readonly<GatePair>,
): void {
  drawPanel(context, view, pair, pair.left, LEFT_EDGES);
  drawPanel(context, view, pair, pair.right, RIGHT_EDGES);
}
