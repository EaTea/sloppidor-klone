/** The hero, seen from behind: cloak, helmet and the weapon held on the right. */
import type { WeaponKind } from '../rules/weapons';
import { clamp } from '../rules/world';
import { BONE, INK } from './colours';
import { drawHeldWeapon } from './heldWeapons';
import { project, type View } from './projection';
import { fillOval, fillPolygon } from './shapes';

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

  fillOval(context, '#1c050966', feet, size * 1.1, size * 0.3); // shadow

  context.save();
  context.translate(feet.x, feet.y - Math.abs(run) * size * 0.1);
  context.rotate(sway * 0.5);
  context.scale(size, size);

  // Legs, stepping in turn.
  context.fillStyle = INK;
  context.fillRect(-0.45, -0.45 + run * 0.12, 0.32, 0.45);
  context.fillRect(0.13, -0.45 - run * 0.12, 0.32, 0.45);

  // The weapon, which kicks back (down the screen) after a shot.
  drawHeldWeapon(context, pose.weapon, pose.recoil * 0.3);

  // Cloak with a ragged hem that trails behind a sideways move.
  const hem = Array.from({ length: 5 }, (_unused, index) => ({
    x: 0.95 - sway - (index + 1) * 0.316,
    y: index % 2 === 0 ? -0.42 : -0.22,
  }));
  fillPolygon(context, BONE, [
    { x: -0.42, y: -1.75 },
    { x: 0.42, y: -1.75 },
    { x: 0.95 - sway, y: -0.25 },
    ...hem,
    { x: -0.95 - sway, y: -0.25 },
  ]);
  context.strokeStyle = '#c9a98c';
  context.lineWidth = 0.07;
  context.beginPath();
  context.moveTo(0, -1.6);
  context.lineTo(-sway, -0.45);
  context.stroke();

  // Helmet with its crossed bands.
  fillOval(context, INK, { x: 0, y: -2 }, 0.46, 0.5);
  context.fillStyle = BONE;
  context.fillRect(-0.46, -2.02, 0.92, 0.13);
  context.fillRect(-0.07, -2.6, 0.14, 0.6);

  context.restore();
}
