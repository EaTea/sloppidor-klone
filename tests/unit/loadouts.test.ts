import { describe, expect, it } from 'vitest';
import { toHudText } from '../../src/hud';
import { DEMONS, type DemonKind } from '../../src/rules/demons';
import { advanceGame, createGame, type GameEvent, type GameState } from '../../src/rules/game';
import { offerableKinds, type GatePair } from '../../src/rules/gates';
import {
  FREE_LOADOUTS,
  LOADOUTS,
  NEUTRAL_MODIFIERS,
  type LoadoutKind,
} from '../../src/rules/loadouts';
import { applyUpgrade, swapWeapon } from '../../src/rules/upgrades';
import { WEAPONS } from '../../src/rules/weapons';
import { HERO_MAX_SPEED, TICK_SECONDS } from '../../src/rules/world';

const KINDS = Object.keys(LOADOUTS) as LoadoutKind[];

/** A run with no waves, gates or shots, so a test controls what happens. */
function quietRun(kind: LoadoutKind): GameState {
  const state = createGame(1, LOADOUTS[kind]);
  state.nextWaveSeconds = Infinity;
  state.nextGateSeconds = Infinity;
  state.fireCooldownSeconds = Infinity;
  return state;
}

/** One step with the hero heading for `targetX`. */
function step(state: GameState, targetX = 0): GameEvent[] {
  return advanceGame(state, { targetX }, TICK_SECONDS);
}

/** Puts a demon about to reach the hero. */
function addArrivingDemon(state: GameState, kind: DemonKind): void {
  const { health } = DEMONS[kind];
  state.demons.push({
    id: state.nextDemonId++,
    kind,
    x: 0.5,
    laneX: 0.5,
    distance: 0.01,
    health,
    fullHealth: health,
    phase: 0,
  });
}

/** Makes the next step start the wave of a number. */
function startWave(state: GameState, waveNumber: number): void {
  state.waveNumber = waveNumber - 1;
  state.nextWaveSeconds = state.elapsedSeconds;
  step(state);
  state.pendingSpawns = [];
  state.nextWaveSeconds = Infinity;
}

/** The hits a gate has after the first volley of a run reaches it. */
function gateHitsAfterOneShot(state: GameState): number {
  const gate = { kind: 'damage', level: 0, hits: 0, isCursed: false } as const;
  const pair: GatePair = {
    distance: 1,
    hitsPerLevel: 100,
    left: { ...gate },
    right: { ...gate },
    weapon: state.weapon.kind,
  };
  state.gates.push(pair);
  state.fireCooldownSeconds = 0;
  step(state);
  state.fireCooldownSeconds = Infinity;
  for (let count = 0; count < 5; count += 1) {
    step(state);
  }
  return pair.right.hits;
}

describe('a run started with a loadout', () => {
  it.each(KINDS)('holds the weapon, name and starting health of the %s', (kind) => {
    const loadout = LOADOUTS[kind];
    const state = createGame(1, loadout);

    expect(state.weapon.kind).toBe(loadout.weapon);
    expect(state.weapon.stats).toEqual(WEAPONS[loadout.weapon].baseStats);
    expect(state.loadoutName).toBe(loadout.name);
    expect(state.hero.health).toBe(loadout.modifiers.startingHealth);
  });

  it('has no perk or drawback when started with a bare weapon', () => {
    const state = createGame(1, 'fireFlask');

    expect(state.loadoutName).toBeNull();
    expect(state.modifiers).toEqual(NEUTRAL_MODIFIERS);
  });

  it.each(KINDS)('keeps the perk and drawback of the %s after a weapon swap', (kind) => {
    const state = createGame(1, LOADOUTS[kind]);

    swapWeapon(state, 'lance', 0);

    expect(state.modifiers).toEqual(LOADOUTS[kind].modifiers);
    expect(state.loadoutName).toBe(LOADOUTS[kind].name);
  });
});

describe('the free loadouts', () => {
  it('are the first three, so those bought with bones are not given away', () => {
    expect(FREE_LOADOUTS).toEqual(['vigil', 'butcher', 'alchemist']);
    expect(KINDS).toEqual([...FREE_LOADOUTS, 'lancer', 'stormcaller', 'reaper', 'sexton', 'jester']);
  });
});

describe('the Vigil', () => {
  it('has each hit on a gate count half as much again, with any weapon', () => {
    const plain = createGame(1, 'crossbow');
    plain.nextWaveSeconds = plain.nextGateSeconds = Infinity;
    expect(gateHitsAfterOneShot(plain)).toBe(1);
    expect(gateHitsAfterOneShot(quietRun('vigil'))).toBe(1.5);

    const swapped = quietRun('vigil');
    swapWeapon(swapped, 'lance', 0);
    const native = createGame(1, 'lance');
    native.nextWaveSeconds = native.nextGateSeconds = Infinity;

    expect(gateHitsAfterOneShot(swapped)).toBeCloseTo(1.5 * gateHitsAfterOneShot(native));
  });

  it('never has more than 80 health, and shows a full bar there', () => {
    const state = quietRun('vigil');
    applyUpgrade(state, 'health', 30);

    expect(state.hero.health).toBe(80);
    expect(toHudText(state)).toMatchObject({ health: '80', healthBarWidth: '100%' });
  });

  it('is offered health once 15 short of its own maximum', () => {
    const state = quietRun('vigil');

    state.hero.health = 66;
    expect(offerableKinds(state)).not.toContain('health');
    state.hero.health = 65;
    expect(offerableKinds(state)).toContain('health');
  });
});

describe('the Butcher', () => {
  it.each([
    ['grunt', 5],
    ['brute', 15],
  ] as const)('is hurt less by a %s: %i, a whole number', (kind, hurt) => {
    const state = quietRun('butcher');
    addArrivingDemon(state, kind);

    step(state);

    expect(state.hero.health).toBe(100 - hurt);
  });

  it('moves at three quarters of the speed, even with another weapon', () => {
    const state = quietRun('butcher');
    swapWeapon(state, 'crossbow', 0);

    step(state, 0.9);

    expect(state.hero.x).toBeCloseTo(HERO_MAX_SPEED * 0.75 * TICK_SECONDS);
  });
});

describe('the Alchemist', () => {
  it('heals 4 at the start of every wave but the first', () => {
    const state = quietRun('alchemist');

    startWave(state, 1);
    expect(state.hero.health).toBe(60);
    startWave(state, 2);
    expect(state.hero.health).toBe(64);
    startWave(state, 3);
    expect(state.hero.health).toBe(68);
  });

  it('is not healed past 100, and shows 60 health as a part-full bar', () => {
    const state = quietRun('alchemist');
    expect(toHudText(state)).toMatchObject({ health: '60', healthBarWidth: '60%' });

    state.hero.health = 98;
    startWave(state, 2);
    expect(state.hero.health).toBe(100);
  });
});

describe('the Lancer', () => {
  it('moves 30% faster', () => {
    const state = quietRun('lancer');

    step(state, 1);

    expect(state.hero.x).toBeCloseTo(1.3 * HERO_MAX_SPEED * TICK_SECONDS);
  });

  it.each([
    ['grunt', 6],
    ['brute', 18],
  ] as const)('is hurt less by a %s: %i, a whole number', (kind, hurt) => {
    const state = quietRun('lancer');
    addArrivingDemon(state, kind);

    step(state);

    expect(state.hero.health).toBe(100 - hurt);
  });

  it('has each hit on a gate count a tenth less', () => {
    const plain = createGame(1, 'lance');
    plain.nextWaveSeconds = plain.nextGateSeconds = Infinity;

    expect(gateHitsAfterOneShot(quietRun('lancer'))).toBeCloseTo(0.9 * gateHitsAfterOneShot(plain));
  });
});

describe('the Stormcaller', () => {
  it('has 130 health, shown as a full bar', () => {
    const state = quietRun('stormcaller');
    applyUpgrade(state, 'health', 30);

    expect(state.hero.health).toBe(130);
    expect(toHudText(state)).toMatchObject({ health: '130', healthBarWidth: '100%' });
  });

  it('moves a fifth slower', () => {
    const state = quietRun('stormcaller');

    step(state, 1);

    expect(state.hero.x).toBeCloseTo(0.8 * HERO_MAX_SPEED * TICK_SECONDS);
  });
});

describe('the Reaper', () => {
  it('starts with the grave sickle', () => {
    expect(quietRun('reaper').weapon.kind).toBe('graveSickle');
  });

  it('moves 15% faster, and fills gates 35% faster', () => {
    const state = quietRun('reaper');

    step(state, 1);

    expect(state.modifiers.gateStrengthFactor).toBe(1.35);
    // Whole numbers of health hide small changes to this one.
    expect(state.modifiers.hurtFactor).toBe(1.1);
    expect(state.hero.x).toBeCloseTo(1.15 * HERO_MAX_SPEED * TICK_SECONDS);
  });

  it.each([
    ['grunt', 9],
    ['brute', 28],
  ] as const)('is hurt more by a %s: %i, a whole number', (kind, hurt) => {
    const state = quietRun('reaper');
    addArrivingDemon(state, kind);

    step(state);

    expect(state.hero.health).toBe(100 - hurt);
  });
});

describe('the Sexton', () => {
  it('starts with the funeral bell', () => {
    expect(quietRun('sexton').weapon.kind).toBe('funeralBell');
  });

  it('heals 3 as each new wave starts, is hurt 15% less, and fills gates 20% slower', () => {
    const state = quietRun('sexton');

    expect(state.modifiers.healthPerWave).toBe(3);
    expect(state.modifiers.hurtFactor).toBe(0.85);
    expect(state.modifiers.gateStrengthFactor).toBe(0.8);
  });
});

describe('the Jester', () => {
  it('starts with the bone sling', () => {
    expect(quietRun('jester').weapon.kind).toBe('boneSling');
  });

  it('moves 20% faster, and is hurt 10% more', () => {
    const state = quietRun('jester');

    step(state, 1);

    expect(state.hero.x).toBeCloseTo(1.2 * HERO_MAX_SPEED * TICK_SECONDS);
    expect(state.modifiers.hurtFactor).toBe(1.1);
  });
});
