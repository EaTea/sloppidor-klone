/**
 * Shots fired by demons, which the hero has to dodge. They fly straight down the
 * corridor: gates and the hero's own shots do not affect them. Demons make them
 * in their `act` hook, game.ts keeps them in the state and moves them here.
 *
 * No demon fires yet, so drawing/ has nothing that draws them.
 */
import type { GameEvent } from './events';

/** Half the hero's width, in world units, as far as enemy shots are concerned. */
export const HERO_HALF_WIDTH = 0.08;

/** One demon's shot in flight. */
export interface EnemyShot {
  x: number;
  distance: number;
  /** World units a second towards the hero. */
  speed: number;
  /** Damage to the player if it hits, before the loadout softens it. */
  hurt: number;
  /** Half its width, in world units. */
  radius: number;
}

/**
 * Moves every enemy shot on by a step. One that reaches the hero's line is gone,
 * and is reported if the hero was in its way. Returns the ones still flying.
 * Changes the shots in place. Called by game.ts, which takes the hurt off the
 * hero's health.
 */
export function moveEnemyShots(
  shots: readonly EnemyShot[],
  heroX: number,
  secondsPassed: number,
  events: GameEvent[],
): EnemyShot[] {
  return shots.filter((shot) => {
    shot.distance -= shot.speed * secondsPassed;
    if (shot.distance > 0) {
      return true;
    }

    if (Math.abs(shot.x - heroX) <= shot.radius + HERO_HALF_WIDTH) {
      events.push({ type: 'enemyShotHitHero', x: shot.x, hurt: shot.hurt });
    }
    return false;
  });
}
