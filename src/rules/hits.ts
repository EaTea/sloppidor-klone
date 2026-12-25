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
 * (Something lying still, like burning ground, is the exception: see
 * `ShotBehaviour.scorches`.)
 *
 * Because the nearest comes first, a demon in front of a gate is hit, while one
 * behind a gate that can still be strengthened is shielded by it.
 */
import { DEMONS, locationOf, type Demon } from './demons';
import type { GameEvent } from './events';
import { gateAt, isGateFull, strengthenGate, type GatePair } from './gates';
import { canBeHit, type Shot, type ShotBehaviour } from './weapons';
import { FAR_DISTANCE } from './world';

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
function isInPath(
  demon: Demon,
  shot: Shot,
  behaviour: ShotBehaviour,
  fromDistance: number,
): boolean {
  const reach = DEMONS[demon.kind].radius + HIT_MARGIN + (behaviour.contactMargin ?? 0);

  return (
    canBeHit(demon, shot) &&
    Math.abs(demon.x - shot.x) <= reach &&
    isInStretch(demon.distance, shot, fromDistance)
  );
}

/**
 * True if an unfinished gate stands between a distance and a demon, so that a
 * jump or burst from there cannot reach it. Something exactly at the gate, such
 * as a shot it stopped, counts as in front of it.
 */
function isShielded(demon: Demon, fromDistance: number, gates: readonly GatePair[]): boolean {
  return gates.some((pair) => {
    const isBetween = fromDistance <= pair.distance !== demon.distance <= pair.distance;

    return isBetween && !isGateFull(gateAt(pair, demon.x), pair.weapon);
  });
}

/** The demons a hook may choose from when something happens at `fromDistance`. */
function targetsFrom(
  shot: Shot,
  fromDistance: number,
  demons: readonly Demon[],
  gates: readonly GatePair[],
): Demon[] {
  return demons.filter(
    (demon) => canBeHit(demon, shot) && !isShielded(demon, fromDistance, gates),
  );
}

/**
 * Damages a demon with a shot and reports it, unless it is already dead or this
 * shot has hit it before. Every hit on a demon goes through here, so this is
 * where its kind says how much of the damage gets through.
 */
function damageDemon(shot: Shot, demon: Demon, events: GameEvent[]): void {
  if (!canBeHit(demon, shot)) {
    return;
  }

  // `??`, not `||`: a shield may let nothing through, which still uses the shot.
  demon.health -= DEMONS[demon.kind].takeHit?.(demon, shot.damage) ?? shot.damage;
  shot.hitDemonIds.push(demon.id);
  events.push({
    type: demon.health > 0 ? 'demonHit' : 'demonKilled',
    ...locationOf(demon),
  });
}

/** Reports a burst and damages the demons it was given. */
function burstAt(
  shot: Shot,
  at: Readonly<{ x: number; distance: number }>,
  chooseCaught: (targets: readonly Demon[]) => readonly Demon[],
  demons: readonly Demon[],
  gates: readonly GatePair[],
  events: GameEvent[],
): void {
  // Reported even if it catches nobody, since the player should still see it.
  events.push({
    type: 'shotBurst',
    x: at.x,
    distance: at.distance,
    ...(shot.burstRadius !== undefined && { radius: shot.burstRadius }),
  });

  for (const demon of chooseCaught(targetsFrom(shot, at.distance, demons, gates))) {
    damageDemon(shot, demon, events);
  }
}

/**
 * Hits a demon in the shot's path, and any others the behaviour picks because of
 * it. New shots the hit makes are put in `spawned`. The shot is used up unless
 * it has pierce left to carry it on. A demon that stops shots (a shield) takes
 * the hit and nothing more: no pierce, split, jump or burst after the strike
 * gets past it. What a shot does where it ends, such as a flask's burst, still
 * happens there.
 */
function strikeDemon(
  shot: Shot,
  behaviour: ShotBehaviour,
  demon: Demon,
  demons: readonly Demon[],
  gates: readonly GatePair[],
  events: GameEvent[],
  spawned: Shot[],
): boolean {
  // It may have been hit since the obstacles were listed, by an earlier jump.
  // Then there is nothing here to stop the shot or to cost it pierce.
  if (!canBeHit(demon, shot)) {
    return false;
  }

  // Asked first: the hit that breaks a shield is still stopped by it.
  const isStopped = DEMONS[demon.kind].stopsShots?.(demon) ?? false;

  damageDemon(shot, demon, events);
  if (!isStopped) {
    spawned.push(...(behaviour.shotsOnStrike?.(shot, demon) ?? []));
  }
  // The last demon struck, which a burst after the strike is centred on.
  let from = demon;

  if (behaviour.alsoStruck && !isStopped) {
    const targets = targetsFrom(shot, demon.distance, demons, gates);

    // Each jump is reported from where the one before it ended.
    for (const other of behaviour.alsoStruck(shot, demon, targets)) {
      events.push({
        type: 'shotJumped',
        from: { x: from.x, distance: from.distance },
        to: { x: other.x, distance: other.distance },
      });
      damageDemon(shot, other, events);
      from = other;
    }
  }

  const { burstAfterStrike, pushBack } = behaviour;
  if (burstAfterStrike && !isStopped) {
    const choose = (targets: readonly Demon[]) => burstAfterStrike(shot, from, targets);
    burstAt(shot, from, choose, demons, gates, events);
  }
  // Last, so that jumps and bursts are measured from where it was struck.
  if (pushBack && demon.health > 0) {
    const felt = pushBack * (1 - (DEMONS[demon.kind].pushResistance ?? 0));
    demon.distance = Math.min(FAR_DISTANCE, demon.distance + felt);
  }

  if (isStopped || shot.piercesLeft <= 0) {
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
  spawned: Shot[],
): boolean {
  const inPath = demons.filter((demon) => isInPath(demon, shot, behaviour, fromDistance));
  const demonObstacles: Obstacle[] = inPath.map((demon) => ({
    distance: demon.distance,
    strike: () => strikeDemon(shot, behaviour, demon, demons, gates, events, spawned),
  }));
  // A pair spans the corridor, so every shot reaching it meets one side or other.
  const gateObstacles: Obstacle[] = gates
    .filter((pair) => isInStretch(pair.distance, shot, fromDistance))
    .map((pair) => ({
      distance: pair.distance,
      strike: () => strengthenGate(pair, shot.x, events, shot.gateStrength),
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
 * appeared at the far end can still be hit. New shots made by this one are put in
 * `spawned`, to start moving next step. Called by game.ts for every shot every
 * step.
 */
export function advanceShot(
  shot: Shot,
  behaviour: ShotBehaviour,
  demons: readonly Demon[],
  gates: readonly GatePair[],
  secondsPassed: number,
  events: GameEvent[],
  spawned: Shot[] = [],
): boolean {
  const fromDistance = shot.distance;
  behaviour.move(shot, secondsPassed);

  if (behaviour.scorches) {
    // Judged from the hero's side, not from where it lies: gates come nearer, so
    // one that stopped the flask, or came later, soon stands in front of the fire
    // and must still shield what walks behind it.
    const targets = targetsFrom(shot, 0, demons, gates);
    for (const demon of behaviour.scorches(shot, targets)) {
      damageDemon(shot, demon, events);
    }
    return !behaviour.hasExpired(shot);
  }

  const isSpent = resolveShotHits(shot, behaviour, fromDistance, demons, gates, events, spawned);
  if (!isSpent && !behaviour.hasExpired(shot)) {
    return true;
  }

  const { struckOnEnd } = behaviour;
  if (struckOnEnd) {
    const choose = (targets: readonly Demon[]) => struckOnEnd(shot, targets);
    burstAt(shot, shot, choose, demons, gates, events);
  }
  spawned.push(...(behaviour.shotsOnEnd?.(shot) ?? []));
  return false;
}
