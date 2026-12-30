/**
 * What each effect and each note of the music is made of, as plain data:
 * soundPlayer.ts turns these layers into Web Audio nodes. There are no sound
 * files.
 */
import type { Instrument, Note } from './music';
import { STEP_SECONDS } from './music';
import type { SoundName } from './soundCues';

/** One oscillator or filtered noise, shaped by a quick rise and a long fall. */
export interface Layer {
  wave: OscillatorType | 'noise';
  /** Hz at the start: the oscillator's, or for noise the filter's. */
  from: number;
  /** Hz it has slid to by the end. */
  to: number;
  /** Peak level, 0 to 1. */
  level: number;
  seconds: number;
  /** Seconds after the sound starts. */
  delay?: number;
  /** Seconds to reach the peak; never 0, which would click. */
  attack?: number;
  /** The filter: low-pass by default, which keeps the harsh highs out. */
  filter?: BiquadFilterType;
  /** The filter's corner for an oscillator, in Hz. */
  cutoff?: number;
}

/** Hz of a MIDI note number. */
function hertz(midi: number): number {
  return 440 * 2 ** ((midi - 69) / 12);
}

/** Short notes one after another, for chords and phrases. */
function phrase(
  midis: readonly number[],
  spacing: number,
  seconds: number,
  level: number,
  wave: OscillatorType = 'triangle',
): Layer[] {
  return midis.map((midi, index) => ({
    wave,
    from: hertz(midi),
    to: hertz(midi),
    level,
    seconds,
    delay: index * spacing,
    attack: 0.012,
    cutoff: 2600,
  }));
}

/** A short burst of noise through a filter. */
function noise(
  from: number,
  to: number,
  level: number,
  seconds: number,
  filter: BiquadFilterType = 'lowpass',
): Layer {
  return { wave: 'noise', from, to, level, seconds, filter };
}

/** A pitched blip that slides from one frequency to another. */
function tone(
  wave: OscillatorType,
  from: number,
  to: number,
  level: number,
  seconds: number,
): Layer {
  return { wave, from, to, level, seconds, cutoff: 3000 };
}

/** One steady sine of a struck bell: a quick attack, then it dies away. */
function partial(pitch: number, level: number, seconds: number): Layer {
  return { wave: 'sine', from: pitch, to: pitch, level, seconds, attack: 0.006 };
}

/** What each effect is made of. */
export const SOUNDS: Record<SoundName, readonly Layer[]> = {
  'shot:crossbow': [tone('triangle', 620, 240, 0.09, 0.05)],
  'shot:scattergun': [noise(2200, 500, 0.14, 0.09), tone('sine', 180, 70, 0.08, 0.08)],
  'shot:lance': [tone('sawtooth', 300, 90, 0.07, 0.13), noise(1200, 600, 0.05, 0.08)],
  'shot:fireFlask': [noise(500, 1500, 0.1, 0.12, 'bandpass'), tone('sine', 300, 420, 0.04, 0.08)],
  'shot:chainBolt': [tone('square', 900, 500, 0.035, 0.05)],
  // A light whoosh: air that swells as the blade is swung, rising as it goes.
  'shot:graveSickle': [
    { ...noise(700, 2600, 0.11, 0.16, 'bandpass'), attack: 0.06 },
    { wave: 'sine', from: 520, to: 780, level: 0.025, seconds: 0.12, attack: 0.04 },
  ],
  // A low struck bell: the hum, the strike note an octave up, the minor third
  // that makes a bell mournful, and a little of the octave above. All are plain
  // sines that ring on for half a second.
  'shot:funeralBell': [
    partial(98, 0.08, 0.55),
    partial(196, 0.07, 0.5),
    partial(233, 0.04, 0.4),
    partial(392, 0.025, 0.25),
  ],
  // A light whirr of the swung cord, rising, and three dry clicks of bone on
  // bone as it lets go: soft and short, as it sounds often.
  'shot:boneSling': [
    { ...noise(700, 1500, 0.04, 0.1, 'bandpass'), attack: 0.03 },
    { ...noise(2600, 2300, 0.02, 0.018, 'bandpass'), delay: 0.04 },
    { ...noise(3100, 2800, 0.016, 0.018, 'bandpass'), delay: 0.065 },
    { ...noise(2300, 2000, 0.012, 0.022, 'bandpass'), delay: 0.09 },
  ],
  jump: [tone('square', 1300, 600, 0.05, 0.07)],
  burst: [noise(1400, 150, 0.26, 0.28), tone('sine', 130, 45, 0.2, 0.22)],
  hit: [noise(1500, 1100, 0.07, 0.035, 'bandpass')],
  // A bone knock: two short, hollow partials and a click of noise.
  kill: [
    tone('sine', 430, 320, 0.22, 0.07),
    tone('triangle', 1130, 900, 0.08, 0.035),
    noise(2500, 2000, 0.07, 0.02, 'bandpass'),
  ],
  killBig: [
    tone('sine', 190, 80, 0.38, 0.2),
    tone('triangle', 520, 300, 0.13, 0.09),
    noise(1600, 300, 0.18, 0.14),
  ],
  scatter: [tone('triangle', 800, 400, 0.08, 0.08), noise(2000, 800, 0.05, 0.06)],
  gateLevel: [tone('triangle', 392, 392, 0.16, 0.11), tone('sine', 784, 784, 0.05, 0.09)],
  gateGood: phrase([62, 66, 69, 74], 0.03, 0.4, 0.13),
  gatePenalty: [
    ...phrase([58, 52], 0.12, 0.26, 0.17, 'sawtooth'),
    tone('sine', 110, 70, 0.18, 0.35),
  ],
  gateWeapon: [...phrase([50, 57, 62, 69], 0.07, 0.22, 0.14, 'square'), noise(900, 3000, 0.07, 0.3)],
  gateSpecial: phrase([74, 81, 78, 86, 81], 0.06, 0.25, 0.1, 'sine'),
  enemyShot: [tone('sawtooth', 240, 420, 0.07, 0.12)],
  hurt: [tone('sine', 150, 42, 0.6, 0.3), noise(600, 120, 0.3, 0.16)],
  // A swelling horn: two slightly detuned saws, opening slowly.
  bossArrive: [
    { wave: 'sawtooth', from: 72, to: 73.4, level: 0.2, seconds: 1.5, attack: 0.6, cutoff: 700 },
    { wave: 'sawtooth', from: 72.6, to: 74, level: 0.2, seconds: 1.5, attack: 0.6, cutoff: 700 },
    { wave: 'sawtooth', from: 108, to: 110, level: 0.11, seconds: 1.3, attack: 0.7, cutoff: 900 },
  ],
  bossDeath: [
    tone('sine', 120, 30, 0.45, 0.9),
    noise(2400, 100, 0.3, 0.9),
    ...phrase([57, 53, 50, 45], 0.14, 0.3, 0.09),
  ],
  runWon: [...phrase([62, 69, 65, 74, 77, 81], 0.13, 0.35, 0.15), ...phrase([50], 0, 1.3, 0.2)],
  runFell: [...phrase([62, 61, 57, 50], 0.24, 0.45, 0.17), tone('sine', 73, 36, 0.3, 1.4)],
};

/** The layers of one note of the music. */
export function layersOf({ instrument, midi, steps }: Note): readonly Layer[] {
  const seconds = steps * STEP_SECONDS;
  const pitch = hertz(midi);

  const instruments: Record<Instrument, () => readonly Layer[]> = {
    kick: () => [tone('sine', 140, 45, 0.6, 0.16)],
    snare: () => [noise(1800, 1400, 0.2, 0.11, 'bandpass'), tone('triangle', 200, 150, 0.12, 0.07)],
    hat: () => [noise(4500, 4500, 0.05, 0.035, 'bandpass')],
    bass: () => [
      { wave: 'sawtooth', from: pitch, to: pitch, level: 0.22, seconds, attack: 0.008, cutoff: 500 },
      { wave: 'sine', from: pitch, to: pitch, level: 0.26, seconds, attack: 0.008 },
    ],
    lead: () => [
      { wave: 'square', from: pitch, to: pitch, level: 0.07, seconds, attack: 0.02, cutoff: 1800 },
    ],
    drone: () => [
      { wave: 'sawtooth', from: pitch, to: pitch, level: 0.06, seconds, attack: 0.4, cutoff: 600 },
    ],
  };

  return instruments[instrument]();
}
