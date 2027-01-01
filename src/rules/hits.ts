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
 * A shot may also fly back towards the hero, ending the step nearer than it
 * began. The stretch then runs the other way, and is met farthest first:
 *
 *        shot.distance                           from
 *              |<=====================================|
 *              farthest first, the order the shot gets to them
 *
 * It needs no extra depth: demons and gates come the same way, more slowly, so
 * they cannot slip past a shot that is on its way back.
 *
 * (Something lying still, like burning ground, is the exception: see
 * `ShotBehaviour.scorches`.)
 *
 * Because obstacles are met in the order the shot reaches them, a demon on the
 * near side of a gate, as the shot sees it, is hit, while one past a gate that
 * can still be strengthened is shielded by it.
 *
 * A run may instead let shots through such gates (`HitScene.gatePassShare`).
 * The gate is strengthened just the same, but the shot flies on, keeping that
 * share of its damage and none of its pierce. The damage is taken once however
 * many gates it goes through. Nothing is then shielded from bursts, jumps, shards
 * or burning ground.
 */
import { DEMONS, locationOf, type Demon, type DemonTraits } from './demons';
import { SHIELD_SHARE, shieldLeft } from './demons/shieldBearer';
import type { GameEvent } from './events';
import { gateAt, isGateFull, strengthenGate, type GatePair } from './gates';
import { canBeHit, type Shot, type ShotBehaviour } from './weapons';
import { caughtInEllipse } from './weapons/shared';
import { FAR_DISTANCE } from './world';

/**
 * How far behind the stretch still counts. It covers a demon or gate that came
 * past the shot's starting point during the same step.
 */
const HIT_DEPTH = 0.5;

/** Extra sideways reach beyond a demon's radius: the width of the shot. */
const HIT_MARGIN = 0.03;

/**
 * The part of a run that hits read and change. game.ts builds one each step, in
 * `moveShots`, and every shot of that step shares it, so that a hit needs only
 * this besides the shot.
 */
export interface HitScene {
  /** The demons in the corridor. Damage changes them in place. */
  demons: readonly Demon[];
  /** The gate pairs in the corridor. A shot that reaches one strengthens it. */
  gates: readonly GatePair[];
  /** What happened this step. Hits add to it. */
  events: GameEvent[];
  /** New shots made by hits. game.ts adds them to the run after every shot has moved. */
  spawnedShots: Shot[];
  /** The run's own numbers for what demons do, such as whether shields shatter. */
  traits: Readonly<DemonTraits>;
  /** Where the hero stands now, for a shot whose flight depends on it. */
  heroX: number;
  /** The run's `RunSetup.gatePassShare`: 0 if unfinished gates absorb shots. */
  gatePassShare: number;
}

/** Something in a shot's way, and what happens when the shot gets to it. */
interface Obstacle {
  distance: number;
  /** Applies the hit. Returns true if the shot is used up and goes no further. */
  strike: () => boolean;
}

/** True if the step just taken brought the shot back towards the hero. */
function isFlyingBack(shot: Shot, fromDistance: number): boolean {
  return shot.distance < fromDistance;
}

/**
 * True if a distance lies in the stretch the shot has just covered, outward or
 * back (see the diagrams at the top). Decides which demons and gates are in the
 * shot's way this step.
 */
function isInStretch(distance: number, shot: Shot, fromDistance: number): boolean {
  if (isFlyingBack(shot, fromDistance)) {
    return distance >= shot.distance && distance <= fromDistance;
  }

  return distance >= fromDistance - HIT_DEPTH && distance <= shot.distance;
}

/**
 * True if a demon the shot can still hit lies in its path. Sideways, only where
 * the shot is now counts: one that moves across is tested at its new x, not
 * along the way it took there.
 */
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
 * as a shot it stopped, counts as in front of it. Never true in a run whose
 * shots go through gates.
 */
function isShielded(demon: Demon, fromDistance: number, scene: HitScene): boolean {
  if (scene.gatePassShare > 0) {
    return false;
  }

  return scene.gates.some((pair) => {
    const isBetween = fromDistance <= pair.distance !== demon.distance <= pair.distance;

    return isBetween && !isGateFull(gateAt(pair, demon.x), pair.weapon);
  });
}

/** The demons a hook may choose from when something happens at `fromDistance`. */
function targetsFrom(shot: Shot, fromDistance: number, scene: HitScene): Demon[] {
  return scene.demons.filter(
    (demon) => canBeHit(demon, shot) && !isShielded(demon, fromDistance, scene),
  );
}

/**
 * True if a demon a hit has left alive is weak enough to be finished off (see
 * `ShotBehaviour.finishShare`). Bosses never are, nor a shield bearer whose
 * shield still stands. Asked by `damageDemon`.
 */
function isFinished(demon: Demon, finishShare: number): boolean {
  const isBoss = DEMONS[demon.kind].boss !== undefined;
  const isBehindShield = demon.kind === 'shieldBearer' && shieldLeft(demon) > 0;

  return !isBoss && !isBehindShield && demon.health <= demon.fullHealth * finishShare;
}

/**
 * Takes damage off a demon and reports it. All damage to demons goes through
 * here, so this is where its kind says how much of it gets through. It knows
 * nothing of shots: the caller must see to it that one cause does not damage a
 * demon twice. The dead are left alone, so that none is reported killed again.
 * Called by `damageWithShot`, and by `shatterShield`, which it calls in turn
 * when the damage breaks a shield bearer's shield. A demon left weak enough for
 * `finishShare` dies of the same hit, so that only its death is reported.
 */
function damageDemon(
  demon: Demon,
  damage: number,
  scene: HitScene,
  finishShare = 0,
): void {
  if (demon.health <= 0) {
    return;
  }

  // The Bulwark's shield grows back, so it never shatters.
  const hadShield = demon.kind === 'shieldBearer' && shieldLeft(demon) > 0;

  // `??`, not `||`: a shield may let nothing through, which still counts as a hit.
  demon.health -= DEMONS[demon.kind].takeHit?.(demon, damage) ?? damage;
  if (finishShare > 0 && isFinished(demon, finishShare)) {
    demon.health = 0;
  }
  scene.events.push({
    type: demon.health > 0 ? 'demonHit' : 'demonKilled',
    ...locationOf(demon),
  });
  // After its own report, since the shards of a chain may come back to hurt it.
  if (hadShield && shieldLeft(demon) <= 0 && scene.traits.shardShare > 0) {
    shatterShield(demon, scene);
  }
}

/**
 * The shards of a shield that has just broken: they damage every living demon
 * around its bearer, but not the bearer, nor any that `isShielded` rules out. A
 * shard may break another shield, which shatters too. That ends, since each
 * shield breaks only once, and `damageDemon` leaves the dead alone.
 *
 *     shot --> shield A breaks --> shards --> shield B breaks --> shards --> ...
 */
function shatterShield(bearer: Demon, scene: HitScene): void {
  const { shardShare, shardRadius } = scene.traits;
  const { x, distance } = bearer;
  scene.events.push({ type: 'shieldShattered', x, distance, radius: shardRadius });

  const around = scene.demons.filter(
    (other) =>
      other !== bearer && other.health > 0 && !isShielded(other, distance, scene),
  );
  const damage = shardShare * bearer.fullHealth * SHIELD_SHARE;
  for (const other of caughtInEllipse(bearer, shardRadius, around)) {
    damageDemon(other, damage, scene);
  }
}

/**
 * Damages a demon with a shot, unless it is already dead or this shot has hit it
 * before. Every hit by a shot goes through here. A demon struck in the path is
 * given by `strikeDemon` with the shot's behaviour, which may do it less than the
 * full damage or finish it off; one hit by a jump or a burst is not.
 */
function damageWithShot(
  shot: Shot,
  demon: Demon,
  scene: HitScene,
  behaviour?: ShotBehaviour,
): void {
  if (!canBeHit(demon, shot)) {
    return;
  }

  shot.hitDemonIds.push(demon.id);
  const damage = shot.damage * (behaviour?.strengthShare?.(shot, demon) ?? 1);
  damageDemon(demon, damage, scene, behaviour?.finishShare);
}

/** Reports a burst and damages the demons it was given. */
function burstAt(
  shot: Shot,
  at: Readonly<{ x: number; distance: number }>,
  chooseCaught: (targets: readonly Demon[]) => readonly Demon[],
  scene: HitScene,
): void {
  // Reported even if it catches nobody, since the player should still see it.
  scene.events.push({
    type: 'shotBurst',
    x: at.x,
    distance: at.distance,
    ...(shot.burstRadius !== undefined && { radius: shot.burstRadius }),
  });

  for (const demon of chooseCaught(targetsFrom(shot, at.distance, scene))) {
    damageWithShot(shot, demon, scene);
  }
}

/**
 * Hits a demon in the shot's path, and any others the behaviour picks because of
 * it. New shots the hit makes are put in the scene's `spawnedShots`. The shot is
 * used up unless it has pierce left to carry it on, or it rolls on past demons
 * (`rollsOn`), shields and all. For other shots, a demon that stops them (a
 * shield) takes the hit and nothing more: no pierce, split, jump or burst after
 * the strike gets past it. What a shot does where it ends, such as a flask's
 * burst, still happens there.
 */
function strikeDemon(
  shot: Shot,
  behaviour: ShotBehaviour,
  demon: Demon,
  scene: HitScene,
): boolean {
  // It may have been hit since the obstacles were listed, by an earlier jump.
  // Then there is nothing here to stop the shot or to cost it pierce.
  if (!canBeHit(demon, shot)) {
    return false;
  }

  // Asked first: the hit that breaks a shield is still stopped by it.
  const isStopped = DEMONS[demon.kind].stopsShots?.(demon) ?? false;

  damageWithShot(shot, demon, scene, behaviour);
  if (!isStopped) {
    scene.spawnedShots.push(...(behaviour.shotsOnStrike?.(shot, demon) ?? []));
  }
  // The last demon struck, which a burst after the strike is centred on.
  let from = demon;

  if (behaviour.alsoStruck && !isStopped) {
    const targets = targetsFrom(shot, demon.distance, scene);

    // Each jump is reported from where the one before it ended.
    for (const other of behaviour.alsoStruck(shot, demon, targets)) {
      // Shards from a shield broken by an earlier jump may have killed it since.
      if (!canBeHit(other, shot)) {
        continue;
      }
      scene.events.push({
        type: 'shotJumped',
        from: { x: from.x, distance: from.distance },
        to: { x: other.x, distance: other.distance },
      });
      damageWithShot(shot, other, scene);
      from = other;
    }
  }

  const { burstAfterStrike, pushBack } = behaviour;
  if (burstAfterStrike && !isStopped) {
    const choose = (targets: readonly Demon[]) => burstAfterStrike(shot, from, targets);
    burstAt(shot, from, choose, scene);
  }
  // Last, so that jumps and bursts are measured from where it was struck.
  if (pushBack && demon.health > 0) {
    const strength = behaviour.strengthShare?.(shot, demon) ?? 1;
    const felt = pushBack * strength * (1 - (DEMONS[demon.kind].pushResistance ?? 0));
    demon.distance = Math.min(FAR_DISTANCE, demon.distance + felt);
  }

  if (behaviour.rollsOn) {
    return false;
  }
  if (isStopped || shot.piercesLeft <= 0) {
    return true;
  }
  shot.piercesLeft -= 1;
  return false;
}

/**
 * A shot getting to a pair of gates. An unfinished side is strengthened, and
 * absorbs the shot, however much pierce it has; in a run whose shots go through,
 * it flies on weakened instead (see the top), and does nothing more to that pair. A
 * full side lets it by untouched, and a shot that crosses over is then past the
 * whole pair. Returns true if the shot is used up.
 */
function strikeGate(
  shot: Shot,
  behaviour: ShotBehaviour,
  pair: GatePair,
  scene: HitScene,
): boolean {
  // Gates come nearer and `HIT_DEPTH` looks behind, so a shot that has gone
  // through a pair can find it in its way again on the next step.
  if (shot.passedGates?.includes(pair)) {
    return false;
  }
  if (!strengthenGate(pair, shot.x, scene.events, shot.gateStrength)) {
    // A shot that keeps to its half can only find the same full side again.
    if (behaviour.crossesOver) {
      shot.passedGates = [...(shot.passedGates ?? []), pair];
    }
    return false;
  }
  if (scene.gatePassShare <= 0) {
    return true;
  }

  shot.passedGates = [...(shot.passedGates ?? []), pair];
  if (!shot.isWeakened) {
    shot.damage *= scene.gatePassShare;
    shot.isWeakened = true;
    // Its pierce too, or weapons that pierce gain far more than others: keeping
    // the sickle, the simple bot won 88% of runs with it and 45% without.
    shot.piercesLeft = 0;
    if (shot.piercesPerLeg !== undefined) {
      shot.piercesPerLeg = 0;
    }
  }
  return false;
}

/**
 * Deals with everything in the path of one shot that has just moved on from
 * `fromDistance`: demons are damaged and gates struck, in the order the shot
 * gets to them, so that a gate it goes through weakens it only for what lies
 * past. Returns true if the shot is used up, leaving its distance at whatever
 * used it up.
 */
function resolveShotHits(
  shot: Shot,
  behaviour: ShotBehaviour,
  fromDistance: number,
  scene: HitScene,
): boolean {
  const inPath = scene.demons.filter((demon) => isInPath(demon, shot, behaviour, fromDistance));
  const demonObstacles: Obstacle[] = inPath.map((demon) => ({
    distance: demon.distance,
    strike: () => strikeDemon(shot, behaviour, demon, scene),
  }));
  // A pair spans the corridor, so every shot reaching it meets one side or other.
  const gateObstacles: Obstacle[] = scene.gates
    .filter((pair) => isInStretch(pair.distance, shot, fromDistance))
    .map((pair) => ({
      distance: pair.distance,
      strike: () => strikeGate(shot, behaviour, pair, scene),
    }));

  // +1 sorts nearest first, -1 farthest first, for a shot on its way back.
  const direction = isFlyingBack(shot, fromDistance) ? -1 : 1;
  const inOrderReached = [...demonObstacles, ...gateObstacles].sort(
    (first, second) => direction * (first.distance - second.distance),
  );

  // `find` stops at the first obstacle that uses the shot up.
  const stoppedBy = inOrderReached.find((obstacle) => obstacle.strike());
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
 * the scene's `spawnedShots`, to start moving next step. Called by game.ts for
 * every shot every step.
 */
export function advanceShot(
  shot: Shot,
  behaviour: ShotBehaviour,
  secondsPassed: number,
  scene: HitScene,
): boolean {
  const fromDistance = shot.distance;
  behaviour.move(shot, secondsPassed, scene.heroX);

  if (behaviour.scorches) {
    // Judged from the hero's side, not from where it lies: gates come nearer, so
    // one that stopped the flask, or came later, soon stands in front of the fire
    // and must still shield what walks behind it.
    const targets = targetsFrom(shot, 0, scene);
    for (const demon of behaviour.scorches(shot, targets)) {
      damageWithShot(shot, demon, scene);
    }
    return !behaviour.hasExpired(shot);
  }

  const isSpent = resolveShotHits(shot, behaviour, fromDistance, scene);
  if (!isSpent && !behaviour.hasExpired(shot)) {
    return true;
  }

  const { struckOnEnd } = behaviour;
  if (struckOnEnd) {
    const choose = (targets: readonly Demon[]) => struckOnEnd(shot, targets);
    burstAt(shot, shot, choose, scene);
  }
  scene.spawnedShots.push(...(behaviour.shotsOnEnd?.(shot) ?? []));
  return false;
}
