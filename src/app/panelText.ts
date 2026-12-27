/** The words on the panel of each screen. Pure; panel.ts puts them on the page. */
import type { GameState } from '../rules/game';
import { RELICS, type RelicKind } from '../rules/relics';
import { VOWS, type VowKind } from '../rules/vows';
import type { BestScoresUpdate } from './bestScores';
import { MOST_BONES_BEFORE_FIRST_WIN, type ProgressUpdate } from './progress';
import type { Screen } from './flow';
import { NO_CHOICES, type RunChoices } from './runChoices';

/** What one panel says. */
export interface PanelText {
  /** Empty on the title panel, where the page's own heading is the title. */
  title: string;
  message: string;
  /** The line about best scores; empty when there is nothing to say. */
  best: string;
  /** The line about bones; empty when there is nothing to say. */
  bones: string;
  /** The main button's words; empty if the panel has none. */
  button: string;
  /** True on the panels with a way to the unlock screen. */
  offersUnlocks: boolean;
  /** True on the panels that come before a run, where a loadout can be picked. */
  offersLoadouts: boolean;
}

/** What a panel may say runs take; both empty where they take nothing. */
export interface ChoicesForRuns {
  /** What the present run set out with; for the paused panel. */
  ofRun: RunChoices;
  /** What the next one will set out with; for the panels that come before it. */
  ofNextRun: RunChoices;
}

/** For a page whose runs take nothing. */
const NOTHING_CHOSEN: ChoicesForRuns = { ofRun: NO_CHOICES, ofNextRun: NO_CHOICES };

/** Such as "Carrying Hollow bones and Faint call."; empty with none. */
function carryingOf(relics: readonly RelicKind[]): string {
  if (relics.length === 0) {
    return '';
  }

  return `Carrying ${relics.map((relic) => RELICS[relic].name).join(' and ')}.`;
}

/** Such as "Vow: Restless dead.", or that both are on; empty with none. */
function vowsOf(vows: readonly VowKind[]): string {
  const [first, second] = vows;
  if (!first) {
    return '';
  }

  // There are only two vows, so more than one is both of them.
  return second ? 'Under both vows.' : `Vow: ${VOWS[first].name}.`;
}

/** What a run takes, the relics first; empty if it takes nothing. */
function choicesOf({ relics, vows }: RunChoices): string {
  return sentences(carryingOf(relics), vowsOf(vows));
}

/** The sentences there are, with a space between them. */
function sentences(...parts: string[]): string {
  return parts.filter((part) => part !== '').join(' ');
}

/** A count with its noun, singular or plural to match it, such as 1,204 kills. */
export function countOf(count: number, noun: string): string {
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
 * The line about bones saved, before any run, and what that run will take:
 * empty if there is neither, or if `record` is null because this page's runs
 * give no bones.
 */
function savedBonesLineOf(record: Readonly<ProgressUpdate> | null, taking: string): string {
  if (!record) {
    return '';
  }

  const { bones } = record.progress;
  if (taking) {
    // Shorter than "saved", so that both fit.
    return sentences(bones === 0 ? '' : `${countOf(bones, 'bone')}.`, taking);
  }

  return bones === 0 ? '' : `${countOf(bones, 'bone')} saved.`;
}

/**
 * The line about bones after a run: what it gathered, what its vows added and
 * what is now saved.
 * Until the first win it says that beating the King opens the unlocks, and when
 * the cap has been reached, that no more is saved; the first win says they are
 * open, until something has been bought.
 */
function runBonesLineOf(record: Readonly<ProgressUpdate> | null): string {
  if (!record) {
    return '';
  }

  const { bones, hasBeatenKing, unlocked } = record.progress;
  const forVows =
    record.extraForVows > 0
      ? `, ${record.extraForVows.toLocaleString('en-US')} more for vows`
      : '';
  const gathered = `${countOf(record.gathered, 'bone')} gathered${forVows}`;
  const saved = `${bones.toLocaleString('en-US')} saved`;
  if (!hasBeatenKing) {
    const isCapped = bones >= MOST_BONES_BEFORE_FIRST_WIN;
    const total = isCapped ? `${saved} (the most for now)` : saved;

    return `${gathered}, ${total}. Beat the King to spend them.`;
  }

  const isNews = record.opensUnlocks && unlocked.length === 0;
  const news = isNews ? ' You can now spend them on unlocks.' : '';

  return `${gathered}, ${saved}.${news}`;
}

/**
 * The panel for a screen, with the run's numbers in it; null while playing.
 * `record` is the best scores and `progress` the bones kept, each with what the
 * last run changed, and `chosen` the relics and vows to mention. Called by
 * src/main.ts.
 */
export function toPanelText(
  screen: Screen,
  run: Readonly<
    Pick<GameState, 'kills' | 'waveNumber' | 'loadoutName' | 'outcome' | 'elapsedSeconds'>
  >,
  record: Readonly<BestScoresUpdate> | null = null,
  progress: Readonly<ProgressUpdate> | null = null,
  chosen: Readonly<ChoicesForRuns> = NOTHING_CHOSEN,
): PanelText | null {
  // Only where this page's runs give bones, and once the King has fallen.
  const offersUnlocks = progress?.progress.hasBeatenKing === true;
  // As in the display, never "wave 0".
  const wave = Math.max(1, run.waveNumber);
  const taking = choicesOf(chosen.ofNextRun);

  switch (screen) {
    case 'title':
      return {
        title: '',
        message:
          'Steer with the arrows, A and D, mouse or finger; you fire on your own. ' +
          'Stop the demons, and shoot a gate before you reach it to make it stronger.',
        best: bestLineOf(record),
        bones: savedBonesLineOf(progress, taking),
        button: 'Start run',
        offersUnlocks,
        offersLoadouts: true,
      };
    case 'paused': {
      const loadout = run.loadoutName === null ? '' : `${run.loadoutName}. `;

      return {
        title: 'Paused',
        message: sentences(
          `${loadout}Wave ${wave}, ${countOf(run.kills, 'demon')} killed.`,
          choicesOf(chosen.ofRun),
        ),
        best: '',
        bones: '',
        button: 'Carry on',
        offersUnlocks: false,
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
          bones: sentences(runBonesLineOf(progress), taking),
          button: 'Run again',
          offersUnlocks,
          offersLoadouts: true,
        };
      }
      return {
        title: 'You fell',
        message: `You killed ${countOf(run.kills, 'demon')} and reached wave ${wave}.`,
        best: bestLineOf(record),
        bones: sentences(runBonesLineOf(progress), taking),
        button: 'Run again',
        offersUnlocks,
        offersLoadouts: true,
      };
    case 'titleUnlocks':
    case 'overUnlocks':
      // The list and its Back button are unlockPanel.ts's.
      return {
        title: 'Unlocks',
        message: progress ? `${countOf(progress.progress.bones, 'bone')} to spend.` : '',
        best: '',
        bones: '',
        button: '',
        offersUnlocks: false,
        offersLoadouts: false,
      };
    case 'playing':
      return null;
  }
}
