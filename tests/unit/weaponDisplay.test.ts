/** How each weapon is worded on the screen and marked by its effects. */
import { describe, expect, it } from 'vitest';
import { createEffects, MAX_ARCS, MAX_BLASTS, updateEffects } from '../../src/drawing/effects';
import { upgradeName } from '../../src/drawing/gateText';
import { toHudText } from '../../src/hud';
import { createGame, type GameEvent } from '../../src/rules/game';

describe('weapon wording', () => {
  it.each([
    ['chainBolt', 'pierce', 1, 'jump'],
    ['fireFlask', 'pierce', 1, 'burst size'],
    ['scattergun', 'shots', 2, 'pellets'],
    ['lance', 'shots', 1, 'lance'],
    ['lance', 'health', 15, 'health'],
  ] as const)('calls %s %s %i "%s"', (weapon, kind, amount, words) => {
    expect(upgradeName(kind, amount, weapon)).toBe(words);
  });

  it.each([
    ['crossbow', 'Crossbow', 'Shots', 'Pierce', '0'],
    ['scattergun', 'Scattergun', 'Pellets', 'Pierce', '0'],
    ['lance', 'Lance', 'Lances', 'Pierce', 'all'],
    ['fireFlask', 'Fire flask', 'Flasks', 'Burst', '1'],
    ['chainBolt', 'Chain bolt', 'Bolts', 'Jumps', '2'],
  ] as const)('shows the %s’s name and numbers', (kind, weapon, shotsLabel, specialLabel, pierce) => {
    expect(toHudText(createGame(1, kind))).toMatchObject({
      weapon,
      shotsLabel,
      specialLabel,
      pierce,
    });
  });
});

describe('burst and jump marks', () => {
  const jump: GameEvent = {
    type: 'shotJumped',
    from: { x: 0, distance: 3 },
    to: { x: 0.2, distance: 6 },
  };
  const burst: GameEvent = { type: 'shotBurst', x: 0, distance: 9, radius: 0.3 };

  it('are made from the events, capped, and fade away', () => {
    const effects = createEffects(() => 0.5);
    const many = Array.from({ length: 100 }, () => [jump, burst]).flat();
    updateEffects(effects, many, 1 / 60);

    expect(effects.arcs).toHaveLength(MAX_ARCS);
    expect(effects.blasts).toHaveLength(MAX_BLASTS);

    updateEffects(effects, [], 1);
    expect(effects.arcs).toEqual([]);
    expect(effects.blasts).toEqual([]);
  });

  it('words a taken gate for the weapon', () => {
    const effects = createEffects(() => 0.5);
    const taken: GameEvent = {
      type: 'gateTaken',
      kind: 'pierce',
      weapon: 'chainBolt',
      amount: 1,
      x: 0,
    };
    updateEffects(effects, [taken], 1 / 60);

    expect(effects.notes[0]?.text).toBe('+1 jump');
  });
});
