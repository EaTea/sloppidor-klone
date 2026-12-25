/**
 * A stand-in for the canvas that only notes what it is asked to draw, so that
 * drawing code can be tested without a browser.
 */

/** One call made on the canvas. */
export interface Call {
  name: string;
  values: unknown[];
}

/** Runs some drawing code and returns every call and every colour it used. */
export function recordCalls(draw: (context: CanvasRenderingContext2D) => void): {
  calls: Call[];
  colours: Set<unknown>;
} {
  const calls: Call[] = [];
  const colours = new Set<unknown>();
  const context = new Proxy({} as Record<string, unknown>, {
    get: (properties, name: string) =>
      name in properties
        ? properties[name]
        : (...values: unknown[]) => {
            calls.push({ name, values });
            return { width: 10 };
          },
    set: (properties, name: string, value) => {
      if (name === 'fillStyle' || name === 'strokeStyle') {
        colours.add(value);
      }
      properties[name] = value;
      return true;
    },
  });

  draw(context as unknown as CanvasRenderingContext2D);
  return { calls, colours };
}
