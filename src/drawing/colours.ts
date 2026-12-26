/** The palette, and blending between colours. */

/** A colour as red, green and blue, each 0 to 255. */
export type Colour = readonly [number, number, number];

/** Off-white of bone: the hero's cloak and the shots. */
export const BONE = '#f6e7cf';
/** Near-black used for outlines and dark shapes. */
export const INK = '#1c0509';
/** The teal of the crossbow's limbs and of upgrade gates. */
export const TEAL = '#3fd0b4';

/** The warm gold of flying bones, their trails and the count they light up. */
export const GOLD = '#ffd34d';

/** The violet of a gate with a special upgrade. */
export const VIOLET = '#54247e';

/** The orange of fire in a flask and its burst. */
export const FIRE = '#ffb52e';

/** The sickly yellow-green of the splitter and its splitlings, and nothing else. */
export const SLIME = '#b4d60f';

/** The hot magenta of what demons spit. No shot of the hero's has it. */
export const VENOM = '#ff2fa0';

/** The light at the far end, which distant stone fades into. */
export const GLOW: Colour = [255, 92, 48];

/**
 * A CSS colour part of the way from `from` to `to`: 0 gives `from`, 1 gives
 * `to`. Used to fade the corridor into the far glow.
 */
export function mixColours(from: Colour, to: Colour, amount: number): string {
  const channels = from.map((value, index) =>
    Math.round(value + ((to[index] ?? value) - value) * amount),
  );

  return `rgb(${channels.join(',')})`;
}

/**
 * A colour written as `#rrggbb`, part of the way to bone: 0 leaves it, 1 makes
 * it bone. For a boss being hit.
 */
export function paler(colour: string, amount: number): string {
  const channelsOf = (hex: string): Colour =>
    [1, 3, 5].map((at) => Number.parseInt(hex.slice(at, at + 2), 16)) as unknown as Colour;

  return mixColours(channelsOf(colour), channelsOf(BONE), amount);
}
