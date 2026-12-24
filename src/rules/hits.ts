/**
 * What a shot hits. A shot moves a long way in one step (0.7 units at the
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
import type { Shot } from './weapons';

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

/** True if a living demon not yet hit by this shot lies in its path. */
function isInPath(demon: Demon, shot: Shot, fromDistance: number): boolean {
  return (
    demon.health > 0 &&
    !shot.hitDemonIds.includes(demon.id) &&
    Math.abs(demon.x - shot.x) <= DEMONS[demon.kind].radius + HIT_MARGIN &&
    isInStretch(demon.distance, shot, fromDistance)
  );
}

/**
 * Damages a demon with a shot and reports it. The shot is used up unless it has
 * pierce left to carry it on.
 */
function strikeDemon(shot: Shot, demon: Demon, events: GameEvent[]): boolean {
  demon.health -= shot.damage;
  shot.hitDemonIds.push(demon.id);
  events.push({
    type: demon.health > 0 ? 'demonHit' : 'demonKilled',
    ...locationOf(demon),
  });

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
 * used up. Called by game.ts for every shot every step.
 */
export function resolveShotHits(
  shot: Shot,
  fromDistance: number,
  demons: readonly Demon[],
  gates: readonly GatePair[],
  events: GameEvent[],
): boolean {
  const demonObstacles: Obstacle[] = demons
    .filter((demon) => isInPath(demon, shot, fromDistance))
    .map((demon) => ({
      distance: demon.distance,
      strike: () => strikeDemon(shot, demon, events),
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

  // `some` stops at the first obstacle that uses the shot up.
  return nearestFirst.some((obstacle) => obstacle.strike());
}
