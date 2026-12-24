/** Two small canvas helpers shared by the corridor, hero and later demons. */

/** A position on screen, in CSS pixels. */
export interface Point {
  x: number;
  y: number;
}

/** Fills the shape whose corners are `corners`, in order. */
export function fillPolygon(
  context: CanvasRenderingContext2D,
  colour: string,
  corners: readonly Point[],
): void {
  context.fillStyle = colour;
  context.beginPath();
  for (const corner of corners) {
    context.lineTo(corner.x, corner.y);
  }
  context.fill();
}

/** Fills an upright ellipse. */
export function fillOval(
  context: CanvasRenderingContext2D,
  colour: string,
  centre: Point,
  radiusX: number,
  radiusY: number,
): void {
  context.fillStyle = colour;
  context.beginPath();
  context.ellipse(centre.x, centre.y, radiusX, radiusY, 0, 0, Math.PI * 2);
  context.fill();
}
