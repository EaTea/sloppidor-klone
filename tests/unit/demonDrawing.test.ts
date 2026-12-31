/**
 * That the kinds of demon look different, in shape and in colour, and are kept
 * apart as stored pictures. Drawn on a stand-in for the canvas
 * (recordingCanvas.ts) that only notes what it is asked to draw.
 */
import { describe, expect, it, vi } from 'vitest';
import { WALL_SHIELD } from '../../src/drawing/bossLooks';
import { paler, SLIME, VENOM } from '../../src/drawing/colours';
import { drawDemon } from '../../src/drawing/demons';
import type { SpriteRecipe } from '../../src/drawing/demonSprites';
import {
  drawEnemyShotLanes,
  drawEnemyShots,
  drawMarkedLanes,
} from '../../src/drawing/enemyShots';
import { drawGatePair } from '../../src/drawing/gates';
import { computeView } from '../../src/drawing/projection';
import { drawShots } from '../../src/drawing/shots';
import { DEMONS, type Demon, type DemonKind } from '../../src/rules/demons';
import { STANDARD_DEMON_TRAITS, type DemonTraits } from '../../src/rules/demons/shared';
import type { GatePair } from '../../src/rules/gates';
import { createVolley, WEAPONS, type WeaponKind } from '../../src/rules/weapons';
import { recordCalls } from './recordingCanvas';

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
  const { calls, fills } = recordCalls(draw);

  return {
    colours: fills,
    words: calls.filter(({ name }) => name === 'fillText').map(({ values }) => String(values[0])),
    outlines: calls
      .filter(({ name }) => ['moveTo', 'lineTo', 'quadraticCurveTo'].includes(name))
      .map(({ name, values }) => `${name} ${values.join(' ')}`),
  };
}

/** A demon of a kind, ten ahead. */
function demonOf(kind: DemonKind, changes: Partial<Demon> = {}): Demon {
  return {
    id: 1, kind, x: 0, laneX: 0, distance: 10, health: 9, fullHealth: 9, phase: 0, ...changes,
  };
}

/** Draws one demon of a kind, perhaps while it shows a hit. */
function drawn(
  kind: DemonKind,
  isHit = false,
  changes: Partial<Demon> = {},
  traits: Partial<DemonTraits> = {},
): Drawing {
  const flashes = new Map(isHit ? [[1, 0.1]] : []);

  return record((context) =>
    drawDemon(context, VIEW, demonOf(kind, changes), {
      walkSeconds: 0,
      flashes,
      traits: { ...STANDARD_DEMON_TRAITS, ...traits },
    }),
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
      const { calls } = recordCalls((context) =>
        drawDemon(context, VIEW, demonOf('spitter', { secondsToNext }), {
          traits: STANDARD_DEMON_TRAITS,
          walkSeconds: 0,
          flashes: new Map(),
          calm,
        }),
      );
      const radii = calls
        .filter(({ name, values }) => name === 'ellipse' && values[0] === 0)
        .map(({ values }) => Number(values[2]));

      return Math.max(...radii);
    };

    expect(widest(0.1, false)).toBeGreaterThan(widest(0.5, false));
    expect(widest(0.5, false)).toBeGreaterThan(widest(2, false));
    expect(widest(0.1, true)).toBe(widest(0.6, true));
    expect(widest(0.6, true)).toBeGreaterThan(widest(2, true));
  });
});

describe('the stored pictures of demons', () => {
  /** The key that a demon's picture is kept under. */
  const keyOf = (kind: DemonKind, isHit = false, changes: Partial<Demon> = {}): string => {
    const stamp = vi.fn();
    recordCalls((context) =>
      drawDemon(context, VIEW, demonOf(kind, changes), {
        traits: STANDARD_DEMON_TRAITS,
        walkSeconds: 0,
        flashes: new Map(isHit ? [[1, 0.1]] : []),
        sprites: { newFrame: () => {}, stamp },
      }),
    );
    return (stamp.mock.calls[0]![1] as SpriteRecipe).key;
  };

  it('are never shared between kinds', () => {
    const stamped = KINDS.filter((kind) => !DEMONS[kind].boss);

    expect(new Set(stamped.map((kind) => keyOf(kind))).size).toBe(stamped.length);
  });

  it.each(KINDS.filter((kind) => !DEMONS[kind].boss))('show a hit %s apart', (kind) => {
    expect(keyOf(kind, true)).not.toBe(keyOf(kind));
  });

  it('differ for a shield whole, cracked and gone', () => {
    const keys = [36, 17, 0].map((shieldHealth) =>
      keyOf('shieldBearer', false, { fullHealth: 30, health: 30, shieldHealth }),
    );

    expect(new Set(keys).size).toBe(3);
  });
});

describe('bosses', () => {
  const BOSSES = ['bonecaller', 'bulwark', 'ossuaryKing'] as const;

  it.each(BOSSES)('turn the %s a little paler while it is hit, its outline kept', (kind) => {
    const glowing = record((context) =>
      drawDemon(context, VIEW, demonOf(kind), {
        traits: STANDARD_DEMON_TRAITS,
        walkSeconds: 0,
        flashes: new Map(),
        glows: new Map([[1, 1]]),
      }),
    );

    expect(glowing.outlines).toEqual(drawn(kind).outlines);
    expect(glowing.colours).not.toEqual(drawn(kind).colours);
  });

  it('pales a colour part of the way to bone', () => {
    expect(paler('#000000', 0)).toBe('rgb(0,0,0)');
    expect(paler('#000000', 1)).toBe('rgb(246,231,207)');
  });

  it('stand taller than any other demon', () => {
    /** How high above its feet a demon's outline goes, in pixels. */
    const heightOf = (kind: DemonKind): number => {
      const radius = DEMONS[kind].radius;
      const rises = drawn(kind).outlines.map((line) => -Number(line.split(' ').at(-1)));
      return Math.max(...rises) * radius;
    };
    const others = KINDS.filter((kind) => !DEMONS[kind].boss);

    for (const boss of BOSSES) {
      expect(heightOf(boss)).toBeGreaterThan(Math.max(...others.map(heightOf)));
    }
    expect(heightOf('ossuaryKing')).toBeGreaterThan(heightOf('bulwark'));
    expect(heightOf('ossuaryKing')).toBeGreaterThan(heightOf('bonecaller'));
  });

  it('show the Bulwark’s shield cracking and then gone', () => {
    const shield = (shieldHealth: number): Drawing =>
      drawn('bulwark', false, { fullHealth: 100, health: 100, shieldHealth });

    expect(shield(10).outlines.length).toBeGreaterThan(shield(35).outlines.length);
    expect(shield(35).colours).toContain(WALL_SHIELD);
    expect(shield(0).colours).not.toContain(WALL_SHIELD);
  });

  it('have the lanes of the next attack marked on the floor', () => {
    const marked = record((context) =>
      drawMarkedLanes(context, VIEW, [
        demonOf('bulwark', { boss: { attacks: 0, markedLanes: [-0.5, 0.5] } }),
      ]),
    );
    const unmarked = record((context) => drawMarkedLanes(context, VIEW, [demonOf('bulwark')]));

    expect(marked.outlines.filter((line) => line.startsWith('moveTo'))).toHaveLength(4);
    expect(unmarked.outlines).toEqual([]);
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
        createVolley(kind, true, WEAPONS[kind].baseStats, 0, () => 0.5),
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

describe('what a run changes about demons', () => {
  it.each([3, 2, 1, 0])('marks %s places for a summoner that calls that many grunts', (count) => {
    const marks = (gruntsPerCall: number): number => {
      const { calls } = recordCalls((context) =>
        drawDemon(context, VIEW, demonOf('summoner', { secondsToNext: 0.1 }), {
          walkSeconds: 0,
          flashes: new Map(),
          traits: { ...STANDARD_DEMON_TRAITS, gruntsPerCall },
        }),
      );
      return calls.filter(({ name }) => name === 'ellipse').length;
    };

    // Each place is a ring of two ovals, and nothing else changes with the count.
    expect(marks(count) - marks(0)).toBe(2 * count);
  });

  it('gives the King the look of the frenzy from the share the run has for it', () => {
    /** At 4 of 9 health: above the standard 30%, below a run's 60%. */
    const king = (kingFrenzyFromShare: number): Drawing =>
      drawn('ossuaryKing', false, { health: 4 }, { kingFrenzyFromShare });

    expect(king(0.3).colours).not.toContain(VENOM);
    expect(king(0.6).colours).toContain(VENOM);
  });
});
