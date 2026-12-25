/**
 * Demons are data (their numbers) plus small functions: how they walk and,
 * if they need to, how they take a hit, what they do on the way and what they
 * leave behind. `DEMONS` is the list; game.ts and hits.ts only ever go through
 * the hooks, so a new demon is written in its own file in `demons/` and added
 * here (and to `DemonKind`). waves.ts decides when it appears and
 * drawing/demons.ts how it looks. The bosses are demons too, marked with
 * `boss`; rules/bosses.ts decides when they come.
 *
 *   each step:  walk --> act (new shots or demons, next step's business)
 *                 |
 *               hit? --> takeHit --> push back, unless resisted
 *                 |
 *               removed: killed --> spawnsOnDeath
 *                        or reached the hero --> hurt
 */
import { BONECALLER } from './demons/bonecaller';
import { BRUTE } from './demons/brute';
import { BULWARK } from './demons/bulwark';
import { GRUNT } from './demons/grunt';
import { OSSUARY_KING } from './demons/ossuaryKing';
import { RUNNER } from './demons/runner';
import { SHIELD_BEARER } from './demons/shieldBearer';
import type {
  Demon,
  DemonAction,
  DemonKind,
  DemonMoment,
  DemonTraits,
  DemonType,
  NewDemon,
} from './demons/shared';
import { SPITTER } from './demons/spitter';
import { SPLITLING } from './demons/splitling';
import { SPLITTER } from './demons/splitter';
import { SUMMONER } from './demons/summoner';
import type { DemonLocation, GameEvent } from './events';

export type {
  BossKind,
  Demon,
  DemonAction,
  DemonKind,
  DemonMoment,
  DemonTraits,
  DemonType,
  NewDemon,
} from './demons/shared';

/** Every demon in the game, by name. */
export const DEMONS: Record<DemonKind, DemonType> = {
  grunt: GRUNT,
  runner: RUNNER,
  brute: BRUTE,
  shieldBearer: SHIELD_BEARER,
  splitter: SPLITTER,
  splitling: SPLITLING,
  spitter: SPITTER,
  summoner: SUMMONER,
  bonecaller: BONECALLER,
  bulwark: BULWARK,
  ossuaryKing: OSSUARY_KING,
};

/** The part of a demon that events carry, copied so later movement cannot change it. */
export function locationOf(demon: Readonly<Demon>): DemonLocation {
  return { demonId: demon.id, kind: demon.kind, x: demon.x, distance: demon.distance };
}

/**
 * Walks every demon one step, and lets each living one act once it has. Returns
 * what they added, which game.ts puts in the corridor later in the step, so
 * that it first moves in the next one.
 */
export function moveDemons(
  demons: readonly Demon[],
  moment: Readonly<DemonMoment>,
): Required<DemonAction> {
  const added: Required<DemonAction> = { demons: [], shots: [] };

  for (const demon of demons) {
    const type = DEMONS[demon.kind];

    type.walk(demon, moment);
    // One that is at the hero's line is about to be removed, and too late to act.
    if (demon.health > 0 && demon.distance > 0 && type.act) {
      const action = type.act(demon, moment);
      added.demons.push(...(action.demons ?? []));
      added.shots.push(...(action.shots ?? []));
    }
  }

  return added;
}

/**
 * Takes out the demons that are finished with: the dead, whose leftovers are put
 * in `born`, and those that have reached the hero's line, which are reported.
 * Returns the ones still walking. Called by game.ts after shots have had their
 * chance to kill, with the run's `traits` for what the dead leave behind.
 */
export function removeFinishedDemons(
  demons: readonly Demon[],
  events: GameEvent[],
  born: NewDemon[],
  traits: Readonly<DemonTraits>,
): Demon[] {
  return demons.filter((demon) => {
    const type = DEMONS[demon.kind];

    if (demon.health <= 0) {
      // Killed as it arrived, it leaves nothing, or that would do its harm for it.
      if (demon.distance > 0) {
        born.push(...(type.spawnsOnDeath?.(demon, traits) ?? []));
      }
      return false;
    }
    if (demon.distance > 0) {
      return true;
    }

    events.push({ type: 'demonReachedHero', hurt: type.hurt, ...locationOf(demon) });
    return false;
  });
}
