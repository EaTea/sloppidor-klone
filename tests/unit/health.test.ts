import { describe, expect, it } from 'vitest';
import { DEMONS, type DemonKind } from '../../src/rules/demons';
import type { Gate } from '../../src/rules/gates';
import { advanceGame, createGame, type GameEvent, type GameState } from '../../src/rules/game';
import { TICK_SECONDS } from '../../src/rules/world';

/** A run with no waves or gates, so a test controls what arrives. */
function emptyRun(): GameState {
  const state = createGame(1);
  state.nextWaveSeconds = Infinity;
  state.nextGateSeconds = Infinity;
  state.fireCooldownSeconds = Infinity;
  return state;
}

/** Puts a demon about to reach the hero, out of the way of any shot. */
function addArrivingDemon(state: GameState, kind: DemonKind): void {
  const { health } = DEMONS[kind];
  state.demons.push({
    id: state.nextDemonId,
    kind,
    x: 0.5,
    laneX: 0.5,
    distance: 0.01,
    health,
    fullHealth: health,
    phase: 0,
  });
  state.nextDemonId += 1;
}

/** One step with the hero standing still. */
function step(state: GameState): GameEvent[] {
  return advanceGame(state, { targetX: 0 }, TICK_SECONDS);
}

describe('health', () => {
  it('falls by the hurt of each demon that gets through', () => {
    const state = emptyRun();
    addArrivingDemon(state, 'grunt');
    addArrivingDemon(state, 'brute');
    step(state);

    expect(state.hero.health).toBe(100 - 8 - 25);
    expect(state.isOver).toBe(false);
  });

  it.each([8, 5])('ends the run, once, when %i health meets a grunt', (health) => {
    const state = emptyRun();
    state.hero.health = health;
    addArrivingDemon(state, 'grunt');
    addArrivingDemon(state, 'grunt');

    const ends = step(state).filter((event) => event.type === 'runEnded');

    expect(ends).toHaveLength(1);
    expect(state.hero.health).toBe(0);
    expect(state.isOver).toBe(true);
  });

  it('leaves a finished run exactly as it was', () => {
    const state = createGame(1);
    state.hero.health = 1;
    addArrivingDemon(state, 'grunt');
    step(state);
    // The random sources are functions, which cannot be copied or compared.
    const snapshot = () =>
      structuredClone({
        ...state,
        waveRandom: null,
        gateRandom: null,
        bossRandom: null,
        volleyRandom: null,
      });
    const finished = snapshot();

    for (let count = 0; count < 600; count += 1) {
      expect(advanceGame(state, { targetX: 0.9 }, TICK_SECONDS)).toEqual([]);
    }
    expect(snapshot()).toEqual(finished);
  });

  // The hit comes first and is final; the gate is never taken.
  it('is not saved by a health gate arriving in the same step as a fatal hit', () => {
    const state = emptyRun();
    state.hero.health = 8;
    const heal: Gate = { kind: 'health', level: 0, hits: 0, isCursed: false };
    state.gates.push({ distance: 0.01, hitsPerLevel: 5, left: heal, right: { ...heal }, weapon: 'crossbow' });
    addArrivingDemon(state, 'grunt');

    const events = step(state);

    expect(events.map((event) => event.type)).toEqual(['demonReachedHero', 'runEnded']);
    expect(state.hero.health).toBe(0);
  });

  it('can be restored by a health gate after a hit that was survived', () => {
    const state = emptyRun();
    state.hero.health = 9;
    const heal: Gate = { kind: 'health', level: 0, hits: 0, isCursed: false };
    state.gates.push({ distance: 0.01, hitsPerLevel: 5, left: heal, right: { ...heal }, weapon: 'crossbow' });
    addArrivingDemon(state, 'grunt');
    step(state);

    expect(state.hero.health).toBe(1 + 15);
  });
});
