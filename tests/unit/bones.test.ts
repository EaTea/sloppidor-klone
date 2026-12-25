/**
 * The bones a run gathers: what each kind of demon gives, and which demons give
 * none. Everything goes through `advanceGame`, as in the game.
 */
import { describe, expect, it } from 'vitest';
import { DEMONS, type Demon, type DemonKind } from '../../src/rules/demons';
import { advanceGame, createGame, type GameEvent, type GameState } from '../../src/rules/game';
import type { Shot } from '../../src/rules/weapons';
import { TICK_SECONDS } from '../../src/rules/world';

/** A run with no waves, gates, new shots or bosses, so a test controls its demons. */
function emptyRun(): GameState {
  const state = createGame(1);
  state.nextWaveSeconds = Infinity;
  state.nextGateSeconds = Infinity;
  state.fireCooldownSeconds = Infinity;
  state.dueBosses = [];
  return state;
}

/** Puts a demon straight into the corridor, in the lane at `x`. */
function addDemon(
  state: GameState,
  kind: DemonKind,
  distance: number,
  x = 0,
  changes: Partial<Demon> = {},
): Demon {
  const { health } = DEMONS[kind];
  const demon: Demon = {
    id: state.nextDemonId,
    kind,
    x,
    laneX: x,
    distance,
    health,
    fullHealth: health,
    phase: 0,
    ...changes,
  };
  state.nextDemonId += 1;
  state.demons.push(demon);
  return demon;
}

/** A shot about to hit the demon, strong enough to kill it outright. */
function shootDead(state: GameState, demon: Readonly<Demon>): void {
  const shot: Shot = {
    x: demon.x,
    distance: demon.distance - 0.1,
    speed: 42,
    damage: 1e9,
    piercesLeft: 0,
    hitDemonIds: [],
    weapon: 'crossbow',
  };
  state.shots.push(shot);
}

/** One step of the game with the hero standing in the middle. */
function step(state: GameState): GameEvent[] {
  return advanceGame(state, { targetX: 0 }, TICK_SECONDS);
}

describe('bones', () => {
  it('a run starts with none', () => {
    expect(createGame(1).bones).toBe(0);
  });

  it.each<[DemonKind, number]>([
    ['grunt', 1],
    ['runner', 1],
    ['brute', 3],
    ['shieldBearer', 3],
    ['splitter', 3],
    ['splitling', 0],
    ['spitter', 3],
    ['summoner', 5],
    ['bonecaller', 30],
    ['bulwark', 30],
    ['ossuaryKing', 300],
  ])('killing a %s gives %i', (kind, bones) => {
    const state = emptyRun();
    // A shield already broken, so that the one shot reaches the demon.
    const demon = addDemon(state, kind, 10, 0, { shieldHealth: 0 });
    shootDead(state, demon);

    step(state);

    expect([state.kills, state.bones]).toEqual([1, bones]);
  });

  it('adds up several kills in one step, and on top of earlier ones', () => {
    const state = emptyRun();
    shootDead(state, addDemon(state, 'grunt', 10, -0.6));
    shootDead(state, addDemon(state, 'brute', 10, 0));
    shootDead(state, addDemon(state, 'summoner', 10, 0.6));

    step(state);
    expect([state.kills, state.bones]).toEqual([3, 9]);

    shootDead(state, addDemon(state, 'runner', 10));
    step(state);
    expect([state.kills, state.bones]).toEqual([4, 10]);
  });

  it('gives none for a demon that gets through', () => {
    const state = emptyRun();
    addDemon(state, 'brute', 0.01);

    const events = step(state);

    expect(events.map((event) => event.type)).toContain('demonReachedHero');
    expect(state.bones).toBe(0);
  });

  it('counts the King, but none of those scattered as he dies', () => {
    const state = emptyRun();
    addDemon(state, 'brute', 20, -0.6);
    addDemon(state, 'summoner', 20, 0.6);
    shootDead(state, addDemon(state, 'ossuaryKing', 10));

    const events = step(state);
    expect(events.filter((event) => event.type === 'demonScattered')).toHaveLength(2);

    while (!state.isOver) {
      step(state);
    }
    expect([state.outcome, state.bones]).toEqual(['won', 300]);
  });

  it('gives 3 in all for a splitter and its splitlings', () => {
    const state = emptyRun();
    shootDead(state, addDemon(state, 'splitter', 10));
    step(state);

    const splitlings = state.demons.filter((demon) => demon.kind === 'splitling');
    expect(splitlings).toHaveLength(3);
    splitlings.forEach((splitling) => shootDead(state, splitling));
    step(state);

    expect([state.demons.length, state.kills, state.bones]).toEqual([0, 4, 3]);
  });
});
