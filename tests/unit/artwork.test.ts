/**
 * The finished art of shots, gates, kills and hurt: what each event makes, that
 * the looks differ, and that asking for less motion holds things still.
 */
import { describe, expect, it } from 'vitest';
import { SLIME, VENOM } from '../../src/drawing/colours';
import { sizeFor } from '../../src/drawing/demonSprites';
import {
  createEffects,
  hurtFlashAlpha,
  MAX_POPS,
  MAX_PULSES,
  MAX_TAKES,
  POP_SECONDS,
  updateEffects,
  type Effects,
} from '../../src/drawing/effects';
import { drawFrame } from '../../src/drawing/gateFrames';
import { HIT_STYLES } from '../../src/drawing/hitStyles';
import { drawGatePulses, drawPops, drawTakes } from '../../src/drawing/marks';
import { drawMuzzleFlash } from '../../src/drawing/muzzleFlash';
import { drawParticles } from '../../src/drawing/particles';
import { computeView } from '../../src/drawing/projection';
import { boldnessOf, drawShots } from '../../src/drawing/shots';
import { DEMONS, type DemonKind } from '../../src/rules/demons';
import type { GameEvent } from '../../src/rules/game';
import { createSeededRandom } from '../../src/rules/random';
import { createVolley, WEAPONS, type WeaponKind } from '../../src/rules/weapons';
import { recordCalls, type Call } from './recordingCanvas';

const VIEW = computeView(390, 780);
const KINDS = Object.keys(DEMONS) as DemonKind[];
const WEAPON_KINDS = Object.keys(WEAPONS) as WeaponKind[];

/** Fresh effects with a repeatable chance. */
const freshEffects = (): Effects => createEffects(createSeededRandom(3));

/** A demon of a kind dying down the corridor. */
const killOf = (kind: DemonKind): GameEvent => ({
  type: 'demonKilled',
  demonId: 1,
  kind,
  x: 0.2,
  distance: 6,
});

/** A gate being taken. */
const taken = (kind: 'damage' | 'special' | 'weapon', amount: number): GameEvent => ({
  type: 'gateTaken',
  kind,
  weapon: 'lance',
  amount,
  x: 0,
});

/** What was drawn, as text without the numbers: its shape. */
const shapeOf = (calls: readonly Call[]): string => calls.map((call) => call.name).join();

describe('kills and hits', () => {
  it('pop where the demon stood, bigger for a bigger one, and are soon gone', () => {
    const effects = freshEffects();
    updateEffects(effects, [killOf('grunt'), killOf('brute')], 0.01);

    const [grunt, brute] = effects.pops;
    expect(brute!.radius).toBeGreaterThan(grunt!.radius);
    updateEffects(effects, [], POP_SECONDS);
    expect(effects.pops).toEqual([]);
  });

  it('never keep more pops than the cap', () => {
    const effects = freshEffects();
    updateEffects(effects, Array.from({ length: 40 }, () => killOf('grunt')), 0.01);

    expect(effects.pops).toHaveLength(MAX_POPS);
  });

  it('leave the bosses to their falls, without a pop', () => {
    const effects = freshEffects();
    updateEffects(effects, [killOf('bulwark')], 0.01);

    expect(effects.pops).toEqual([]);
    expect(effects.falls).toHaveLength(1);
  });

  it.each(KINDS)('throw no bits in the colour of enemy shots from a %s', (kind) => {
    const { hit, body, extra } = HIT_STYLES[kind];

    expect([hit.colour, body.colour, extra.colour]).not.toContain(VENOM);
  });

  it('keep the splitter’s colour for the splitter and its pieces', () => {
    const slimy = KINDS.filter((kind) => HIT_STYLES[kind].body.colour === SLIME);

    expect(slimy).toEqual(['splitter', 'splitling']);
  });

  it('throw sparks off iron, shards off the hooded and gobs off slime', () => {
    expect(HIT_STYLES.shieldBearer.hit.shape).toBe('spark');
    expect(HIT_STYLES.grunt.hit.shape).toBe('shard');
    expect(HIT_STYLES.splitter.hit.shape).toBe('glob');
  });

  it('give far particles a square and near ones their shape', () => {
    const effects = freshEffects();
    updateEffects(effects, [killOf('grunt')], 0);
    const drawn = (distance: number): string[] => {
      const particles = effects.particles.map((particle) => ({ ...particle, distance }));
      return recordCalls((context) => drawParticles(context, VIEW, particles, false)).calls.map(
        (call) => call.name,
      );
    };

    expect(drawn(40)).toContain('fillRect');
    expect(drawn(40)).not.toContain('lineTo');
    expect(drawn(0)).toContain('lineTo');
  });
});

describe('gates', () => {
  it.each([
    ['damage', 5, 'good'],
    ['damage', -5, 'penalty'],
    ['weapon', 5, 'weapon'],
    ['special', 0, 'special'],
  ] as const)('flash about the hero as a %s gate of %i is taken: %s', (kind, amount, sort) => {
    const effects = freshEffects();
    updateEffects(effects, [taken(kind, amount)], 0.01);

    expect(effects.takes[0]?.sort).toBe(sort);
  });

  it('pulse on the side that gained a level, up to a cap', () => {
    const effects = freshEffects();
    const levelled = (x: number): GameEvent => ({
      type: 'gateLevelledUp',
      kind: 'damage',
      weapon: 'crossbow',
      amount: 4,
      x,
      distance: 12,
    });
    updateEffects(effects, [levelled(-0.5), levelled(0.5)], 0.01);
    expect(effects.pulses.map((pulse) => pulse.side)).toEqual([-1, 1]);

    updateEffects(effects, Array.from({ length: 30 }, () => levelled(0.5)), 0.01);
    expect(effects.pulses).toHaveLength(MAX_PULSES);
    updateEffects(effects, Array.from({ length: 9 }, () => taken('damage', 1)), 0.01);
    expect(effects.takes).toHaveLength(MAX_TAKES);
  });

  it('have a frame of their own shape for each sort', () => {
    const panel = { left: 10, top: 10, width: 100, foot: 90, unit: 100 };
    const shapes = (['upgrade', 'penalty', 'weapon', 'special'] as const).map((sort) =>
      shapeOf(recordCalls((context) => drawFrame(context, panel, sort, '#fff')).calls),
    );

    expect(new Set(shapes).size).toBe(4);
  });
});

describe('less motion', () => {
  /** The pops, pulses and takes drawn when this much of their time has gone. */
  const marksAfter = (seconds: number, calm: boolean): unknown[][] => {
    const effects = freshEffects();
    updateEffects(
      effects,
      [
        killOf('grunt'),
        taken('damage', 3),
        {
          type: 'gateLevelledUp',
          kind: 'damage',
          weapon: 'crossbow',
          amount: 4,
          x: 0,
          distance: 20,
        },
      ],
      0,
    );
    updateEffects(effects, [], seconds);

    return recordCalls((context) => {
      drawPops(context, VIEW, effects.pops, calm);
      drawTakes(context, VIEW, effects.takes, calm);
    }).calls.map((call) => call.values);
  };

  it('holds the marks at their full size, so that they only fade', () => {
    expect(marksAfter(0.02, true)).toEqual(marksAfter(0.12, true));
    expect(marksAfter(0.02, false)).not.toEqual(marksAfter(0.12, false));
  });

  it('does not swell a gate’s pulse', () => {
    const widthAt = (secondsLeft: number, calm: boolean): number => {
      const pulses = [{ side: 1 as const, distance: 20, secondsLeft }];
      const { calls } = recordCalls((context) => drawGatePulses(context, VIEW, pulses, calm));
      const box = calls.find((call) => call.name === 'strokeRect')!.values as number[];
      // Compared with the panel's own growth as it nears, by its height.
      return box[2]! / box[3]!;
    };

    expect(widthAt(0.25, true)).toBeCloseTo(widthAt(0.1, true), 1);
  });
});

describe('getting hurt', () => {
  it('starts no new flash until the last has gone, so at most three a second', () => {
    const effects = freshEffects();
    const hit: GameEvent = { type: 'enemyShotHitHero', x: 0, hurt: 5 };
    let flashes = 0;
    // Hit on every step for a whole second.
    for (let step = 0; step < 60; step += 1) {
      const before = hurtFlashAlpha(effects, false);
      updateEffects(effects, [hit], 1 / 60);
      flashes += hurtFlashAlpha(effects, false) > before ? 1 : 0;
    }

    expect(flashes).toBeGreaterThan(0);
    expect(flashes).toBeLessThanOrEqual(3);
  });
});

describe('shots', () => {
  it.each(WEAPON_KINDS)('draws the %s bolder once its damage is upgraded', (weapon) => {
    const [shot] = createVolley(weapon, false, WEAPONS[weapon].baseStats, 0, () => 0.5);
    const strong = { ...shot!, damage: shot!.damage * 6 };

    expect(boldnessOf(shot!)).toBe(1);
    expect(boldnessOf(strong)).toBeGreaterThan(1.3);
    expect(boldnessOf({ ...shot!, damage: shot!.damage * 1000 })).toBeLessThanOrEqual(1.7);
  });

  it.each(WEAPON_KINDS)('draws the %s thinner once a gate weakens it', (weapon) => {
    for (const hasSpecial of [false, true]) {
      const { baseStats } = WEAPONS[weapon];
      // Far enough off that the least sizes of pellets and flasks come into it.
      for (const distance of [8, 30]) {
        for (const fired of createVolley(weapon, hasSpecial, baseStats, 0, () => 0.5)) {
          const shot = { ...fired, distance };
          const weakened = { ...shot, isWeakened: true };
          const drawn = (which: typeof shot) =>
            recordCalls((context) => drawShots(context, VIEW, [which], true)).calls;

          // Plainly thinner, and not only by a hair.
          expect(boldnessOf(weakened)).toBeLessThan(boldnessOf(shot) * 0.7);
          expect(drawn(weakened)).not.toEqual(drawn(shot));
        }
      }
    }
  });

  it('makes the whole of a weakened sickle smaller, not only its trail', () => {
    const [sickle] = createVolley('graveSickle', false, WEAPONS.graveSickle.baseStats, 0, () => 0.5);
    const sizeOf = (isWeakened: boolean): number =>
      recordCalls((context) =>
        drawShots(context, VIEW, [{ ...sickle!, distance: 8, isWeakened }], true),
      ).calls.find((call) => call.name === 'scale')!.values[0] as number;

    expect(sizeOf(true)).toBeCloseTo(sizeOf(false) * 0.6);
  });

  it('thins a weakened half of a split bolt', () => {
    const [bolt] = createVolley('crossbow', false, WEAPONS.crossbow.baseStats, 0, () => 0.5);
    const widthsOf = (isWeakened: boolean): unknown[] => {
      const half = { ...bolt!, form: 'splinter' as const, distance: 1, isWeakened };
      const { calls } = recordCalls((context) => drawShots(context, VIEW, [half], true));

      return calls.filter((call) => call.name === 'stroke').map((call) => call.lineWidth);
    };

    expect(widthsOf(true)).not.toEqual(widthsOf(false));
  });

  it('gives each weapon’s shots a look of their own', () => {
    const shapes = WEAPON_KINDS.map((weapon) => {
      const shots = createVolley(weapon, false, { ...WEAPONS[weapon].baseStats }, 0, () => 0.5);
      return shapeOf(recordCalls((context) => drawShots(context, VIEW, shots, false)).calls);
    });

    expect(new Set(shapes).size).toBe(WEAPON_KINDS.length);
  });

  it('draws one trail for a whole volley of pellets, so that they do not pile up', () => {
    const stats = { ...WEAPONS.scattergun.baseStats, shotsPerVolley: 12 };
    const shots = createVolley('scattergun', false, stats, 0, () => 0.5);
    const { calls } = recordCalls((context) => drawShots(context, VIEW, shots, false));

    expect(calls.filter((call) => call.name === 'stroke')).toHaveLength(1);
  });

  it('flashes each weapon in its own way, and not once the kick has eased', () => {
    const flash = (weapon: WeaponKind, recoil: number): string =>
      shapeOf(recordCalls((context) => drawMuzzleFlash(context, weapon, recoil)).calls);

    expect(new Set(WEAPON_KINDS.map((weapon) => flash(weapon, 1))).size).toBe(WEAPON_KINDS.length);
    // No recoil is what people who ask for less motion are given.
    expect(flash('crossbow', 0)).toBe('');
    expect(flash('lance', 0.2)).toBe('');
  });
});

describe('stored pictures', () => {
  it('are made at the exact size when small, and only shrunk when large', () => {
    expect(sizeFor(10.4)).toBe(10);
    for (const radius of [25, 60, 143]) {
      expect(sizeFor(radius)).toBeGreaterThanOrEqual(radius);
      expect(sizeFor(radius)).toBeLessThan(radius * 1.11);
    }
  });
});
