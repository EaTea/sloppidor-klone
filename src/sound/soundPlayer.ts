/**
 * The only file that touches Web Audio. Every sound is made here from
 * oscillators and one buffer of noise, to the recipes in soundBank.ts.
 *
 *   effect voices --> effects gain --+
 *                                    +--> compressor --> master gain --> out
 *   music voices ---> music gain ----+
 *
 * `createSynth` builds that on any context, an OfflineAudioContext included, so
 * sounds can be rendered and measured. `createSoundPlayer` looks after the live
 * one: browsers only allow sound after a press or key, and may have none at all,
 * so nothing here may ever throw into the game.
 *
 *   press --> context made --> running <--unmute, press, back to play-- suspended
 *                  ^                \--mute (after the fade), hidden tab------^
 *                  |
 *   next press <-- dropped and closed, after any failure (at most 3 new ones)
 */
import type { Note } from './music';
import { layersOf, SOUNDS, type Layer } from './soundBank';
import { IMPORTANT_SOUNDS, type SoundCue } from './soundCues';

/** The overall levels: loud enough for a phone speaker, with music under the effects. */
const MASTER_LEVEL = 0.8;
const EFFECTS_LEVEL = 1.7;
export const MUSIC_LEVEL = 0.2;
/** The most effects sounding at once; important ones are let through anyway. */
export const MAX_VOICES = 16;
/** Time constants (seconds) of the ramps that stop clicks. */
const MUTE_RAMP = 0.015;
const MUSIC_RAMP = 0.05;
/** How long after muting the audio clock is stopped: the fade is over by then. */
export const SUSPEND_AFTER_MUTE_MS = 200;
/** How many times a new context is made after a failure, before giving up. */
export const MAX_REMAKES = 3;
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
  /** Fades everything out and then stops the audio clock; `unlock` restarts it. */
  setMuted: (isMuted: boolean) => void;
}

/** The browser's constructor, under its old name in old Safari; may throw. */
export function createBrowserContext(): AudioContext {
  const browser = window as Window & { webkitAudioContext?: typeof AudioContext };
  const Constructor = window.AudioContext ?? browser.webkitAudioContext;

  return new Constructor!();
}

/**
 * A player that makes its context at the first `unlock`; gameSound.ts is its
 * only user. If making or using the context fails, that one is closed and the
 * next `unlock` makes another, at most `MAX_REMAKES` times; after that, or
 * meanwhile, the game carries on silently.
 */
export function createSoundPlayer(makeContext: () => AudioContext): SoundPlayer {
  let context: AudioContext | null = null;
  let synth: Synth | null = null;
  let failures = 0;
  let isMuted = false;
  /** Set while the clock is waiting for the fade, to be stopped. */
  let sleepTimer: ReturnType<typeof setTimeout> | undefined;

  /** Keeps a muted context from being stopped after all, once it is wanted. */
  function cancelSleep(): void {
    clearTimeout(sleepTimer);
  }

  /** Lets go of a context that has failed, so that `unlock` can start afresh. */
  function dropContext(): void {
    const failed = context;
    cancelSleep();
    context = null;
    synth = null;
    failures += 1;
    try {
      // Browsers allow only a few at once, so it must not be left open.
      failed?.close().catch(() => {});
    } catch {
      // It is past saving; there is nothing more to do with it.
    }
  }

  /** Does something with the sound if there is any, swallowing any failure. */
  function withSynth(use: (live: Synth, clock: AudioContext) => void): void {
    if (!synth || !context) {
      return;
    }
    try {
      use(synth, context);
    } catch {
      dropContext();
    }
  }

  /**
   * Starts the clock. Asked even of a context that says it is running, since a
   * `suspend` just asked for may not show in its state yet.
   */
  function resume(clock: AudioContext): void {
    clock.resume().catch(() => {});
  }

  return {
    unlock() {
      if (!context && failures > MAX_REMAKES) {
        return;
      }
      try {
        if (!context) {
          context = makeContext();
          synth = createSynth(context);
          synth.setMuted(isMuted);
        }
        // Also wakes it after muting, a hidden tab, or an interruption on iOS.
        resume(context);
      } catch {
        dropContext();
      }
    },
    suspend() {
      withSynth((_live, clock) => {
        clock.suspend().catch(() => {});
      });
    },
    wake() {
      withSynth((_live, clock) => resume(clock));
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
      cancelSleep();
      withSynth((live) => live.setMuted(muted));
      if (muted) {
        sleepTimer = setTimeout(() => {
          withSynth((_live, clock) => {
            clock.suspend().catch(() => {});
          });
        }, SUSPEND_AFTER_MUTE_MS);
      }
    },
  };
}
