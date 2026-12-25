/**
 * What flies off each kind of demon when it is hit and killed, so that the bits
 * say what was struck. Read by effects.ts. No kind throws the magenta of enemy
 * shots, and only the splitter's family the splitter's colour.
 */
import type { DemonKind } from '../rules/demons';
import { BONE, FIRE, INK, SLIME } from './colours';
import type { ParticleShape } from './particleBursts';

/** One sort of bit: its outline and colour. */
export interface Bit {
  shape: ParticleShape;
  colour: string;
}

/** What a kind throws off. */
export interface HitStyle {
  /** Knocked off by a hit that it survives. */
  hit: Bit;
  /** Most of what a kill scatters, and the rest. */
  body: Bit;
  extra: Bit;
  /** The ring that pops where it dies. */
  popColour: string;
}

const BONE_SHARD: Bit = { shape: 'shard', colour: BONE };

/** A hooded demon: splinters of its own colour and shards of bone. */
const hooded = (colour: string): HitStyle => ({
  hit: BONE_SHARD,
  body: { shape: 'splinter', colour },
  extra: BONE_SHARD,
  popColour: BONE,
});

/** Iron and stone: struck, it throws sparks. */
const ironclad = (colour: string): HitStyle => ({
  hit: { shape: 'spark', colour: '#ffe27a' },
  body: { shape: 'splinter', colour },
  extra: { shape: 'spark', colour: FIRE },
  popColour: BONE,
});

/** Slime: gobs, whatever happens to it. */
const SLIMY: HitStyle = {
  hit: { shape: 'glob', colour: SLIME },
  body: { shape: 'glob', colour: SLIME },
  extra: { shape: 'glob', colour: SLIME },
  popColour: '#fbffc4',
};

export const HIT_STYLES: Record<DemonKind, HitStyle> = {
  grunt: hooded(INK),
  runner: hooded('#6230a8'),
  brute: hooded('#17384f'),
  shieldBearer: ironclad('#4f6070'),
  splitter: SLIMY,
  splitling: SLIMY,
  spitter: hooded(INK),
  summoner: {
    hit: BONE_SHARD,
    body: { shape: 'splinter', colour: '#12664c' },
    extra: { shape: 'spark', colour: '#ffe27a' },
    popColour: '#ffe27a',
  },
  bonecaller: { ...hooded('#a4511c'), hit: BONE_SHARD },
  bulwark: ironclad('#4d4a5c'),
  ossuaryKing: hooded('#3d1470'),
};
