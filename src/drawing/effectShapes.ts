/**
 * What is showing at any moment: the shape of each short-lived mark, and the
 * empty set of them. effects.ts makes and ages the marks; the drawing files read
 * them. Its users import these through effects.ts.
 */
import type { FloorPoint } from '../rules/events';
import type { RandomSource } from '../rules/random';
import type { Particle } from './particleBursts';

/** Words floating up from where the hero took a gate. */
export interface Note {
  text: string;
  /** The hero's x at the time, in world units. */
  x: number;
  secondsLeft: number;
  /** True for a boss's name, which is written large and higher up. */
  isTitle?: boolean;
}

/** Where a boss has just died. */
export interface Fall {
  x: number;
  distance: number;
  secondsLeft: number;
}

/** The patch of floor a burst reached. */
export interface Blast {
  x: number;
  distance: number;
  /** How far across it reaches. */
  radius: number;
  secondsLeft: number;
  /** True for a shield's shards, drawn as flying stone rather than fire. */
  isShards?: boolean;
}

/** The line of one jump between demons. */
export interface Arc {
  from: FloorPoint;
  to: FloorPoint;
  secondsLeft: number;
}

/** Where a splitter has just broken apart. */
export interface Split {
  x: number;
  distance: number;
  secondsLeft: number;
}

/** Where a demon has just died, with its size. */
export interface Pop {
  x: number;
  distance: number;
  radius: number;
  colour: string;
  secondsLeft: number;
}

/** A gate panel that has just gained a level: which side, and how far it was. */
export interface GatePulse {
  side: -1 | 1;
  distance: number;
  secondsLeft: number;
}

/** What sort of gate was taken, which colours its flash. */
export type TakeSort = 'good' | 'penalty' | 'weapon' | 'special';

/** A gate just taken, about where the hero was. */
export interface Take {
  x: number;
  sort: TakeSort;
  secondsLeft: number;
}

/**
 * A bone on its way from where a demon died to the hero, drawn by
 * boneFlights.ts. Decoration only: the rules counted it when the demon died.
 */
export interface BoneFlight {
  /** Where the demon died. The other end is wherever the hero is drawn. */
  x: number;
  distance: number;
  /** Counts down to 0, when it has arrived. */
  secondsLeft: number;
  /**
   * How far its path bows to one side, as a fraction of the corridor's half
   * width, negative for the left. It also sets how the bone turns.
   */
  bow: number;
}

/** The effects currently showing. Changed in place. */
export interface Effects {
  /** 1 just after a shot, fading to 0. */
  recoil: number;
  /** How hard the picture shakes, in CSS pixels. */
  shake: number;
  /** 1 just after the hero is hurt, fading to 0. */
  hurt: number;
  /** Seconds of hit flash left, by demon id. */
  flashes: Map<number, number>;
  /** Seconds each boss being hit stays pale, by demon id: see `glowsOf`. */
  glows: Map<number, number>;
  falls: Fall[];
  particles: Particle[];
  notes: Note[];
  blasts: Blast[];
  arcs: Arc[];
  splits: Split[];
  pops: Pop[];
  pulses: GatePulse[];
  takes: Take[];
  boneFlights: BoneFlight[];
  /** Seconds left of the gold that a bone's arrival gives the HUD's count (hud.ts). */
  bonesGlow: number;
  /**
   * Seconds left of the gold ring round the hero for bones arriving. Apart from
   * `bonesGlow`, as a ring that restarted with every arrival would flicker.
   */
  bonesRing: number;
  /** False for a run whose bones will not be kept: none are then seen to fly. */
  showsBones: boolean;
  random: RandomSource;
}

/**
 * No effects showing. Called by src/main.ts for each run; `showsBones` is false
 * if the run's bones will not be kept.
 */
export function createEffects(random: RandomSource, showsBones = true): Effects {
  return {
    recoil: 0,
    shake: 0,
    hurt: 0,
    flashes: new Map(),
    glows: new Map(),
    falls: [],
    particles: [],
    notes: [],
    blasts: [],
    arcs: [],
    splits: [],
    pops: [],
    pulses: [],
    takes: [],
    boneFlights: [],
    bonesGlow: 0,
    bonesRing: 0,
    showsBones,
    random,
  };
}
