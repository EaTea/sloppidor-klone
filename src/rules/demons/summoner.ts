/**
 * The summoner: stops well back and calls grunts to its side, so it is worth
 * killing before the grunts around it. When it has made its last call it walks
 * on like any other.
 */
import { DEMON_MAX_X, clamp } from '../world';
import { GRUNT } from './grunt';
import {
  isTimeToAct,
  phaseFromMidLane,
  walkToStand,
  type Demon,
  type DemonMoment,
  type DemonType,
  type NewDemon,
  type StandingPlan,
} from './shared';

export const SUMMONER_PLAN: StandingPlan = {
  stopDistance: 17,
  windUpSeconds: 0.8,
  secondsBetween: 4,
  times: 4,
};

/** Half the space between neighbouring grunts: two appear this far to each side. */
export const SUMMON_ASIDE = 0.3;
const SUMMONER_HEALTH = 55;

/**
 * Where a summoner's grunts appear: `count` of them in a row centred on it, each
 * kept inside the corridor. A count of 0 gives no places. Used by `callGrunts`,
 * and by drawing (../../drawing/demons.ts), which marks the places during the
 * wind-up; both pass the run's `DemonTraits.gruntsPerCall`.
 */
export function summonPlaces(
  demon: Readonly<Demon>,
  count: number,
): { x: number; distance: number }[] {
  return Array.from({ length: count }, (_, index) => {
    const aside = (index - (count - 1) / 2) * (2 * SUMMON_ASIDE);

    return { x: clamp(demon.x + aside, -DEMON_MAX_X, DEMON_MAX_X), distance: demon.distance };
  });
}

/**
 * The grunts of one call. Health grows by wave, so theirs is found from the
 * summoner's own: a grunt's share of what a summoner of that wave has. In a run
 * whose grunts weave they set off from the places that were marked for them.
 */
function callGrunts(demon: Readonly<Demon>, moment: Readonly<DemonMoment>): NewDemon[] {
  const { gruntsPerCall, gruntWeaveWidth } = moment.traits;

  return summonPlaces(demon, gruntsPerCall).map((place, index) => ({
    kind: 'grunt',
    ...place,
    health: (demon.fullHealth * GRUNT.health) / SUMMONER_HEALTH,
    phase:
      gruntWeaveWidth > 0 ? phaseFromMidLane(moment, index) : demon.phase + 1 + index * 2,
  }));
}

export const SUMMONER: DemonType = {
  radius: 0.18,
  health: SUMMONER_HEALTH,
  speed: 4,
  hurt: 12,
  bones: 5,
  windUpSeconds: SUMMONER_PLAN.windUpSeconds,
  walk: walkToStand(SUMMONER_PLAN),
  act: (demon, moment) =>
    isTimeToAct(demon, moment, SUMMONER_PLAN)
      ? { demons: callGrunts(demon, moment) }
      : {},
};
