/** The bone sling's look and sound: its bones and their trails, the sling, the rattle. */
import { describe, expect, it } from 'vitest';
import { boneTrail } from '../../src/drawing/boneTrail';
import { BONE, FIRE, TEAL } from '../../src/drawing/colours';
import { drawHeldWeapon, drawWeaponIcon } from '../../src/drawing/heldWeapons';
import { drawMuzzleFlash } from '../../src/drawing/muzzleFlash';
import { computeView } from '../../src/drawing/projection';
import { drawShots } from '../../src/drawing/shots';
import { createVolley, WEAPONS, type Shot } from '../../src/rules/weapons';
import { SHOT_START_DISTANCE } from '../../src/rules/world';
import { MIN_GAP_SECONDS } from '../../src/sound/soundCues';
import { SOUNDS } from '../../src/sound/soundBank';
import { recordCalls, type Call } from './recordingCanvas';

const VIEW = computeView(390, 700);

/** A bone 8 away, flying right from the middle, with anything about it changed. */
function bone(changes: Partial<Shot> = {}, hasSpecial = false): Shot {
  const [, shot] = createVolley('boneSling', hasSpecial, WEAPONS.boneSling.baseStats, 0, () => 0.5);

  return { ...shot!, x: 0.2, distance: 8, drift: 0.055, ...changes };
}

/** Everything drawn for one bone. */
const drawn = (shot: Shot, calm = false) =>
  recordCalls((context) => drawShots(context, VIEW, [shot], calm));

/**
 * The knobs of the drawn bone, filling only: the second half of the arcs that
 * come before any teal mark, each as its middle and radius.
 */
function knobs(calls: readonly Call[]): { x: number; y: number; radius: number }[] {
  const arcs = calls
    .filter((call) => call.name === 'arc' && call.values[3] === 0)
    .map((call) => call.values as number[]);

  return arcs.slice(4, 8).map(([x, y, radius]) => ({ x: x!, y: y!, radius: radius! }));
}

/** Which way the bone lies, from one end's middle to the other's. */
function lie(calls: readonly Call[]): number {
  const [first, second, third, fourth] = knobs(calls);

  return Math.atan2(
    third!.y + fourth!.y - first!.y - second!.y,
    third!.x + fourth!.x - first!.x - second!.x,
  );
}

const length = (calls: readonly Call[]): number => {
  const [first, , third] = knobs(calls);
  return Math.hypot(third!.x - first!.x, third!.y - first!.y);
};

describe('the trail of a bone', () => {
  it('is a straight line back where there was no bounce', () => {
    const [head, tail, ...rest] = boneTrail(0, 0.1, 10, 3);

    expect(rest).toEqual([]);
    expect(head).toEqual({ x: 0, distance: 10, isBounce: false });
    expect(tail).toMatchObject({ distance: 7, isBounce: false });
    expect(tail!.x).toBeCloseTo(-0.3);
  });

  it.each([1, -1])('bends at the wall it has just bounced off (side %i)', (side) => {
    // One unit of distance ago it was at the wall, coming the other way.
    const [, corner, tail] = boneTrail(side * 0.9, side * -0.1, 10, 3);

    expect(corner).toEqual({ x: side, distance: 9, isBounce: true });
    expect(tail!.x).toBeCloseTo(side * 0.8);
    expect(tail!.distance).toBe(7);
  });

  it('marks a bounce made this very instant', () => {
    const [, corner] = boneTrail(1, -0.1, 10, 3);

    expect(corner).toEqual({ x: 1, distance: 10, isBounce: true });
  });

  it('follows more than one bounce', () => {
    const points = boneTrail(0, 1, 10, 4);

    expect(points.map((point) => point.x)).toEqual([0, -1, 1, 0]);
    expect(points.filter((point) => point.isBounce)).toHaveLength(2);
  });

  it('is nothing for a bone not yet flown, and straight for one that does not drift', () => {
    expect(boneTrail(0.4, 0.1, 0.5, 0).map((point) => point.x)).toEqual([0.4, 0.4]);
    expect(boneTrail(0.4, 0, 9, 3).map((point) => point.x)).toEqual([0.4, 0.4]);
  });
});

describe('a slung bone', () => {
  it('is bone with two knobs at each end', () => {
    const picture = drawn(bone());

    expect(picture.fills).toContain(BONE);
    expect(knobs(picture.calls)).toHaveLength(4);
  });

  it('tumbles as it flies, the two of a pair opposite ways', () => {
    expect(lie(drawn(bone({ distance: 8 })).calls)).not.toBeCloseTo(
      lie(drawn(bone({ distance: 9 })).calls),
    );
    expect(lie(drawn(bone()).calls)).not.toBeCloseTo(lie(drawn(bone({ drift: -0.055 })).calls));
  });

  it('does not tumble with less motion, but lies the way it goes', () => {
    const rightwards = (distance: number) => lie(drawn(bone({ distance }), true).calls);
    const leftwards = lie(drawn(bone({ drift: -0.055 }), true).calls);

    // The same for any distance, but for how perspective leans it.
    expect(Math.abs(rightwards(8) - rightwards(9))).toBeLessThan(0.05);
    // Up the screen, leaning to the side it drifts to.
    expect(rightwards(8)).toBeLessThan(0);
    expect(leftwards).toBeLessThan(rightwards(8));
  });

  it('leaves a spark on the wall only just after a bounce, calm or not', () => {
    for (const calm of [false, true]) {
      expect(drawn(bone({ x: 0.95, drift: -0.055 }), calm).colours).toContain(FIRE);
      expect(drawn(bone(), calm).colours).not.toContain(FIRE);
    }
  });

  it('has a faint trail, no longer than it has flown', () => {
    const strokes = (distance: number) =>
      drawn(bone({ distance })).calls.filter((call) => call.name === 'lineTo').slice(0, 2);
    const trailLength = (distance: number) => {
      const [head, tail] = strokes(distance).map((call) => call.values as number[]);
      return Math.hypot(tail![0]! - head![0]!, tail![1]! - head![1]!);
    };

    expect(trailLength(8)).toBeGreaterThan(10);
    expect(trailLength(SHOT_START_DISTANCE)).toBeCloseTo(0);
  });

  it('hardly grows far off, however often it has bounced', () => {
    const farOff = drawn(bone({ distance: 38, bounces: 3 }, true));

    expect(length(farOff.calls)).toBeLessThan(length(drawn(bone({ distance: 38 })).calls) * 1.2);
    // No marks round it either: every arc there is a knob's or the band's.
    expect(farOff.calls.some((call) => call.name === 'arc' && call.values[3] !== 0)).toBe(false);
  });

  it('is drawn thinner once weakened', () => {
    const weakened = drawn(bone({ isWeakened: true }));

    expect(length(weakened.calls)).toBeLessThan(length(drawn(bone()).calls) * 0.7);
  });

  it('looks different when Rattled, even before it has bounced', () => {
    expect(drawn(bone()).colours).not.toContain(TEAL);
    expect(drawn(bone({}, true)).colours).toContain(TEAL);
  });

  it('grows and gains rattle marks at each bounce, up to a few', () => {
    const rattled = (bounces: number) => drawn(bone({ bounces }, true)).calls;
    const marks = (bounces: number) =>
      rattled(bounces).filter((call) => call.name === 'arc' && call.values[3] !== 0).length;

    expect([0, 1, 2, 3, 9].map(marks)).toEqual([0, 1, 2, 3, 3]);
    expect(length(rattled(1))).toBeGreaterThan(length(rattled(0)));
    expect(length(rattled(2))).toBeGreaterThan(length(rattled(1)));
    expect(length(rattled(9))).toBeCloseTo(length(rattled(3)));
  });

  it('stays small at the hero, and a bone at the far end of a phone', () => {
    expect(length(drawn(bone({ distance: 1 })).calls)).toBeLessThan(24);
    expect(length(drawn(bone({ distance: 39 })).calls)).toBeGreaterThan(6);
    // Smaller than it was when it hid the demons there, which are some 8 wide.
    expect(length(drawn(bone({ distance: 39 })).calls)).toBeLessThan(9);
  });
});

describe('the sling in the hand and on the cards', () => {
  const held = (kick: number) =>
    recordCalls((context) => drawHeldWeapon(context, 'boneSling', kick));

  it('is bone in the hand, and dark on a card’s pale ground', () => {
    const onCard = recordCalls((context) =>
      drawWeaponIcon(context, 'boneSling', { x: 32, y: 18, width: 56, height: 28 }),
    );

    expect(held(0).fills).toContain(BONE);
    // The loaded bone in its pouch is all that stays pale.
    expect(onCard.colours).toContain(TEAL);
  });

  it('is empty just after it is let go', () => {
    const fills = (kick: number) => held(kick).calls.filter((call) => call.name === 'fill');

    expect(fills(0.3).length).toBeLessThan(fills(0).length);
  });

  it('snaps in three dashes as it fires', () => {
    const { calls } = recordCalls((context) => drawMuzzleFlash(context, 'boneSling', 1));

    expect(calls.filter((call) => call.name === 'stroke')).toHaveLength(3);
  });
});

describe('the sound of a slung volley', () => {
  const layers = SOUNDS['shot:boneSling'];

  it('is a short rattle of noise, one click after another', () => {
    expect(layers.every((layer) => layer.wave === 'noise')).toBe(true);
    expect(new Set(layers.map((layer) => layer.delay ?? 0)).size).toBe(layers.length);
    for (const layer of layers) {
      expect((layer.delay ?? 0) + layer.seconds).toBeLessThan(0.15);
    }
  });

  it('is no louder than the crossbow’s, and can follow the fastest fire', () => {
    const level = (all: typeof layers) => all.reduce((sum, layer) => sum + layer.level, 0);

    expect(level(layers)).toBeLessThanOrEqual(level(SOUNDS['shot:crossbow']) + 1e-9);
    expect(MIN_GAP_SECONDS['shot:boneSling']).toBeLessThan(1 / 4.5);
  });
});
