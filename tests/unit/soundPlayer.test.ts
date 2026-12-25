/** The synth and the player that looks after it, on a stand-in for Web Audio. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createGameSound } from '../../src/sound/gameSound';
import type { SoundCue } from '../../src/sound/soundCues';
import {
  createSoundPlayer,
  createSynth,
  MAX_REMAKES,
  MAX_VOICES,
  SUSPEND_AFTER_MUTE_MS,
} from '../../src/sound/soundPlayer';
import { createFakeContext, type FakeContext } from './fakeAudio';

/** A cue of one layer, which is not one of the important ones. */
const SHOT: SoundCue = { sound: 'shot:crossbow', volume: 1, pitch: 1, pan: 0 };

/** A player, and every context it has made, the latest last. */
function createPlayer() {
  const made: FakeContext[] = [];
  const player = createSoundPlayer(() => {
    made.push(createFakeContext());
    return made.at(-1) as unknown as AudioContext;
  });

  return { player, made };
}

/** A synth on a context of its own. */
function createTestSynth() {
  const context = createFakeContext();
  const synth = createSynth(context as unknown as BaseAudioContext);

  return { context, synth };
}

describe('createSynth', () => {
  it('turns the whole chain down to silence when muted, and back up', () => {
    const { context, synth } = createTestSynth();
    const ramp = context.master().gain.setTargetAtTime;

    synth.setMuted(true);
    expect(ramp.mock.lastCall![0]).toBe(0);
    synth.setMuted(false);
    expect(ramp.mock.lastCall![0]).toBeGreaterThan(0);
  });

  it('disconnects every node of a voice once it has sounded', () => {
    const { context, synth } = createTestSynth();
    const before = context.nodes.length;

    // Off to one side, so that there is a panner too.
    synth.playCue({ ...SHOT, pan: 0.5 }, 0);
    const voice = context.nodes.slice(before);
    context.sources().forEach((source) => source.onended!());

    expect(voice.map(({ kind }) => kind).sort()).toEqual(['filter', 'gain', 'oscillator', 'panner']);
    for (const node of voice) {
      expect(node.disconnect).toHaveBeenCalled();
    }
  });

  it('caps the voices sounding at once, letting important ones through', () => {
    const { context, synth } = createTestSynth();

    for (let count = 0; count < MAX_VOICES + 5; count += 1) {
      synth.playCue(SHOT, 0);
    }
    expect(context.sources()).toHaveLength(MAX_VOICES);

    synth.playCue({ ...SHOT, sound: 'hurt' }, 0);
    expect(context.sources().length).toBeGreaterThan(MAX_VOICES);

    // Once they have ended there is room again.
    const sounded = context.sources().length;
    synth.playCue(SHOT, 10);
    expect(context.sources()).toHaveLength(sounded + 1);
  });
});

describe('createSoundPlayer', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('plays no cue while the context is suspended, so none are saved up', () => {
    const { player, made } = createPlayer();
    player.unlock();
    player.suspend();

    player.playCue(SHOT);
    expect(made[0]!.sources()).toHaveLength(0);

    player.wake();
    player.playCue(SHOT);
    expect(made[0]!.sources()).toHaveLength(1);
  });

  it('stops the audio clock shortly after muting, once the fade is over', () => {
    const { player, made } = createPlayer();
    player.unlock();
    player.setMuted(true);

    vi.advanceTimersByTime(SUSPEND_AFTER_MUTE_MS - 1);
    expect(made[0]!.suspend).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(made[0]!.state).toBe('suspended');
  });

  it('leaves the clock running if turned back on during the fade', () => {
    const { player, made } = createPlayer();
    player.unlock();
    player.setMuted(true);
    player.setMuted(false);

    vi.advanceTimersByTime(SUSPEND_AFTER_MUTE_MS * 2);
    expect(made[0]!.suspend).not.toHaveBeenCalled();
  });

  // The M key and a tap both toggle through gameSound.ts.
  it('wakes the clock when the game’s sound is turned back on', () => {
    const { player, made } = createPlayer();
    const sound = createGameSound(player, true, () => {});
    sound.unlock();

    sound.toggle();
    vi.advanceTimersByTime(SUSPEND_AFTER_MUTE_MS);
    expect(made[0]!.state).toBe('suspended');
    sound.toggle();

    expect(made[0]!.state).toBe('running');
    expect(made).toHaveLength(1);
  });

  it('closes a context that fails, and makes another at the next press', () => {
    const { player, made } = createPlayer();
    player.unlock();
    made[0]!.createOscillator = () => {
      throw new Error('broken');
    };

    expect(() => player.playCue(SHOT)).not.toThrow();
    expect(made[0]!.close).toHaveBeenCalledOnce();
    expect(player.now()).toBeNull();
    expect(made).toHaveLength(1);

    player.unlock();
    player.playCue(SHOT);
    expect(made).toHaveLength(2);
    expect(made[1]!.sources()).toHaveLength(1);
  });

  it('mutes the context that replaces a failed one, if muted meanwhile', () => {
    const { player, made } = createPlayer();
    player.unlock();
    made[0]!.master().gain.setTargetAtTime = vi.fn(() => {
      throw new Error('broken');
    });

    player.setMuted(true);
    player.unlock();

    expect(made[1]!.master().gain.setTargetAtTime.mock.lastCall![0]).toBe(0);
  });

  it('gives up after making a new context a few times', () => {
    const { player, made } = createPlayer();

    for (let press = 0; press < MAX_REMAKES + 4; press += 1) {
      player.unlock();
      const context = made.at(-1)!;
      context.createOscillator = () => {
        throw new Error('broken');
      };
      player.playCue(SHOT);
    }

    expect(made).toHaveLength(MAX_REMAKES + 1);
    for (const context of made) {
      expect(context.close).toHaveBeenCalledOnce();
    }
  });

  it('stays silent, without errors, when a context cannot be made', () => {
    const makeContext = vi.fn((): AudioContext => {
      throw new Error('no audio');
    });
    const player = createSoundPlayer(makeContext);

    expect(() => {
      for (let press = 0; press < MAX_REMAKES + 4; press += 1) {
        player.unlock();
      }
      player.playCue(SHOT);
      player.setMusicOn(true);
      player.setMuted(true);
      player.suspend();
      vi.advanceTimersByTime(SUSPEND_AFTER_MUTE_MS);
    }).not.toThrow();
    expect(player.now()).toBeNull();
    expect(makeContext).toHaveBeenCalledTimes(MAX_REMAKES + 1);
  });
});
