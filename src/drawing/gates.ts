/**
 * Gates: two see-through panels standing across the corridor, each showing its
 * offer in a frame (gateFrames.ts), with a bar along the foot filling towards its
 * next level. Teal for a good upgrade, dark for a penalty, pale parchment with
 * the weapon's silhouette for another weapon, and violet for a special upgrade.
 */
import { gateAmount, isGateFull, type Gate, type GatePair } from '../rules/gates';
import { amountAtLevel } from '../rules/upgrades';
import { WEAPONS } from '../rules/weapons';
import { BONE, INK, TEAL, VIOLET } from './colours';
import { TEXT_FONT } from './fonts';
import { amountText, upgradeName } from './gateText';
import { drawFillBar, drawFrame, type GateSort } from './gateFrames';
import { GATE_HEIGHT, LEFT_EDGES, RIGHT_EDGES } from './gateShape';
import { drawWeaponIcon } from './heldWeapons';
import { project, type View } from './projection';
import { fillPolygon } from './shapes';

/** The colours that tell the sorts of gate apart. */
interface PanelColours {
  sort: GateSort;
  fill: string;
  /** A second, lighter shade across the top of the panel. */
  lit: string;
  edge: string;
  bar: string;
  text: string;
}

const COLOURS = {
  upgrade: { sort: 'upgrade', fill: '#12705f', lit: '#178571', edge: TEAL, bar: TEAL, text: BONE },
  penalty: { sort: 'penalty', fill: INK, lit: '#3a1218', edge: '#d18b76', bar: '#ff8a6a', text: BONE },
  weapon: { sort: 'weapon', fill: BONE, lit: '#fff8ec', edge: '#ffb52e', bar: '#c2641a', text: INK },
  special: { sort: 'special', fill: VIOLET, lit: '#6c3299', edge: '#d7a8ff', bar: '#e3bfff', text: BONE },
} satisfies Record<string, PanelColours>;

/** Where on a panel its words go. */
interface Panel {
  middle: number;
  foot: number;
  width: number;
  unit: number;
}

/** A line of words `height` above the foot, squeezed if need be to stay on. */
function write(
  context: CanvasRenderingContext2D,
  panel: Panel,
  words: string,
  height: number,
  size: number,
): void {
  // Grenze runs small for its point size, so it is set a little larger.
  context.font = `700 ${panel.unit * size * 1.15}px ${TEXT_FONT}`;
  const y = panel.foot - panel.unit * height;

  // A shadow under pale words, so that they stand off the panel.
  if (context.fillStyle !== INK) {
    const ink = context.fillStyle;
    const drop = Math.max(1, panel.unit * 0.012);

    context.fillStyle = INK;
    context.fillText(words, panel.middle + drop, y + drop, panel.width * 0.94);
    context.fillStyle = ink;
  }
  context.fillText(words, panel.middle, y, panel.width * 0.94);
}

/** The words (and, for a weapon, the picture) on a gate. */
function drawOffer(
  context: CanvasRenderingContext2D,
  panel: Panel,
  gate: Readonly<Gate>,
  pair: Readonly<GatePair>,
): void {
  const { middle, foot, width, unit } = panel;
  const amount = gateAmount(gate, pair.weapon);

  switch (gate.kind) {
    case 'weapon': {
      drawWeaponIcon(context, gate.weapon, {
        x: middle,
        y: foot - unit * 0.66,
        width: width * 0.8,
        height: unit * 0.2,
      });
      context.fillStyle = INK;
      write(context, panel, WEAPONS[gate.weapon].name, 0.385, 0.19);
      write(context, panel, `${amountText('damage', amount)} damage`, 0.25, 0.13);
      if (gate.secondBonus === 'fireRate') {
        const fireRate = amountAtLevel(gate.weapon, 'fireRate', gate.level, false);

        write(context, panel, `${amountText('fireRate', fireRate)} fire rate`, 0.12, 0.13);
      }
      break;
    }
    case 'special': {
      // Two words to a line each, to be as big as they can.
      const [first = '', second = ''] = WEAPONS[pair.weapon].special.name.split(' ');
      write(context, panel, '★', 0.57, 0.2);
      write(context, panel, first, 0.35, 0.23);
      write(context, panel, second, 0.13, 0.23);
      break;
    }
    default:
      write(context, panel, amountText(gate.kind, amount), 0.42, 0.36);
      write(context, panel, upgradeName(gate.kind, amount, pair.weapon), 0.17, 0.19);
  }
}

/** The colours of a gate as it stands. */
function coloursOf(gate: Readonly<Gate>, pair: Readonly<GatePair>): PanelColours {
  if (gate.kind === 'weapon' || gate.kind === 'special') {
    return COLOURS[gate.kind];
  }
  return gateAmount(gate, pair.weapon) < 0 ? COLOURS.penalty : COLOURS.upgrade;
}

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
  const colours = coloursOf(gate, pair);

  context.globalAlpha = gate.kind === 'weapon' ? 0.92 : 0.84;
  fillPolygon(context, colours.fill, [footLeft, footRight, topRight, topLeft]);
  // The lit upper part, cut on a slant.
  const height = footLeft.y - topLeft.y;
  fillPolygon(context, colours.lit, [
    topLeft,
    topRight,
    { x: topRight.x, y: topRight.y + height * 0.16 },
    { x: topLeft.x, y: topLeft.y + height * 0.34 },
  ]);
  context.globalAlpha = 1;

  const isFull = isGateFull(gate, pair.weapon);
  const panel = { left: footLeft.x, top: topLeft.y, width, foot: footLeft.y, unit };
  drawFillBar(context, panel, isFull ? 1 : gate.hits / pair.hitsPerLevel, isFull, colours.bar);
  drawFrame(context, panel, colours.sort, colours.edge);

  context.fillStyle = colours.text;
  context.textAlign = 'center';
  context.textBaseline = 'alphabetic';
  drawOffer(context, { middle, foot: footLeft.y, width, unit }, gate, pair);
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
