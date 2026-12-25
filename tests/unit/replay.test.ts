/**
 * Replays fixed runs and compares a digest of everything that happened with a
 * recorded one. It guards restructuring (such as the refactor of demons that
 * opens the next milestone): any difference in any event, hit or position changes
 * the digest. It cannot say WHAT differs, only that something does. The runs
 * take whatever gates come, so they pass through other weapons and specials too.
 *
 * A change that MEANS to alter how a run plays (balance numbers, what gates
 * offer) is expected to break this: record the new values, or delete the file
 * once it no longer earns its keep.
 */
import { describe, expect, it } from 'vitest';
import { advanceGame, createGame, type GameState } from '../../src/rules/game';
import type { BossKind } from '../../src/rules/demons';
import type { WeaponStats } from '../../src/rules/weapons';
import { HERO_MAX_HEALTH, TICK_SECONDS } from '../../src/rules/world';

const STEPS_PER_RUN = 3 * 60 * 60;
/** How often the state itself goes into the digest; events always do. */
const STEPS_PER_SNAPSHOT = 60;

type Steering = (state: GameState, step: number) => number;

/** Sweeps from wall to wall, whatever is coming. */
const sweep: Steering = (_state, step) => Math.sin(step / 47) * 0.9;

/** Stands under the nearest demon. */
const aim: Steering = (state) => {
  const [nearest] = [...state.demons].sort((first, second) => first.distance - second.distance);
  return nearest ? nearest.x : 0;
};

/** The parts of a state that play depends on, named so new fields do not matter. */
function snapshot(state: GameState): string {
  const { hero, weapon, shots, demons, enemyShots, gates, kills, waveNumber } = state;

  return JSON.stringify([
    [hero.x, hero.health, kills, waveNumber, weapon.stats],
    shots.map((s) => [s.x, s.distance, s.speed, s.damage, s.piercesLeft, s.hitDemonIds]),
    demons.map((d) => [
      d.id,
      d.kind,
      d.x,
      d.distance,
      d.health,
      d.shieldHealth,
      d.secondsToNext,
      d.timesActed,
      d.boss,
    ]),
    enemyShots.map((s) => [s.x, s.distance, s.speed, s.hurt, s.radius]),
    gates,
    [state.dueBosses, state.nextWaveSeconds, state.celebrationSecondsLeft, state.outcome],
  ]);
}

/** Plays one run and boils it down to a few numbers and a 32-bit FNV-1a hash. */
function replay(
  seed: number,
  steer: Steering,
  upgrades: Partial<WeaponStats>,
  boss?: BossKind,
  steps = STEPS_PER_RUN,
) {
  const state = createGame(seed, 'crossbow', boss);
  Object.assign(state.weapon.stats, upgrades);
  let digest = 0x811c9dc5;
  let eventCount = 0;

  /** Mixes a piece of text into the digest. */
  const add = (text: string): void => {
    for (let index = 0; index < text.length; index += 1) {
      digest = Math.imul(digest ^ text.charCodeAt(index), 0x01000193) >>> 0;
    }
  };

  for (let step = 0; step < steps; step += 1) {
    // Topped up when low, so that every run goes the full length.
    if (state.hero.health < 60) {
      state.hero.health = HERO_MAX_HEALTH;
    }
    const events = advanceGame(state, { targetX: steer(state, step) }, TICK_SECONDS);
    eventCount += events.length;
    add(JSON.stringify(events));
    if (step % STEPS_PER_SNAPSHOT === 0) {
      add(snapshot(state));
    }
  }
  add(snapshot(state));
  // A run cut short would guard less than it seems to. One against a boss tried
  // by name may be won or lost, which its outcome records.
  if (!boss) {
    expect(state.isOver).toBe(false);
  }

  const summary = { kills: state.kills, events: eventCount, digest: digest.toString(16) };
  return boss ? { ...summary, outcome: state.outcome } : summary;
}

const UPGRADED = { shotsPerVolley: 5, pierce: 3, shotsPerSecond: 9 };

describe('replayed runs started with the crossbow', () => {
  it.each([
    ['sweeping', 1, sweep, {}, { kills: 461, events: 3755, digest: '500e175f' }],
    ['sweeping, upgraded', 2, sweep, UPGRADED, { kills: 450, events: 4022, digest: '4bac5de8' }],
    ['aiming', 3, aim, {}, { kills: 538, events: 5273, digest: '8fa47fb4' }],
    ['aiming', 4, aim, {}, { kills: 513, events: 5910, digest: '294f6bba' }],
    ['aiming, upgraded', 5, aim, UPGRADED, { kills: 546, events: 5074, digest: 'cb2c585a' }],
    ['aiming, upgraded', 6, aim, UPGRADED, { kills: 538, events: 3820, digest: '6baacc01' }],
  ] as const)('%s, seed %i, plays as recorded', (_name, seed, steer, upgrades, recorded) => {
    expect(replay(seed, steer, upgrades)).toEqual(recorded);
  }, 30_000);
});

/** Long enough for a boss tried by name to arrive and fight. */
const BOSS_STEPS = 45 * 60;

describe('replayed boss fights', () => {
  it.each([
    ['bonecaller', 7, {}, { kills: 27, events: 324, digest: 'e3ac8e76', outcome: null }],
    ['bulwark', 8, {}, { kills: 12, events: 420, digest: '5755624b', outcome: null }],
    ['ossuaryKing', 9, UPGRADED, { kills: 4, events: 122, digest: 'cb82060a', outcome: 'won' }],
  ] as const)('%s, seed %i, plays as recorded', (boss, seed, upgrades, recorded) => {
    expect(replay(seed, aim, upgrades, boss, BOSS_STEPS)).toEqual(recorded);
  }, 30_000);
});
