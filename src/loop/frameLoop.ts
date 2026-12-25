/** Connects `planFrame` to the browser's animation frames. */
import { planFrame, stepFraction } from './fixedStep';

/**
 * Runs for as long as the page is open: each animation frame, calls `tick` once
 * per rules step that is due, then `draw` once, telling it what fraction of a
 * step is left over. Started by src/main.ts.
 */
export function startFrameLoop(tick: () => void, draw: (fraction: number) => void): void {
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

    draw(stepFraction(carriedSeconds));
    requestAnimationFrame(onFrame);
  };

  requestAnimationFrame(onFrame);
}
