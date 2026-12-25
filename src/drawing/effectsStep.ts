/**
 * One step of the effects, as src/main.ts takes it: what the particles were is
 * remembered for smooth movement (smoothMotion.ts) before effects.ts moves them
 * on. The two must go together, so they are one call, which tests can reach.
 */
import type { GameEvent } from '../rules/events';
import { updateEffects, type Effects } from './effects';
import { rememberParticles, type MotionMemory } from './smoothMotion';

/** Called by src/main.ts for each step in which the effects age. */
export function stepEffects(
  memory: MotionMemory,
  effects: Effects,
  events: readonly GameEvent[],
  secondsPassed: number,
): void {
  rememberParticles(memory, effects);
  updateEffects(effects, events, secondsPassed);
}
