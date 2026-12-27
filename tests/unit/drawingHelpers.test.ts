import { describe, expect, it } from 'vitest';
import { mixColours } from '../../src/drawing/colours';
import { createEffects, updateEffects } from '../../src/drawing/effects';
import { createGame } from '../../src/rules/game';
import { setupWithRelics } from '../../src/rules/relics';
import { toTestViewAttributes } from '../../src/testView';

describe('mixColours', () => {
  it('blends between two colours', () => {
    expect(mixColours([0, 100, 200], [100, 200, 0], 0)).toBe('rgb(0,100,200)');
    expect(mixColours([0, 100, 200], [100, 200, 0], 0.5)).toBe('rgb(50,150,100)');
  });
});

describe('recoil', () => {
  it('jumps on a shot and fades away', () => {
    const effects = createEffects(() => 0.5);

    updateEffects(effects, [{ type: 'shotFired', x: 0 }], 1 / 60);
    expect(effects.recoil).toBe(1);

    updateEffects(effects, [], 1 / 60);
    expect(effects.recoil).toBeCloseTo(0.85);

    updateEffects(effects, [], 1);
    expect(effects.recoil).toBe(0);
  });
});

describe('toTestViewAttributes', () => {
  it('writes x to two decimals, never as minus zero', () => {
    const state = createGame(1);
    state.hero.x = -0.001;
    expect(toTestViewAttributes(state, 3)).toEqual({
      heroX: '0.00',
      shotsFired: '3',
      setupChanges: '',
    });

    state.hero.x = -0.456;
    expect(toTestViewAttributes(state, 3).heroX).toBe('-0.46');
  });

  it('names what the relics of the run changed', () => {
    const setup = setupWithRelics(['secondBreath', 'crackedShields']);
    const state = createGame(1, 'crossbow', undefined, setup);

    expect(toTestViewAttributes(state, 0).setupChanges).toBe(
      'secondBreathHealth shardRadius shardShare',
    );
  });
});
