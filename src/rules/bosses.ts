/**
 * When the bosses come. A run has two: one of the two mid bosses, picked by the
 * seed, and the final one, whose death wins the run.
 *
 *   game time   0 .......... 150 s ........................ 300 s
 *                             a mid boss                    the final boss
 *
 * While a boss lives no new wave starts, and a boss that falls due while another
 * lives waits for it to go. What each boss does is in its own file in demons/;
 * game.ts asks here which to send and when.
 */
import { DEMONS, type BossKind, type Demon, type NewDemon } from './demons';
import type { RandomSource } from './random';
import { healthScaleOfWave } from './waves';
import { FAR_DISTANCE, TIME_TOLERANCE_SECONDS } from './world';

export const MID_BOSS_SECONDS = 150;
export const FINAL_BOSS_SECONDS = 300;
/** When a boss asked for by name, to try it out, falls due. */
export const TRIED_BOSS_SECONDS = 3;

const MID_BOSSES: readonly BossKind[] = ['bonecaller', 'bulwark'];
const FINAL_BOSS: BossKind = 'ossuaryKing';

/** A boss still to come. */
export interface DueBoss {
  kind: BossKind;
  atSeconds: number;
}

/**
 * The bosses of a new run, in the order they come. `tried` sends that boss at
 * once; a mid boss tried takes the place of the usual one, and the final boss
 * tried is the only one.
 */
export function createBossSchedule(random: RandomSource, tried?: BossKind): DueBoss[] {
  const picked = MID_BOSSES[Math.floor(random() * MID_BOSSES.length)]!;
  const final = { kind: FINAL_BOSS, atSeconds: FINAL_BOSS_SECONDS };

  if (tried === FINAL_BOSS) {
    return [{ kind: FINAL_BOSS, atSeconds: TRIED_BOSS_SECONDS }];
  }
  const mid = tried
    ? { kind: tried, atSeconds: TRIED_BOSS_SECONDS }
    : { kind: picked, atSeconds: MID_BOSS_SECONDS };
  return [mid, final];
}

/** The boss in the corridor, if one is. There is never more than one. */
export function bossIn(demons: readonly Demon[]): Demon | undefined {
  return demons.find((demon) => DEMONS[demon.kind].boss !== undefined);
}

/**
 * The boss to put in the corridor now, taken off the schedule, or null. Its
 * health is that of the wave the run has reached.
 */
export function takeDueBoss(
  schedule: DueBoss[],
  demons: readonly Demon[],
  elapsedSeconds: number,
  waveNumber: number,
): NewDemon | null {
  const next = schedule[0];
  if (!next || elapsedSeconds + TIME_TOLERANCE_SECONDS < next.atSeconds || bossIn(demons)) {
    return null;
  }

  schedule.shift();
  return {
    kind: next.kind,
    x: 0,
    distance: FAR_DISTANCE,
    health: DEMONS[next.kind].health * healthScaleOfWave(waveNumber),
    phase: 0,
  };
}
