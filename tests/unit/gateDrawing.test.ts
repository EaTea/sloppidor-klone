import { describe, expect, it } from 'vitest';
import { farToNear } from '../../src/drawing/depthOrder';
import { createEffects, updateEffects } from '../../src/drawing/effects';
import { amountText, upgradeName } from '../../src/drawing/gateText';
import { toHudText } from '../../src/hud';
import type { Demon } from '../../src/rules/demons';
import { createGame } from '../../src/rules/game';
import type { GatePair } from '../../src/rules/gates';

describe('gate wording', () => {
  it.each([
    ['damage', 3, '+3 damage'],
    ['damage', -4, '−4 damage'],
    ['fireRate', 12, '+12% fire rate'],
    ['shots', 1, '+1 shot'],
    ['shots', 2, '+2 shots'],
    ['pierce', 2, '+2 pierce'],
    ['health', 15, '+15 health'],
  ] as const)('writes %s %i as "%s"', (kind, amount, words) => {
    expect(`${amountText(kind, amount)} ${upgradeName(kind, amount, 'crossbow')}`).toBe(words);
  });
});

describe('gate effects', () => {
  it('floats the words for a taken gate, then drops them', () => {
    const effects = createEffects(() => 0.5);
    updateEffects(effects, [{ type: 'gateTaken', kind: 'shots', weapon: 'crossbow', amount: 2, x: 0.4 }], 1 / 60);
    expect(effects.notes).toEqual([{ text: '+2 shots', x: 0.4, secondsLeft: 1.2 }]);

    updateEffects(effects, [], 1.3);
    expect(effects.notes).toEqual([]);
  });

  it('throws particles when a gate gains a level', () => {
    const effects = createEffects(() => 0.5);
    updateEffects(
      effects,
      [{ type: 'gateLevelledUp', kind: 'damage', weapon: 'crossbow', amount: 4, x: 0, distance: 8 }],
      1 / 60,
    );

    expect(effects.particles).toHaveLength(8);
  });
});

describe('farToNear', () => {
  it('orders demons and gates together by distance', () => {
    const demons = [{ distance: 5 }, { distance: 20 }] as Demon[];
    const gates = [{ distance: 10 }] as GatePair[];

    expect(farToNear(demons, gates).map((thing) => thing.type)).toEqual([
      'demon',
      'gates',
      'demon',
    ]);
    expect(farToNear(demons, gates)[0]).toEqual({ type: 'demon', demon: demons[1] });
  });
});

describe('weapon stats shown', () => {
  it('writes the run’s own stats, fire rate to one decimal', () => {
    const state = createGame(1);
    state.weapon.stats.shotsPerSecond = 5.04;

    expect(toHudText(state)).toMatchObject({
      damage: '10',
      fireRate: '5.0',
      shotsAtOnce: '1',
      pierce: '0',
    });
  });
});
