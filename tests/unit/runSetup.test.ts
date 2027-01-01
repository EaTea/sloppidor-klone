import { describe, expect, it } from 'vitest';
import { createGame } from '../../src/rules/game';
import { createGatePair, rememberOffers } from '../../src/rules/gates';
import { createSeededRandom } from '../../src/rules/random';
import { setupWithWeapons, STANDARD_RUN_SETUP, type RunSetup } from '../../src/rules/runSetup';
import { WEAPONS, type WeaponKind } from '../../src/rules/weapons';

/**
 * The weapons offered to a run holding a crossbow, over many seeds, each making
 * a run of pairs in turn as game.ts does.
 */
function weaponsOffered(setup: Readonly<RunSetup>): WeaponKind[] {
  const offered: WeaponKind[] = [];

  for (let seed = 1; seed <= 200; seed += 1) {
    const run = createGame(seed, 'crossbow', undefined, setup);
    const random = createSeededRandom(seed);

    for (let pairNumber = 1; pairNumber <= 20; pairNumber += 1) {
      const pair = createGatePair(pairNumber, run, random);
      rememberOffers(run, pairNumber, pair);

      for (const gate of [pair.left, pair.right]) {
        if (gate.kind === 'weapon') {
          offered.push(gate.weapon);
        }
      }
    }
  }
  return offered;
}

describe('run setup', () => {
  it('has every weapon but those to be bought in the standard pool, in order', () => {
    const toBeBought: WeaponKind[] = ['graveSickle', 'funeralBell', 'boneSling'];

    expect(STANDARD_RUN_SETUP.weaponPool).toEqual(
      (Object.keys(WEAPONS) as WeaponKind[]).filter((kind) => !toBeBought.includes(kind)),
    );
  });

  it('is the standard one unless createGame is given another', () => {
    const setup: RunSetup = { ...STANDARD_RUN_SETUP, weaponPool: ['lance'] };

    expect(createGame(1).setup).toBe(STANDARD_RUN_SETUP);
    expect(createGame(1, 'crossbow', undefined, setup).setup).toBe(setup);
  });

  it('limits weapon gates to the pool, never offering the weapon held', () => {
    const offered = weaponsOffered({
      ...STANDARD_RUN_SETUP,
      weaponPool: ['crossbow', 'lance', 'chainBolt'],
    });

    expect(new Set(offered)).toEqual(new Set(['lance', 'chainBolt']));
  });

  it('makes no weapon gates if the pool holds only the weapon held', () => {
    expect(weaponsOffered({ ...STANDARD_RUN_SETUP, weaponPool: ['crossbow'] })).toEqual([]);
  });
});

describe('a setup with bought weapons', () => {
  it('is the very same setup when none is bought', () => {
    expect(setupWithWeapons(STANDARD_RUN_SETUP, [])).toBe(STANDARD_RUN_SETUP);
  });

  it('adds them after the standard ones, leaving those as they are', () => {
    const setup = setupWithWeapons(STANDARD_RUN_SETUP, ['graveSickle']);

    expect(setup.weaponPool).toEqual([...STANDARD_RUN_SETUP.weaponPool, 'graveSickle']);
    expect(setup.demonTraits).toBe(STANDARD_RUN_SETUP.demonTraits);
    expect(STANDARD_RUN_SETUP.weaponPool).not.toContain('graveSickle');
  });

  it.each(['graveSickle', 'funeralBell', 'boneSling'] as const)(
    'lets gates offer the %s, which the standard setup never does',
    (weapon) => {
      expect(weaponsOffered(STANDARD_RUN_SETUP)).not.toContain(weapon);
      expect(weaponsOffered(setupWithWeapons(STANDARD_RUN_SETUP, [weapon]))).toContain(weapon);
    },
  );
});
