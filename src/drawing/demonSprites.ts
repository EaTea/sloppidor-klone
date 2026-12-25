/**
 * A store of ready-made pictures of demons, so that a late crowd is stamped
 * rather than drawn shape by shape every frame. It is also where each demon gets
 * its edges: a slim dark one (the figure stamped in ink a little to each side,
 * with the figure on top) and, on dark figures, a lit one along the top.
 *
 *   demons.ts --> key (kind, size, step, pose) --found-----> stamp
 *                                             \--missing--> draw, outline, keep
 *
 * A picture is made at one of a ladder of sizes and stretched the rest of the
 * way. Making one costs far more than stamping it, so only a few are made in a
 * frame; past that a picture of the same pose at a nearby size stands in for a
 * moment. renderer.ts makes one store and hands it to demons.ts. Bosses, being
 * alone and glowing, are drawn afresh instead.
 */
import { INK } from './colours';
import { createSpriteCanvas } from './sprites';

/** The room a kind's look needs about its feet, in radii. */
export interface Bounds {
  /** How far to each side. */
  side: number;
  /** How far above the feet. */
  top: number;
}

/** The edges round a kind's figure. */
export interface Outline {
  /** True for a dark edge all round, which keeps figures in a crowd apart. */
  isEdged: boolean;
  /** A thin light along the top of a dark figure, as if lit by the glow behind. */
  rim?: string;
}

/** What it takes to make one picture. */
export interface SpriteRecipe {
  /** Everything that changes how the picture looks, but its size. */
  key: string;
  bounds: Bounds;
  outline: Outline;
  /** Draws the figure with its feet at (0, 0), in units of its radius. */
  draw: (context: CanvasRenderingContext2D) => void;
}

/** Where and how large to stamp one demon. */
export interface Stamp {
  /** Its feet, in CSS pixels. */
  x: number;
  y: number;
  radius: number;
  /** Stretches it sideways and upwards, for breathing and the walk. */
  wide: number;
  tall: number;
}

/** A kept picture, with where the feet are in it. */
interface Sprite {
  picture: HTMLCanvasElement;
  feetX: number;
  feetY: number;
  /** The radius it was drawn at, in picture pixels. */
  radius: number;
}

export interface DemonSprites {
  /** Call before each frame, which allows some new pictures to be made again. */
  newFrame: () => void;
  stamp: (context: CanvasRenderingContext2D, recipe: SpriteRecipe, stamp: Stamp) => void;
}

/**
 * Up to this radius in picture pixels, a picture is made for each whole pixel and
 * copied as it is, which keeps small figures sharp. Above it, sizes go up a
 * ladder, each rung `SIZE_STEP` times the last, and a picture is shrunk to fit.
 */
const EXACT_UP_TO = 24;
const SIZE_STEP = 1.1;
/** The most pictures made in one frame while another can stand in. */
const NEW_PER_FRAME = 1;
/** How far from the size wanted a stand-in may be, as a ratio. */
const STAND_IN_RATIO = 1.3;
/** Room below the feet, in radii. */
const BELOW = 0.3;
/** The most picture pixels kept: about 32 MB. The oldest are dropped past it. */
const MAX_KEPT_PIXELS = 8_000_000;
/** The ways the figure is shifted to make its dark edge. */
const EDGE_OFFSETS = [[-1, 0], [1, 0], [0, -1], [0, 1]] as const;
/** A lit rim on a figure smaller than this many picture pixels would swamp it. */
const SMALLEST_LIT_RADIUS = 16;

/** A new picture the size of `figure`, with the figure flattened to one colour. */
function silhouetteOf(
  figure: HTMLCanvasElement,
  colour: string,
  offsets: readonly (readonly [number, number])[],
  thickness: number,
): HTMLCanvasElement {
  const picture = createSpriteCanvas(figure.width, figure.height);
  const context = picture.getContext('2d')!;
  for (const [x, y] of offsets) {
    context.drawImage(figure, x * thickness, y * thickness);
  }
  // Turns everything stamped so far into one flat shape of the colour.
  context.globalCompositeOperation = 'source-in';
  context.fillStyle = colour;
  context.fillRect(0, 0, picture.width, picture.height);
  context.globalCompositeOperation = 'source-over';

  return picture;
}

/** Draws a figure and its edges into a picture of its own. */
function makeSprite(recipe: SpriteRecipe, radius: number): Sprite {
  const thickness = Math.max(1.4, Math.min(2.5, radius * 0.07));
  const margin = Math.ceil(thickness) + 1;
  const feetX = Math.ceil(recipe.bounds.side * radius) + margin;
  const feetY = Math.ceil(recipe.bounds.top * radius) + margin;

  const figure = createSpriteCanvas(feetX * 2, feetY + BELOW * radius + margin);
  const figureContext = figure.getContext('2d')!;
  figureContext.translate(feetX, feetY);
  figureContext.scale(radius, radius);
  recipe.draw(figureContext);

  const { isEdged, rim } = recipe.outline;
  const picture = isEdged
    ? silhouetteOf(figure, INK, EDGE_OFFSETS, thickness)
    : createSpriteCanvas(figure.width, figure.height);
  const context = picture.getContext('2d')!;
  context.drawImage(figure, 0, 0);

  if (rim && radius >= SMALLEST_LIT_RADIUS) {
    // The figure's shape, less itself moved down: what is left is its top edge.
    const light = silhouetteOf(figure, rim, [[0, 0]], 0);
    const lightContext = light.getContext('2d')!;
    lightContext.globalCompositeOperation = 'destination-out';
    lightContext.drawImage(figure, 0, thickness * 1.3);
    context.drawImage(light, 0, 0);
  }

  return { picture, feetX, feetY, radius };
}

/** The radius, in picture pixels, that a demon of `pixelRadius` is drawn with. */
export function sizeFor(pixelRadius: number): number {
  if (pixelRadius <= EXACT_UP_TO) {
    return Math.max(1, Math.round(pixelRadius));
  }
  // Rounded up, so that a large picture is only ever shrunk, which stays sharp.
  const rungs = Math.ceil(Math.log(pixelRadius / EXACT_UP_TO) / Math.log(SIZE_STEP));

  return EXACT_UP_TO * SIZE_STEP ** rungs;
}

/** An empty store. Called once by renderer.ts. */
export function createDemonSprites(): DemonSprites {
  // A Map keeps its entries in the order they were put in: the oldest first.
  const kept = new Map<string, Sprite>();
  let keptPixels = 0;
  /** The latest picture made of each pose, whatever its size. */
  const latest = new Map<string, Sprite>();
  let madeThisFrame = 0;

  /** The picture for a recipe at about this many picture pixels of radius. */
  function find(recipe: SpriteRecipe, pixelRadius: number): Sprite {
    const radius = sizeFor(pixelRadius);
    const key = `${recipe.key}|${radius.toFixed(2)}`;
    const found = kept.get(key);
    if (found) {
      return found;
    }

    const standIn = latest.get(recipe.key);
    if (
      madeThisFrame >= NEW_PER_FRAME &&
      standIn &&
      Math.max(standIn.radius / radius, radius / standIn.radius) <= STAND_IN_RATIO
    ) {
      return standIn;
    }

    madeThisFrame += 1;
    const sprite = makeSprite(recipe, radius);
    kept.set(key, sprite);
    latest.set(recipe.key, sprite);
    keptPixels += sprite.picture.width * sprite.picture.height;
    for (const [oldKey, old] of kept) {
      if (keptPixels <= MAX_KEPT_PIXELS) {
        break;
      }
      kept.delete(oldKey);
      keptPixels -= old.picture.width * old.picture.height;
    }

    return sprite;
  }

  return {
    newFrame() {
      madeThisFrame = 0;
    },

    stamp(context, recipe, { x, y, radius, wide, tall }) {
      const pixelRatio = context.getTransform().a;
      const sprite = find(recipe, radius * pixelRatio);
      // CSS pixels for each picture pixel; a small figure is not resized at all.
      const isExact =
        sprite.radius <= EXACT_UP_TO && sprite.radius === sizeFor(radius * pixelRatio);
      const scale = isExact ? 1 / pixelRatio : radius / sprite.radius;
      /** A place moved onto a whole pixel, so that an exact copy is not blurred. */
      const snap = (at: number): number =>
        isExact ? Math.round(at * pixelRatio) / pixelRatio : at;

      context.drawImage(
        sprite.picture,
        snap(x - sprite.feetX * scale * wide),
        snap(y - sprite.feetY * scale * tall),
        sprite.picture.width * scale * wide,
        sprite.picture.height * scale * tall,
      );
    },
  };
}
