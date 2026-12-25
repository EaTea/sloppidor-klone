/**
 * The two letter faces, for words drawn on the canvas. The files are declared in
 * src/styles/base.css, which the HTML parts use too. Every frame is drawn afresh,
 * so a face that arrives late simply shows from the next frame on.
 */

/** Gothic, for names and big words. Has the weight 700 only. */
export const DISPLAY_FONT = "'Grenze Gotisch', Georgia, serif";

/** Its plain sister, for everything else. Has the weights 500 and 700. */
export const TEXT_FONT = 'Grenze, Georgia, serif';
