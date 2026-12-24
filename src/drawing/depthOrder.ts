/** The order to draw things standing in the corridor, so nearer ones cover farther. */
import type { Demon } from '../rules/demons';
import type { GatePair } from '../rules/gates';

/** A demon or a pair of gates, tagged so drawing knows which it has. */
export type Standing =
  | { type: 'demon'; demon: Demon }
  | { type: 'gates'; pair: GatePair };

/** The distance of either kind of thing. */
function distanceOf(thing: Standing): number {
  return thing.type === 'demon' ? thing.demon.distance : thing.pair.distance;
}

/** Demons and gates together, the farthest first. Used by renderer.ts. */
export function farToNear(
  demons: readonly Demon[],
  gates: readonly GatePair[],
): Standing[] {
  const things: Standing[] = [
    ...demons.map((demon) => ({ type: 'demon', demon }) as const),
    ...gates.map((pair) => ({ type: 'gates', pair }) as const),
  ];

  return things.sort((first, second) => distanceOf(second) - distanceOf(first));
}
