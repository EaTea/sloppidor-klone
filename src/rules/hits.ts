/**
 * Which demons a shot hits. A shot moves a long way in one step (0.7 units at
 * the crossbow's speed, several demons' worth at lower frame rates), so the
 * whole stretch it covered is tested, not just where it ended up.
 *
 *        from - HIT_DEPTH      from                  shot.distance
 *              |·················|=====================>|
 *                      demons anywhere in here can be hit, nearest first
 */
import { DEMONS, locationOf, type Demon } from './demons';
import type { GameEvent } from './events';
import type { Shot } from './weapons';

/**
 * How far behind the stretch still counts. It covers a demon that walked past
 * the shot's starting point during the same step.
 */
const HIT_DEPTH = 0.5;

/** Extra sideways reach beyond a demon's radius: the width of the shot. */
const HIT_MARGIN = 0.03;

/** True if a living demon not yet hit by this shot lies in the stretch it covered. */
function isInPath(demon: Demon, shot: Shot, fromDistance: number): boolean {
  return (
    demon.health > 0 &&
    !shot.hitDemonIds.includes(demon.id) &&
    Math.abs(demon.x - shot.x) <= DEMONS[demon.kind].radius + HIT_MARGIN &&
    demon.distance >= fromDistance - HIT_DEPTH &&
    demon.distance <= shot.distance
  );
}

/**
 * Hits the demons in the path of one shot that has just moved on from
 * `fromDistance`, damaging them and reporting each hit. Returns true if the
 * shot is used up: it had no pierce left for the demon it stopped in.
 * Called by game.ts for every shot every step.
 */
export function resolveShotHits(
  shot: Shot,
  fromDistance: number,
  demons: readonly Demon[],
  events: GameEvent[],
): boolean {
  const inPath = demons
    .filter((demon) => isInPath(demon, shot, fromDistance))
    .sort((first, second) => first.distance - second.distance);

  for (const demon of inPath) {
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
  }

  return false;
}
