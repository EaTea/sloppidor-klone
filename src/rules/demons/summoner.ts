/**
 * The summoner: stops well back and calls grunts to its side, so it is worth
 * killing before the grunts around it. When it has made its last call it walks
 * on like any other.
 */
import { DEMON_MAX_X, clamp } from '../world';
import { GRUNT } from './grunt';
import {
  isTimeToAct,
  walkToStand,
  type Demon,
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

/** How far to each side of it the grunts appear. */
export const SUMMON_ASIDE = 0.3;
const SUMMONER_HEALTH = 55;

/** Where a summoner's grunts appear. Drawing marks these during the wind-up. */
export function summonPlaces(demon: Readonly<Demon>): { x: number; distance: number }[] {
  return [-SUMMON_ASIDE, SUMMON_ASIDE].map((aside) => ({
    x: clamp(demon.x + aside, -DEMON_MAX_X, DEMON_MAX_X),
    distance: demon.distance,
  }));
}

/**
 * The two grunts of one call. Health grows by wave, so theirs is found from the
 * summoner's own: a grunt's share of what a summoner of that wave has.
 */
function callGrunts(demon: Readonly<Demon>): NewDemon[] {
  return summonPlaces(demon).map((place, index) => ({
    kind: 'grunt',
    ...place,
    health: (demon.fullHealth * GRUNT.health) / SUMMONER_HEALTH,
    phase: demon.phase + 1 + index * 2,
  }));
}

export const SUMMONER: DemonType = {
  radius: 0.18,
  health: SUMMONER_HEALTH,
  speed: 4,
  hurt: 12,
  windUpSeconds: SUMMONER_PLAN.windUpSeconds,
  walk: walkToStand(SUMMONER_PLAN),
  act: (demon, moment) =>
    isTimeToAct(demon, moment, SUMMONER_PLAN) ? { demons: callGrunts(demon) } : {},
};
