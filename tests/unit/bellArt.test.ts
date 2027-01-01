/** The funeral bell's look and sound: its wave, the bell in the hand, the toll. */
import { describe, expect, it } from 'vitest';
import { BONE, TEAL } from '../../src/drawing/colours';
import { drawHeldWeapon, drawWeaponIcon } from '../../src/drawing/heldWeapons';
import { drawMuzzleFlash } from '../../src/drawing/muzzleFlash';
import { computeView, project } from '../../src/drawing/projection';
import { drawShots } from '../../src/drawing/shots';
import { createVolley, WEAPONS, type Shot } from '../../src/rules/weapons';
import {
  BELL_RANGE,
  WAVE_EDGE_SHARE,
  WAVE_FADE_WIDTH,
  waveStrength,
} from '../../src/rules/weapons/funeralBell';
import { MIN_GAP_SECONDS } from '../../src/sound/soundCues';
import { SOUNDS } from '../../src/sound/soundBank';
import { recordCalls, type Call } from './recordingCanvas';

const VIEW = computeView(390, 700);

/** A wave 8 away, tolled from the middle, with anything about it changed. */
function wave(changes: Partial<Shot> = {}, hasSpecial = false): Shot {
  const [shot] = createVolley('funeralBell', hasSpecial, WEAPONS.funeralBell.baseStats, 0, () => 0.5);

  return { ...shot!, distance: 8, ...changes };
}

/** Everything drawn for one wave. */
const drawn = (shot: Shot, calm = false): Call[] =>
  recordCalls((context) => drawShots(context, VIEW, [shot], calm)).calls;

/** A wave's look at one cut across it: its middle, its thickness, its opacity. */
interface Piece {
  x: number;
  y: number;
  thickness: number;
  alpha: number;
}

/** A wave's line of this colour, from left to right; nothing if it has none. */
function lineOf(calls: readonly Call[], colour = BONE): Piece[] {
  // The outline goes along the top and back along the bottom.
  const start = calls.findIndex((call) => call.name === 'addColorStop' && isOf(call, colour));
  const before = calls.slice(0, start);
  const outline = before
    .slice(before.map((call) => call.name).lastIndexOf('beginPath'))
    .filter((call) => call.name === 'lineTo')
    .map((call) => call.values as number[]);
  const solidities = calls
    .filter((call) => call.name === 'addColorStop' && isOf(call, colour))
    .map((call) => parseInt((call.values[1] as string).slice(7), 16) / 255);

  return solidities.map((alpha, index) => {
    const top = outline[index]!;
    const bottom = outline[outline.length - 1 - index]!;

    return { x: top[0]!, y: (top[1]! + bottom[1]!) / 2, thickness: bottom[1]! - top[1]!, alpha };
  });
}

/** True for a gradient's stop of this colour, however see-through. */
function isOf(stop: Call, colour: string): boolean {
  return (stop.values[1] as string).startsWith(colour);
}

/** The piece nearest to this far across the corridor, 8 away. */
function pieceAt(all: readonly Piece[], x: number): Piece {
  const at = project(VIEW, x, 8).x;

  return [...all].sort((first, second) => Math.abs(first.x - at) - Math.abs(second.x - at))[0]!;
}

describe('the wave of a bell', () => {
  it('is thickest and brightest straight ahead of where the hero stood', () => {
    const all = lineOf(drawn(wave({ x: 0.3 })));
    const ahead = pieceAt(all, 0.3);
    const beside = pieceAt(all, 0.6);
    const far = pieceAt(all, -0.8);

    expect(ahead.alpha).toBeGreaterThan(beside.alpha);
    expect(beside.alpha).toBeGreaterThan(far.alpha);
    expect(ahead.thickness).toBeGreaterThan(far.thickness * 2);
    // See-through, even at its brightest.
    expect(ahead.alpha).toBeLessThan(0.85);
  });

  it('fades the same to both sides, as its strength does', () => {
    const all = lineOf(drawn(wave()));

    for (const side of [0.1, 0.3, 0.7]) {
      expect(pieceAt(all, side).alpha).toBeCloseTo(pieceAt(all, -side).alpha);
      expect(pieceAt(all, side).thickness).toBeCloseTo(pieceAt(all, -side).thickness);
    }
    // Where the rules have it at its weakest, it is drawn no fainter farther out.
    expect(waveStrength(WAVE_FADE_WIDTH)).toBeCloseTo(WAVE_EDGE_SHARE);
    expect(pieceAt(all, 0.6).alpha).toBeCloseTo(pieceAt(all, 0.95).alpha);
  });

  it('bows away from the hero', () => {
    const all = lineOf(drawn(wave()));

    // Farther off is higher on the screen.
    expect(pieceAt(all, 0).y).toBeLessThan(pieceAt(all, 0.9).y);
  });

  it.each([-0.9, 0, 0.9])('stays inside the walls, tolled from %f', (x) => {
    const points = drawn(wave({ x })).filter((call) => call.name === 'lineTo');
    const left = project(VIEW, -1, 0).x;
    const right = project(VIEW, 1, 0).x;

    for (const point of points) {
      expect(point.values[0]).toBeGreaterThanOrEqual(left);
      expect(point.values[0]).toBeLessThanOrEqual(right);
    }
  });

  it('grows a little fainter as it nears its range', () => {
    const solidity = (distance: number) =>
      Math.max(...lineOf(drawn(wave({ distance }))).map((piece) => piece.alpha));

    expect(solidity(BELL_RANGE)).toBeLessThan(solidity(8));
    expect(solidity(BELL_RANGE)).toBeGreaterThan(solidity(8) * 0.5);
  });

  it('has a thinner teal line close behind it under the death knell', () => {
    const knell = drawn(wave({}, true));
    const [teal, bone] = [lineOf(knell, TEAL), lineOf(knell)];

    expect(lineOf(drawn(wave()), TEAL)).toEqual([]);
    expect(pieceAt(teal, 0).thickness).toBeLessThan(pieceAt(bone, 0).thickness);
    expect(pieceAt(teal, 0).y).toBeGreaterThan(pieceAt(bone, 0).y);
  });

  it.each([false, true])('has no motion of its own (special: %s)', (special) => {
    const shot = wave({}, special);

    const steps = (calm: boolean) => drawn(shot, calm).map(({ name, values }) => [name, values]);

    // Nothing but where it has got to changes how it looks, calm or not.
    expect(steps(true)).toEqual(steps(false));
  });
});

describe('the bell in the hand and on the cards', () => {
  const held = (kick: number) =>
    recordCalls((context) => drawHeldWeapon(context, 'funeralBell', kick));
  const onCard = () =>
    recordCalls((context) =>
      drawWeaponIcon(context, 'funeralBell', { x: 32, y: 18, width: 56, height: 28 }),
    );

  it('tips as it kicks, and not without a kick', () => {
    const angle = (kick: number) =>
      held(kick).calls.find((call) => call.name === 'rotate')!.values[0];

    expect(angle(0.3)).not.toBe(angle(0));
  });

  it('is bone in the hand, and dark on a card’s pale ground', () => {
    expect(held(0).fills).toContain(BONE);
    expect(onCard().fills).not.toContain(BONE);
  });

  it('stands upright on a card, filling its height', () => {
    // The icon's own scale comes before the drawing's: together they say how
    // many pixels a unit of the bell takes, and it stands 3.8 units tall.
    const { calls } = onCard();
    const [icon, own] = calls.filter((call) => call.name === 'scale');
    const pixels = (icon!.values[0] as number) * (own!.values[0] as number) * 3.8;
    const turned = calls
      .filter((call) => call.name === 'rotate')
      .reduce((sum, call) => sum + (call.values[0] as number), 0);

    expect(turned).toBeCloseTo(0);
    expect(pixels).toBeGreaterThan(26);
    expect(pixels).toBeLessThanOrEqual(28.001);
  });

  it('rings out in two arcs as it tolls', () => {
    const { calls } = recordCalls((context) => drawMuzzleFlash(context, 'funeralBell', 1));

    expect(calls.filter((call) => call.name === 'arc')).toHaveLength(2);
  });
});

describe('the sound of a toll', () => {
  const layers = SOUNDS['shot:funeralBell'];

  it('is a struck bell: steady sines that start at once and die away', () => {
    for (const layer of layers) {
      expect(layer).toMatchObject({ wave: 'sine', from: layer.to });
      expect(layer.attack).toBeLessThan(0.02);
    }
    expect(Math.max(...layers.map((layer) => layer.seconds))).toBeGreaterThanOrEqual(0.4);
  });

  it('is low and not loud, so that it can be borne thrice a second', () => {
    expect(Math.min(...layers.map((layer) => layer.from))).toBeLessThan(150);
    expect(layers.reduce((sum, layer) => sum + layer.level, 0)).toBeLessThanOrEqual(0.25);
    expect(MIN_GAP_SECONDS['shot:funeralBell']).toBeLessThan(1 / 3.2);
  });
});
