/** The words on the panel of each screen. Pure; panel.ts puts them on the page. */
import type { GameState } from '../rules/game';
import type { Screen } from './flow';

/** What one panel says. */
export interface PanelText {
  /** Empty on the title panel, where the page's own heading is the title. */
  title: string;
  message: string;
  button: string;
}

/** A count with its noun, singular or plural to match it. */
function countOf(count: number, noun: string): string {
  return `${count} ${noun}${count === 1 ? '' : 's'}`;
}

/** The panel for a screen, with the run's numbers in it; null while playing. */
export function toPanelText(
  screen: Screen,
  run: Readonly<Pick<GameState, 'kills' | 'waveNumber'>>,
): PanelText | null {
  // As in the display, never "wave 0".
  const wave = Math.max(1, run.waveNumber);

  switch (screen) {
    case 'title':
      return {
        title: '',
        message:
          'Steer with the arrow keys, A and D, the mouse or a finger. You fire on your own. ' +
          'Stop demons reaching you, and shoot a gate before you walk through it to make it ' +
          'stronger.',
        button: 'Start run',
      };
    case 'paused':
      return {
        title: 'Paused',
        message: `Wave ${wave}, ${countOf(run.kills, 'demon')} killed.`,
        button: 'Carry on',
      };
    case 'over':
      return {
        title: 'You fell',
        message: `You killed ${countOf(run.kills, 'demon')} and reached wave ${wave}.`,
        button: 'Run again',
      };
    case 'playing':
      return null;
  }
}
