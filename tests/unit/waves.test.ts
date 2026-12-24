import { describe, expect, it } from 'vitest';
import { advanceGame, createGame, type GameState } from '../../src/rules/game';
import { createSeededRandom } from '../../src/rules/random';
import { createWave, SECONDS_BETWEEN_WAVES, type Spawn } from '../../src/rules/waves';
import { FAR_DISTANCE, HERO_MAX_HEALTH, TICK_SECONDS } from '../../src/rules/world';

/** The schedules of the first `count` waves of a seed. */
function waves(seed: number, count: number): Spawn[][] {
  const random = createSeededRandom(seed);

  return Array.from({ length: count }, (_unused, index) =>
    createWave(index + 1, 1 + index * SECONDS_BETWEEN_WAVES, random),
  );
}

/** Runs a game for a time, steering to `targetX`, with a hero who cannot fall. */
function run(state: GameState, seconds: number, targetX = 0, step = TICK_SECONDS): void {
  for (let count = 0; count < Math.round(seconds / step); count += 1) {
    state.hero.health = HERO_MAX_HEALTH;
    advanceGame(state, { targetX }, step);
  }
}

describe('createWave', () => {
  it('gives the same schedule for the same seed and another for another', () => {
    expect(waves(5, 8)).toEqual(waves(5, 8));
    expect(waves(5, 8)).not.toEqual(waves(6, 8));
  });

  it('starts with two groups of three grunts', () => {
    const [first] = waves(3, 1);

    expect(first).toHaveLength(6);
    expect(first!.every((spawn) => spawn.kind === 'grunt' && spawn.health === 12)).toBe(true);
  });

  it('brings brutes from the third wave, one more every three waves', () => {
    const brutes = waves(2, 9).map((wave) => wave.filter((s) => s.kind === 'brute').length);

    expect(brutes).toEqual([0, 0, 1, 1, 1, 2, 2, 2, 3]);
  });

  it('grows harder: more demons, each with more health, less steeply from the ninth', () => {
    const schedules = waves(4, 12);
    const counts = schedules.map((wave) => wave.length);

    expect(counts).toEqual([...counts].sort((a, b) => a - b));
    expect(counts[11]).toBeGreaterThan(counts[0]! * 5);
    for (const [index, wave] of schedules.entries()) {
      const brute = wave.find((spawn) => spawn.kind === 'brute');
      if (brute) {
        // 1.24 times the wave before up to the ninth wave, 1.18 times after it.
        const expected = 90 * 1.24 ** Math.min(index, 8) * 1.18 ** Math.max(0, index - 8);
        expect(brute.health).toBeCloseTo(expected, 8);
      }
    }
  });

  it('keeps demons inside the walls and each wave within its own time', () => {
    for (let seed = 0; seed < 50; seed += 1) {
      for (const [index, wave] of waves(seed, 15).entries()) {
        const start = 1 + index * SECONDS_BETWEEN_WAVES;

        for (const spawn of wave) {
          expect(Math.abs(spawn.x)).toBeLessThanOrEqual(0.88);
          expect(spawn.atSeconds).toBeGreaterThanOrEqual(start);
          expect(spawn.atSeconds).toBeLessThan(start + SECONDS_BETWEEN_WAVES);
        }
      }
    }
  });
});

describe('waves in a run', () => {
  it('starts the first at 1 s and the next 11 s later', () => {
    const state = createGame(1);

    run(state, 1 - TICK_SECONDS);
    expect(state.waveNumber).toBe(0);
    expect(state.demons).toEqual([]);

    run(state, TICK_SECONDS);
    expect(state.waveNumber).toBe(1);

    run(state, 11 - TICK_SECONDS);
    expect(state.waveNumber).toBe(1);
    run(state, TICK_SECONDS);
    expect(state.waveNumber).toBe(2);
  });

  it('spawns each demon at the far end when it is due', () => {
    const state = createGame(1);
    state.fireCooldownSeconds = Infinity;
    const [schedule] = waves(1, 1);
    const first = Math.min(...schedule!.map((spawn) => spawn.atSeconds));

    run(state, first);
    const due = schedule!.filter((spawn) => spawn.atSeconds <= first + 1e-9);

    expect(state.demons).toHaveLength(due.length);
    expect(state.pendingSpawns).toHaveLength(schedule!.length - due.length);
    expect(state.demons[0]?.distance).toBeCloseTo(FAR_DISTANCE - 4.6 * TICK_SECONDS, 8);
  });

  it('has the same waves however the player plays and whatever the step length', () => {
    /** Every demon that has appeared or is due, as seen at 40 s. */
    const seen = (targetX: number, step: number): number[] => {
      const state = createGame(9);
      run(state, 40, targetX, step);
      const next = state.waveRandom();
      return [state.waveNumber, state.nextDemonId + state.pendingSpawns.length, next];
    };

    expect(seen(0.9, 1 / 30)).toEqual(seen(-0.9, 1 / 144));
  });
});
