/**
 * The Ossuary King, the final boss. Killing it wins the run; letting it through
 * ends it. Its attacks grow harsher as it weakens:
 *
 *   health  100% ............ 60% ................... 30% ............... 0
 *           three shots aimed   rows with a gap, and     both in turn, faster,
 *           around the hero     two splitters, once      as it creeps forward
 *
 * The 30% is the standard: a run's `DemonTraits.kingFrenzyFromShare` says where
 * the frenzy starts. Set at 60% or above, the frenzy takes over from the rows.
 */
import { DEMON_MAX_X, clamp } from '../world';
import {
  attack,
  bossStateOf,
  isFighting,
  rowWithGap,
  walkAsBoss,
  type AttackPattern,
} from './bossShared';
import {
  STANDARD_DEMON_TRAITS,
  type Demon,
  type DemonMoment,
  type DemonType,
  type NewDemon,
} from './shared';
import { SPLITTER } from './splitter';

export const KING_HEALTH = 700;
/** Below these shares of its health it changes how it fights. */
export const ROWS_FROM_SHARE = 0.6;
/**
 * Where the frenzy starts as standard. Only drawing goes by this, until a run can
 * have another; the rules use the run's own `traits.kingFrenzyFromShare`.
 */
export const FRENZY_FROM_SHARE = STANDARD_DEMON_TRAITS.kingFrenzyFromShare;
/** To each side of the hero's own lane that it aims its other two shots. */
export const AIM_SPREAD = 0.35;
/** How fast it comes on once in a frenzy. */
export const CREEP_SPEED = 0.2;

/** Its health as a share of what it arrived with. */
function shareLeft(demon: Readonly<Demon>): number {
  return demon.health / demon.fullHealth;
}

/** True once it has weakened to where this run's frenzy starts. */
function isInFrenzy(demon: Readonly<Demon>, moment: Readonly<DemonMoment>): boolean {
  return shareLeft(demon) < moment.traits.kingFrenzyFromShare;
}

/** Three shots around where the hero stands; one that would miss the corridor is left out. */
function aimedLanes(heroX: number): number[] {
  return [-AIM_SPREAD, 0, AIM_SPREAD].map((aside) => heroX + aside).filter((x) => Math.abs(x) <= 1);
}

const ATTACKS: AttackPattern = {
  secondsBetween: (demon, moment) => (isInFrenzy(demon, moment) ? 2 : 2.8),
  windUpSeconds: 1,
  chooseLanes: (demon, moment) => {
    // The frenzy is asked about first, so it wins if it starts above the rows.
    const isRow = isInFrenzy(demon, moment)
      ? (demon.boss?.attacks ?? 0) % 2 === 0
      : shareLeft(demon) <= ROWS_FROM_SHARE;

    return isRow ? rowWithGap(moment.heroX, moment.random) : aimedLanes(moment.heroX);
  },
};

/** Walks as every boss does, and creeps on while it fights in a frenzy. */
function advance(this: Readonly<DemonType>, demon: Demon, moment: Readonly<DemonMoment>): void {
  walkAsBoss.call(this, demon, moment);

  if (isFighting(demon) && isInFrenzy(demon, moment)) {
    demon.distance -= CREEP_SPEED * moment.secondsPassed;
  }
}

/** The two splitters it calls to its sides, each a splitter of the same wave. */
function callSplitters(demon: Readonly<Demon>): NewDemon[] {
  return [-0.55, 0.55].map((aside, index) => ({
    kind: 'splitter',
    x: clamp(demon.x + aside, -DEMON_MAX_X, DEMON_MAX_X),
    distance: demon.distance,
    health: (demon.fullHealth * SPLITTER.health) / KING_HEALTH,
    phase: demon.phase + index * 3,
  }));
}

export const OSSUARY_KING: DemonType = {
  radius: 0.45,
  health: KING_HEALTH,
  speed: 3.5,
  // Never used as a number: getting through is fatal whatever the loadout.
  hurt: 100,
  bones: 300,
  boss: { name: 'The Ossuary King', isFinal: true },
  pushResistance: 1,
  windUpSeconds: ATTACKS.windUpSeconds,
  walk: advance,
  act: (demon, moment) => {
    if (!isFighting(demon)) {
      return {};
    }
    const boss = bossStateOf(demon);
    const isCalling = !boss.hasCalled && shareLeft(demon) <= ROWS_FROM_SHARE;
    if (isCalling) {
      boss.hasCalled = true;
    }
    return { shots: attack(demon, moment, ATTACKS), demons: isCalling ? callSplitters(demon) : [] };
  },
};
