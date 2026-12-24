import { describe, expect, it } from 'vitest';
import { toHudText } from '../../src/hud';
import { createGame } from '../../src/rules/game';
import { createSeededRandom } from '../../src/rules/random';
import { parseSeed } from '../../src/seed';

describe('parseSeed', () => {
  it('reads a whole number from the address', () => {
    expect(parseSeed('?seed=123')).toBe(123);
    expect(parseSeed('?a=1&seed=0')).toBe(0);
  });

  it.each(['', '?seed=', '?seed=abc', '?seed=1.5', '?seed=-2'])('gives null for "%s"', (query) => {
    expect(parseSeed(query)).toBeNull();
  });
});

describe('toHudText', () => {
  it('shows kills and the wave, never wave 0', () => {
    const state = createGame(createSeededRandom(1));
    expect(toHudText(state)).toEqual({ kills: '0', wave: '1' });

    state.kills = 12;
    state.waveNumber = 4;
    expect(toHudText(state)).toEqual({ kills: '12', wave: '4' });
  });
});
