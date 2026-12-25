/**
 * The frame round a gate's panel and the bar along its foot. A post of bone
 * stands at each side under a carved lintel, which also says what sort of gate it
 * is by its shape, without colour. Drawn by gates.ts, outside the words.
 *
 *    good           penalty          weapon           special
 *    ___<>___       _________        _<>__<>__<>_     ___*___*___
 *   O|      |O     O|vvvvvvv|O      O|         |O    O|         |O
 *   O|______|O     O|_______|O      O|_________|O    O|_________|O
 */
import { BONE, FIRE, INK, TEAL } from './colours';
import { fillOval, fillPolygon, type Point } from './shapes';

export type GateSort = 'upgrade' | 'penalty' | 'weapon' | 'special';

/** A panel on screen, `unit` being the corridor's half width there, in pixels. */
export interface PanelBox {
  left: number;
  top: number;
  width: number;
  foot: number;
  unit: number;
}

/** A four-pointed star, or a diamond if `waist` is large. */
function star(
  context: CanvasRenderingContext2D,
  colour: string,
  { x, y }: Point,
  size: number,
  waist: number,
): void {
  const points = Array.from({ length: 8 }, (_unused, index) => {
    const angle = (index / 8) * Math.PI * 2;
    const reach = index % 2 === 0 ? size : size * waist;

    return { x: x + Math.cos(angle) * reach, y: y + Math.sin(angle) * reach };
  });
  fillPolygon(context, colour, points);
}

/**
 * Fills the bar along a panel's foot: a dark track the whole width, filled
 * `share` of the way, with a bright end. A full gate's bar is gold.
 */
export function drawFillBar(
  context: CanvasRenderingContext2D,
  { left, width, foot, unit }: PanelBox,
  share: number,
  isFull: boolean,
  colour: string,
): void {
  const height = unit * 0.085;
  const filled = width * Math.max(0, Math.min(1, share));

  context.fillStyle = INK;
  context.fillRect(left, foot - height, width, height);
  context.fillStyle = isFull ? '#ffd75a' : colour;
  context.fillRect(left, foot - height * 0.85, filled, height * 0.7);
  if (!isFull && filled > 0) {
    context.fillStyle = '#ffffff';
    context.fillRect(left + filled - unit * 0.025, foot - height, unit * 0.025, height);
  }
}

/** The posts at a panel's sides: a shaft of bone with a knob at top and foot. */
function drawPosts(context: CanvasRenderingContext2D, panel: PanelBox): void {
  const { left, width, top, foot, unit } = panel;
  const thick = Math.max(1.5, unit * 0.034);

  for (const x of [left, left + width]) {
    context.fillStyle = INK;
    context.fillRect(x - thick * 0.9, top, thick * 1.8, foot - top);
    context.fillStyle = BONE;
    context.fillRect(x - thick * 0.5, top, thick, foot - top);
    for (const y of [top, foot - thick * 0.8]) {
      fillOval(context, INK, { x, y }, thick * 1.35, thick * 1.35);
      fillOval(context, BONE, { x, y }, thick, thick);
    }
  }
}

/** Draws the posts, the lintel with the sort's own carving, and the edge. */
export function drawFrame(
  context: CanvasRenderingContext2D,
  panel: PanelBox,
  sort: GateSort,
  edge: string,
): void {
  const { left, width, top, foot, unit } = panel;
  const beam = Math.max(2, unit * 0.06);
  const middle = left + width / 2;

  context.strokeStyle = edge;
  context.lineWidth = Math.max(1.5, unit * 0.028);
  context.strokeRect(left, top, width, foot - top);

  // The lintel: a slab of stone in the gate's edge colour.
  context.fillStyle = INK;
  context.fillRect(left - 1, top - beam - 1, width + 2, beam + 2);
  context.fillStyle = sort === 'weapon' ? FIRE : edge;
  context.fillRect(left, top - beam, width, beam);
  context.fillStyle = BONE;
  context.fillRect(left, top - beam, width, beam * 0.28);

  switch (sort) {
    case 'upgrade':
      // A keystone.
      star(context, INK, { x: middle, y: top - beam * 0.6 }, beam * 1.3, 0.72);
      star(context, TEAL, { x: middle, y: top - beam * 0.6 }, beam * 0.9, 0.72);
      break;
    case 'penalty':
      // Teeth hanging from it.
      context.fillStyle = edge;
      context.beginPath();
      for (let tooth = 0; tooth < 6; tooth += 1) {
        const x = left + (width * (tooth + 0.5)) / 6;
        context.moveTo(x - width * 0.05, top);
        context.lineTo(x + width * 0.05, top);
        context.lineTo(x, top + beam * 1.3);
      }
      context.fill();
      break;
    case 'weapon':
      // Three gold studs standing on it.
      for (const at of [0.2, 0.5, 0.8]) {
        const centre = { x: left + width * at, y: top - beam };
        star(context, INK, centre, beam * 1.25, 0.72);
        star(context, FIRE, centre, beam * 0.85, 0.72);
      }
      break;
    case 'special':
      // Two stars rising above it.
      for (const at of [0.25, 0.75]) {
        const centre = { x: left + width * at, y: top - beam * 1.3 };
        star(context, INK, centre, beam * 2, 0.34);
        star(context, edge, centre, beam * 1.5, 0.34);
      }
      break;
  }
  drawPosts(context, panel);
}
