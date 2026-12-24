/**
 * The kills and wave shown over the game. Plain HTML rather than canvas, so it
 * stays sharp, can be read by assistive technology and tested.
 */
import type { GameState } from './rules/game';

/** The words that go into the page. */
export interface HudText {
  kills: string;
  wave: string;
}

/** The page elements the words are written into. */
export interface HudElements {
  kills: HTMLElement;
  wave: HTMLElement;
}

/** Converts game values to what is shown. */
export function toHudText(state: GameState): HudText {
  // The first wave is a second away when a run starts, but "Wave 0" reads oddly.
  return { kills: String(state.kills), wave: String(Math.max(1, state.waveNumber)) };
}

/**
 * Writes the display. Called by src/main.ts every frame, so the page is only
 * touched when a value has changed.
 */
export function writeHud(elements: HudElements, text: HudText): void {
  for (const name of ['kills', 'wave'] as const) {
    if (elements[name].textContent !== text[name]) {
      elements[name].textContent = text[name];
    }
  }
}
