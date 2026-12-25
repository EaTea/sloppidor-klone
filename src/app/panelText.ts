/** The words on the panel of each screen. Pure; panel.ts puts them on the page. */
import type { GameState } from '../rules/game';
import type { Screen } from './flow';

/** What one panel says. */
export interface PanelText {
  /** Empty on the title panel, where the page's own heading is the title. */
  title: string;
  message: string;
  button: string;
  /** True on the panels that come before a run, where a loadout can be picked. */
  offersLoadouts: boolean;
}

/** A count with its noun, singular or plural to match it. */
function countOf(count: number, noun: string): string {
  return `${count} ${noun}${count === 1 ? '' : 's'}`;
}

/** A length of time as minutes and seconds, such as 5:07. */
function timeOf(seconds: number): string {
  const whole = Math.floor(seconds);

  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
}

/** The panel for a screen, with the run's numbers in it; null while playing. */
export function toPanelText(
  screen: Screen,
  run: Readonly<
    Pick<GameState, 'kills' | 'waveNumber' | 'loadoutName' | 'outcome' | 'elapsedSeconds'>
  >,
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
        button: 'Start run',
        offersLoadouts: true,
      };
    case 'paused': {
      const loadout = run.loadoutName === null ? '' : `${run.loadoutName}. `;

      return {
        title: 'Paused',
        message: `${loadout}Wave ${wave}, ${countOf(run.kills, 'demon')} killed.`,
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
          button: 'Run again',
          offersLoadouts: true,
        };
      }
      return {
        title: 'You fell',
        message: `You killed ${countOf(run.kills, 'demon')} and reached wave ${wave}.`,
        button: 'Run again',
        offersLoadouts: true,
      };
    case 'playing':
      return null;
  }
}
