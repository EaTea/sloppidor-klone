/**
 * That the kinds of demon look different, in shape and in colour. Drawn on a
 * stand-in for the canvas that only notes what it is asked to draw.
 */
import { describe, expect, it } from 'vitest';
import { SLIME, VENOM } from '../../src/drawing/colours';
import { drawDemon } from '../../src/drawing/demons';
import { drawEnemyShotLanes, drawEnemyShots } from '../../src/drawing/enemyShots';
import { drawGatePair } from '../../src/drawing/gates';
import { computeView } from '../../src/drawing/projection';
import { drawShots } from '../../src/drawing/shots';
import { DEMONS, type Demon, type DemonKind } from '../../src/rules/demons';
import type { GatePair } from '../../src/rules/gates';
import { createVolley, WEAPONS, type WeaponKind } from '../../src/rules/weapons';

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

/** A demon of a kind, ten ahead. */
function demonOf(kind: DemonKind, changes: Partial<Demon> = {}): Demon {
  return {
    id: 1, kind, x: 0, laneX: 0, distance: 10, health: 9, fullHealth: 9, phase: 0, ...changes,
  };
}

/** Draws one demon of a kind, perhaps while it shows a hit. */
function drawn(kind: DemonKind, isHit = false, changes: Partial<Demon> = {}): Drawing {
  const flashes = new Map(isHit ? [[1, 0.1]] : []);

  return record((context) =>
    drawDemon(context, VIEW, demonOf(kind, changes), { walkSeconds: 0, flashes }),
  );
}

/** The kinds that share a colour on purpose: a splitter and its pieces. */
const isFamily = (kind: DemonKind, other: DemonKind): boolean =>
  [kind, other].every((name) => name === 'splitter' || name === 'splitling');

describe('demons', () => {
  it.each([false, true])('have an outline of their own, showing a hit: %s', (isHit) => {
    // Without the numbers, so that a mere change of size does not count.
    const shapes = KINDS.map((kind) =>
      drawn(kind, isHit).outlines.map((line) => line.split(' ')[0]).join(),
    );

    expect(new Set(shapes).size).toBe(KINDS.length);
  });

  it.each(KINDS)('keep the %s’s own outline while it shows a hit', (kind) => {
    expect(drawn(kind, true).outlines).toEqual(drawn(kind).outlines);
  });

  it('have a colour that no other kind has, but for a splitter and its pieces', () => {
    for (const kind of KINDS) {
      const others = KINDS.filter((other) => other !== kind && !isFamily(kind, other)).map(
        (other) => drawn(other).colours,
      );
      const own = [...drawn(kind).colours].filter((colour) =>
        others.every((colours) => !colours.has(colour)),
      );

      expect(own).not.toEqual([]);
    }
  });

  it('gives the splitlings the splitter’s colour', () => {
    expect(drawn('splitter').colours).toContain(SLIME);
    expect(drawn('splitling').colours).toContain(SLIME);
  });

  it('drops the shield from the shield bearer once broken, and cracks it before', () => {
    const lines = (shieldHealth: number): number =>
      drawn('shieldBearer', false, { fullHealth: 30, health: 30, shieldHealth }).outlines.length;

    expect(lines(17)).toBeGreaterThan(lines(36));
    expect(lines(0)).toBeLessThan(lines(36));
  });

  it('shows a spitter’s wind-up, all at once if less motion is asked for', () => {
    /** The widest circle drawn: the glow of the mouth. */
    const widest = (secondsToNext: number, calm: boolean): number => {
      const radii: number[] = [];
      const context = new Proxy({} as Record<string, unknown>, {
        get: (properties, name: string) =>
          name in properties
            ? properties[name]
            : (...values: number[]) => {
                if (name === 'ellipse' && values[0] === 0) {
                  radii.push(values[2]!);
                }
              },
      });
      drawDemon(
        context as unknown as CanvasRenderingContext2D,
        VIEW,
        demonOf('spitter', { secondsToNext }),
        { walkSeconds: 0, flashes: new Map(), calm },
      );
      return Math.max(...radii);
    };

    expect(widest(0.1, false)).toBeGreaterThan(widest(0.5, false));
    expect(widest(0.5, false)).toBeGreaterThan(widest(2, false));
    expect(widest(0.1, true)).toBe(widest(0.6, true));
    expect(widest(0.6, true)).toBeGreaterThan(widest(2, true));
  });
});

describe('enemy shots', () => {
  /** Draws one enemy shot at a distance, with its lane. */
  const shotAt = (distance: number): Drawing =>
    record((context) => {
      const shots = [{ x: 0, distance, speed: 11, hurt: 8, radius: 0.06 }];
      drawEnemyShotLanes(context, VIEW, shots);
      drawEnemyShots(context, VIEW, shots);
    });

  it('are a colour that no shot of the hero’s has, with a lane marked on the floor', () => {
    const hero = record((context) => {
      const shots = (Object.keys(WEAPONS) as WeaponKind[]).flatMap((kind) =>
        createVolley(kind, true, WEAPONS[kind].baseStats, 0),
      );
      drawShots(context, VIEW, shots, false);
    });

    expect(shotAt(10).colours).toContain(VENOM);
    expect(hero.colours).not.toContain(VENOM);
    expect(shotAt(10).outlines.some((line) => line.startsWith('lineTo'))).toBe(true);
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
