/** The words for what a gate offers, on the gate and when it is taken. Pure. */
import type { UpgradeKind } from '../rules/upgrades';

/** How one kind of upgrade is written. */
interface Wording {
  /** Follows the number. */
  unit: string;
  one: string;
  many: string;
}

const WORDINGS: Record<UpgradeKind, Wording> = {
  damage: { unit: '', one: 'damage', many: 'damage' },
  fireRate: { unit: '%', one: 'fire rate', many: 'fire rate' },
  shots: { unit: '', one: 'shot', many: 'shots' },
  pierce: { unit: '', one: 'pierce', many: 'pierce' },
  health: { unit: '', one: 'health', many: 'health' },
};

/** The signed number, such as "+12%" or "−3" (with a true minus sign). */
export function amountText(kind: UpgradeKind, amount: number): string {
  const sign = amount < 0 ? '−' : '+';

  return `${sign}${Math.abs(amount)}${WORDINGS[kind].unit}`;
}

/** What the number counts, singular or plural to match it. */
export function upgradeName(kind: UpgradeKind, amount: number): string {
  return Math.abs(amount) === 1 ? WORDINGS[kind].one : WORDINGS[kind].many;
}
