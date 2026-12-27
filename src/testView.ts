/**
 * A tiny read-only view of the game, written as data attributes on the canvas.
 * IT EXISTS FOR THE END-TO-END TESTS: a canvas is only pixels, so without it a
 * test cannot tell where the hero is. Nothing in the game reads it back.
 */
import type { GameState } from './rules/game';
import { STANDARD_RUN_SETUP, type RunSetup } from './rules/runSetup';

/** The attribute values, as the strings that go into the page. */
export interface TestViewAttributes {
  /** `data-hero-x`: the hero's x to two decimals. */
  heroX: string;
  /** `data-shots-fired`: volleys fired since the page loaded. */
  shotsFired: string;
  /**
   * `data-setup-changes`: the names of the numbers that the run was given other
   * than the standard ones, which is how its relics and vows show; empty with
   * none.
   */
  setupChanges: string;
}

/** The names of what differs from the standard setup, in alphabetical order. */
function setupChangesOf(setup: Readonly<RunSetup>): string {
  const flatten = ({ demonTraits, ...rest }: Readonly<RunSetup>) => ({ ...rest, ...demonTraits });
  const standard = new Map<string, unknown>(Object.entries(flatten(STANDARD_RUN_SETUP)));

  return Object.entries(flatten(setup))
    .filter(([name, value]) => value !== standard.get(name))
    .map(([name]) => name)
    .sort()
    .join(' ');
}

/** Converts game values to their written form. */
export function toTestViewAttributes(state: GameState, shotsFired: number): TestViewAttributes {
  // Adding 0 turns "-0.00" into "0.00".
  const roundedX = Math.round(state.hero.x * 100) / 100 + 0;

  return {
    heroX: roundedX.toFixed(2),
    shotsFired: String(shotsFired),
    setupChanges: setupChangesOf(state.setup),
  };
}

/** Writes the view onto the canvas. Called by src/main.ts every frame. */
export function writeTestView(canvas: HTMLCanvasElement, attributes: TestViewAttributes): void {
  canvas.dataset['heroX'] = attributes.heroX;
  canvas.dataset['shotsFired'] = attributes.shotsFired;
  canvas.dataset['setupChanges'] = attributes.setupChanges;
}
