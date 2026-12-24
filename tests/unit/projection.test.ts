import { describe, expect, it } from 'vitest';
import { computeView, EYE_DISTANCE, project } from '../../src/drawing/projection';

describe.each([
  { name: 'phone', width: 390, height: 780 },
  { name: 'desktop', width: 1100, height: 760 },
])('the view on a $name screen', ({ width, height }) => {
  const view = computeView(width, height);

  it('puts the hero line near the bottom, walls inside the screen', () => {
    expect(project(view, 0, 0)).toEqual({ x: width / 2, y: height * 0.83, scale: 1 });
    expect(project(view, -1, 0).x).toBeGreaterThan(0);
    expect(project(view, 1, 0).x).toBeLessThan(width);
  });

  it('halves sizes at the eye distance, drawing towards the horizon', () => {
    const point = project(view, 1, EYE_DISTANCE);

    expect(point.scale).toBe(0.5);
    expect(point.x).toBeCloseTo(width / 2 + view.halfWidth / 2);
    expect(point.y).toBeCloseTo((view.horizonY + view.heroY) / 2);
  });

  it('keeps the ceiling above the horizon', () => {
    expect(project(view, 0, 0, view.ceilingHeight).y).toBeLessThan(view.horizonY);
  });
});

describe('computeView', () => {
  it('limits the corridor by width when tall and by height when wide', () => {
    expect(computeView(390, 780).halfWidth).toBeCloseTo(390 * 0.43);
    expect(computeView(1100, 760).halfWidth).toBeCloseTo(760 * 0.38);
  });

  it('never has a zero width', () => {
    expect(computeView(0, 0).halfWidth).toBe(1);
  });
});
