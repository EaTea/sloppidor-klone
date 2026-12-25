/**
 * The numbers shown over the game: health, kills and wave at the top, a boss's
 * name and health under them while one lives, and the weapon's name and stats at
 * the bottom. Plain HTML rather than canvas, so it stays
 * sharp, can be read by assistive technology and tested.
 */
import { bossIn } from './rules/bosses';
import { DEMONS } from './rules/demons';
import type { GameState } from './rules/game';
import { WEAPONS } from './rules/weapons';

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
  bossName: 'boss-name',
} as const;

type HudName = keyof typeof ELEMENT_IDS;

const HUD_NAMES = Object.keys(ELEMENT_IDS) as HudName[];

/**
 * The words that go into the page, how full the health bar is, and how much of a
 * boss's health is left in whole percent; null when there is no boss.
 */
export type HudText = Record<HudName, string> & {
  healthBarWidth: string;
  bossPercent: number | null;
};

/** The page elements they are written into. */
export type HudElements = Record<HudName, HTMLElement> & {
  healthBar: HTMLElement;
  /** The boss's name and bar together, hidden while no boss lives. */
  boss: HTMLElement;
  bossTrack: HTMLElement;
  bossBar: HTMLElement;
};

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

  return {
    ...Object.fromEntries(found),
    healthBar: findElement(page, 'health-bar'),
    boss: findElement(page, 'boss'),
    bossTrack: findElement(page, 'boss-track'),
    bossBar: findElement(page, 'boss-bar'),
  } as HudElements;
}

/** Converts game values to what is shown. */
export function toHudText(state: GameState): HudText {
  const { kind, stats } = state.weapon;
  const weapon = WEAPONS[kind];
  const boss = bossIn(state.demons);

  return {
    health: String(state.hero.health),
    healthBarWidth: `${(state.hero.health / state.modifiers.maxHealth) * 100}%`,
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
    bossName: boss ? DEMONS[boss.kind].boss!.name : '',
    // Rounded up, so that a boss still standing never shows an empty bar.
    bossPercent: boss ? Math.ceil((Math.max(0, boss.health) / boss.fullHealth) * 100) : null,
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
  writeBossBar(elements, text.bossPercent);
}

/** Shows or hides the boss's bar and sets how full it is. */
function writeBossBar(elements: HudElements, percent: number | null): void {
  if (elements.boss.hidden !== (percent === null)) {
    elements.boss.hidden = percent === null;
  }
  const value = String(percent ?? 0);
  if (elements.bossTrack.getAttribute('aria-valuenow') !== value) {
    elements.bossTrack.setAttribute('aria-valuenow', value);
    elements.bossBar.style.width = `${value}%`;
  }
}
