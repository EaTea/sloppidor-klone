/** The words for what a gate offers, on the gate and when it is taken. Pure. */
import type { UpgradeKind } from '../rules/upgrades';
import { WEAPONS, type WeaponKind } from '../rules/weapons';

/** The signed number, such as "+12%" or "−3" (with a true minus sign). */
export function amountText(kind: UpgradeKind, amount: number): string {
  const sign = amount < 0 ? '−' : '+';

  return `${sign}${Math.abs(amount)}${kind === 'fireRate' ? '%' : ''}`;
}

/**
 * What the number counts, singular or plural to match it, in the words of the
 * weapon it is for: a chain bolt's pierce is a jump, a flask's a wider burst.
 */
export function upgradeName(
  kind: UpgradeKind,
  amount: number,
  weapon: WeaponKind = 'crossbow',
): string {
  if (kind === 'health') {
    return 'health';
  }
  const upgrade = WEAPONS[weapon].upgrades[kind];
  if (!upgrade) {
    return kind;
  }
  return Math.abs(amount) === 1 ? upgrade.one : upgrade.many;
}
