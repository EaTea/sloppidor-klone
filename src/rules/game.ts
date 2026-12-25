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
import { moveDemons, removeFinishedDemons, type Demon, type NewDemon } from './demons';
import { moveEnemyShots, type EnemyShot } from './enemyShots';
import type { GameEvent } from './events';
import {
  createGatePair,
  FIRST_GATE_SECONDS,
  moveGates,
  rememberOffers,
  SECONDS_BETWEEN_GATES,
  takeArrivedGates,
  type GatePair,
  type OfferHistory,
} from './gates';
import { advanceShot } from './hits';
import { NEUTRAL_MODIFIERS, type Loadout, type RunModifiers } from './loadouts';
import { createSeededRandom, type RandomSource } from './random';
import type { Arsenal } from './upgrades';
import { createWave, FIRST_WAVE_SECONDS, SECONDS_BETWEEN_WAVES, type Spawn } from './waves';
import { behaviourOf, createVolley, WEAPONS, type Shot, type WeaponKind } from './weapons';
import { DEMON_MAX_X, FAR_DISTANCE, HERO_MAX_SPEED, HERO_MAX_X, clamp } from './world';

export type { GameEvent };

/**
 * Slack for comparing times. Adding up sixtieths of a second leaves rounding
 * crumbs, which must not delay a shot by a whole tick.
 */
const TIME_TOLERANCE_SECONDS = 1e-9;

/**
 * The gates' random source is seeded with the run's seed XOR this arbitrary
 * number: repeatable from the same seed, yet a different sequence from the
 * waves'.
 */
const GATE_SEED_SALT = 0x9a7e5eed;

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
    /** A whole number from `modifiers.maxHealth` down to 0, never below. */
    health: number;
  };
  /** True once the health has reached 0; nothing moves from then on. */
  isOver: boolean;
  /** The name of the loadout chosen; null for a run started with a bare weapon. */
  loadoutName: string | null;
  /** The run's perk and drawback, as numbers. They outlast a weapon swap. */
  modifiers: Readonly<RunModifiers>;
  /** The weapon held, with this run's own stats and upgrades. */
  weapon: Arsenal;
  /** What gates have offered so far. */
  offered: OfferHistory;
  /** Time left until the weapon fires again. Zero or less means now. */
  fireCooldownSeconds: number;
  shots: Shot[];
  demons: Demon[];
  /** Shots the demons have fired at the hero. */
  enemyShots: EnemyShot[];
  /** The id the next demon to appear will get. */
  nextDemonId: number;
  /** The number of the latest wave; 0 before the first. */
  waveNumber: number;
  nextWaveSeconds: number;
  /** Demons of waves already made that have not appeared yet. */
  pendingSpawns: Spawn[];
  kills: number;
  /** Pairs of gates now in the corridor. */
  gates: GatePair[];
  /** The number of the latest pair of gates; 0 before the first. */
  gatePairNumber: number;
  nextGateSeconds: number;
  /**
   * The random source waves are made from. Nothing else may draw from it, or
   * the same seed would no longer give the same waves.
   */
  waveRandom: RandomSource;
  /** The random source gates are made from, kept apart from the waves'. */
  gateRandom: RandomSource;
}

/**
 * Starts a new run: hero in the middle, weapon ready to fire at once, no demons
 * or gates yet. The same seed gives the same waves whatever the player does. Gates
 * also depend on the run, since they only offer what it can use, so they repeat
 * only if it is played the same way. Called by the entry point, once per run.
 *
 * `start` is a loadout, or just a weapon for a run with no perk or drawback.
 */
export function createGame(seed: number, start: Loadout | WeaponKind = 'crossbow'): GameState {
  const loadout = typeof start === 'string' ? null : start;
  const weaponKind = typeof start === 'string' ? start : start.weapon;
  const modifiers = loadout?.modifiers ?? NEUTRAL_MODIFIERS;

  return {
    elapsedSeconds: 0,
    hero: { x: 0, targetX: 0, health: modifiers.startingHealth },
    isOver: false,
    loadoutName: loadout?.name ?? null,
    modifiers,
    weapon: {
      kind: weaponKind,
      stats: { ...WEAPONS[weaponKind].baseStats },
      taken: [],
      specials: [],
    },
    offered: { latestWeaponPair: 0, specials: [] },
    fireCooldownSeconds: 0,
    shots: [],
    demons: [],
    enemyShots: [],
    nextDemonId: 1,
    waveNumber: 0,
    nextWaveSeconds: FIRST_WAVE_SECONDS,
    pendingSpawns: [],
    kills: 0,
    gates: [],
    gatePairNumber: 0,
    nextGateSeconds: FIRST_GATE_SECONDS,
    waveRandom: createSeededRandom(seed),
    gateRandom: createSeededRandom(seed ^ GATE_SEED_SALT),
  };
}

/** Slides the hero towards the target, no faster than the speed limit. */
function moveHero(state: GameState, input: HeroInput, secondsPassed: number): void {
  const { hero } = state;
  const longestStep = HERO_MAX_SPEED * state.modifiers.speedFactor * secondsPassed;

  hero.targetX = clamp(input.targetX, -HERO_MAX_X, HERO_MAX_X);
  hero.x += clamp(hero.targetX - hero.x, -longestStep, longestStep);
}

/**
 * Schedules the next wave once its time has come. Each wave after the first also
 * gives the run its health for surviving, if it has any.
 */
function startDueWave(state: GameState): void {
  if (state.elapsedSeconds + TIME_TOLERANCE_SECONDS < state.nextWaveSeconds) {
    return;
  }

  state.waveNumber += 1;
  if (state.waveNumber > 1) {
    const { healthPerWave, maxHealth } = state.modifiers;
    state.hero.health = Math.min(maxHealth, state.hero.health + healthPerWave);
  }
  // Timed from when the wave was due, not from now, so step length cannot matter.
  state.pendingSpawns.push(
    ...createWave(state.waveNumber, state.nextWaveSeconds, state.waveRandom),
  );
  state.nextWaveSeconds += SECONDS_BETWEEN_WAVES;
}

/** Sends the next pair of gates once its time has come. */
function startDueGates(state: GameState): void {
  if (state.elapsedSeconds + TIME_TOLERANCE_SECONDS < state.nextGateSeconds) {
    return;
  }

  state.gatePairNumber += 1;
  const pair = createGatePair(state.gatePairNumber, state, state.gateRandom);
  rememberOffers(state, state.gatePairNumber, pair);
  state.gates.push(pair);
  state.nextGateSeconds += SECONDS_BETWEEN_GATES;
}

/**
 * Puts a demon in the corridor under the next id. Every demon enters here,
 * whether a wave sent it or another demon made it, and is kept off the walls.
 */
function addDemon(state: GameState, newDemon: Readonly<NewDemon>): void {
  const { kind, distance, health, phase } = newDemon;
  const x = clamp(newDemon.x, -DEMON_MAX_X, DEMON_MAX_X);

  state.demons.push({
    id: state.nextDemonId,
    kind,
    x,
    laneX: x,
    distance,
    health,
    fullHealth: health,
    phase,
  });
  state.nextDemonId += 1;
}

/** Puts the demons whose time has come at the far end of the corridor. */
function spawnDueDemons(state: GameState): void {
  const stillPending: Spawn[] = [];

  for (const spawn of state.pendingSpawns) {
    if (spawn.atSeconds > state.elapsedSeconds + TIME_TOLERANCE_SECONDS) {
      stillPending.push(spawn);
      continue;
    }

    const { kind, x, health, phase } = spawn;
    addDemon(state, { kind, x, distance: FAR_DISTANCE, health, phase });
  }

  state.pendingSpawns = stillPending;
}

/** Moves every shot on, drops those that are finished and adds any new ones. */
function moveShots(state: GameState, secondsPassed: number, events: GameEvent[]): void {
  const spawned: Shot[] = [];
  const stillFlying = state.shots.filter((shot) =>
    advanceShot(shot, behaviourOf(shot), state.demons, state.gates, secondsPassed, events, spawned),
  );

  state.shots = [...stillFlying, ...spawned];
}

/**
 * Makes each new shot count for more against gates, if the run's perk says so.
 * Done as they are fired, so it holds for every weapon, and shots that later
 * break off from them (split bolts) copy it.
 */
function strengthenAgainstGates(volley: readonly Shot[], factor: number): void {
  if (factor === 1) {
    return;
  }
  for (const shot of volley) {
    shot.gateStrength = (shot.gateStrength ?? 1) * factor;
  }
}

/**
 * Fires the weapon whenever its cooldown has run out. The interval is ADDED to
 * what is left of the cooldown (not assigned), so the fraction of a step by
 * which a shot was late comes off the next wait and the rate never drifts.
 */
function fireWeapon(state: GameState, secondsPassed: number, events: GameEvent[]): void {
  const { kind, stats, specials } = state.weapon;
  const hasSpecial = specials.includes(kind);

  while (state.fireCooldownSeconds <= TIME_TOLERANCE_SECONDS) {
    const volley = createVolley(kind, hasSpecial, stats, state.hero.x);
    strengthenAgainstGates(volley, state.modifiers.gateStrengthFactor);
    state.shots.push(...volley);
    events.push({ type: 'shotFired', x: state.hero.x });

    state.fireCooldownSeconds += 1 / stats.shotsPerSecond;
  }

  state.fireCooldownSeconds -= secondsPassed;
}

/**
 * Puts the shots demons fired this step in the corridor, and reports them. They
 * are copied, since they are moved in place and a demon may hand out the same
 * object again.
 */
function addEnemyShots(state: GameState, fired: readonly EnemyShot[], events: GameEvent[]): void {
  for (const shot of fired) {
    state.enemyShots.push({ ...shot });
    events.push({ type: 'enemyShotFired', x: shot.x, distance: shot.distance });
  }
}

/**
 * Takes the hurt of every demon that got through this step, and of every enemy
 * shot that hit, off the hero's health, and ends the run, reporting it, if none
 * is left. The run's perk may soften each hurt, rounded so that health stays a
 * whole number. The events keep the unsoftened figure.
 */
function hurtHero(state: GameState, events: GameEvent[]): void {
  for (const event of events) {
    if (event.type === 'demonReachedHero' || event.type === 'enemyShotHitHero') {
      const hurt = Math.round(event.hurt * state.modifiers.hurtFactor);
      state.hero.health = Math.max(0, state.hero.health - hurt);
    }
  }

  if (state.hero.health <= 0) {
    state.isOver = true;
    events.push({ type: 'runEnded' });
  }
}

/**
 * Moves the run forward by one step (normally TICK_SECONDS) and returns what
 * happened. Changes `state` in place. Once the run is over it does nothing.
 *
 * Order matters: the hero moves first so new shots leave from where the hero
 * now is; demons and gates move before shots are tested against them; shots move
 * before demons are removed and gates taken, so a demon killed on arrival does
 * no harm and a last hit still counts; old shots move before firing so new ones
 * start at the hero; and a gate is taken before firing so it counts at once.
 *
 * Demons walk and act together, but what they add waits until the hero's shots
 * have landed and the finished demons are gone. So new demons, whether made by
 * acting or left behind by a kill, and new enemy shots are first moved and hit
 * in the next step. Enemy shots already flying move after the hero has, so a
 * last-moment dodge counts, and before the hero is hurt, so their hits count in
 * this step.
 *
 * A fatal hit is final: the hero is hurt before gates are taken, and the run
 * ends there, so a health gate arriving in the same step cannot undo it.
 */
export function advanceGame(
  state: GameState,
  input: HeroInput,
  secondsPassed: number,
): GameEvent[] {
  const events: GameEvent[] = [];
  if (state.isOver) {
    return events;
  }

  state.elapsedSeconds += secondsPassed;
  moveHero(state, input, secondsPassed);
  startDueWave(state);
  spawnDueDemons(state);
  startDueGates(state);
  const added = moveDemons(state.demons, {
    elapsedSeconds: state.elapsedSeconds,
    secondsPassed,
    heroX: state.hero.x,
  });
  moveGates(state.gates, secondsPassed);
  moveShots(state, secondsPassed, events);
  state.kills += events.filter((event) => event.type === 'demonKilled').length;
  state.demons = removeFinishedDemons(state.demons, events, added.demons);
  state.enemyShots = moveEnemyShots(state.enemyShots, state.hero.x, secondsPassed, events);
  for (const newDemon of added.demons) {
    addDemon(state, newDemon);
  }
  addEnemyShots(state, added.shots, events);
  hurtHero(state, events);
  if (state.isOver) {
    return events;
  }
  state.gates = takeArrivedGates(state.gates, state, state.hero.x, events);
  fireWeapon(state, secondsPassed, events);

  return events;
}
