/** The order in which a frame is drawn, on a stand-in for the canvas. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { drawSplits } from '../../src/drawing/blasts';
import {
  createEffects,
  SPLIT_SECONDS,
  updateEffects,
  type Effects,
} from '../../src/drawing/effects';
import { drawBoneFlights } from '../../src/drawing/boneFlights';
import { drawEnemyShots } from '../../src/drawing/enemyShots';
import { createRenderer, viewOfCanvas } from '../../src/drawing/renderer';
import { drawShots } from '../../src/drawing/shots';
import { createGame } from '../../src/rules/game';
import { createSeededRandom } from '../../src/rules/random';
import { createVolley } from '../../src/rules/weapons';
import { recordCalls, type Call } from './recordingCanvas';

/** Whether the player asks for less motion in the test now running. */
let isCalm = false;

beforeEach(() => {
  isCalm = false;
  vi.stubGlobal('window', { devicePixelRatio: 1, matchMedia: () => ({ matches: isCalm }) });
  // The pictures that the scenery makes for itself.
  vi.stubGlobal('document', {
    createElement: () => {
      let context!: CanvasRenderingContext2D;
      recordCalls((recording) => {
        context = recording;
      });
      return { width: 0, height: 0, getContext: () => context };
    },
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
});

/** A run with one enemy shot on its way. */
function createShotAt() {
  const game = createGame(1);
  game.enemyShots.push({ x: 0.3, distance: 8, speed: 11, hurt: 10, radius: 0.06 });
  return game;
}

/** Draws one frame and returns what was asked of the canvas, and its view. */
function render(effects: Effects, game = createShotAt()) {
  let canvas!: HTMLCanvasElement;
  const { calls } = recordCalls((context) => {
    canvas = {
      clientWidth: 390,
      clientHeight: 780,
      width: 390,
      height: 780,
      getContext: () => context,
    } as unknown as HTMLCanvasElement;
    createRenderer(canvas)(game, effects, false);
  });

  return { calls, view: viewOfCanvas(canvas) };
}

/** The calls without the opacity they were made at. */
const plain = (calls: Call[]) => calls.map(({ name, values }) => ({ name, values }));

describe('createRenderer', () => {
  it('draws a bell’s wave on the floor, under the demons, so that it hides none', () => {
    const game = createGame(1, 'funeralBell');
    game.demons.push({
      id: 1, kind: 'brute', x: 0, laneX: 0, distance: 8, health: 100, fullHealth: 100, phase: 0,
    });
    const before = render(createEffects(createSeededRandom(1)), game).calls.length;
    game.shots = createVolley('funeralBell', false, game.weapon.stats, 0, () => 0.5);

    const { calls, view } = render(createEffects(createSeededRandom(1)), game);
    const wave = plain(
      recordCalls((context) => drawShots(context, view, game.shots, false)).calls,
    );
    const at = JSON.stringify(plain(calls)).indexOf(JSON.stringify(wave).slice(1, -1));

    // Drawn once, and with the demon still to come.
    expect(at).toBeGreaterThan(0);
    expect(calls.length).toBe(before + wave.length);
    const after = JSON.stringify(plain(calls)).slice(at + JSON.stringify(wave).length - 2);
    expect(after).toContain('"name":"drawImage"');
  });

  it('draws enemy shots over every effect, so that none hides one', () => {
    const effects = createEffects(createSeededRandom(1));
    updateEffects(
      effects,
      [
        { type: 'demonKilled', demonId: 1, kind: 'brute', x: 0.3, distance: 8 },
        { type: 'shotBurst', x: 0.3, distance: 8, radius: 0.5 },
      ],
      0,
    );
    effects.shake = 0;
    effects.takes.push({ x: 0, sort: 'good', secondsLeft: 0.4 });

    const { calls, view } = render(effects);
    const shots = recordCalls((context) =>
      drawEnemyShots(context, view, createShotAt().enemyShots),
    ).calls;

    // Last of all, but for undoing the shake: there are no notes or hurt here.
    expect(shots).not.toEqual([]);
    expect(plain(calls).slice(-shots.length - 1, -1)).toEqual(plain(shots));
    expect(calls.at(-1)!.name).toBe('translate');
  });

  it('draws flying bones just under the enemy shots, on their way to the hero', () => {
    const effects = createEffects(createSeededRandom(1));
    effects.boneFlights.push({ x: 0.3, distance: 8, secondsLeft: 0.2, bow: 0.1 });
    effects.bonesRing = 0.2;

    const { calls, view } = render(effects);
    const bones = recordCalls((context) =>
      drawBoneFlights(context, view, effects.boneFlights, 0, false, 0.2),
    ).calls;
    const shots = recordCalls((context) =>
      drawEnemyShots(context, view, createShotAt().enemyShots),
    ).calls;

    expect(bones).not.toEqual([]);
    expect(plain(calls).slice(-bones.length - shots.length - 1, -shots.length - 1)).toEqual(
      plain(bones),
    );
  });

  it.each([3, 2, 1, 0])('breaks a splitter towards the %s places of this run', (splitlingCount) => {
    const effects = createEffects(createSeededRandom(1));
    effects.splits.push({ x: 0.3, distance: 8, secondsLeft: SPLIT_SECONDS / 2 });
    const game = createShotAt();
    game.setup = { ...game.setup, demonTraits: { ...game.setup.demonTraits, splitlingCount } };

    const { calls, view } = render(effects, game);
    const split = recordCalls((context) =>
      drawSplits(context, view, effects.splits, splitlingCount, false),
    ).calls;
    // One gob, with its curved trail, flies to each place.
    const gobs = split.filter(({ name }) => name === 'quadraticCurveTo');
    const drawnInFrame = plain(calls).map((call) => JSON.stringify(call)).join();

    expect(gobs).toHaveLength(splitlingCount);
    expect(drawnInFrame).toContain(plain(split).map((call) => JSON.stringify(call)).join());
  });

  it('shows a hurt much more gently to those who ask for less motion', () => {
    /** The strongest opacity of the frame's eight bands, which are drawn last. */
    const strongest = (): number => {
      const effects = createEffects(createSeededRandom(1));
      effects.hurt = 1;
      const bands = render(effects).calls.filter(({ name }) => name === 'fillRect');
      return Math.max(...bands.slice(-8).map(({ alpha }) => Number(alpha)));
    };

    const usual = strongest();
    isCalm = true;

    expect(strongest()).toBeLessThan(usual / 2);
  });
});
