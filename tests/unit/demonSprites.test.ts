/**
 * The store of demon pictures: what it keeps apart, how much it keeps and how
 * much it makes in one frame. The pictures are stand-ins that draw nothing.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createDemonSprites, type SpriteRecipe } from '../../src/drawing/demonSprites';
import { recordCalls } from './recordingCanvas';

/** A recipe for a pose, which counts how often its picture is made. */
function recipeFor(key: string) {
  return {
    key,
    bounds: { side: 2, top: 3 },
    outline: { isEdged: false },
    draw: vi.fn(),
  } satisfies SpriteRecipe;
}

/** A store, and a way to stamp a recipe from it at a radius. */
function createStore() {
  const sprites = createDemonSprites();
  let context!: CanvasRenderingContext2D;
  recordCalls((recording) => {
    context = recording;
  });
  // The stored pictures are sized by the screen's pixels for each CSS pixel.
  context.getTransform = () => ({ a: 1 }) as DOMMatrix;

  return {
    sprites,
    stamp: (recipe: SpriteRecipe, radius: number): void => {
      sprites.stamp(context, recipe, { x: 0, y: 0, radius, wide: 1, tall: 1 });
    },
  };
}

beforeEach(() => {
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

describe('createDemonSprites', () => {
  it('makes a pose once for each size', () => {
    const { sprites, stamp } = createStore();
    const grunt = recipeFor('grunt');

    stamp(grunt, 10);
    stamp(grunt, 10);
    expect(grunt.draw).toHaveBeenCalledTimes(1);

    sprites.newFrame();
    stamp(grunt, 20);
    expect(grunt.draw).toHaveBeenCalledTimes(2);
  });

  it('drops the oldest pictures once it holds too many pixels', () => {
    const { sprites, stamp } = createStore();
    // Each is about half a million pixels, so these are well past the limit.
    const recipes = Array.from({ length: 30 }, (_unused, index) => recipeFor(`pose ${index}`));
    for (const recipe of recipes) {
      sprites.newFrame();
      stamp(recipe, 200);
    }

    sprites.newFrame();
    stamp(recipes.at(-1)!, 200);
    stamp(recipes[0]!, 200);

    expect(recipes.at(-1)!.draw).toHaveBeenCalledTimes(1);
    expect(recipes[0]!.draw).toHaveBeenCalledTimes(2);
  });

  it('makes only one new picture a frame where another can stand in', () => {
    const { sprites, stamp } = createStore();
    const [first, second] = [recipeFor('first'), recipeFor('second')];
    for (const recipe of [first, second]) {
      sprites.newFrame();
      stamp(recipe, 20);
    }

    // Both are now wanted a little larger.
    sprites.newFrame();
    stamp(first, 23);
    stamp(second, 23);
    expect(first.draw).toHaveBeenCalledTimes(2);
    expect(second.draw).toHaveBeenCalledTimes(1);

    sprites.newFrame();
    stamp(second, 23);
    expect(second.draw).toHaveBeenCalledTimes(2);
  });
});
