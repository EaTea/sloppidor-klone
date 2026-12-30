/**
 * The bone sling: bones fly off at an angle to both sides, down the whole
 * corridor, and bounce off the walls. A bone hits demons where it is now, so most
 * are hit on the way back from a wall.
 *
 *     distance
 *        ^   |      \   /      |
 *        |   |        X        |   the two bones cross again and again
 *        |   |      /   \      |
 *        |   |    /       \    |
 *        |   |  <           >  |   bounce off a wall
 *        |   |    \       /    |
 *        |   |      \   /      |
 *        0 --|--------H--------|-->  x
 *           -1                 1
 *
 * A bounce is an exact reflection, so a bone takes the same path however long
 * the steps are.
 */
import { createRow, PLAIN_BOLT, WALL_X } from './shared';
import type { Shot, ShotBehaviour, Weapon } from './shared';

/**
 * Sideways movement of the first pair of bones, for each unit of distance: steep
 * enough that they plainly fly at an angle and bounce where the player can see it.
 */
export const BONE_DRIFT = 0.12;
/**
 * How much straighter each further pair flies than the one before. If they flew as
 * steeply or more so, five bones would cover the corridor wherever they were slung
 * from, and it would hardly matter where the player stood.
 */
export const BONE_DRIFT_EASE = 0.035;
/** What a Rattled bone's damage is multiplied by at every bounce. */
export const RATTLE_GROWTH = 1.4;
/** How many gate hits one bone is worth. */
const BONE_GATE_STRENGTH = 2;
/** Extra sideways reach of a bone, which is wider than a bolt. */
const BONE_CONTACT_MARGIN = 0.03;

/**
 * The volley's bones, all starting where the hero stands, in pairs: one to the
 * left (negative drift) and one to the right, each pair straighter than the last.
 * An odd bone goes towards the farther wall, to the right from the middle.
 * Called through `Weapon.createVolley` when the hero fires.
 */
function createBones(...[stats, heroX]: Parameters<Weapon['createVolley']>): Shot[] {
  const towardsFarWall = heroX > 0 ? -1 : 1;

  // No spacing: the bones part by their drift alone.
  return createRow('boneSling', stats, heroX, 0).map((bone, index) => {
    const pair = Math.floor(index / 2);
    const isOdd = index === stats.shotsPerVolley - 1 && index % 2 === 0;
    const side = isOdd ? towardsFarWall : index % 2 === 0 ? -1 : 1;

    return {
      ...bone,
      drift: side * (BONE_DRIFT - BONE_DRIFT_EASE * pair),
      gateStrength: BONE_GATE_STRENGTH,
    };
  });
}

/**
 * Flies a bone on by one step, turning it back at each wall: what would have
 * gone past comes back in, and the drift changes sign. A long step may hold
 * several bounces. Returns how many, for the Rattled bones. Shared by the two
 * behaviours below, which hits.ts calls.
 */
function flyAndBounce(bone: Shot, secondsPassed: number): number {
  const advance = bone.speed * secondsPassed;
  let x = bone.x + bone.drift! * advance;
  let bounces = 0;

  while (Math.abs(x) > WALL_X) {
    x = 2 * Math.sign(x) * WALL_X - x;
    bone.drift = -bone.drift!;
    bounces += 1;
  }

  bone.x = x;
  bone.distance += advance;
  return bounces;
}

/** A plain bone: it ends at the far end, like a plain bolt. */
const BONE_FLIGHT: ShotBehaviour = {
  ...PLAIN_BOLT,
  move: (bone, secondsPassed) => {
    flyAndBounce(bone, secondsPassed);
  },
  contactMargin: BONE_CONTACT_MARGIN,
  crossesOver: true,
};

/**
 * A Rattled bone: it hits harder after every bounce. Its damage itself grows, so
 * that what a gate has taken off it (the Thin veil) stays taken off.
 */
const RATTLING_FLIGHT: ShotBehaviour = {
  ...BONE_FLIGHT,
  move: (bone, secondsPassed) => {
    const bounces = flyAndBounce(bone, secondsPassed);

    bone.damage *= RATTLE_GROWTH ** bounces;
    // Kept for drawing/shots.ts, which shows the bone growing.
    bone.bounces = (bone.bounces ?? 0) + bounces;
  },
};

export const BONE_SLING: Weapon = {
  name: 'Bone sling',
  baseStats: {
    damage: 28,
    shotsPerSecond: 1.7,
    shotsPerVolley: 2,
    pierce: 1,
    shotSpeed: 34,
  },
  upgrades: {
    damage: {
      baseAmount: 8, amountPerLevel: 1, maxLevel: 4,
      lowest: 9, highest: Infinity, one: 'damage', many: 'damage',
    },
    fireRate: {
      baseAmount: 12, amountPerLevel: 4, maxLevel: 4,
      lowest: 1, highest: 4.5, one: 'fire rate', many: 'fire rate',
    },
    shots: {
      baseAmount: 1, amountPerLevel: 1, maxLevel: 1,
      lowest: 1, highest: 5, one: 'bone', many: 'bones',
    },
    pierce: {
      baseAmount: 1, amountPerLevel: 1, maxLevel: 1,
      lowest: 0, highest: 4, one: 'pierce', many: 'pierce',
    },
  },
  shotsLabel: 'Bones',
  specialLabel: 'Pierce',
  specialText: (stats) => String(stats.pierce),
  createVolley: createBones,
  shotBehaviour: BONE_FLIGHT,
  special: {
    name: 'Rattled bones',
    arm: (bone) => [{ ...bone, form: 'rattling' }],
    behaviours: { rattling: RATTLING_FLIGHT },
  },
};
