/**
 * Entry point, loaded by index.html. Creates the game and connects its parts:
 *
 *   input --> rules (advanceGame) --> events --> effects
 *                      |                            |
 *                      +-----------> drawing <------+
 */
import { createEffects, updateEffects } from './drawing/effects';
import { createRenderer, viewOfCanvas } from './drawing/renderer';
import { createInputState, readInput } from './input/inputState';
import { listenForInput } from './input/listeners';
import { startFrameLoop } from './loop/frameLoop';
import { advanceGame, createGame } from './rules/game';
import { TICK_SECONDS } from './rules/world';
import { toTestViewAttributes, writeTestView } from './testView';

const canvas = document.querySelector<HTMLCanvasElement>('#game-canvas');
if (!canvas) {
  throw new Error('index.html is missing the #game-canvas element.');
}

const game = createGame();
const input = createInputState();
const effects = createEffects();
const render = createRenderer(canvas);
let shotsFired = 0;

listenForInput(canvas, input, {
  heroX: () => game.hero.x,
  heroLine: () => viewOfCanvas(canvas),
});

startFrameLoop(
  // One rules step.
  () => {
    const events = advanceGame(game, readInput(input, game.hero.x), TICK_SECONDS);
    updateEffects(effects, events, TICK_SECONDS);
    shotsFired += events.filter((event) => event.type === 'shotFired').length;
  },
  // One picture.
  () => {
    render(game, effects);
    writeTestView(canvas, toTestViewAttributes(game, shotsFired));
  },
);
