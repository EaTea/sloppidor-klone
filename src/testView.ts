/**
 * A tiny read-only view of the game, written as data attributes on the canvas.
 * IT EXISTS FOR THE END-TO-END TESTS: a canvas is only pixels, so without it a
 * test cannot tell where the hero is. Nothing in the game reads it back.
 */
import type { GameState } from './rules/game';

/** The attribute values, as the strings that go into the page. */
export interface TestViewAttributes {
  /** `data-hero-x`: the hero's x to two decimals. */
  heroX: string;
  /** `data-shots-fired`: volleys fired since the page loaded. */
  shotsFired: string;
}

/** Converts game values to their written form. */
export function toTestViewAttributes(state: GameState, shotsFired: number): TestViewAttributes {
  // Adding 0 turns "-0.00" into "0.00".
  const roundedX = Math.round(state.hero.x * 100) / 100 + 0;

  return { heroX: roundedX.toFixed(2), shotsFired: String(shotsFired) };
}

/** Writes the view onto the canvas. Called by src/main.ts every frame. */
export function writeTestView(canvas: HTMLCanvasElement, attributes: TestViewAttributes): void {
  canvas.dataset['heroX'] = attributes.heroX;
  canvas.dataset['shotsFired'] = attributes.shotsFired;
}
