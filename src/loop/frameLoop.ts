/** Connects `planFrame` to the browser's animation frames. */
import { planFrame } from './fixedStep';

/**
 * Runs for as long as the page is open: each animation frame, calls `tick` once
 * per rules step that is due, then `draw` once. Started by src/main.ts.
 */
export function startFrameLoop(tick: () => void, draw: () => void): void {
  let previousTime = performance.now();
  let carriedSeconds = 0;

  /** Handles one animation frame, then asks for the next. */
  const onFrame = (time: number): void => {
    const plan = planFrame(carriedSeconds, (time - previousTime) / 1000);
    previousTime = time;
    carriedSeconds = plan.carriedSeconds;

    for (let count = 0; count < plan.ticks; count += 1) {
      tick();
    }

    draw();
    requestAnimationFrame(onFrame);
  };

  requestAnimationFrame(onFrame);
}
