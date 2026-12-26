/** The words on the panel of each screen. Pure; panel.ts puts them on the page. */
import type { GameState } from '../rules/game';
import type { BestScoresUpdate } from './bestScores';
import { MOST_BONES_BEFORE_FIRST_WIN, type ProgressUpdate } from './progress';
import type { Screen } from './flow';

/** What one panel says. */
export interface PanelText {
  /** Empty on the title panel, where the page's own heading is the title. */
  title: string;
  message: string;
  /** The line about best scores; empty when there is nothing to say. */
  best: string;
  /** The line about bones; empty when there is nothing to say. */
  bones: string;
  button: string;
  /** True on the panels that come before a run, where a loadout can be picked. */
  offersLoadouts: boolean;
}

/** A count with its noun, singular or plural to match it, such as 1,204 kills. */
function countOf(count: number, noun: string): string {
  return `${count.toLocaleString('en-US')} ${noun}${count === 1 ? '' : 's'}`;
}

/** A length of time as minutes and seconds, such as 5:07. */
function timeOf(seconds: number): string {
  const whole = Math.floor(seconds);

  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
}

/**
 * The line about best scores: each one there is, marked as new if the run just
 * ended set it. Empty if there are none, or if `record` is null because this
 * page's runs do not count.
 */
function bestLineOf(record: Readonly<BestScoresUpdate> | null): string {
  if (!record) {
    return '';
  }

  const { mostKills, fastestWinSeconds } = record.bests;
  const parts: string[] = [];
  if (mostKills !== null) {
    parts.push(`${record.newMostKills ? 'New best' : 'Best'}: ${countOf(mostKills, 'kill')}.`);
  }
  if (fastestWinSeconds !== null) {
    const label = record.newFastestWin ? 'New fastest win' : 'Fastest win';
    parts.push(`${label}: ${timeOf(fastestWinSeconds)}.`);
  }

  return parts.join(' ');
}

/**
 * The line about bones saved, before any run: empty if there are none, or if
 * `record` is null because this page's runs give none.
 */
function savedBonesLineOf(record: Readonly<ProgressUpdate> | null): string {
  if (!record || record.progress.bones === 0) {
    return '';
  }

  return `${countOf(record.progress.bones, 'bone')} saved.`;
}

/**
 * The line about bones after a run: what it gathered and what is now saved, and
 * why no more is, when the cap before a first win has been reached.
 */
function runBonesLineOf(record: Readonly<ProgressUpdate> | null): string {
  if (!record) {
    return '';
  }

  const { bones, hasBeatenKing } = record.progress;
  const gathered = `${countOf(record.gathered, 'bone')} gathered`;
  const saved = `${bones.toLocaleString('en-US')} saved`;
  if (!hasBeatenKing && bones >= MOST_BONES_BEFORE_FIRST_WIN) {
    return `${gathered}. ${saved}, the most you can keep until the King falls.`;
  }

  return `${gathered}, ${saved}.`;
}

/**
 * The panel for a screen, with the run's numbers in it; null while playing.
 * `record` is the best scores and `progress` the bones kept, each with what the
 * last run changed. Called by src/main.ts.
 */
export function toPanelText(
  screen: Screen,
  run: Readonly<
    Pick<GameState, 'kills' | 'waveNumber' | 'loadoutName' | 'outcome' | 'elapsedSeconds'>
  >,
  record: Readonly<BestScoresUpdate> | null = null,
  progress: Readonly<ProgressUpdate> | null = null,
): PanelText | null {
  // As in the display, never "wave 0".
  const wave = Math.max(1, run.waveNumber);

  switch (screen) {
    case 'title':
      return {
        title: '',
        message:
          'Steer with the arrows, A and D, mouse or finger; you fire on your own. ' +
          'Stop the demons, and shoot a gate before you reach it to make it stronger.',
        best: bestLineOf(record),
        bones: savedBonesLineOf(progress),
        button: 'Start run',
        offersLoadouts: true,
      };
    case 'paused': {
      const loadout = run.loadoutName === null ? '' : `${run.loadoutName}. `;

      return {
        title: 'Paused',
        message: `${loadout}Wave ${wave}, ${countOf(run.kills, 'demon')} killed.`,
        best: '',
        bones: '',
        button: 'Carry on',
        offersLoadouts: false,
      };
    }
    case 'over':
      if (run.outcome === 'won') {
        return {
          title: 'The King is dust',
          message:
            `You broke the Ossuary King and walked out alive in ${timeOf(run.elapsedSeconds)}, ` +
            `with ${countOf(run.kills, 'demon')} killed.`,
          best: bestLineOf(record),
          bones: runBonesLineOf(progress),
          button: 'Run again',
          offersLoadouts: true,
        };
      }
      return {
        title: 'You fell',
        message: `You killed ${countOf(run.kills, 'demon')} and reached wave ${wave}.`,
        best: bestLineOf(record),
        bones: runBonesLineOf(progress),
        button: 'Run again',
        offersLoadouts: true,
      };
    case 'playing':
      return null;
  }
}
