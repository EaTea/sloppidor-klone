/**
 * Replays fixed runs and compares a digest of everything that happened with one
 * recorded before shots were given per-weapon hooks. It guards restructuring:
 * any difference in any event, hit or position changes the digest. It cannot say
 * WHAT differs, only that something does.
 *
 * A change that MEANS to alter how a crossbow run plays (balance numbers, what
 * gates offer) is expected to break this: record the new values, or delete the
 * file once it no longer earns its keep.
 */
import { describe, expect, it } from 'vitest';
import { advanceGame, createGame, type GameState } from '../../src/rules/game';
import type { WeaponStats } from '../../src/rules/weapons';
import { HERO_MAX_HEALTH, TICK_SECONDS } from '../../src/rules/world';

const STEPS_PER_RUN = 4 * 60 * 60;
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
  const { hero, weapon, shots, demons, gates, kills, waveNumber } = state;

  return JSON.stringify([
    [hero.x, hero.health, kills, waveNumber, weapon.stats],
    shots.map((s) => [s.x, s.distance, s.speed, s.damage, s.piercesLeft, s.hitDemonIds]),
    demons.map((d) => [d.id, d.kind, d.x, d.distance, d.health]),
    gates,
  ]);
}

/** Plays one run and boils it down to a few numbers and a 32-bit FNV-1a hash. */
function replay(seed: number, steer: Steering, upgrades: Partial<WeaponStats>) {
  const state = createGame(seed);
  Object.assign(state.weapon.stats, upgrades);
  let digest = 0x811c9dc5;
  let eventCount = 0;

  /** Mixes a piece of text into the digest. */
  const add = (text: string): void => {
    for (let index = 0; index < text.length; index += 1) {
      digest = Math.imul(digest ^ text.charCodeAt(index), 0x01000193) >>> 0;
    }
  };

  for (let step = 0; step < STEPS_PER_RUN; step += 1) {
    // Topped up when low, so that every run goes the full length.
    if (state.hero.health < 30) {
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

  return { kills: state.kills, events: eventCount, digest: digest.toString(16) };
}

const UPGRADED = { shotsPerVolley: 5, pierce: 3, shotsPerSecond: 9 };

describe('replayed crossbow runs', () => {
  it.each([
    ['sweeping', 1, sweep, {}, { kills: 896, events: 14451, digest: 'f2ef94f5' }],
    ['sweeping, upgraded', 2, sweep, UPGRADED, { kills: 894, events: 16341, digest: 'f312e19e' }],
    ['aiming', 3, aim, {}, { kills: 894, events: 17971, digest: 'a1b67f62' }],
    ['aiming', 4, aim, {}, { kills: 902, events: 20385, digest: '4df41934' }],
    ['aiming, upgraded', 5, aim, UPGRADED, { kills: 898, events: 12995, digest: 'bb5d216' }],
    ['aiming, upgraded', 6, aim, UPGRADED, { kills: 892, events: 15705, digest: 'bce65723' }],
  ] as const)('%s, seed %i, plays as recorded', (_name, seed, steer, upgrades, recorded) => {
    expect(replay(seed, steer, upgrades)).toEqual(recorded);
  }, 30_000);
});
