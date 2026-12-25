/**
 * The only file that touches Web Audio. Every sound is made here from
 * oscillators and one buffer of noise; there are no sound files.
 *
 *   effect voices --> effects gain --+
 *                                    +--> compressor --> master gain --> out
 *   music voices ---> music gain ----+
 *
 * `createSynth` builds that on any context, an OfflineAudioContext included, so
 * sounds can be rendered and measured. `createSoundPlayer` looks after the live
 * one: browsers only allow sound after a press or key, and may have none at all,
 * so nothing here may ever throw into the game.
 */
import type { Instrument, Note } from './music';
import { STEP_SECONDS } from './music';
import { IMPORTANT_SOUNDS, type SoundCue, type SoundName } from './soundCues';

/** One oscillator or filtered noise, shaped by a quick rise and a long fall. */
interface Layer {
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

/** What each effect is made of. */
const SOUNDS: Record<SoundName, readonly Layer[]> = {
  'shot:crossbow': [tone('triangle', 620, 240, 0.09, 0.05)],
  'shot:scattergun': [noise(2200, 500, 0.14, 0.09), tone('sine', 180, 70, 0.08, 0.08)],
  'shot:lance': [tone('sawtooth', 300, 90, 0.07, 0.13), noise(1200, 600, 0.05, 0.08)],
  'shot:fireFlask': [noise(500, 1500, 0.1, 0.12, 'bandpass'), tone('sine', 300, 420, 0.04, 0.08)],
  'shot:chainBolt': [tone('square', 900, 500, 0.035, 0.05)],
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
function layersOf({ instrument, midi, steps }: Note): readonly Layer[] {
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

/** The overall levels: loud enough for a phone speaker, with music under the effects. */
const MASTER_LEVEL = 0.8;
const EFFECTS_LEVEL = 1.7;
export const MUSIC_LEVEL = 0.2;
/** The most effects sounding at once; important ones are let through anyway. */
export const MAX_VOICES = 16;
/** Time constants (seconds) of the ramps that stop clicks. */
const MUTE_RAMP = 0.015;
const MUSIC_RAMP = 0.05;
/** Silence, for ramps that cannot reach 0. */
const NEARLY_SILENT = 0.0001;

/** The sound chain on one context. */
export interface Synth {
  playCue: (cue: SoundCue, atSeconds: number) => void;
  playNote: (note: Note, atSeconds: number) => void;
  /** Fades the music in (true) or out. */
  setMusicOn: (isOn: boolean) => void;
  setMuted: (isMuted: boolean) => void;
}

/** A second of noise, the same every time, shared by every noisy sound. */
function createNoise(context: BaseAudioContext): AudioBuffer {
  const buffer = context.createBuffer(1, context.sampleRate, context.sampleRate);
  const samples = buffer.getChannelData(0);
  let state = 1;
  for (let index = 0; index < samples.length; index += 1) {
    state = (state * 48271) % 2147483647;
    samples[index] = (state / 2147483647) * 2 - 1;
  }
  return buffer;
}

/** Builds the chain on a context. */
export function createSynth(context: BaseAudioContext): Synth {
  const master = context.createGain();
  master.gain.value = MASTER_LEVEL;
  master.connect(context.destination);

  const limiter = context.createDynamicsCompressor();
  limiter.threshold.value = -14;
  limiter.knee.value = 8;
  limiter.ratio.value = 12;
  limiter.attack.value = 0.003;
  limiter.release.value = 0.2;
  limiter.connect(master);

  const effects = context.createGain();
  effects.gain.value = EFFECTS_LEVEL;
  effects.connect(limiter);
  const music = context.createGain();
  music.gain.value = 0;
  music.connect(limiter);

  const noiseBuffer = createNoise(context);
  /** When each effect voice now sounding will end. */
  let voiceEnds: number[] = [];
  let isMusicOn = false;

  /** Makes one layer's nodes, starts them, and unhooks them when they are done. */
  function playLayer(
    layer: Layer,
    bus: AudioNode,
    atSeconds: number,
    volume: number,
    pitch: number,
    pan: number,
  ): void {
    const start = atSeconds + (layer.delay ?? 0);
    const end = start + layer.seconds;
    const attack = Math.min(layer.attack ?? 0.004, layer.seconds / 2);
    const peak = Math.max(NEARLY_SILENT, layer.level * volume);

    const envelope = context.createGain();
    envelope.gain.setValueAtTime(0, start);
    envelope.gain.linearRampToValueAtTime(peak, start + attack);
    envelope.gain.exponentialRampToValueAtTime(Math.max(NEARLY_SILENT, peak * 0.01), end - 0.008);
    envelope.gain.linearRampToValueAtTime(0, end);

    const filter = context.createBiquadFilter();
    filter.type = layer.filter ?? 'lowpass';
    let source: AudioScheduledSourceNode;
    let slid: AudioParam;
    if (layer.wave === 'noise') {
      const buffered = context.createBufferSource();
      buffered.buffer = noiseBuffer;
      buffered.loop = true;
      source = buffered;
      slid = filter.frequency;
    } else {
      const oscillator = context.createOscillator();
      oscillator.type = layer.wave;
      source = oscillator;
      slid = oscillator.frequency;
      filter.frequency.value = layer.cutoff ?? 3500;
    }
    slid.setValueAtTime(layer.from * pitch, start);
    slid.exponentialRampToValueAtTime(layer.to * pitch, end);

    const nodes: AudioNode[] = [source, filter, envelope];
    // Old Safari has no stereo panner; there everything sits in the middle.
    if (pan !== 0 && typeof context.createStereoPanner === 'function') {
      const panner = context.createStereoPanner();
      panner.pan.value = pan;
      nodes.push(panner);
    }
    nodes.reduce((from, to) => from.connect(to)).connect(bus);

    source.onended = () => nodes.forEach((node) => node.disconnect());
    source.start(start);
    source.stop(end);
  }

  return {
    playCue({ sound, volume, pitch, pan }, atSeconds) {
      voiceEnds = voiceEnds.filter((end) => end > atSeconds);
      if (voiceEnds.length >= MAX_VOICES && !IMPORTANT_SOUNDS.has(sound)) {
        return;
      }
      const layers = SOUNDS[sound];
      voiceEnds.push(
        atSeconds + Math.max(...layers.map((layer) => (layer.delay ?? 0) + layer.seconds)),
      );
      for (const layer of layers) {
        playLayer(layer, effects, atSeconds, volume, pitch, pan);
      }
    },
    playNote(note, atSeconds) {
      for (const layer of layersOf(note)) {
        playLayer(layer, music, atSeconds, note.volume, 1, 0);
      }
    },
    setMusicOn(isOn) {
      if (isOn !== isMusicOn) {
        isMusicOn = isOn;
        music.gain.setTargetAtTime(isOn ? MUSIC_LEVEL : 0, context.currentTime, MUSIC_RAMP);
      }
    },
    setMuted(isMuted) {
      master.gain.setTargetAtTime(isMuted ? 0 : MASTER_LEVEL, context.currentTime, MUTE_RAMP);
    },
  };
}

/** The live sound, which may not exist: every method is safe to call at any time. */
export interface SoundPlayer {
  /** Makes or wakes the audio context. Only call inside a press or key. */
  unlock: () => void;
  /** Stops the audio clock, for a hidden tab; `unlock` or `wake` restarts it. */
  suspend: () => void;
  /** Restarts a context that already exists; never makes one. */
  wake: () => void;
  /** The audio clock in seconds, or null while nothing can be heard. */
  now: () => number | null;
  playCue: (cue: SoundCue) => void;
  playNote: (note: Note, atSeconds: number) => void;
  setMusicOn: (isOn: boolean) => void;
  setMuted: (isMuted: boolean) => void;
}

/** The browser's constructor, under its old name in old Safari; may throw. */
export function createBrowserContext(): AudioContext {
  const browser = window as Window & { webkitAudioContext?: typeof AudioContext };
  const Constructor = window.AudioContext ?? browser.webkitAudioContext;

  return new Constructor!();
}

/**
 * A player that makes its context at the first `unlock`. If making or using it
 * fails, the game carries on silently.
 */
export function createSoundPlayer(makeContext: () => AudioContext): SoundPlayer {
  let context: AudioContext | null = null;
  let synth: Synth | null = null;
  let isBroken = false;
  let isMuted = false;

  /** Does something with the sound if there is any, swallowing any failure. */
  function withSynth(use: (live: Synth, clock: AudioContext) => void): void {
    if (!synth || !context) {
      return;
    }
    try {
      use(synth, context);
    } catch {
      synth = null;
      isBroken = true;
    }
  }

  return {
    unlock() {
      if (isBroken) {
        return;
      }
      try {
        if (!context) {
          context = makeContext();
          synth = createSynth(context);
          synth.setMuted(isMuted);
        }
        // Also wakes it after a hidden tab, or an interruption on iOS.
        if (context.state !== 'running') {
          context.resume().catch(() => {});
        }
      } catch {
        synth = null;
        isBroken = true;
      }
    },
    suspend() {
      withSynth((_live, clock) => {
        clock.suspend().catch(() => {});
      });
    },
    wake() {
      withSynth((_live, clock) => {
        if (clock.state !== 'running') {
          clock.resume().catch(() => {});
        }
      });
    },
    now: () => (synth && context?.state === 'running' ? context.currentTime : null),
    playCue(cue) {
      // A sleeping context would save these up and play them all on waking.
      withSynth((live, clock) => {
        if (clock.state === 'running') {
          live.playCue(cue, clock.currentTime);
        }
      });
    },
    playNote(note, atSeconds) {
      withSynth((live) => live.playNote(note, atSeconds));
    },
    setMusicOn(isOn) {
      withSynth((live) => live.setMusicOn(isOn));
    },
    setMuted(muted) {
      isMuted = muted;
      withSynth((live) => live.setMuted(muted));
    },
  };
}
