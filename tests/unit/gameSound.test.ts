import { describe, expect, it, vi } from 'vitest';
import { isEchoOfTouch } from '../../src/app/soundControls';
import { createGame } from '../../src/rules/game';
import { createGameSound } from '../../src/sound/gameSound';
import { createSoundPlayer, type SoundPlayer } from '../../src/sound/soundPlayer';

/** A player that only notes what it is asked to do. */
function createFakePlayer() {
  return {
    unlock: vi.fn(),
    suspend: vi.fn(),
    wake: vi.fn(),
    now: vi.fn((): number | null => 1),
    playCue: vi.fn(),
    playNote: vi.fn(),
    setMusicOn: vi.fn(),
    setMuted: vi.fn(),
  } satisfies SoundPlayer;
}

describe('createGameSound', () => {
  it('starts muted if that was chosen, and then makes nothing', () => {
    const player = createFakePlayer();
    const sound = createGameSound(player, false, () => {});
    sound.unlock();
    sound.step([{ type: 'shotFired', x: 0 }], createGame(1));
    sound.frame('playing', createGame(1));

    expect(sound.isOn()).toBe(false);
    expect(player.setMuted).toHaveBeenCalledWith(true);
    expect(player.unlock).not.toHaveBeenCalled();
    expect(player.playCue).not.toHaveBeenCalled();
    expect(player.playNote).not.toHaveBeenCalled();
  });

  it('toggles, remembering each choice', () => {
    const player = createFakePlayer();
    const remember = vi.fn();
    const sound = createGameSound(player, true, remember);

    expect(sound.toggle()).toBe(false);
    expect(sound.toggle()).toBe(true);
    expect(remember.mock.calls).toEqual([[false], [true]]);
    expect(player.setMuted).toHaveBeenLastCalledWith(false);
    expect(player.unlock).toHaveBeenCalled();
  });

  it('wakes the audio once on each return to play', () => {
    const player = createFakePlayer();
    const sound = createGameSound(player, true, () => {});
    const game = createGame(1);
    for (const screen of ['title', 'playing', 'playing', 'paused', 'playing'] as const) {
      sound.frame(screen, game);
    }

    expect(player.wake).toHaveBeenCalledTimes(2);
  });

  it('plays effects for events and music only while playing, leaving the game alone', () => {
    const player = createFakePlayer();
    const sound = createGameSound(player, true, () => {});
    const game = createGame(1);
    const before = JSON.stringify(game);

    sound.step([{ type: 'shotFired', x: 0 }], game);
    sound.frame('title', game);
    expect(player.playNote).not.toHaveBeenCalled();
    sound.frame('playing', game);

    expect(player.playCue).toHaveBeenCalledOnce();
    expect(player.playNote).toHaveBeenCalled();
    expect(player.setMusicOn).toHaveBeenLastCalledWith(true);
    sound.frame('paused', game);
    expect(player.setMusicOn).toHaveBeenLastCalledWith(false);
    expect(JSON.stringify(game)).toBe(before);
  });
});

describe('createSoundPlayer', () => {
  it('stays silent, without errors, when a context cannot be made', () => {
    const makeContext = vi.fn((): AudioContext => {
      throw new Error('no audio');
    });
    const player = createSoundPlayer(makeContext);

    expect(() => {
      player.unlock();
      player.unlock();
      player.playCue({ sound: 'hurt', volume: 1, pitch: 1, pan: 0 });
      player.setMusicOn(true);
      player.setMuted(true);
      player.suspend();
    }).not.toThrow();
    expect(player.now()).toBeNull();
    expect(makeContext).toHaveBeenCalledOnce();
  });
});

describe('isEchoOfTouch', () => {
  it('ignores only the click that follows a touch', () => {
    expect(isEchoOfTouch({ timeStamp: 1010, detail: 1 }, 1000)).toBe(true);
    expect(isEchoOfTouch({ timeStamp: 5000, detail: 1 }, 1000)).toBe(false);
    // From the keyboard.
    expect(isEchoOfTouch({ timeStamp: 1010, detail: 0 }, 1000)).toBe(false);
  });
});
