/**
 * What it takes to draw one kind of demon. demons.ts sets up the pose and calls
 * the kind's look; the looks of the special demons are in specialDemons.ts.
 *
 * A look draws in units of the demon's radius, with (0, 0) between the feet and
 * negative y upwards.
 */
import type { Demon, DemonTraits } from '../rules/demons';

/** How one demon stands in the frame being drawn. */
export interface DemonPose {
  demon: Readonly<Demon>;
  /** True while it shows a hit: everything coloured turns pale. */
  isFlashing: boolean;
  /** The swing of its walk, -1 to 1; 0 while it stands or motion is held. */
  step: number;
  /**
   * How far a wind-up has got, from 0 (not winding up) to 1. For people who ask
   * for less motion it is 1 for the whole wind-up, so that nothing swells.
   */
  windUp: number;
  /** True for the moment its eyes are shut. */
  blink: boolean;
  /**
   * The run's numbers for what demons do. A look of a kind drawn from a stored
   * picture must not read these unless demons.ts puts them in the picture's key.
   */
  traits: Readonly<DemonTraits>;
  /** A colour of the demon's own, or pale while it shows a hit. */
  tint: (colour: string) => string;
}

/** What tells a kind apart, besides its size (which is in the rules). */
export interface DemonLook {
  draw: (context: CanvasRenderingContext2D, pose: Readonly<DemonPose>) => void;
  /** Where the health bar goes, in radii up; absent for demons too frail for one. */
  healthBarHeight?: number;
}
