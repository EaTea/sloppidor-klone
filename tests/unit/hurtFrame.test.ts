/** The frame shown when the hero is hurt: at the edges only. */
import { describe, expect, it } from 'vitest';
import { drawHurtFrame } from '../../src/drawing/hurtFrame';
import { computeView } from '../../src/drawing/projection';
import { recordCalls } from './recordingCanvas';

describe('drawHurtFrame', () => {
  it.each([
    [390, 780],
    [1280, 800],
  ])('leaves the middle of a %i by %i screen clear', (width, height) => {
    const { calls } = recordCalls((context) =>
      drawHurtFrame(context, computeView(width, height), 0.35),
    );
    const rectangles = calls.filter(({ name }) => name === 'fillRect');
    /** How far in from each edge the frame may reach. */
    const margin = Math.min(width, height) * 0.1;

    expect(rectangles).not.toEqual([]);
    for (const { values } of rectangles) {
      const [x, y, across, down] = values as [number, number, number, number];
      const isAtAnEdge =
        x + across <= margin || x >= width - margin || y + down <= margin || y >= height - margin;

      expect(isAtAnEdge).toBe(true);
    }
  });
});
