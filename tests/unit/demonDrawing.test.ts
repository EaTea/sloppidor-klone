/**
 * That the kinds of demon look different, in shape and in colour. Drawn on a
 * stand-in for the canvas that only notes what it is asked to draw.
 */
import { describe, expect, it } from 'vitest';
import { drawDemon } from '../../src/drawing/demons';
import { drawGatePair } from '../../src/drawing/gates';
import { computeView } from '../../src/drawing/projection';
import { DEMONS, type Demon, type DemonKind } from '../../src/rules/demons';
import type { GatePair } from '../../src/rules/gates';

const KINDS = Object.keys(DEMONS) as DemonKind[];
const VIEW = computeView(390, 780);

/** What was drawn: the outlines, the colours used, and the words written. */
interface Drawing {
  outlines: string[];
  colours: Set<unknown>;
  words: string[];
}

/** Runs some drawing code and notes what it draws. */
function record(draw: (context: CanvasRenderingContext2D) => void): Drawing {
  const drawing: Drawing = { outlines: [], colours: new Set(), words: [] };
  const context = new Proxy({} as Record<string, unknown>, {
    get: (properties, name: string) =>
      name in properties
        ? properties[name]
        : (...values: unknown[]) => {
            if (name === 'fillText') {
              drawing.words.push(String(values[0]));
            } else if (['moveTo', 'lineTo', 'quadraticCurveTo'].includes(name)) {
              drawing.outlines.push(`${name} ${values.join(' ')}`);
            }
            return { width: 10 };
          },
    set: (properties, name: string, value) => {
      if (name === 'fillStyle') {
        drawing.colours.add(value);
      }
      properties[name] = value;
      return true;
    },
  });

  draw(context as unknown as CanvasRenderingContext2D);
  return drawing;
}

/** Draws one demon of a kind, perhaps while it shows a hit. */
function drawn(kind: DemonKind, isHit = false): Drawing {
  const demon: Demon = {
    id: 1, kind, x: 0, laneX: 0, distance: 10, health: 9, fullHealth: 9, phase: 0,
  };
  const flashes = new Map(isHit ? [[1, 0.1]] : []);

  return record((context) => drawDemon(context, VIEW, demon, { walkSeconds: 0, flashes }));
}

describe('demons', () => {
  it.each([false, true])('have an outline of their own, showing a hit: %s', (isHit) => {
    // Without the numbers, so that a mere change of size does not count.
    const shapes = KINDS.map((kind) =>
      drawn(kind, isHit).outlines.map((line) => line.split(' ')[0]).join(),
    );

    expect(new Set(shapes).size).toBe(KINDS.length);
  });

  it('have a colour that no other kind has', () => {
    for (const kind of KINDS) {
      const others = KINDS.filter((other) => other !== kind).map((other) => drawn(other).colours);
      const own = [...drawn(kind).colours].filter((colour) =>
        others.every((colours) => !colours.has(colour)),
      );

      expect(own).not.toEqual([]);
    }
  });
});

describe('a weapon gate', () => {
  /** The words on a lance's gate that brings this second upgrade. */
  const wordsWith = (secondBonus: 'fireRate' | 'damage'): string[] => {
    const plain = { level: 0, hits: 0, isCursed: false };
    const pair: GatePair = {
      distance: 5,
      hitsPerLevel: 5,
      left: { ...plain, kind: 'weapon', weapon: 'lance', secondBonus },
      right: { ...plain, kind: 'health' },
      weapon: 'crossbow',
    };
    return record((context) => drawGatePair(context, VIEW, pair)).words;
  };

  it('says everything it brings', () => {
    expect(wordsWith('fireRate')).toEqual(
      expect.arrayContaining(['Lance', '+9 damage', '+12% fire rate']),
    );
    expect(wordsWith('damage')).toEqual(expect.arrayContaining(['Lance', '+18 damage']));
    expect(wordsWith('damage')).not.toContain('+12% fire rate');
  });
});
