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
import { WEAPONS, type Shot, type WeaponKind, type WeaponStats } from './weapons';
import { FAR_DISTANCE, HERO_MAX_SPEED, HERO_MAX_X, clamp } from './world';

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

/** Something that happened during a step, for drawing and (later) sound. */
export type GameEvent = { type: 'shotFired'; x: number };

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
}

/**
 * Starts a new run: hero in the middle, weapon ready to fire at once. Called by
 * the entry point, and later by restart.
 */
export function createGame(weaponKind: WeaponKind = 'crossbow'): GameState {
  return {
    elapsedSeconds: 0,
    hero: { x: 0, targetX: 0 },
    weapon: { kind: weaponKind, stats: { ...WEAPONS[weaponKind].baseStats } },
    fireCooldownSeconds: 0,
    shots: [],
  };
}

/** Slides the hero towards the target, no faster than the speed limit. */
function moveHero(state: GameState, input: HeroInput, secondsPassed: number): void {
  const { hero } = state;
  const longestStep = HERO_MAX_SPEED * secondsPassed;

  hero.targetX = clamp(input.targetX, -HERO_MAX_X, HERO_MAX_X);
  hero.x += clamp(hero.targetX - hero.x, -longestStep, longestStep);
}

/** Moves every shot ahead and drops those that have reached the far end. */
function moveShots(state: GameState, secondsPassed: number): void {
  for (const shot of state.shots) {
    shot.distance += shot.speed * secondsPassed;
  }

  state.shots = state.shots.filter((shot) => shot.distance < FAR_DISTANCE);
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
 * happened. Changes `state` in place. Later steps add demons, gates and damage
 * here, each as its own function beside those above.
 *
 * Order matters: the hero moves first so new shots leave from where the hero
 * now is, and old shots move before firing so new ones start at the hero.
 */
export function advanceGame(
  state: GameState,
  input: HeroInput,
  secondsPassed: number,
): GameEvent[] {
  const events: GameEvent[] = [];

  state.elapsedSeconds += secondsPassed;
  moveHero(state, input, secondsPassed);
  moveShots(state, secondsPassed);
  fireWeapon(state, secondsPassed, events);

  return events;
}
