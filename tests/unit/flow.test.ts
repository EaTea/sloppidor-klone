import { describe, expect, it } from 'vitest';
import {
  isUnlocks,
  screenBehind,
  transition,
  type FlowAction,
  type Screen,
} from '../../src/app/flow';
import { toPanelText } from '../../src/app/panelText';

const SCREENS: Screen[] = ['title', 'playing', 'paused', 'over', 'titleUnlocks', 'overUnlocks'];
const ACTIONS: FlowAction[] = [
  'pressButton',
  'togglePause',
  'pause',
  'runEnded',
  'openUnlocks',
  'closeUnlocks',
];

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
      'title openUnlocks -> titleUnlocks',
      'playing togglePause -> paused',
      'playing pause -> paused',
      'playing runEnded -> over',
      'paused pressButton -> playing',
      'paused togglePause -> playing',
      'over pressButton -> playing (new run)',
      'over openUnlocks -> overUnlocks',
      'titleUnlocks closeUnlocks -> title',
      'overUnlocks closeUnlocks -> over',
    ]);
  });
});

describe('the unlock screens', () => {
  it('are told apart from the rest, and know what they were opened from', () => {
    expect(SCREENS.filter(isUnlocks)).toEqual(['titleUnlocks', 'overUnlocks']);
    expect(SCREENS.map(screenBehind)).toEqual([
      'title',
      'playing',
      'paused',
      'over',
      'title',
      'over',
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

describe('toPanelText and bones', () => {
  const lost = { ...START, outcome: 'fell' as const };

  /** What the page knows after a run that gathered and saved these. */
  function record(bones: number, gathered = 0, hasBeatenKing = false) {
    return {
      progress: { bones, hasBeatenKing, unlocked: [] },
      gathered,
      extraForVows: 0,
      opensUnlocks: false,
    };
  }

  /** The line about bones on a screen. */
  function lineOn(screen: Screen, savings: ReturnType<typeof record> | null) {
    return toPanelText(screen, lost, null, savings)?.bones;
  }

  it('shows the total on the title, if there is any', () => {
    expect(lineOn('title', record(1204))).toBe('1,204 bones saved.');
    expect(lineOn('title', record(1))).toBe('1 bone saved.');
    expect(lineOn('title', record(0))).toBe('');
  });

  it('shows what a run gathered and the total, won or lost', () => {
    expect(lineOn('over', record(1204, 512, true))).toBe('512 bones gathered, 1,204 saved.');
    expect(lineOn('over', record(1, 1, true))).toBe('1 bone gathered, 1 saved.');
    expect(toPanelText('over', { ...lost, outcome: 'won' }, null, record(1204, 512, true))?.bones).toBe(
      '512 bones gathered, 1,204 saved.',
    );
  });

  it('names what the vows added, and nothing when they added none', () => {
    const sworn = { ...record(5000, 1900, true), extraForVows: 475 };

    expect(lineOn('over', sworn)).toBe('1,900 bones gathered, 475 more for vows, 5,000 saved.');
    expect(lineOn('over', { ...record(3000, 1900), extraForVows: 475 })).toBe(
      '1,900 bones gathered, 475 more for vows, 3,000 saved (the most for now). ' +
        'Beat the King to spend them.',
    );
  });

  it('says before a first win what spending them takes, and that the cap is reached', () => {
    expect(lineOn('over', record(900, 512))).toBe(
      '512 bones gathered, 900 saved. Beat the King to spend them.',
    );
    expect(lineOn('over', record(3000, 512))).toBe(
      '512 bones gathered, 3,000 saved (the most for now). Beat the King to spend them.',
    );
    expect(lineOn('over', record(3000, 512, true))).toBe('512 bones gathered, 3,000 saved.');
  });

  it('says on the first win that the unlocks are open', () => {
    const won = { ...lost, outcome: 'won' as const };
    const first = { ...record(1900, 1900, true), opensUnlocks: true };

    expect(toPanelText('over', won, null, first)?.bones).toBe(
      '1,900 bones gathered, 1,900 saved. You can now spend them on unlocks.',
    );

    // Back on the same panel after spending them, it would be stale.
    const spent = { bones: 300, hasBeatenKing: true, unlocked: ['lancer', 'stormcaller'] as const };
    expect(toPanelText('over', won, null, { ...first, progress: spent })?.bones).toBe(
      '1,900 bones gathered, 300 saved.',
    );
  });

  it('says nothing of a first win once a weapon has been bought with it', () => {
    const won = { ...lost, outcome: 'won' as const };
    const first = { ...record(2600, 2600, true), opensUnlocks: true };
    const spent = { bones: 100, hasBeatenKing: true, unlocked: ['funeralBell'] as const };

    expect(toPanelText('over', won, null, { ...first, progress: spent })?.bones).toBe(
      '2,600 bones gathered, 100 saved.',
    );
  });

  it.each(['title', 'over'] as const)('offers unlocks on the %s panel after a win', (screen) => {
    expect(toPanelText(screen, lost, null, record(0, 0, true))?.offersUnlocks).toBe(true);
    expect(toPanelText(screen, lost, null, record(900))?.offersUnlocks).toBe(false);
    expect(toPanelText(screen, lost, null, null)?.offersUnlocks).toBe(false);
  });

  it.each(['titleUnlocks', 'overUnlocks'] as const)('words the %s panel', (screen) => {
    expect(toPanelText(screen, lost, null, record(1204, 0, true))).toEqual({
      title: 'Unlocks',
      message: '1,204 bones to spend.',
      best: '',
      bones: '',
      button: '',
      offersUnlocks: false,
      offersLoadouts: false,
    });
  });

  it('says nothing while paused, or when runs give no bones', () => {
    expect(lineOn('paused', record(1204))).toBe('');
    expect(lineOn('title', null)).toBe('');
    expect(lineOn('over', null)).toBe('');
  });
});

describe('toPanelText and relics', () => {
  const run = { kills: 2, waveNumber: 3, loadoutName: 'Butcher', elapsedSeconds: 60, outcome: null };
  const relics = {
    ofRun: { relics: ['faintCall'], vows: [], offeredWeapons: [] },
    ofNextRun: { relics: ['crackedShields', 'secondBreath'], vows: [], offeredWeapons: [] },
  } as const;
  const savings = (bones: number) => ({
    progress: { bones, hasBeatenKing: true, unlocked: [] },
    gathered: 40,
    extraForVows: 0,
    opensUnlocks: false,
  });

  it('says what the next run carries, before a run and after one', () => {
    expect(toPanelText('title', run, null, savings(1100), relics)?.bones).toBe(
      '1,100 bones. Carrying Cracked shields and Second breath.',
    );
    expect(toPanelText('title', run, null, savings(0), relics)?.bones).toBe(
      'Carrying Cracked shields and Second breath.',
    );
    expect(toPanelText('over', run, null, savings(1100), relics)?.bones).toBe(
      '40 bones gathered, 1,100 saved. Carrying Cracked shields and Second breath.',
    );
  });

  it('says on the paused panel what this run set out with', () => {
    expect(toPanelText('paused', run, null, savings(0), relics)?.message).toBe(
      'Butcher. Wave 3, 2 demons killed. Carrying Faint call.',
    );
  });
});

describe('toPanelText and vows', () => {
  const run = { kills: 2, waveNumber: 3, loadoutName: null, elapsedSeconds: 60, outcome: null };
  const savings = {
    progress: { bones: 100, hasBeatenKing: true, unlocked: [] },
    gathered: 40,
    extraForVows: 0,
    opensUnlocks: false,
  };
  const one = { relics: [], vows: ['restlessDead'], offeredWeapons: [] } as const;
  const both = { relics: ['faintCall'], vows: ['restlessDead', 'crownedInRage'], offeredWeapons: [] } as const;

  it('names one vow, or says that both are on, after the relics', () => {
    const chosen = { ofRun: one, ofNextRun: both };

    expect(toPanelText('paused', run, null, savings, chosen)?.message).toBe(
      'Wave 3, 2 demons killed. Vow: Restless dead.',
    );
    expect(toPanelText('title', run, null, savings, chosen)?.bones).toBe(
      '100 bones. Carrying Faint call. Under both vows.',
    );
    expect(toPanelText('over', run, null, savings, chosen)?.bones).toBe(
      '40 bones gathered, 100 saved. Carrying Faint call. Under both vows.',
    );
  });
});
