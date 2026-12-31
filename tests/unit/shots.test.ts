/**
 * The hooks a weapon uses to shape its shots. These tests make up behaviours of
 * their own and step single shots with them.
 */
import { describe, expect, it } from 'vitest';
import { DEMONS, type Demon } from '../../src/rules/demons';
import { STANDARD_DEMON_TRAITS } from '../../src/rules/demons/shared';
import type { GameEvent } from '../../src/rules/events';
import type { GatePair } from '../../src/rules/gates';
import { advanceShot } from '../../src/rules/hits';
import {
  behaviourOf,
  PLAIN_BOLT,
  WEAPONS,
  type Shot,
  type ShotBehaviour,
  type WeaponKind,
} from '../../src/rules/weapons';
import { TICK_SECONDS } from '../../src/rules/world';

/** A brute, which survives several test shots. */
function brute(id: number, distance: number, x = 0.3): Demon {
  const { health } = DEMONS.brute;
  return { id, kind: 'brute', x, laneX: x, distance, health, fullHealth: health, phase: 0 };
}

/** A shot that covers 0.7 units in a step, from 0.5 to 1.2. */
function shot(changes: Partial<Shot> = {}): Shot {
  return {
    x: 0.3,
    distance: 0.5,
    speed: 42,
    damage: 10,
    piercesLeft: 0,
    hitDemonIds: [],
    weapon: 'crossbow',
    ...changes,
  };
}

/** A pair of gates nobody has shot at, or full ones at level 4. */
function gatesAt(distance: number, level = 0): GatePair {
  const gate = { kind: 'damage', level, hits: 0, isCursed: false } as const;
  return { distance, hitsPerLevel: 7, left: { ...gate }, right: { ...gate }, weapon: 'crossbow' };
}

/** Plain flight with some hooks replaced. */
function behaviour(changes: Partial<ShotBehaviour>): ShotBehaviour {
  return { ...PLAIN_BOLT, ...changes };
}

/** Where the hero stands while a test shot is stepped: not where it was fired. */
const HERO_X = -0.4;

/** Steps one shot once and returns whether it flies on, and what happened. */
function step(
  flying: Shot,
  hooks: ShotBehaviour,
  demons: readonly Demon[] = [],
  gates: readonly GatePair[] = [],
) {
  const events: GameEvent[] = [];
  const scene = {
    demons,
    gates,
    events,
    spawnedShots: [],
    traits: STANDARD_DEMON_TRAITS,
    heroX: HERO_X,
    gatePassShare: 0,
  };
  const isFlying = advanceShot(flying, hooks, TICK_SECONDS, scene);
  return { isFlying, events };
}

describe('the behaviour of a shot', () => {
  it('is that of the weapon that fired it', () => {
    for (const kind of Object.keys(WEAPONS) as WeaponKind[]) {
      const { createVolley, baseStats, shotBehaviour } = WEAPONS[kind];

      for (const fired of createVolley(baseStats, 0, () => 0.5)) {
        expect(behaviourOf(fired)).toBe(shotBehaviour);
      }
    }
  });
});

describe('moving and expiring', () => {
  it('moves as told and tests for hits where it got to', () => {
    const sideways = behaviour({
      move: (moving) => {
        moving.x += 0.3;
        moving.distance += 0.5;
      },
    });
    const demon = brute(1, 0.9, 0.6);

    expect(step(shot(), sideways, [demon]).isFlying).toBe(false);
    expect(demon.health).toBe(80);
  });

  it('ends when told, after hitting what it passed', () => {
    const short = behaviour({ hasExpired: (flying) => flying.distance >= 1 });
    const demon = brute(1, 1.1);

    expect(step(shot({ piercesLeft: 5 }), short, [demon]).isFlying).toBe(false);
    expect(demon.health).toBe(80);
  });
});

describe('flying back towards the hero', () => {
  /** Comes back 5 units in a step. */
  const returning = behaviour({
    move: (moving) => {
      moving.distance -= 5;
    },
  });

  it('hits what lies on the stretch it came back over', () => {
    const demons = [brute(1, 10), brute(2, 7), brute(3, 5)];

    expect(step(shot({ distance: 10, piercesLeft: 5 }), returning, demons).isFlying).toBe(true);
    expect(demons.map((demon) => demon.health)).toEqual([80, 80, 80]);
  });

  it('meets the farthest first, so that pierce runs out on the nearest', () => {
    const demons = [brute(1, 6), brute(2, 9), brute(3, 8)];
    const flying = shot({ distance: 10, piercesLeft: 1 });

    expect(step(flying, returning, demons).isFlying).toBe(false);
    expect(demons.map((demon) => demon.health)).toEqual([90, 80, 80]);
    expect(flying.distance).toBe(8);
  });

  it('does not hit a demon beyond where it came from, or past where it got to', () => {
    const beyond = brute(1, 10.1);
    const notReached = brute(2, 4.9);

    step(shot({ distance: 10, piercesLeft: 5 }), returning, [beyond, notReached]);

    expect([beyond.health, notReached.health]).toEqual([90, 90]);
  });

  it('is absorbed by an unfinished gate, which shields the hero\u2019s side of it', () => {
    const before = brute(1, 9);
    const past = brute(2, 6);
    const flying = shot({ distance: 10, piercesLeft: 5 });

    expect(step(flying, returning, [before, past], [gatesAt(7)]).isFlying).toBe(false);
    expect([before.health, past.health]).toEqual([80, 90]);
    expect(flying.distance).toBe(7);
  });

  it('is told where the hero stands now', () => {
    let given: number | undefined;
    const homing = behaviour({
      move: (_moving, _secondsPassed, heroX) => {
        given = heroX;
      },
    });

    step(shot(), homing);

    expect(given).toBe(HERO_X);
  });
});

describe('striking further demons', () => {
  /** Jumps to every other demon the shot can still hit. */
  const jumping = behaviour({
    alsoStruck: (_flying, _struck, targets) => targets,
  });

  it('hits them too, wherever they are', () => {
    const near = brute(1, 0.9);
    const away = brute(2, 20, -0.5);
    const { events } = step(shot(), jumping, [near, away]);

    expect([near.health, away.health]).toEqual([80, 80]);
    expect(events.map((event) => event.type)).toEqual(['demonHit', 'shotJumped', 'demonHit']);
    expect(events[1]).toEqual({
      type: 'shotJumped',
      from: { x: 0.3, distance: 0.9 },
      to: { x: -0.5, distance: 20 },
    });
  });

  it('is offered only demons it can still hit', () => {
    const dead = { ...brute(2, 2), health: 0 };
    const alreadyHit = brute(3, 2);
    const fresh = brute(4, 2);
    let offered: readonly Demon[] = [];
    const recording = behaviour({
      alsoStruck: (_flying, _struck, targets) => {
        offered = targets;
        return [];
      },
    });

    step(shot({ hitDemonIds: [3] }), recording, [brute(1, 0.9), dead, alreadyHit, fresh]);

    expect(offered).toEqual([fresh]);
  });

  it('cannot reach past an unfinished gate, but can past a full one', () => {
    const behindUnfinished = brute(2, 3);
    step(shot(), jumping, [brute(1, 0.8), behindUnfinished], [gatesAt(2)]);
    expect(behindUnfinished.health).toBe(90);

    const behindFull = brute(2, 3);
    step(shot(), jumping, [brute(1, 0.8), behindFull], [gatesAt(2, 4)]);
    expect(behindFull.health).toBe(80);
  });

  it('spends no pierce on a demon in the path that was already jumped to', () => {
    const demons = [brute(1, 0.8), brute(2, 1)];
    const piercing = shot({ piercesLeft: 1 });

    expect(step(piercing, jumping, demons).isFlying).toBe(true);
    expect(piercing.piercesLeft).toBe(0);
    expect(demons.map((demon) => demon.health)).toEqual([80, 80]);
  });

  it('cannot hit one demon twice or report a kill twice, whatever a hook returns', () => {
    const repeating = behaviour({ alsoStruck: (_flying, struck) => [struck, struck] });
    const demon = brute(1, 0.9);
    const { events } = step(shot({ damage: 100 }), repeating, [demon]);

    expect(events.filter((event) => event.type === 'demonKilled')).toHaveLength(1);
    expect(events.filter((event) => event.type === 'demonHit')).toHaveLength(0);
    expect(demon.health).toBe(-10);
  });
});

describe('striking at the end', () => {
  /** Hits every demon within 2 units of where the shot ended. */
  const bursting = behaviour({
    hasExpired: (flying) => flying.distance >= 10,
    struckOnEnd: (flying, demons) =>
      demons.filter((demon) => Math.abs(demon.distance - flying.distance) <= 2),
  });

  it('does nothing while the shot is in flight', () => {
    const beside = brute(1, 1, -0.5);
    step(shot(), bursting, [beside]);

    expect(beside.health).toBe(90);
  });

  it('happens where the shot expires', () => {
    const demon = brute(1, 11);
    step(shot({ distance: 9.5 }), bursting, [demon]);

    expect(demon.health).toBe(80);
  });

  it('happens at the gate that stops the shot, and only in front of it', () => {
    const inFront = brute(1, 0.6, -0.5);
    const behind = brute(2, 1.5, -0.5);
    const { events } = step(shot(), bursting, [inFront, behind], [gatesAt(1)]);

    expect([inFront.health, behind.health]).toEqual([80, 90]);
    expect(events).toContainEqual({ type: 'shotBurst', x: 0.3, distance: 1 });
  });

  it('is reported even if it catches nobody', () => {
    const { events } = step(shot({ distance: 9.5 }), bursting);

    expect(events.map((event) => event.type)).toEqual(['shotBurst']);
  });
});
