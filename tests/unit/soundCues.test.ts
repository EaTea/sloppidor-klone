import { describe, expect, it } from 'vitest';
import type { GameEvent } from '../../src/rules/events';
import {
  createCueMemory,
  cuesForStep,
  IMPORTANT_SOUNDS,
  MAX_CUES_PER_STEP,
  MIN_GAP_SECONDS,
  type CueContext,
  type SoundName,
} from '../../src/sound/soundCues';

const context: CueContext = {
  elapsedSeconds: 10,
  weapon: 'crossbow',
  shotsPerSecond: 3,
  outcome: null,
};

const demon = { demonId: 1, x: 0, distance: 5 };
const gate = { weapon: 'crossbow', x: -0.5 } as const;

/** One event of every type, and the sound it should make. */
const EXAMPLES: { [Type in GameEvent['type']]: [Extract<GameEvent, { type: Type }>, SoundName | null] } =
  {
    shotFired: [{ type: 'shotFired', x: 0 }, 'shot:crossbow'],
    shotJumped: [
      { type: 'shotJumped', from: { x: 0, distance: 1 }, to: { x: 1, distance: 2 } },
      'jump',
    ],
    shotBurst: [{ type: 'shotBurst', x: 0, distance: 3, radius: 0.3 }, 'burst'],
    demonHit: [{ type: 'demonHit', kind: 'grunt', ...demon }, 'hit'],
    demonKilled: [{ type: 'demonKilled', kind: 'grunt', ...demon }, 'kill'],
    demonReachedHero: [{ type: 'demonReachedHero', kind: 'grunt', hurt: 5, ...demon }, 'hurt'],
    enemyShotFired: [{ type: 'enemyShotFired', x: 0, distance: 9 }, 'enemyShot'],
    enemyShotHitHero: [{ type: 'enemyShotHitHero', x: 0, hurt: 5 }, 'hurt'],
    gateLevelledUp: [
      { type: 'gateLevelledUp', kind: 'damage', amount: 2, distance: 9, ...gate },
      'gateLevel',
    ],
    gateTaken: [{ type: 'gateTaken', kind: 'damage', amount: 2, ...gate }, 'gateGood'],
    bossArrived: [{ type: 'bossArrived', kind: 'bulwark', ...demon }, 'bossArrive'],
    demonScattered: [{ type: 'demonScattered', kind: 'grunt', ...demon }, 'scatter'],
    shieldShattered: [{ type: 'shieldShattered', x: 0, distance: 3, radius: 1 }, 'burst'],
    secondBreath: [{ type: 'secondBreath', x: 0 }, 'gateSpecial'],
    runEnded: [{ type: 'runEnded' }, 'runFell'],
  };

/** The names of the sounds some events make, with nothing heard before. */
function soundsOf(events: GameEvent[], changes: Partial<CueContext> = {}): SoundName[] {
  return cuesForStep(createCueMemory(), events, { ...context, ...changes }).map((cue) => cue.sound);
}

describe('cuesForStep', () => {
  it.each(Object.values(EXAMPLES))('gives %o its sound', (event, sound) => {
    expect(soundsOf([event])).toEqual(sound ? [sound] : []);
  });

  it('tells apart the other kinds of kill, gate and ending', () => {
    const killed = (kind: 'brute' | 'ossuaryKing'): GameEvent => ({
      type: 'demonKilled',
      kind,
      ...demon,
    });
    const taken = (kind: 'weapon' | 'special' | 'health', amount: number): GameEvent => ({
      type: 'gateTaken',
      kind,
      amount,
      ...gate,
    });

    expect(soundsOf([killed('brute')])).toEqual(['killBig']);
    expect(soundsOf([killed('ossuaryKing')])).toEqual(['bossDeath']);
    expect(soundsOf([taken('weapon', 3)])).toEqual(['gateWeapon']);
    expect(soundsOf([taken('special', 0)])).toEqual(['gateSpecial']);
    expect(soundsOf([taken('health', -10)])).toEqual(['gatePenalty']);
    expect(soundsOf([{ type: 'runEnded' }], { outcome: 'won' })).toEqual(['runWon']);
    expect(soundsOf([{ type: 'shotBurst', x: 0, distance: 1 }])).toEqual([]);
  });

  it('has a shot sound for the weapon held, softer the faster it fires', () => {
    const shot = EXAMPLES.shotFired[0];
    const volumeAt = (shotsPerSecond: number): number =>
      cuesForStep(createCueMemory(), [shot], { ...context, shotsPerSecond })[0]!.volume;

    expect(soundsOf([shot], { weapon: 'lance' })).toEqual(['shot:lance']);
    expect(volumeAt(12)).toBeLessThan(volumeAt(6));
    expect(volumeAt(1)).toBe(1);
  });

  it('places a sound by where it happened', () => {
    const [cue] = cuesForStep(
      createCueMemory(),
      [{ type: 'demonKilled', kind: 'grunt', ...demon, x: -1 }],
      context,
    );

    expect(cue!.pan).toBeCloseTo(-0.6);
  });

  it('holds a sound back until its gap has passed in game time', () => {
    const memory = createCueMemory();
    const kill = EXAMPLES.demonKilled[0];
    const at = (elapsedSeconds: number): number =>
      cuesForStep(memory, [kill], { ...context, elapsedSeconds }).length;

    expect(at(10)).toBe(1);
    expect(at(10 + MIN_GAP_SECONDS.kill! / 2)).toBe(0);
    expect(at(10 + MIN_GAP_SECONDS.kill!)).toBe(1);
  });

  it('makes one of each sound a step, and only so many, keeping the important ones', () => {
    const events = Object.values(EXAMPLES).map(([event]) => event);
    const names = soundsOf([...events, ...events]);

    expect(new Set(names).size).toBe(names.length);
    expect(names).toEqual(expect.arrayContaining(['hurt', 'gateGood', 'bossArrive', 'runFell']));
    expect(names.filter((name) => !IMPORTANT_SOUNDS.has(name))).toHaveLength(MAX_CUES_PER_STEP);
    expect(names).not.toContain('hit');
  });

  it('stays sparse through a second of very heavy fire', () => {
    const memory = createCueMemory();
    let cues = 0;
    for (let step = 0; step < 60; step += 1) {
      const events = Array.from({ length: 10 }, () => EXAMPLES.demonHit[0]);
      cues += cuesForStep(memory, events, { ...context, elapsedSeconds: step / 60 }).length;
    }

    expect(cues).toBeLessThanOrEqual(10);
  });

  it('raises the note with each level of a gate, and starts low again on the next', () => {
    const memory = createCueMemory();
    const pitch = (distance: number, elapsedSeconds: number): number =>
      cuesForStep(memory, [{ type: 'gateLevelledUp', kind: 'damage', amount: 2, distance, ...gate }], {
        ...context,
        elapsedSeconds,
      })[0]!.pitch;

    const first = pitch(20, 1);
    const second = pitch(18, 2);
    expect(second).toBeGreaterThan(first);
    // Farther off than the last: a new gate.
    expect(pitch(30, 3)).toBe(first);
  });
});
