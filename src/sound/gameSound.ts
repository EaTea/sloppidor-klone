/**
 * The game's sound as src/main.ts sees it: it is told about runs, steps and
 * frames, and whether the player wants sound.
 *
 *   step events --> soundCues ----------------------+
 *   screen, wave --> music + musicScheduler --------+--> soundPlayer
 *   mute button, M key --> toggle() (and storage) --+
 *
 * It only reads the game, so sound can never change how a run plays.
 */
import type { Screen } from '../app/flow';
import { bossIn } from '../rules/bosses';
import type { GameEvent } from '../rules/events';
import type { GameState } from '../rules/game';
import { intensityOf } from './music';
import { createMusicScheduler } from './musicScheduler';
import { createCueMemory, cuesForStep } from './soundCues';
import type { SoundPlayer } from './soundPlayer';

export interface GameSound {
  /** True if the player wants sound. */
  isOn: () => boolean;
  /** Turns sound off or on. Call from a press or key, so it may start. */
  toggle: () => boolean;
  /** A press or key happened: the chance to start the audio. */
  unlock: () => void;
  /** The tab was hidden. */
  hide: () => void;
  newRun: () => void;
  /** After a rules step. */
  step: (events: readonly GameEvent[], game: GameState) => void;
  /** Every frame, to keep the music going or stop it. */
  frame: (screen: Screen, game: GameState) => void;
}

/**
 * Connects a player to the game. `remember` is told each new choice, so that it
 * can be kept for the next visit.
 */
export function createGameSound(
  player: SoundPlayer,
  startsOn: boolean,
  remember: (isOn: boolean) => void,
): GameSound {
  let isOn = startsOn;
  let memory = createCueMemory();
  let lastScreen: Screen = 'title';
  const scheduler = createMusicScheduler(
    () => player.now() ?? 0,
    (note, atSeconds) => player.playNote(note, atSeconds),
  );
  player.setMuted(!isOn);

  return {
    isOn: () => isOn,
    toggle() {
      isOn = !isOn;
      remember(isOn);
      player.setMuted(!isOn);
      if (isOn) {
        player.unlock();
      }
      return isOn;
    },
    unlock() {
      // Muted, there is no need for audio at all.
      if (isOn) {
        player.unlock();
      }
    },
    hide: () => player.suspend(),
    newRun() {
      memory = createCueMemory();
      scheduler.restart();
    },
    step(events, game) {
      if (!isOn || events.length === 0) {
        return;
      }
      const cues = cuesForStep(memory, events, {
        elapsedSeconds: game.elapsedSeconds,
        weapon: game.weapon.kind,
        shotsPerSecond: game.weapon.stats.shotsPerSecond,
        outcome: game.outcome,
      });
      cues.forEach((cue) => player.playCue(cue));
    },
    frame(screen, game) {
      // Back to play, perhaps after a hidden tab by way of Escape, which is no
      // gesture that could unlock the audio. It was unlocked before, so may wake.
      if (screen === 'playing' && lastScreen !== 'playing' && isOn) {
        player.wake();
      }
      lastScreen = screen;

      const intensity = intensityOf(
        screen,
        game.waveNumber,
        bossIn(game.demons) !== undefined,
        game.celebrationSecondsLeft !== null,
      );
      const isPlayingMusic = isOn && intensity !== 'none' && intensity !== 'paused';
      player.setMusicOn(isPlayingMusic);
      // With no running clock there is nothing to schedule against.
      scheduler.advance(isPlayingMusic && player.now() !== null ? intensity : 'none');
    },
  };
}
