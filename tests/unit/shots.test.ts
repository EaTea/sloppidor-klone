/**
 * The hooks a weapon uses to shape its shots. No weapon replaces them yet, so
 * these tests make up behaviours of their own and step single shots with them.
 */
import { describe, expect, it } from 'vitest';
import { DEMONS, type Demon } from '../../src/rules/demons';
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
  return { distance, hitsPerLevel: 7, left: { ...gate }, right: { ...gate } };
}

/** Plain flight with some hooks replaced. */
function behaviour(changes: Partial<ShotBehaviour>): ShotBehaviour {
  return { ...PLAIN_BOLT, ...changes };
}

/** Steps one shot once and returns whether it flies on, and what happened. */
function step(
  flying: Shot,
  hooks: ShotBehaviour,
  demons: readonly Demon[] = [],
  gates: readonly GatePair[] = [],
) {
  const events: GameEvent[] = [];
  const isFlying = advanceShot(flying, hooks, demons, gates, TICK_SECONDS, events);
  return { isFlying, events };
}

describe('the behaviour of a shot', () => {
  it('is that of the weapon that fired it', () => {
    for (const kind of Object.keys(WEAPONS) as WeaponKind[]) {
      const { createVolley, baseStats, shotBehaviour } = WEAPONS[kind];

      for (const fired of createVolley(baseStats, 0, [])) {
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

describe('flying over demons', () => {
  const lobbed = behaviour({ fliesOverDemons: true });

  it('passes over a demon', () => {
    const demon = brute(1, 0.9);

    expect(step(shot(), lobbed, [demon]).isFlying).toBe(true);
    expect(demon.health).toBe(90);
  });

  it('is still absorbed by an unfinished gate', () => {
    const pair = gatesAt(1);

    expect(step(shot(), lobbed, [], [pair]).isFlying).toBe(false);
    expect(pair.right.hits).toBe(1);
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
    fliesOverDemons: true,
    hasExpired: (flying) => flying.distance >= 10,
    struckOnEnd: (flying, demons) =>
      demons.filter((demon) => Math.abs(demon.distance - flying.distance) <= 2),
  });

  it('does nothing while the shot is in flight', () => {
    const demon = brute(1, 1);
    step(shot(), bursting, [demon]);

    expect(demon.health).toBe(90);
  });

  it('happens where the shot expires', () => {
    const demon = brute(1, 11);
    step(shot({ distance: 9.5 }), bursting, [demon]);

    expect(demon.health).toBe(80);
  });

  it('happens at the gate that stops the shot, and only in front of it', () => {
    const inFront = brute(1, 0.6);
    const behind = brute(2, 1.5);
    const { events } = step(shot(), bursting, [inFront, behind], [gatesAt(1)]);

    expect([inFront.health, behind.health]).toEqual([80, 90]);
    expect(events).toContainEqual({ type: 'shotBurst', x: 0.3, distance: 1 });
  });

  it('is reported even if it catches nobody', () => {
    const { events } = step(shot({ distance: 9.5 }), bursting);

    expect(events.map((event) => event.type)).toEqual(['shotBurst']);
  });
});
