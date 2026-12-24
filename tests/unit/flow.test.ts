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

describe('toPanelText', () => {
  it('has no panel while playing', () => {
    expect(toPanelText('playing', { kills: 0, waveNumber: 0, loadoutName: null })).toBeNull();
  });

  it.each([
    ['title', 'Start run'],
    ['paused', 'Carry on'],
    ['over', 'Run again'],
  ] as const)('gives the %s panel its button', (screen, button) => {
    expect(toPanelText(screen, { kills: 0, waveNumber: 1, loadoutName: null })?.button).toBe(button);
  });

  it.each([
    [0, 0, 'You killed 0 demons and reached wave 1.'],
    [1, 1, 'You killed 1 demon and reached wave 1.'],
    [12, 3, 'You killed 12 demons and reached wave 3.'],
  ])('words %i kills at wave %i', (kills, waveNumber, message) => {
    expect(toPanelText('over', { kills, waveNumber, loadoutName: null })?.message).toBe(message);
  });
});

describe('toPanelText and loadouts', () => {
  const run = { kills: 2, waveNumber: 3, loadoutName: 'Butcher' };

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
