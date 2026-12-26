import { describe, expect, it } from 'vitest';
import { findHudElements, toHudText, writeHud } from '../../src/hud';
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

describe('the bones in the display', () => {
  /** A page of stand-ins with just what the display writes to, by id. */
  function fakePage() {
    type Fake = { textContent: string; hidden: boolean; attributes: Map<string, string> };
    const elements = new Map<string, Fake>();
    const getElementById = (id: string) => {
      const attributes = new Map<string, string>();
      const element = elements.get(id) ?? {
        textContent: '',
        hidden: false,
        attributes,
        style: { width: '' },
        getAttribute: (name: string) => attributes.get(name) ?? null,
        setAttribute: (name: string, value: string) => void attributes.set(name, value),
      };
      elements.set(id, element);
      return element;
    };

    return { elements, page: { getElementById } as unknown as Document };
  }

  it('counts the run\'s bones, and hides them for a run that gives none', () => {
    const { elements, page } = fakePage();
    const hud = findHudElements(page);
    const state = createGame(1);
    state.bones = 37;

    writeHud(hud, toHudText(state));
    expect(elements.get('bones')?.textContent).toBe('37');
    expect(elements.get('bones-line')?.hidden).toBe(false);

    writeHud(hud, toHudText(state, false));
    expect(elements.get('bones-line')?.hidden).toBe(true);
  });

  it('marks the count of bones gold while they arrive', () => {
    const { elements, page } = fakePage();
    const hud = findHudElements(page);
    const glow = () => elements.get('bones-line')?.attributes.get('data-glow');

    writeHud(hud, toHudText(createGame(1), true, 0.2));
    expect(glow()).toBe('true');

    writeHud(hud, toHudText(createGame(1)));
    expect(glow()).toBe('false');
  });
});
