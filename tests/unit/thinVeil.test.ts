/**
 * The Thin veil: shots strengthen an unfinished gate and fly on through it,
 * weakened once. Runs are set up by hand, with no waves or gates of their own.
 */
import { describe, expect, it } from 'vitest';
import { DEMONS, type Demon, type DemonKind } from '../../src/rules/demons';
import { advanceGame, createGame, type GameState } from '../../src/rules/game';
import { maxLevelOf, type Gate, type GatePair } from '../../src/rules/gates';
import { setupWithRelics, type RelicKind } from '../../src/rules/relics';
import { createVolley, WEAPONS } from '../../src/rules/weapons';
import type { Shot, WeaponKind } from '../../src/rules/weapons';
import { TICK_SECONDS } from '../../src/rules/world';

const ALL_WEAPONS = Object.keys(WEAPONS) as WeaponKind[];
/** Each weapon, without and with its special upgrade. */
const ALL_FORMS = ALL_WEAPONS.flatMap((weapon) => [
  { weapon, hasSpecial: false },
  { weapon, hasSpecial: true },
]);

/** A run carrying some relics, in which only what a test puts there happens. */
function emptyRun(...relics: RelicKind[]): GameState {
  const state = createGame(1, 'crossbow', undefined, setupWithRelics(relics));
  state.nextWaveSeconds = Infinity;
  state.nextGateSeconds = Infinity;
  state.fireCooldownSeconds = Infinity;
  state.dueBosses = [];
  return state;
}

/** Puts a demon in the corridor, with so much health that nothing fells it. */
function addDemon(
  state: GameState,
  distance: number,
  x = 0,
  kind: DemonKind = 'brute',
): Demon {
  const health = 1_000_000;
  const demon: Demon = {
    id: state.nextDemonId,
    kind,
    x,
    laneX: x,
    distance,
    health,
    fullHealth: health,
    phase: 0,
  };
  state.nextDemonId += 1;
  state.demons.push(demon);
  return demon;
}

/** How much health a demon from `addDemon` has lost. */
function lost(demon: Demon): number {
  return demon.fullHealth - demon.health;
}

/** A damage gate nobody has shot. */
const UNSHOT_GATE = { kind: 'damage', level: 0, hits: 0, isCursed: false } as const;

/** A pair of damage gates that no test fills, unless told to arrive otherwise. */
function addGates(
  state: GameState,
  distance: number,
  changes: Partial<Gate> = {},
): GatePair {
  const gate = { ...UNSHOT_GATE, ...changes } as Gate;
  const pair: GatePair = {
    distance,
    hitsPerLevel: 1000,
    left: { ...gate },
    right: { ...gate },
    weapon: 'crossbow',
  };
  state.gates.push(pair);
  return pair;
}

/** The hits a pair has taken, both sides together. */
function hitsOn(pair: GatePair): number {
  return pair.left.hits + pair.right.hits;
}

/** A crossbow bolt from just in front of the hero, changed as a test asks. */
function addShot(state: GameState, changes: Partial<Shot> = {}): Shot {
  const shot: Shot = {
    x: 0,
    distance: 0.5,
    speed: 42,
    damage: 10,
    piercesLeft: 0,
    hitDemonIds: [],
    weapon: 'crossbow',
    ...changes,
  };
  state.shots.push(shot);
  return shot;
}

/** One step with the hero standing still in the middle. */
function step(state: GameState, secondsPassed = TICK_SECONDS): void {
  advanceGame(state, { targetX: 0 }, secondsPassed);
}

/** Plays on until every shot is gone. */
function playOut(state: GameState, secondsPassed = TICK_SECONDS): void {
  for (let steps = 0; steps < 900 && state.shots.length > 0; steps += 1) {
    step(state, secondsPassed);
  }
  expect(state.shots).toEqual([]);
}

// A gate 15 away: with one at 16, a bolt moved in steps of a tenth of a second
// misses it with or without the relic, as the gate slips more than `HIT_DEPTH`
// past it between steps. The game only ever steps by TICK_SECONDS.

/**
 * Fires one volley of a weapon at a demon, through a gate pair if a distance is
 * given for one, and says what the demon lost and what the gates took.
 */
function volleyAt(
  form: { weapon: WeaponKind; hasSpecial: boolean },
  relics: RelicKind[],
  gateDistance: number | null,
  secondsPassed = TICK_SECONDS,
) {
  const state = emptyRun(...relics);
  // Bones fly off to both sides, and one of them is by the wall when it gets there.
  const demon = addDemon(state, 17, form.weapon === 'boneSling' ? 0.88 : 0);
  const pair = gateDistance === null ? null : addGates(state, gateDistance);
  const { baseStats } = WEAPONS[form.weapon];
  state.shots = createVolley(form.weapon, form.hasSpecial, baseStats, 0);
  playOut(state, secondsPassed);

  return { lost: lost(demon), hits: pair ? hitsOn(pair) : 0 };
}

describe.each(ALL_FORMS)('the $weapon, special $hasSpecial', (form) => {
  it('goes through an unfinished gate and does half its damage beyond', () => {
    const open = volleyAt(form, ['thinVeil'], null);
    const veiled = volleyAt(form, ['thinVeil'], 15);

    // A sickle cuts twice in the open, but stops at its first demon past a gate.
    const cutsLost = form.weapon === 'graveSickle' ? 2 : 1;

    expect(open.lost).toBeGreaterThan(0);
    expect(veiled.lost).toBeCloseTo(open.lost / 2 / cutsLost);
  });

  it('strengthens a gate once a flight, by as much as without the relic', () => {
    const plain = volleyAt(form, [], 15);
    const veiled = volleyAt(form, ['thinVeil'], 15);

    expect(plain.lost).toBe(0);
    expect(plain.hits).toBeGreaterThan(0);
    expect(veiled.hits).toBeCloseTo(plain.hits);
  });

  it.each([1 / 10, 1 / 30, 1 / 144])('does the same in steps of %f', (seconds) => {
    const usual = volleyAt(form, ['thinVeil'], 15);
    const other = volleyAt(form, ['thinVeil'], 15, seconds);

    expect(other.lost).toBeCloseTo(usual.lost);
    expect(other.hits).toBeCloseTo(usual.hits);
  });
});

describe('a shot through the veil', () => {
  it('is weakened only for what lies past the gate, within one step', () => {
    const state = emptyRun('thinVeil');
    const before = addDemon(state, 1);
    addGates(state, 2.15);
    const past = addDemon(state, 3);
    addShot(state, { speed: 200, piercesLeft: 1 });

    step(state);

    expect(lost(before)).toBe(10);
    expect(lost(past)).toBe(5);
  });

  it('strengthens two pairs, and is halved once', () => {
    const state = emptyRun('thinVeil');
    const near = addGates(state, 4);
    const far = addGates(state, 7);
    const demon = addDemon(state, 12);
    addShot(state);

    playOut(state);

    expect(hitsOn(near)).toBe(1);
    expect(hitsOn(far)).toBe(1);
    expect(lost(demon)).toBe(5);
  });

  it('has no pierce left past a gate, so it stops at the next demon', () => {
    const state = emptyRun('thinVeil');
    const before = addDemon(state, 3);
    addGates(state, 6);
    const [next, last] = [addDemon(state, 9), addDemon(state, 12)];
    addShot(state, { piercesLeft: 5 });

    playOut(state);

    expect([before, next!, last!].map(lost)).toEqual([10, 5, 0]);
  });

  it('gets no new pierce as a sickle that turns', () => {
    const state = emptyRun('thinVeil');
    addGates(state, 15);
    const sickle = addShot(state, {
      weapon: 'graveSickle',
      endDistance: 20,
      speed: 30,
      piercesLeft: 3,
      piercesPerLeg: 3,
    });

    while (!sickle.isReturning) {
      step(state);
    }
    expect(sickle.piercesLeft).toBe(0);
  });

  it('rolls on through every demon as a bell’s wave', () => {
    const state = emptyRun('thinVeil');
    addGates(state, 6);
    const demons = [9, 12].map((distance) => addDemon(state, distance));
    addShot(state, { weapon: 'funeralBell', endDistance: 17 });

    playOut(state);

    expect(demons.map(lost)).toEqual([5, 5]);
  });

  it('goes through a cursed gate in the same way', () => {
    const state = emptyRun('thinVeil');
    const pair = addGates(state, 4, { isCursed: true });
    const demon = addDemon(state, 8);
    addShot(state);

    playOut(state);

    expect(hitsOn(pair)).toBe(1);
    expect(lost(demon)).toBe(5);
  });

  it('strengthens it again as a sickle flies back, weakening it only once', () => {
    const state = emptyRun('thinVeil');
    const pair = addGates(state, 15);
    const sickle = addShot(state, {
      weapon: 'graveSickle',
      endDistance: 20,
      speed: 30,
      piercesPerLeg: 0,
    });

    while (!sickle.isReturning) {
      step(state);
    }
    expect(hitsOn(pair)).toBe(1);
    playOut(state);

    expect(hitsOn(pair)).toBe(2);
    expect(sickle.damage).toBe(5);
  });

  it('is not weakened by a full gate', () => {
    const state = emptyRun('thinVeil');
    const level = maxLevelOf(UNSHOT_GATE, 'crossbow');
    addGates(state, 4, { level });
    const demon = addDemon(state, 8);
    addShot(state);

    playOut(state);

    expect(lost(demon)).toBe(10);
  });

  it('is absorbed, as ever, without the relic', () => {
    const state = emptyRun();
    const pair = addGates(state, 4);
    const demon = addDemon(state, 8);
    const shot = addShot(state);

    playOut(state);

    expect(hitsOn(pair)).toBe(1);
    expect(lost(demon)).toBe(0);
    expect(shot).toMatchObject({ damage: 10 });
    expect(shot.passedGates).toBeUndefined();
  });

  it('hands its weakening on to the halves of a split bolt', () => {
    const state = emptyRun('thinVeil');
    const pair = addGates(state, 1.1);
    addDemon(state, 1.15);
    addShot(state, { form: 'splitting' });

    step(state);

    expect(state.shots).toHaveLength(2);
    for (const splinter of state.shots) {
      const weakened = { damage: 2.5, isWeakened: true, passedGates: [pair] };
      expect(splinter).toMatchObject(weakened);
    }
    playOut(state);
    expect(hitsOn(pair)).toBe(1);
  });

  it('hands its weakening on to the ground a flask leaves burning', () => {
    const state = emptyRun('thinVeil');
    addGates(state, 1.05);
    addDemon(state, 1.15);
    const flask = { weapon: 'fireFlask', form: 'kindling' } as const;
    addShot(state, { ...flask, burstRadius: 0.3, endDistance: 30 });

    step(state);

    expect(state.shots).toEqual([
      expect.objectContaining({ form: 'patch', damage: 5, isWeakened: true }),
    ]);
  });
});

describe('the gates the veil thins', () => {
  /** A run with one demon in front of a gate pair and one behind it. */
  function acrossGate(...relics: RelicKind[]) {
    const state = emptyRun(...relics);
    const front = addDemon(state, 1);
    addGates(state, 2.5);
    const behind = addDemon(state, 3.2);

    return { state, front, behind };
  }

  it.each([
    ['a burst', { weapon: 'fireFlask', burstRadius: 0.5, endDistance: 30 } as const],
    ['a chain jump', { weapon: 'chainBolt', jumps: 1 } as const],
  ])('no longer shield from %s', (_name, shot) => {
    const veiled = acrossGate('thinVeil');
    const plain = acrossGate();
    for (const { state } of [veiled, plain]) {
      addShot(state, shot);
      step(state);
    }

    expect(lost(plain.front)).toBe(10);
    expect(lost(plain.behind)).toBe(0);
    // The shot has not been through the gate itself, so it is at full strength.
    expect(lost(veiled.behind)).toBe(10);
  });

  it('no longer shield from ground that burns behind them', () => {
    const veiled = acrossGate('thinVeil');
    const plain = acrossGate();
    for (const { state } of [veiled, plain]) {
      const patch = { weapon: 'fireFlask', form: 'patch', secondsLeft: 0.5 } as const;
      addShot(state, { ...patch, distance: 3.2, speed: 0, burstRadius: 0.3 });
      step(state);
    }

    expect(lost(plain.behind)).toBe(0);
    expect(lost(veiled.behind)).toBe(10);
  });

  it('no longer shield from the shards of a shield', () => {
    const state = emptyRun('thinVeil', 'crackedShields');
    const bearer = addDemon(state, 1, 0, 'shieldBearer');
    bearer.shieldHealth = 1;
    addGates(state, 2.5);
    const behind = addDemon(state, 3.2, 0, 'grunt');
    behind.health = DEMONS.grunt.health;
    addShot(state);

    step(state);

    expect(behind.health).toBeLessThanOrEqual(0);
  });
});
