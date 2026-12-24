import { describe, expect, it } from 'vitest';
import { toHudText } from '../../src/hud';
import { createGame } from '../../src/rules/game';
import { chooseSeed, parseSeed } from '../../src/seed';

describe('parseSeed', () => {
  it('reads a whole number from the address', () => {
    expect(parseSeed('?seed=123')).toBe(123);
    expect(parseSeed('?a=1&seed=0')).toBe(0);
  });

  it.each(['', '?seed=', '?seed=abc', '?seed=1.5', '?seed=-2'])('gives null for "%s"', (query) => {
    expect(parseSeed(query)).toBeNull();
  });
});

describe('chooseSeed', () => {
  it('repeats the seed in the address and otherwise draws a new one', () => {
    expect(chooseSeed('?seed=7', () => 0.5)).toBe(7);
    expect(chooseSeed('', () => 0.5)).toBe(2 ** 31);
  });
});

describe('toHudText', () => {
  it('shows the health as a number and a bar', () => {
    const state = createGame(1);
    state.hero.health = 42;

    expect(toHudText(state)).toMatchObject({ health: '42', healthBarWidth: '42%' });
  });

  it('shows kills and the wave, never wave 0', () => {
    const state = createGame(1);
    expect(toHudText(state)).toMatchObject({ kills: '0', wave: '1' });

    state.kills = 12;
    state.waveNumber = 4;
    expect(toHudText(state)).toMatchObject({ kills: '12', wave: '4' });
  });
});
