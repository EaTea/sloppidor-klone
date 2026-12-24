import { describe, expect, it } from 'vitest';
import { computeCanvasSize } from '../../src/drawing/canvasSize';

describe('computeCanvasSize', () => {
  it('scales the buffer by the device pixel ratio', () => {
    expect(computeCanvasSize(800, 600, 1.5)).toEqual({
      bufferWidth: 1200,
      bufferHeight: 900,
      pixelRatio: 1.5,
    });
  });

  it('caps the pixel ratio at 2', () => {
    expect(computeCanvasSize(390, 780, 3)).toEqual({
      bufferWidth: 780,
      bufferHeight: 1560,
      pixelRatio: 2,
    });
  });

  it('rounds to whole pixels', () => {
    expect(computeCanvasSize(101, 33, 1.25)).toMatchObject({ bufferWidth: 126, bufferHeight: 41 });
  });
});
