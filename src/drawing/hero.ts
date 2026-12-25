/**
 * The hero, seen from behind: a cloak that billows as they run, a helmet and the
 * weapon held on the right, with its flash (muzzleFlash.ts).
 */
import type { WeaponKind } from '../rules/weapons';
import { clamp } from '../rules/world';
import { BONE, INK } from './colours';
import { drawHeldWeapon } from './heldWeapons';
import { drawMuzzleFlash } from './muzzleFlash';
import { project, type View } from './projection';
import { fillOval, fillPolygon } from './shapes';

/** The cloak: its lit left side, its shaded right, its edge, and when hurt. */
const CLOAK_LIT = '#fff7e8';
const CLOAK_SHADE = '#d9bfa0';
const HURT_CLOAK = '#ff9a7a';
const HURT_SHADE = '#e0624a';

/** How the hero should look in one frame. */
export interface HeroPose {
  weapon: WeaponKind;
  x: number;
  /** Where the hero is heading, which the body leans towards. */
  targetX: number;
  /** 0 to 1: how much of the last shot's kick is left. */
  recoil: number;
  /** Time used for the running motion; hold it still to stop the motion. */
  runSeconds: number;
  /** 0 to 1: how much of the last hurt is left, which colours the cloak. */
  hurt: number;
  /** True for people who ask for less motion: no flinch. */
  calm: boolean;
}

/** The cloak, its hem rippling with the run and trailing behind a sideways move. */
function drawCloak(
  context: CanvasRenderingContext2D,
  { runSeconds, hurt }: Readonly<HeroPose>,
  sway: number,
): void {
  const isHurt = hurt > 0.3;
  /** How far a corner of the hem has lifted, each a little after the one before. */
  const ripple = (index: number): number =>
    runSeconds === 0 ? 0 : Math.sin(runSeconds * 13 - index * 1.3) * 0.11;
  const hem = Array.from({ length: 5 }, (_unused, index) => ({
    x: 0.98 - sway * 1.2 - (index + 1) * 0.327,
    y: (index % 2 === 0 ? -0.46 : -0.2) + ripple(index + 1),
  }));
  const right = { x: 1 - sway * 1.3, y: -0.24 + ripple(0) };
  const left = { x: -1 - sway * 1.3, y: -0.24 + ripple(6) };
  const outline = [
    { x: -0.42, y: -1.76 },
    { x: 0.42, y: -1.76 },
    right,
    ...hem,
    left,
  ];

  context.strokeStyle = INK;
  context.lineWidth = 0.17;
  context.lineJoin = 'round';
  context.beginPath();
  for (const corner of outline) {
    context.lineTo(corner.x, corner.y);
  }
  context.closePath();
  context.stroke();
  fillPolygon(context, isHurt ? HURT_CLOAK : BONE, outline);
  // Light down the left, shade down the right, and the fold between.
  fillPolygon(context, isHurt ? HURT_CLOAK : CLOAK_LIT, [
    { x: -0.42, y: -1.76 },
    { x: -0.15, y: -1.76 },
    { x: -0.55 - sway, y: -0.45 },
    left,
  ]);
  fillPolygon(context, isHurt ? HURT_SHADE : CLOAK_SHADE, [
    { x: 0.05, y: -1.76 },
    { x: 0.42, y: -1.76 },
    right,
    { x: 0.45 - sway, y: -0.4 + ripple(2) },
    { x: -sway, y: -0.45 },
  ]);
}

/**
 * Draws the hero on the hero's line. Everything inside is drawn in units of the
 * hero's size, with (0, 0) between the feet and negative y upwards.
 */
export function drawHero(context: CanvasRenderingContext2D, view: View, pose: HeroPose): void {
  const feet = project(view, pose.x, 0);
  const size = view.halfWidth * 0.15;
  const sway = clamp(pose.targetX - pose.x, -0.3, 0.3);
  const run = Math.sin(pose.runSeconds * 11);
  // Knocked back and squashed by a hit, which eases off.
  const flinch = pose.calm ? 0 : pose.hurt;

  fillOval(context, '#1c050966', feet, size * 1.1, size * 0.3); // shadow

  context.save();
  context.translate(feet.x, feet.y - Math.abs(run) * size * 0.1 + flinch * size * 0.25);
  context.rotate(sway * 0.5);
  context.scale(size * (1 + flinch * 0.08), size * (1 - flinch * 0.1));

  // Legs, stepping in turn.
  context.fillStyle = INK;
  context.fillRect(-0.45, -0.45 + run * 0.12, 0.32, 0.45);
  context.fillRect(0.13, -0.45 - run * 0.12, 0.32, 0.45);

  // The weapon, which kicks back (down the screen) after a shot.
  drawHeldWeapon(context, pose.weapon, pose.recoil * 0.3);
  drawMuzzleFlash(context, pose.weapon, pose.recoil);

  drawCloak(context, pose, sway);

  // Helmet with its crossed bands and a glint.
  fillOval(context, INK, { x: 0, y: -2 }, 0.52, 0.56);
  fillOval(context, '#4a1c26', { x: -0.12, y: -2.12 }, 0.3, 0.32);
  context.fillStyle = BONE;
  context.fillRect(-0.48, -2.02, 0.96, 0.13);
  context.fillRect(-0.07, -2.6, 0.14, 0.6);

  context.restore();
}
