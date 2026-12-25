/** Shots fired at the hero: how they fly, what they hit and what they cost. */
import { describe, expect, it } from 'vitest';
import { HERO_HALF_WIDTH, type EnemyShot } from '../../src/rules/enemyShots';
import { advanceGame, createGame, type GameEvent, type GameState } from '../../src/rules/game';
import type { Gate } from '../../src/rules/gates';
import { TICK_SECONDS } from '../../src/rules/world';

/** A run with no waves, gates or new shots, so a test controls what arrives. */
function emptyRun(): GameState {
  const state = createGame(1);
  state.nextWaveSeconds = Infinity;
  state.nextGateSeconds = Infinity;
  state.fireCooldownSeconds = Infinity;
  return state;
}

/** Puts an enemy shot in the corridor, by default about to arrive at the middle. */
function addEnemyShot(state: GameState, changes: Partial<EnemyShot> = {}): EnemyShot {
  const shot = { x: 0, distance: 0.01, speed: 6, hurt: 10, radius: 0.05, ...changes };
  state.enemyShots.push(shot);
  return shot;
}

/** One step with the hero standing in the middle. */
function step(state: GameState): GameEvent[] {
  return advanceGame(state, { targetX: 0 }, TICK_SECONDS);
}

describe('enemy shots', () => {
  it('fly straight towards the hero', () => {
    const state = emptyRun();
    const shot = addEnemyShot(state, { x: 0.3, distance: 10 });

    expect(step(state)).toEqual([]);
    expect([shot.x, shot.distance]).toEqual([0.3, 10 - 6 * TICK_SECONDS]);
  });

  it('are not stopped by a gate or by the hero\'s shots', () => {
    const state = emptyRun();
    const gate: Gate = { kind: 'damage', level: 0, hits: 0, isCursed: false };
    state.gates.push({
      distance: 5,
      hitsPerLevel: 7,
      left: gate,
      right: { ...gate },
      weapon: 'crossbow',
    });
    state.shots.push({
      x: 0,
      distance: 4.9,
      speed: 42,
      damage: 10,
      piercesLeft: 0,
      hitDemonIds: [],
      weapon: 'crossbow',
    });
    addEnemyShot(state, { distance: 5.05 });
    step(state);

    expect(state.enemyShots).toHaveLength(1);
  });

  it.each([0, 0.05 + HERO_HALF_WIDTH - 0.001, -(0.05 + HERO_HALF_WIDTH - 0.001)])(
    'hit the hero from x %f',
    (x) => {
      const state = emptyRun();
      addEnemyShot(state, { x });

      expect(step(state)).toEqual([{ type: 'enemyShotHitHero', x, hurt: 10 }]);
      expect(state.hero.health).toBe(90);
      expect(state.enemyShots).toEqual([]);
    },
  );

  it.each([0.05 + HERO_HALF_WIDTH + 0.001, -0.5])('miss from x %f, and are gone', (x) => {
    const state = emptyRun();
    addEnemyShot(state, { x });

    expect(step(state)).toEqual([]);
    expect(state.hero.health).toBe(100);
    expect(state.enemyShots).toEqual([]);
  });

  it('can be dodged at the last moment', () => {
    const state = emptyRun();
    // Just inside its reach, so one step sideways is enough to clear it.
    addEnemyShot(state, { x: -(0.05 + HERO_HALF_WIDTH - 0.001) });

    expect(advanceGame(state, { targetX: 0.9 }, TICK_SECONDS)).toEqual([]);
    expect(state.hero.health).toBe(100);
  });

  it('hit however long the step is', () => {
    const state = emptyRun();
    addEnemyShot(state, { distance: 0.5 });

    expect(advanceGame(state, { targetX: 0 }, 1)).toEqual([
      { type: 'enemyShotHitHero', x: 0, hurt: 10 },
    ]);
  });

  it('are softened by the loadout, rounded to whole health', () => {
    const state = emptyRun();
    state.modifiers = { ...state.modifiers, hurtFactor: 0.75 };
    addEnemyShot(state);
    const events = step(state);

    expect(state.hero.health).toBe(100 - 8);
    expect(events).toEqual([{ type: 'enemyShotHitHero', x: 0, hurt: 10 }]);
  });

  it('can end the run, which then stays ended', () => {
    const state = emptyRun();
    state.hero.health = 5;
    addEnemyShot(state);
    addEnemyShot(state);
    const later = addEnemyShot(state, { distance: 10 });

    const events = step(state);

    expect(events.filter((event) => event.type === 'runEnded')).toHaveLength(1);
    expect(state.hero.health).toBe(0);
    expect(state.isOver).toBe(true);

    const { distance } = later;
    expect(step(state)).toEqual([]);
    expect(later.distance).toBe(distance);
  });
});
