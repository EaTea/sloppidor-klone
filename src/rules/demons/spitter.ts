/**
 * The spitter: stops well back and spits shots straight down its own lane, which
 * the hero has to step out of. Its mouth swells before each one. When it has
 * spat its last it walks on like any other.
 */
import { isTimeToAct, walkToStand, type DemonType, type StandingPlan } from './shared';

export const SPITTER_PLAN: StandingPlan = {
  stopDistance: 16,
  windUpSeconds: 0.7,
  secondsBetween: 2.6,
  times: 5,
};

/** What it spits: see enemyShots.ts. */
export const SPIT = { speed: 11, hurt: 8, radius: 0.06 };

export const SPITTER: DemonType = {
  radius: 0.15,
  health: 25,
  speed: 4.2,
  hurt: 8,
  bones: 3,
  windUpSeconds: SPITTER_PLAN.windUpSeconds,
  walk: walkToStand(SPITTER_PLAN),
  act: (demon, moment) =>
    isTimeToAct(demon, moment, SPITTER_PLAN)
      ? { shots: [{ x: demon.x, distance: demon.distance, ...SPIT }] }
      : {},
};
