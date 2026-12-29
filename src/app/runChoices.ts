/**
 * What the player has chosen to take into a run besides the loadout. src/main.ts
 * makes it from what is remembered and bought, and hands it to the panel's words
 * (panelText.ts) and to the unlock screen (unlockPanel.ts).
 */
import type { RelicKind } from '../rules/relics';
import type { VowKind } from '../rules/vows';
import type { WeaponKind } from '../rules/weapons';

/**
 * The relics carried and the vows taken, each already allowed by what is bought,
 * and the bought weapons that gates may offer too.
 */
export interface RunChoices {
  relics: readonly RelicKind[];
  vows: readonly VowKind[];
  offeredWeapons: readonly WeaponKind[];
}

/** For a page whose runs take nothing. */
export const NO_CHOICES: RunChoices = { relics: [], vows: [], offeredWeapons: [] };
