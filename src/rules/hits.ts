/**
 * One step of a shot: how far it gets and what it hits. The weapon's
 * `ShotBehaviour` says how it moves and which demons it picks out; the rules
 * every shot shares are enforced here.
 *
 * A shot moves a long way in one step (0.7 units at the
 * crossbow's speed, several demons' worth at lower frame rates), so the whole
 * stretch it covered is tested, not just where it ended up.
 *
 *        from - HIT_DEPTH      from                  shot.distance
 *              |·················|=====================>|
 *              anything in here can be hit, demon or gate, nearest first
 *
 * Because the nearest comes first, a demon in front of a gate is hit, while one
 * behind a gate that can still be strengthened is shielded by it.
 */
import { DEMONS, locationOf, type Demon } from './demons';
import type { GameEvent } from './events';
import { strengthenGate, type GatePair } from './gates';
import { canBeHit, type Shot, type ShotBehaviour } from './weapons';

/**
 * How far behind the stretch still counts. It covers a demon or gate that came
 * past the shot's starting point during the same step.
 */
const HIT_DEPTH = 0.5;

/** Extra sideways reach beyond a demon's radius: the width of the shot. */
const HIT_MARGIN = 0.03;

/** Something in a shot's way, and what happens when the shot gets to it. */
interface Obstacle {
  distance: number;
  /** Applies the hit. Returns true if the shot is used up and goes no further. */
  strike: () => boolean;
}

/** True if a distance lies in the stretch the shot has just covered. */
function isInStretch(distance: number, shot: Shot, fromDistance: number): boolean {
  return distance >= fromDistance - HIT_DEPTH && distance <= shot.distance;
}

/** True if a demon the shot can still hit lies in its path. */
function isInPath(demon: Demon, shot: Shot, fromDistance: number): boolean {
  return (
    canBeHit(demon, shot) &&
    Math.abs(demon.x - shot.x) <= DEMONS[demon.kind].radius + HIT_MARGIN &&
    isInStretch(demon.distance, shot, fromDistance)
  );
}

/**
 * Damages a demon with a shot and reports it, unless it is already dead or this
 * shot has hit it before. Every hit on a demon goes through here.
 */
function damageDemon(shot: Shot, demon: Demon, events: GameEvent[]): void {
  if (!canBeHit(demon, shot)) {
    return;
  }

  demon.health -= shot.damage;
  shot.hitDemonIds.push(demon.id);
  events.push({
    type: demon.health > 0 ? 'demonHit' : 'demonKilled',
    ...locationOf(demon),
  });
}

/**
 * Hits a demon in the shot's path, and any others the behaviour picks because of
 * it. The shot is used up unless it has pierce left to carry it on.
 */
function strikeDemon(
  shot: Shot,
  behaviour: ShotBehaviour,
  demon: Demon,
  demons: readonly Demon[],
  events: GameEvent[],
): boolean {
  // It may have been hit since the obstacles were listed, by an earlier jump.
  // Then there is nothing here to stop the shot or to cost it pierce.
  if (!canBeHit(demon, shot)) {
    return false;
  }

  damageDemon(shot, demon, events);
  for (const other of behaviour.alsoStruck?.(shot, demon, demons) ?? []) {
    damageDemon(shot, other, events);
  }

  if (shot.piercesLeft <= 0) {
    return true;
  }
  shot.piercesLeft -= 1;
  return false;
}

/**
 * Deals with everything in the path of one shot that has just moved on from
 * `fromDistance`: demons are damaged, and an unfinished gate is strengthened
 * and absorbs the shot, however much pierce it has. Returns true if the shot is
 * used up, leaving its distance at whatever used it up.
 */
function resolveShotHits(
  shot: Shot,
  behaviour: ShotBehaviour,
  fromDistance: number,
  demons: readonly Demon[],
  gates: readonly GatePair[],
  events: GameEvent[],
): boolean {
  const inPath = behaviour.fliesOverDemons
    ? []
    : demons.filter((demon) => isInPath(demon, shot, fromDistance));
  const demonObstacles: Obstacle[] = inPath.map((demon) => ({
    distance: demon.distance,
    strike: () => strikeDemon(shot, behaviour, demon, demons, events),
  }));
  // A pair spans the corridor, so every shot reaching it meets one side or other.
  const gateObstacles: Obstacle[] = gates
    .filter((pair) => isInStretch(pair.distance, shot, fromDistance))
    .map((pair) => ({
      distance: pair.distance,
      strike: () => strengthenGate(pair, shot.x, events),
    }));

  const nearestFirst = [...demonObstacles, ...gateObstacles].sort(
    (first, second) => first.distance - second.distance,
  );

  // `find` stops at the first obstacle that uses the shot up.
  const stoppedBy = nearestFirst.find((obstacle) => obstacle.strike());
  if (!stoppedBy) {
    return false;
  }
  shot.distance = stoppedBy.distance;
  return true;
}

/**
 * Moves one shot on by a step and lets it hit what it passed. Returns true if it
 * is still in flight. Hits come before expiry, so a demon that has only just
 * appeared at the far end can still be hit. Called by game.ts for every shot
 * every step.
 */
export function advanceShot(
  shot: Shot,
  behaviour: ShotBehaviour,
  demons: readonly Demon[],
  gates: readonly GatePair[],
  secondsPassed: number,
  events: GameEvent[],
): boolean {
  const fromDistance = shot.distance;
  behaviour.move(shot, secondsPassed);

  const isSpent = resolveShotHits(shot, behaviour, fromDistance, demons, gates, events);
  if (!isSpent && !behaviour.hasExpired(shot)) {
    return true;
  }

  for (const demon of behaviour.struckOnEnd?.(shot, demons) ?? []) {
    damageDemon(shot, demon, events);
  }
  return false;
}
