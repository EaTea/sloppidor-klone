import { describe, expect, it } from 'vitest';
import { transition, type FlowAction, type Screen } from '../../src/app/flow';
import { toPanelText } from '../../src/app/panelText';

const SCREENS: Screen[] = ['title', 'playing', 'paused', 'over'];
const ACTIONS: FlowAction[] = ['pressButton', 'togglePause', 'pause', 'runEnded'];

describe('transition', () => {
  it('does exactly what the diagram shows, and nothing else', () => {
    const changes = SCREENS.flatMap((screen) =>
      ACTIONS.flatMap((action) => {
        const change = transition(screen, action);
        const run = change?.startsNewRun ? ' (new run)' : '';
        return change ? [`${screen} ${action} -> ${change.screen}${run}`] : [];
      }),
    );

    expect(changes).toEqual([
      'title pressButton -> playing (new run)',
      'playing togglePause -> paused',
      'playing pause -> paused',
      'playing runEnded -> over',
      'paused pressButton -> playing',
      'paused togglePause -> playing',
      'over pressButton -> playing (new run)',
    ]);
  });
});

/** What a panel is told of a run that has hardly begun. */
const START = { kills: 0, waveNumber: 1, loadoutName: null, outcome: null, elapsedSeconds: 0 };

describe('toPanelText', () => {
  it('has no panel while playing', () => {
    expect(toPanelText('playing', START)).toBeNull();
  });

  it.each([
    ['title', 'Start run'],
    ['paused', 'Carry on'],
    ['over', 'Run again'],
  ] as const)('gives the %s panel its button', (screen, button) => {
    expect(toPanelText(screen, START)?.button).toBe(button);
  });

  it.each([
    [0, 0, 'You killed 0 demons and reached wave 1.'],
    [1, 1, 'You killed 1 demon and reached wave 1.'],
    [12, 3, 'You killed 12 demons and reached wave 3.'],
  ])('words %i kills at wave %i', (kills, waveNumber, message) => {
    expect(toPanelText('over', { ...START, kills, waveNumber })?.message).toBe(message);
  });
});

describe('toPanelText and loadouts', () => {
  const run = {
    kills: 2,
    waveNumber: 3,
    loadoutName: 'Butcher',
    outcome: null,
    elapsedSeconds: 0,
  };

  it('names the loadout when paused', () => {
    expect(toPanelText('paused', run)?.message).toBe('Butcher. Wave 3, 2 demons killed.');
  });

  it.each([
    ['title', true],
    ['paused', false],
    ['over', true],
  ] as const)('says whether the %s panel offers loadouts', (screen, offers) => {
    expect(toPanelText(screen, run)?.offersLoadouts).toBe(offers);
  });
});

describe('toPanelText after a run', () => {
  const run = { kills: 812, waveNumber: 24, loadoutName: null, elapsedSeconds: 323.9 };

  it('says a won run was won, with its kills and time', () => {
    const text = toPanelText('over', { ...run, outcome: 'won' });

    expect(text?.title).toBe('The King is dust');
    expect(text?.message).toBe(
      'You broke the Ossuary King and walked out alive in 5:23, with 812 demons killed.',
    );
    expect(text?.button).toBe('Run again');
    expect(text?.offersLoadouts).toBe(true);
  });

  it('keeps the words of a fall for a lost one', () => {
    expect(toPanelText('over', { ...run, outcome: 'fell' })?.title).toBe('You fell');
  });
});

describe('toPanelText and best scores', () => {
  const run = { ...START, kills: 1204, outcome: 'won' as const, elapsedSeconds: 312.4 };
  const record = {
    bests: { mostKills: 1204, fastestWinSeconds: 312 },
    newMostKills: false,
    newFastestWin: false,
  };

  it.each(['title', 'over'] as const)('shows the bests to beat on the %s panel', (screen) => {
    expect(toPanelText(screen, run, record)?.best).toBe('Best: 1,204 kills. Fastest win: 5:12.');
  });

  it('marks a new best in words', () => {
    const news = { ...record, newMostKills: true, newFastestWin: true };

    expect(toPanelText('over', run, news)?.best).toBe(
      'New best: 1,204 kills. New fastest win: 5:12.',
    );
  });

  it('leaves out a time while no run has been won', () => {
    const bests = { mostKills: 1, fastestWinSeconds: null };

    expect(toPanelText('over', run, { ...record, bests })?.best).toBe('Best: 1 kill.');
  });

  it('says nothing with no bests, when runs do not count, or while paused', () => {
    const bests = { mostKills: null, fastestWinSeconds: null };

    expect(toPanelText('title', run, { ...record, bests })?.best).toBe('');
    expect(toPanelText('over', run, null)?.best).toBe('');
    expect(toPanelText('paused', run, record)?.best).toBe('');
  });

  it('writes a large count the same way in the message as in the best line', () => {
    expect(toPanelText('over', { ...run, outcome: 'fell' }, record)?.message).toBe(
      'You killed 1,204 demons and reached wave 1.',
    );
  });
});
