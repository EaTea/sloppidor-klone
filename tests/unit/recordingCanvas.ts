/**
 * A stand-in for the canvas that only notes what it is asked to draw, so that
 * drawing code can be tested without a browser. It remembers what is set on it,
 * such as the colour and opacity, and answers any call with a stand-in that
 * serves as measured text or as a gradient.
 */

/** One call made on the canvas. */
export interface Call {
  name: string;
  values: unknown[];
  /** The `globalAlpha` at the time, if it had been set. */
  alpha: unknown;
  /** The `strokeStyle` at the time, if it had been set. */
  strokeColour: unknown;
  /** The `lineWidth` at the time, if it had been set. */
  lineWidth: unknown;
}

/**
 * Runs some drawing code and returns every call, every colour it used and, of
 * those, the ones it filled with.
 */
export function recordCalls(draw: (context: CanvasRenderingContext2D) => void): {
  calls: Call[];
  colours: Set<unknown>;
  fills: Set<unknown>;
} {
  const calls: Call[] = [];
  const colours = new Set<unknown>();
  const fills = new Set<unknown>();
  const context = new Proxy({} as Record<string, unknown>, {
    get: (properties, name: string) =>
      name in properties
        ? properties[name]
        : (...values: unknown[]) => {
            calls.push({
              name,
              values,
              alpha: properties['globalAlpha'],
              strokeColour: properties['strokeStyle'],
              lineWidth: properties['lineWidth'],
            });
            return {
              width: 10,
              // A gradient's stops are noted among the calls.
              addColorStop: (...stop: unknown[]) => {
                const gradientStop = { name: 'addColorStop', values: stop, alpha: 1 };
                calls.push({ ...gradientStop, strokeColour: '', lineWidth: 1 });
              },
            };
          },
    set: (properties, name: string, value) => {
      if (name === 'fillStyle' || name === 'strokeStyle') {
        colours.add(value);
      }
      if (name === 'fillStyle') {
        fills.add(value);
      }
      properties[name] = value;
      return true;
    },
  });

  draw(context as unknown as CanvasRenderingContext2D);
  return { calls, colours, fills };
}
