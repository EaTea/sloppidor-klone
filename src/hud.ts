/**
 * The numbers shown over the game: kills and wave at the top, the weapon's
 * stats at the bottom. Plain HTML rather than canvas, so it stays sharp, can be
 * read by assistive technology and tested.
 */
import type { GameState } from './rules/game';

/** The id in index.html of the element each value is written into. */
const ELEMENT_IDS = {
  kills: 'kills',
  wave: 'wave',
  damage: 'damage',
  fireRate: 'fire-rate',
  shotsAtOnce: 'shots-at-once',
  pierce: 'pierce',
} as const;

type HudName = keyof typeof ELEMENT_IDS;

const HUD_NAMES = Object.keys(ELEMENT_IDS) as HudName[];

/** The words that go into the page. */
export type HudText = Record<HudName, string>;

/** The page elements the words are written into. */
export type HudElements = Record<HudName, HTMLElement>;

/** Finds the display's elements. Called once by src/main.ts. */
export function findHudElements(page: Document): HudElements {
  const found = HUD_NAMES.map((name) => {
    const element = page.getElementById(ELEMENT_IDS[name]);
    if (!element) {
      throw new Error(`index.html is missing the #${ELEMENT_IDS[name]} element.`);
    }
    return [name, element] as const;
  });

  return Object.fromEntries(found) as HudElements;
}

/** Converts game values to what is shown. */
export function toHudText(state: GameState): HudText {
  const { stats } = state.weapon;

  return {
    // The first wave is a second away when a run starts, but "Wave 0" reads oddly.
    kills: String(state.kills),
    wave: String(Math.max(1, state.waveNumber)),
    damage: String(stats.damage),
    fireRate: stats.shotsPerSecond.toFixed(1),
    shotsAtOnce: String(stats.shotsPerVolley),
    pierce: String(stats.pierce),
  };
}

/**
 * Writes the display. Called by src/main.ts every frame, so the page is only
 * touched when a value has changed.
 */
export function writeHud(elements: HudElements, text: HudText): void {
  for (const name of HUD_NAMES) {
    if (elements[name].textContent !== text[name]) {
      elements[name].textContent = text[name];
    }
  }
}
