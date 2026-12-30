/**
 * Decides what a rules step sounds like. Pure: it turns the step's events into a
 * short list of cues, which soundPlayer.ts then makes audible. Like
 * drawing/effects.ts it only reacts to the game and never changes it.
 *
 *   GameEvent[] --> cuesForStep(memory, ...) --> SoundCue[] --> soundPlayer
 *
 * Late waves report hundreds of hits a second, so a cue is held back if its kind
 * sounded too recently, and each step has a most. Both go by GAME time, so that
 * tests can drive them and a paused game cannot build up a backlog.
 */
import type { GameEvent } from '../rules/events';
import { DEMONS } from '../rules/demons';
import type { Outcome } from '../rules/game';
import type { WeaponKind } from '../rules/weapons';

/** Every sound there is; soundPlayer.ts has a recipe for each. */
export type SoundName =
  | `shot:${WeaponKind}`
  | 'jump'
  | 'burst'
  | 'hit'
  | 'kill'
  | 'killBig'
  | 'scatter'
  | 'gateLevel'
  | 'gateGood'
  | 'gatePenalty'
  | 'gateWeapon'
  | 'gateSpecial'
  | 'enemyShot'
  | 'hurt'
  | 'bossArrive'
  | 'bossDeath'
  | 'runWon'
  | 'runFell';

/** One sound to make now. */
export interface SoundCue {
  sound: SoundName;
  /** 0 to 1, on top of the sound's own level. */
  volume: number;
  /** A multiplier of the sound's own frequencies; 1 is as written. */
  pitch: number;
  /** -1 (left) to 1 (right). */
  pan: number;
}

/** What the cues need to know about the run besides the events. */
export interface CueContext {
  /** Game time, which the limits go by. */
  elapsedSeconds: number;
  weapon: WeaponKind;
  shotsPerSecond: number;
  /** How the run ended, once it has. */
  outcome: Outcome | null;
}

/** What is remembered between steps. One per run; changed in place. */
export interface CueMemory {
  /** Game time each sound last played. */
  lastPlayed: Map<SoundName, number>;
  /** Levels gained so far by the gate now on each side, for the rising note. */
  gateLevels: Record<'left' | 'right', { levels: number; distance: number }>;
  /** Counts cues made, to vary pitches without chance. */
  count: number;
}

/** The shortest game time between two of the same sound. 0.08 s if not listed. */
export const MIN_GAP_SECONDS: Partial<Record<SoundName, number>> = {
  hit: 0.11,
  kill: 0.07,
  killBig: 0.15,
  scatter: 0.05,
  jump: 0.12,
  burst: 0.14,
  gateLevel: 0.07,
  enemyShot: 0.12,
  hurt: 0.15,
  'shot:crossbow': 0.11,
  'shot:scattergun': 0.14,
  'shot:lance': 0.14,
  'shot:fireFlask': 0.14,
  'shot:chainBolt': 0.11,
  'shot:graveSickle': 0.14,
  'shot:funeralBell': 0.14,
  'shot:boneSling': 0.14,
};

/** The most everyday cues one step may make; important ones come on top. */
export const MAX_CUES_PER_STEP = 3;

/** Sounds the player must hear: never held back by the step's limit. */
export const IMPORTANT_SOUNDS: ReadonlySet<SoundName> = new Set<SoundName>([
  'hurt',
  'bossArrive',
  'bossDeath',
  'gateGood',
  'gatePenalty',
  'gateWeapon',
  'gateSpecial',
  'runWon',
  'runFell',
]);

/** Which everyday sound wins when a step has more than it may make. */
const PRIORITY: readonly SoundName[] = [
  'killBig',
  'gateLevel',
  'burst',
  'kill',
  'enemyShot',
  'jump',
  'scatter',
  'hit',
];

/** A fire rate at which a shot is at its written volume. */
const REFERENCE_SHOTS_PER_SECOND = 3;
/** Semitones between gate levels, and the most levels the note climbs. */
const SEMITONES_PER_LEVEL = 2;
const MOST_RISING_LEVELS = 12;
/** How far to the sides sounds go; full left or right tires the ear. */
const PAN_WIDTH = 0.6;

/** Nothing heard yet. Made by gameSound.ts for every run. */
export function createCueMemory(): CueMemory {
  return {
    lastPlayed: new Map(),
    gateLevels: { left: { levels: 0, distance: 0 }, right: { levels: 0, distance: 0 } },
    count: 0,
  };
}

/** Where a sound at corridor position `x` sits between the speakers. */
function panOf(x: number): number {
  return Math.max(-1, Math.min(1, x)) * PAN_WIDTH;
}

/** A small repeatable wobble of pitch, so that a run of kills is not a drum roll. */
function wobble(count: number): number {
  // Steps of the golden ratio spread evenly without ever settling into a pattern.
  return 0.9 + ((count * 0.618034) % 1) * 0.2;
}

/**
 * The note for a level gained on the gate on one side. A farther gate than last
 * time on that side is a new one, whose notes start low again.
 */
function gateLevelPitch(memory: CueMemory, x: number, distance: number): number {
  const gate = memory.gateLevels[x < 0 ? 'left' : 'right'];
  gate.levels = distance > gate.distance ? 1 : gate.levels + 1;
  gate.distance = distance;

  const semitones = Math.min(gate.levels, MOST_RISING_LEVELS) * SEMITONES_PER_LEVEL;
  return 2 ** (semitones / 12);
}

/** The cue for one event, before any limit; null if it makes no sound. */
function cueFor(memory: CueMemory, event: GameEvent, context: CueContext): SoundCue | null {
  const cue = (sound: SoundName, x = 0, volume = 1, pitch = 1): SoundCue => ({
    sound,
    volume,
    pitch,
    pan: panOf(x),
  });

  switch (event.type) {
    case 'shotFired': {
      // Faster fire means more of them, so each is softer.
      const softening = Math.sqrt(REFERENCE_SHOTS_PER_SECOND / context.shotsPerSecond);
      return cue(`shot:${context.weapon}`, event.x, Math.min(1, softening), wobble(memory.count));
    }
    case 'shotJumped':
      return cue('jump', event.to.x, 1, wobble(memory.count));
    case 'shotBurst':
      // A burst with no size is not drawn either.
      return event.radius === undefined ? null : cue('burst', event.x);
    case 'shieldShattered':
      return cue('burst', event.x);
    case 'secondBreath':
      return cue('gateSpecial', event.x);
    case 'demonHit':
      return cue('hit', event.x, 1, wobble(memory.count));
    case 'demonKilled':
      if (DEMONS[event.kind].boss) {
        return cue('bossDeath', event.x);
      }
      return event.kind === 'brute'
        ? cue('killBig', event.x)
        : cue('kill', event.x, 1, wobble(memory.count));
    case 'demonReachedHero':
    case 'enemyShotHitHero':
      return cue('hurt', event.x);
    case 'enemyShotFired':
      return cue('enemyShot', event.x);
    case 'gateLevelledUp':
      return cue('gateLevel', event.x, 1, gateLevelPitch(memory, event.x, event.distance));
    case 'gateTaken':
      // The next pair's notes start low again.
      memory.gateLevels.left.levels = 0;
      memory.gateLevels.right.levels = 0;
      if (event.kind === 'weapon') {
        return cue('gateWeapon', event.x);
      }
      if (event.kind === 'special') {
        return cue('gateSpecial', event.x);
      }
      return cue(event.amount < 0 ? 'gatePenalty' : 'gateGood', event.x);
    case 'bossArrived':
      return cue('bossArrive', event.x);
    case 'demonScattered':
      return cue('scatter', event.x, 0.7, wobble(memory.count));
    case 'runEnded':
      return cue(context.outcome === 'won' ? 'runWon' : 'runFell');
  }
}

/** True if this sound has been quiet long enough to be made again. */
function isRested(memory: CueMemory, sound: SoundName, now: number): boolean {
  const last = memory.lastPlayed.get(sound);
  // The slack keeps sums of sixtieths from costing a step.
  return last === undefined || now - last >= (MIN_GAP_SECONDS[sound] ?? 0.08) - 1e-9;
}

/**
 * The cues for one rules step, the most important first. Called by gameSound.ts
 * after each `advanceGame`.
 */
export function cuesForStep(
  memory: CueMemory,
  events: readonly GameEvent[],
  context: CueContext,
): SoundCue[] {
  // At most one of each sound, the first: more at the same instant only adds up to noise.
  const bySound = new Map<SoundName, SoundCue>();

  for (const event of events) {
    memory.count += 1;
    const cue = cueFor(memory, event, context);
    if (cue && !bySound.has(cue.sound) && isRested(memory, cue.sound, context.elapsedSeconds)) {
      bySound.set(cue.sound, cue);
    }
  }

  const found = [...bySound.values()];
  const important = found.filter((cue) => IMPORTANT_SOUNDS.has(cue.sound));
  // Shots are not in the list, so they come last.
  const rank = (cue: SoundCue): number => {
    const place = PRIORITY.indexOf(cue.sound);
    return place === -1 ? PRIORITY.length : place;
  };
  const everyday = found
    .filter((cue) => !IMPORTANT_SOUNDS.has(cue.sound))
    .sort((first, second) => rank(first) - rank(second))
    .slice(0, MAX_CUES_PER_STEP);

  const chosen = [...important, ...everyday];
  for (const cue of chosen) {
    memory.lastPlayed.set(cue.sound, context.elapsedSeconds);
  }
  return chosen;
}
