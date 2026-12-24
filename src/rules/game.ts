/**
 * The game itself: its state, and the step that moves it forward. Pure logic
 * with no DOM and no clock, so it runs the same in a unit test as in a browser.
 *
 * The state is CHANGED IN PLACE by `advanceGame`, not copied: it runs 60 times
 * a second and later holds many demons and shots. There is exactly one owner
 * of a state (the loop in src/main.ts); everyone else only reads it.
 *
 *   input --> advanceGame(state, ...) --> events --> effects
 *                      |
 *                      +--> state --> drawing
 */
import { moveDemons, removeFinishedDemons, type Demon } from './demons';
import type { GameEvent } from './events';
import { resolveShotHits } from './hits';
import type { RandomSource } from './random';
import { createWave, FIRST_WAVE_SECONDS, SECONDS_BETWEEN_WAVES, type Spawn } from './waves';
import { WEAPONS, type Shot, type WeaponKind, type WeaponStats } from './weapons';
import { FAR_DISTANCE, HERO_MAX_SPEED, HERO_MAX_X, clamp } from './world';

export type { GameEvent };

/**
 * Slack for comparing times. Adding up sixtieths of a second leaves rounding
 * crumbs, which must not delay a shot by a whole tick.
 */
const TIME_TOLERANCE_SECONDS = 1e-9;

/** What the player is asking for during one step. */
export interface HeroInput {
  /** Where the hero should head. Values beyond the walls are pulled in. */
  targetX: number;
}

/** Everything about a run in progress. */
export interface GameState {
  /** Game time since the run began. */
  elapsedSeconds: number;
  hero: {
    x: number;
    /** Where the hero is heading; drawing leans the hero towards it. */
    targetX: number;
  };
  weapon: {
    kind: WeaponKind;
    /** This run's own stats, which upgrades may change. */
    stats: WeaponStats;
  };
  /** Time left until the weapon fires again. Zero or less means now. */
  fireCooldownSeconds: number;
  shots: Shot[];
  demons: Demon[];
  /** The id the next demon to appear will get. */
  nextDemonId: number;
  /** The number of the latest wave; 0 before the first. */
  waveNumber: number;
  nextWaveSeconds: number;
  /** Demons of waves already made that have not appeared yet. */
  pendingSpawns: Spawn[];
  kills: number;
  /**
   * The random source waves are made from. Nothing else may draw from it, or
   * the same seed would no longer give the same waves.
   */
  waveRandom: RandomSource;
}

/**
 * Starts a new run: hero in the middle, weapon ready to fire at once, no demons
 * yet. Called by the entry point, and later by restart.
 */
export function createGame(
  waveRandom: RandomSource,
  weaponKind: WeaponKind = 'crossbow',
): GameState {
  return {
    elapsedSeconds: 0,
    hero: { x: 0, targetX: 0 },
    weapon: { kind: weaponKind, stats: { ...WEAPONS[weaponKind].baseStats } },
    fireCooldownSeconds: 0,
    shots: [],
    demons: [],
    nextDemonId: 1,
    waveNumber: 0,
    nextWaveSeconds: FIRST_WAVE_SECONDS,
    pendingSpawns: [],
    kills: 0,
    waveRandom,
  };
}

/** Slides the hero towards the target, no faster than the speed limit. */
function moveHero(state: GameState, input: HeroInput, secondsPassed: number): void {
  const { hero } = state;
  const longestStep = HERO_MAX_SPEED * secondsPassed;

  hero.targetX = clamp(input.targetX, -HERO_MAX_X, HERO_MAX_X);
  hero.x += clamp(hero.targetX - hero.x, -longestStep, longestStep);
}

/** Schedules the next wave once its time has come. */
function startDueWave(state: GameState): void {
  if (state.elapsedSeconds + TIME_TOLERANCE_SECONDS < state.nextWaveSeconds) {
    return;
  }

  state.waveNumber += 1;
  // Timed from when the wave was due, not from now, so step length cannot matter.
  state.pendingSpawns.push(
    ...createWave(state.waveNumber, state.nextWaveSeconds, state.waveRandom),
  );
  state.nextWaveSeconds += SECONDS_BETWEEN_WAVES;
}

/** Puts the demons whose time has come at the far end of the corridor. */
function spawnDueDemons(state: GameState): void {
  const stillPending: Spawn[] = [];

  for (const spawn of state.pendingSpawns) {
    if (spawn.atSeconds > state.elapsedSeconds + TIME_TOLERANCE_SECONDS) {
      stillPending.push(spawn);
      continue;
    }

    state.demons.push({
      id: state.nextDemonId,
      kind: spawn.kind,
      x: spawn.x,
      laneX: spawn.x,
      distance: FAR_DISTANCE,
      health: spawn.health,
      fullHealth: spawn.health,
      phase: spawn.phase,
    });
    state.nextDemonId += 1;
  }

  state.pendingSpawns = stillPending;
}

/**
 * Moves every shot ahead and lets it hit what it passed, then drops the shots
 * that are used up or past the far end. Hits come before the far-end check, so
 * a demon that has only just appeared can still be hit.
 */
function moveShots(state: GameState, secondsPassed: number, events: GameEvent[]): void {
  state.shots = state.shots.filter((shot) => {
    const fromDistance = shot.distance;
    shot.distance += shot.speed * secondsPassed;

    const isSpent = resolveShotHits(shot, fromDistance, state.demons, events);
    return !isSpent && shot.distance < FAR_DISTANCE;
  });
}

/**
 * Fires the weapon whenever its cooldown has run out. The interval is ADDED to
 * what is left of the cooldown (not assigned), so the fraction of a step by
 * which a shot was late comes off the next wait and the rate never drifts.
 */
function fireWeapon(state: GameState, secondsPassed: number, events: GameEvent[]): void {
  const { kind, stats } = state.weapon;

  while (state.fireCooldownSeconds <= TIME_TOLERANCE_SECONDS) {
    state.shots.push(...WEAPONS[kind].createVolley(stats, state.hero.x));
    events.push({ type: 'shotFired', x: state.hero.x });

    state.fireCooldownSeconds += 1 / stats.shotsPerSecond;
  }

  state.fireCooldownSeconds -= secondsPassed;
}

/**
 * Moves the run forward by one step (normally TICK_SECONDS) and returns what
 * happened. Changes `state` in place. Later steps add gates and damage here,
 * each as its own function beside those above.
 *
 * Order matters: the hero moves first so new shots leave from where the hero
 * now is; demons walk before shots are tested against them; shots move before
 * demons are removed, so one killed on arrival does no harm; and old shots move
 * before firing so new ones start at the hero.
 */
export function advanceGame(
  state: GameState,
  input: HeroInput,
  secondsPassed: number,
): GameEvent[] {
  const events: GameEvent[] = [];

  state.elapsedSeconds += secondsPassed;
  moveHero(state, input, secondsPassed);
  startDueWave(state);
  spawnDueDemons(state);
  moveDemons(state.demons, state.elapsedSeconds, secondsPassed);
  moveShots(state, secondsPassed, events);
  state.kills += events.filter((event) => event.type === 'demonKilled').length;
  state.demons = removeFinishedDemons(state.demons, events);
  fireWeapon(state, secondsPassed, events);

  return events;
}
