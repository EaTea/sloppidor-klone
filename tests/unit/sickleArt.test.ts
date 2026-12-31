/** The grave sickle's look and sound: in flight, in the hand and as it is thrown. */
import { describe, expect, it } from 'vitest';
import { BONE } from '../../src/drawing/colours';
import { drawHeldWeapon, drawWeaponIcon } from '../../src/drawing/heldWeapons';
import { computeView, project } from '../../src/drawing/projection';
import { drawShots } from '../../src/drawing/shots';
import { blendPicture, createMotionMemory, rememberWorld } from '../../src/drawing/smoothMotion';
import { createEffects } from '../../src/drawing/effects';
import { advanceGame, createGame } from '../../src/rules/game';
import { createVolley, WEAPONS, type Shot } from '../../src/rules/weapons';
import { SICKLE_RANGE } from '../../src/rules/weapons/graveSickle';
import { TICK_SECONDS } from '../../src/rules/world';
import { SOUNDS } from '../../src/sound/soundBank';
import { recordCalls, type Call } from './recordingCanvas';

const VIEW = computeView(390, 700);

/** A thrown sickle with anything about it changed. */
function sickle(changes: Partial<Shot> = {}, hasSpecial = false): Shot {
  const [shot] = createVolley('graveSickle', hasSpecial, WEAPONS.graveSickle.baseStats, 0, () => 0.5);

  return { ...shot!, ...changes };
}

/** Everything drawn for one shot. */
const drawn = (shot: Shot, calm = false): Call[] =>
  recordCalls((context) => drawShots(context, VIEW, [shot], calm)).calls;

/** The first values given to a call of this name. */
const valuesOf = (calls: readonly Call[], name: string): number[] =>
  calls.find((call) => call.name === name)!.values as number[];

/** How far down the screen the trail ends, less where the sickle is. */
function trailLean(shot: Shot): number {
  const calls = drawn(shot);

  return valuesOf(calls, 'lineTo')[1]! - project(VIEW, shot.x, shot.distance, 0.22).y;
}

describe('a sickle in flight', () => {
  it('spins as it flies', () => {
    const angle = (distance: number) => valuesOf(drawn(sickle({ distance })), 'rotate')[0];

    expect(angle(5)).not.toBe(angle(6));
  });

  it('is held still for less motion, and turned over coming back', () => {
    const angle = (changes: Partial<Shot>) =>
      valuesOf(drawn(sickle(changes), true), 'rotate')[0]!;

    expect(angle({ distance: 5 })).toBe(angle({ distance: 9 }));
    expect(angle({ distance: 9, isReturning: true }) - angle({ distance: 9 })).toBeCloseTo(Math.PI);
  });

  it('trails towards the hero going out, and away from them coming back', () => {
    // Down the screen is nearer the hero.
    expect(trailLean(sickle({ distance: 8 }))).toBeGreaterThan(0);
    expect(trailLean(sickle({ distance: 8, isReturning: true, drift: 0.02 }))).toBeLessThan(0);
  });

  it('never trails past where it turned', () => {
    // Just turned: its trail has only this far to reach back.
    const shot = sickle({ distance: SICKLE_RANGE - 0.2, isReturning: true, drift: 0 });

    expect(valuesOf(drawn(shot), 'lineTo')[1]).toBeCloseTo(
      project(VIEW, shot.x, SICKLE_RANGE, 0.22).y,
    );
  });

  it('is fainter while it circles, so that a volley does not hide demons', () => {
    const solidity = (distance: number) =>
      drawn(sickle({ distance }, true)).find((call) => call.name === 'rotate')!.alpha;

    expect(solidity(SICKLE_RANGE)).toBeLessThan(0.7);
    expect(solidity(8)).toBe(1);
  });

  it('is bigger under the Harvest moon', () => {
    const size = (hasSpecial: boolean) =>
      valuesOf(drawn(sickle({ distance: 8 }, hasSpecial)), 'scale')[0]!;

    expect(size(true)).toBeGreaterThan(size(false) * 1.2);
  });

  it.each([false, true])('sweeps only while circling at its range (calm %s)', (calm) => {
    const hasSweep = (changes: Partial<Shot>) =>
      drawn(sickle(changes, true), calm).some((call) => call.name === 'arc');

    expect(hasSweep({ distance: SICKLE_RANGE })).toBe(true);
    expect(hasSweep({ distance: 8 })).toBe(false);
    expect(hasSweep({ distance: 8, isReturning: true })).toBe(false);
  });

  it('holds the sweep still for less motion', () => {
    const sweep = (secondsLeft: number, calm: boolean) =>
      valuesOf(drawn(sickle({ distance: SICKLE_RANGE, secondsLeft }, true), calm), 'arc');

    expect(sweep(0.5, true)).toEqual(sweep(0.2, true));
    expect(sweep(0.5, false)).not.toEqual(sweep(0.2, false));
  });

  it('is drawn between steps as it turns and comes home to a hero who moved', () => {
    const game = createGame(1, 'graveSickle');
    game.nextWaveSeconds = Infinity;
    game.nextGateSeconds = Infinity;
    const memory = createMotionMemory();
    const effects = createEffects(() => 0.5);
    let turnedAndMoved = 0;

    for (let step = 0; step < 90; step += 1) {
      const before = new Map(game.shots.map((shot) => [shot, { ...shot }]));
      rememberWorld(memory, game);
      advanceGame(game, { targetX: step > 30 ? 0.8 : 0 }, TICK_SECONDS);
      const picture = blendPicture(memory, game, effects, 0.5).game;
      for (const [index, shot] of game.shots.entries()) {
        const was = before.get(shot);
        if (was && shot.isReturning && shot.x !== was.x) {
          turnedAndMoved += 1;
          expect(picture.shots[index]!.x).toBeCloseTo((was.x + shot.x) / 2);
          expect(picture.shots[index]!.distance).toBeCloseTo((was.distance + shot.distance) / 2);
          // The way it has been going, which its trail leans by.
          expect(shot.drift).toBeCloseTo((shot.x - was.x) / (shot.distance - was.distance));
        }
      }
    }
    expect(turnedAndMoved).toBeGreaterThan(10);
  });
});

describe('the sickle in the hand and on the cards', () => {
  it('is a curved blade, unlike any other weapon', () => {
    const curves = (weapon: 'graveSickle' | 'lance') =>
      recordCalls((context) => drawHeldWeapon(context, weapon, 0)).calls.filter(
        (call) => call.name === 'bezierCurveTo',
      ).length;

    expect(curves('graveSickle')).toBeGreaterThan(0);
    expect(curves('lance')).toBe(0);
  });

  it('has a bone blade in the hand, and a dark one on a card’s pale ground', () => {
    const inHand = recordCalls((context) => drawHeldWeapon(context, 'graveSickle', 0));
    const onCard = recordCalls((context) =>
      drawWeaponIcon(context, 'graveSickle', { x: 32, y: 18, width: 56, height: 28 }),
    );

    expect(inHand.fills).toContain(BONE);
    expect(onCard.fills).not.toContain(BONE);
  });

  it('fills a card’s picture about as well as a sickle can', () => {
    const calls = recordCalls((context) =>
      drawWeaponIcon(context, 'graveSickle', { x: 32, y: 18, width: 56, height: 28 }),
    ).calls;
    // The icon's own scale comes before the drawing's: together they say how
    // many pixels a unit of the sickle takes, and it is two units across.
    const [icon, own] = calls.filter((call) => call.name === 'scale');
    const pixels = (icon!.values[0] as number) * (own!.values[1] as number) * 2;

    expect(pixels).toBeGreaterThan(20);
    expect(pixels).toBeLessThanOrEqual(28);
  });
});

describe('the sound of a throw', () => {
  it('is its own: a whoosh of air that swells', () => {
    expect(SOUNDS['shot:graveSickle']).not.toEqual(SOUNDS['shot:lance']);
    expect(SOUNDS['shot:graveSickle'][0]).toMatchObject({ wave: 'noise', filter: 'bandpass' });
    expect(SOUNDS['shot:graveSickle'][0]!.attack).toBeGreaterThan(0.02);
  });
});
