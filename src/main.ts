/**
 * Entry point, loaded by index.html. Creates the game and connects its parts:
 *
 *   input --> rules (advanceGame) --> events --> effects
 *                      |                            |
 *                      +-----------> drawing <------+
 */
import { createEffects, updateEffects } from './drawing/effects';
import { createRenderer, viewOfCanvas } from './drawing/renderer';
import { toHudText, writeHud } from './hud';
import { createInputState, readInput } from './input/inputState';
import { listenForInput } from './input/listeners';
import { startFrameLoop } from './loop/frameLoop';
import { advanceGame, createGame } from './rules/game';
import { createSeededRandom } from './rules/random';
import { TICK_SECONDS } from './rules/world';
import { parseSeed } from './seed';
import { toTestViewAttributes, writeTestView } from './testView';

const canvas = document.querySelector<HTMLCanvasElement>('#game-canvas');
if (!canvas) {
  throw new Error('index.html is missing the #game-canvas element.');
}

const killsElement = document.querySelector<HTMLElement>('#kills');
const waveElement = document.querySelector<HTMLElement>('#wave');
if (!killsElement || !waveElement) {
  throw new Error('index.html is missing the #kills or #wave element.');
}
const hud = { kills: killsElement, wave: waveElement };

// A seed in the address repeats a run's waves; otherwise every visit differs.
const seed = parseSeed(window.location.search) ?? Math.floor(Math.random() * 2 ** 32);

const game = createGame(createSeededRandom(seed));
const input = createInputState();
// Particles and shake are decoration, so their chance needs no seed.
const effects = createEffects(Math.random);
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
    writeHud(hud, toHudText(game));
    writeTestView(canvas, toTestViewAttributes(game, shotsFired));
  },
);
