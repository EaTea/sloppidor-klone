/**
 * The numbers shown over the game: health, kills and wave at the top, the
 * weapon's name and stats at the bottom. Plain HTML rather than canvas, so it stays sharp, can be
 * read by assistive technology and tested.
 */
import type { GameState } from './rules/game';
import { WEAPONS } from './rules/weapons';
import { HERO_MAX_HEALTH } from './rules/world';

/** The id in index.html of the element each value is written into. */
const ELEMENT_IDS = {
  health: 'health',
  kills: 'kills',
  wave: 'wave',
  weapon: 'weapon-name',
  shotsLabel: 'shots-label',
  specialLabel: 'special-label',
  damage: 'damage',
  fireRate: 'fire-rate',
  shotsAtOnce: 'shots-at-once',
  pierce: 'pierce',
} as const;

type HudName = keyof typeof ELEMENT_IDS;

const HUD_NAMES = Object.keys(ELEMENT_IDS) as HudName[];

/** The words that go into the page, and how full the health bar is. */
export type HudText = Record<HudName, string> & { healthBarWidth: string };

/** The page elements they are written into. */
export type HudElements = Record<HudName, HTMLElement> & { healthBar: HTMLElement };

/** Finds one element, failing loudly if index.html and the code disagree. */
function findElement(page: Document, id: string): HTMLElement {
  const element = page.getElementById(id);
  if (!element) {
    throw new Error(`index.html is missing the #${id} element.`);
  }
  return element;
}

/** Finds the display's elements. Called once by src/main.ts. */
export function findHudElements(page: Document): HudElements {
  const found = HUD_NAMES.map((name) => [name, findElement(page, ELEMENT_IDS[name])] as const);

  return { ...Object.fromEntries(found), healthBar: findElement(page, 'health-bar') } as HudElements;
}

/** Converts game values to what is shown. */
export function toHudText(state: GameState): HudText {
  const { kind, stats } = state.weapon;
  const weapon = WEAPONS[kind];

  return {
    health: String(state.hero.health),
    healthBarWidth: `${(state.hero.health / HERO_MAX_HEALTH) * 100}%`,
    // The first wave is a second away when a run starts, but "Wave 0" reads oddly.
    kills: String(state.kills),
    wave: String(Math.max(1, state.waveNumber)),
    weapon: weapon.name,
    shotsLabel: weapon.shotsLabel,
    specialLabel: weapon.specialLabel,
    damage: String(stats.damage),
    fireRate: stats.shotsPerSecond.toFixed(1),
    shotsAtOnce: String(stats.shotsPerVolley),
    pierce: weapon.specialText(stats),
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
  if (elements.healthBar.style.width !== text.healthBarWidth) {
    elements.healthBar.style.width = text.healthBarWidth;
  }
}
