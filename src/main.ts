/**
 * Entry point, loaded by index.html. Creates the game and connects its parts:
 *
 *   input --> rules (advanceGame) --> events --> effects
 *                      |                |           |
 *                      |                |runEnded   |
 *                      |                v           |
 *   buttons, keys --> flow (title, playing, ...)    |
 *   (events also go to sound: sound/gameSound.ts)   |
 *                      |                |           |
 *                      |                v           v
 *                      |              panel      drawing
 *                      +---------------------------->
 *
 * Drawing does not show the state as it is but a picture blended between the
 * last two steps (drawing/smoothMotion.ts), so that motion is smooth on screens
 * faster than the rules.
 *
 * The unlock screen (app/unlockPanel.ts) buys with the saved bones, and what is
 * bought joins the loadout choice. It also chooses the relics carried, which are
 * remembered and go into each ordinary run.
 *
 * The rules only run while the flow says `playing`. When a run ends, it is also
 * counted towards the best scores and its bones are saved; the panel then shows
 * both.
 */
import type { BestScoresUpdate } from './app/bestScores';
import { loadBestScores, recordFinishedRun } from './app/bestScoresStorage';
import { allowedCarried, toggleCarried } from './app/carriedRelics';
import {
  loadCarriedRelics,
  refreshCarriedRelics,
  saveCarriedRelics,
} from './app/carriedRelicsStorage';
import { screenBehind, transition, type FlowAction, type Screen } from './app/flow';
import { listenForFlow } from './app/flowListeners';
import { createLoadoutPicker } from './app/loadoutPicker';
import { loadLoadoutChoice, saveLoadoutChoice } from './app/loadoutStorage';
import { findPanelElements, showScreen } from './app/panel';
import { toPanelText } from './app/panelText';
import {
  buyWithBones,
  loadProgress,
  recordRunBones,
  refreshProgress,
} from './app/progressStorage';
import { listenForSound } from './app/soundControls';
import { loadSoundChoice, saveSoundChoice } from './app/soundStorage';
import { buyNewsOf, carryNewsOf, createUnlockList } from './app/unlockPanel';
import { openLoadouts, relicSlots, UNLOCKS, type UnlockKind } from './app/unlocks';
import { parseBoss } from './bossChoice';
import { createEffects } from './drawing/effects';
import { stepEffects } from './drawing/effectsStep';
import { createRenderer, viewOfCanvas } from './drawing/renderer';
import {
  blendPicture,
  createMotionMemory,
  holdParticles,
  holdWorld,
  rememberWorld,
} from './drawing/smoothMotion';
import { findHudElements, toHudText, writeHud } from './hud';
import { createInputState, readInput, releaseEverything, resetInput } from './input/inputState';
import { listenForInput } from './input/listeners';
import { startFrameLoop } from './loop/frameLoop';
import { advanceGame, createGame } from './rules/game';
import { DEFAULT_LOADOUT, LOADOUTS, type LoadoutKind } from './rules/loadouts';
import { setupWithRelics, type RelicKind } from './rules/relics';
import { WEAPONS } from './rules/weapons';
import { TICK_SECONDS } from './rules/world';
import { chooseSeed, parseSeed } from './seed';
import { createGameSound } from './sound/gameSound';
import { createBrowserContext, createSoundPlayer } from './sound/soundPlayer';
import { toTestViewAttributes, writeTestView } from './testView';
import { parseWeapon } from './weaponChoice';

const canvas = document.querySelector<HTMLCanvasElement>('#game-canvas');
if (!canvas) {
  throw new Error('index.html is missing the #game-canvas element.');
}

const hud = findHudElements(document);
const panel = findPanelElements(document);
const input = createInputState();
const render = createRenderer(canvas);
const motion = createMotionMemory();
let shotsFired = 0;

/** A weapon the address asks to try; it replaces the loadout choice. */
const tryWeapon = parseWeapon(window.location.search);
const weaponNote =
  tryWeapon &&
  `Trying the ${WEAPONS[tryWeapon].name} from the address: no loadout, perk or drawback.`;
/** A boss the address asks to try, which then comes almost at once. */
const tryBoss = parseBoss(window.location.search) ?? undefined;
// A function, because a browser that blocks storage may throw on this access.
const storage = () => window.localStorage;
/** A run that tries something from the address is no measure of the game. */
const runsCount = tryWeapon === null && tryBoss === undefined;
/** The best scores, and what the last run changed in them. */
let record: BestScoresUpdate = {
  bests: loadBestScores(storage),
  newMostKills: false,
  newFastestWin: false,
};
/** A seed from the address could be picked for its bones and played again. */
const givesBones = runsCount && parseSeed(window.location.search) === null;
/** The bones saved, and what the last run added. */
let savings = loadProgress(storage);
const openAtStart = openLoadouts(savings.progress.unlocked);
const rememberedLoadout = loadLoadoutChoice(storage);
// One that has not been bought cannot be started, so the default stands in. What
// is stored is left as it is.
let chosenLoadout = openAtStart.includes(rememberedLoadout) ? rememberedLoadout : DEFAULT_LOADOUT;

/** Oldest first. Not to be trusted until `allowedCarried` has seen it. */
let rememberedRelics = loadCarriedRelics(storage);

const sound = createGameSound(
  createSoundPlayer(createBrowserContext),
  loadSoundChoice(storage),
  (isOn) => saveSoundChoice(storage, isOn),
);
const soundButton = document.querySelector<HTMLElement>('#sound');
if (!soundButton) {
  throw new Error('index.html is missing the #sound element.');
}

/** The relics the next run carries, going by what is bought. */
function carriedRelics(): RelicKind[] {
  // A run that gives no bones carries no relics either: a seed from the address
  // must give everyone the same run.
  return givesBones ? allowedCarried(rememberedRelics, savings.progress.unlocked) : [];
}

/** A new game and no leftover effects: everything that belongs to one run. */
function createRun() {
  const relics = carriedRelics();

  return {
    // Kept with the run, as the choice may change once it is over.
    relics,
    game: createGame(
      chooseSeed(window.location.search, Math.random),
      tryWeapon ?? LOADOUTS[chosenLoadout],
      tryBoss,
      setupWithRelics(relics),
    ),
    // Particles and shake are decoration, so their chance needs no seed.
    effects: createEffects(Math.random, givesBones),
  };
}

let screen: Screen = 'title';
// Until the first run starts, this one is what is drawn behind the title.
let run = createRun();

/** Shows the panel that goes with the present screen, or none. */
function showPresentScreen(): void {
  const text = toPanelText(
    screen,
    run.game,
    runsCount ? record : null,
    givesBones ? savings : null,
    { ofRun: run.relics, ofNextRun: carriedRelics() },
  );
  showScreen(panel, screen, text, weaponNote);
}

/** Shows what is open to be picked, which buying, here or in another tab, adds to. */
function showLoadouts(): void {
  loadoutPicker.show(openLoadouts(savings.progress.unlocked), chosenLoadout);
}

/** Makes a loadout the one the next run starts with, and remembers it. */
function chooseLoadout(kind: LoadoutKind): void {
  chosenLoadout = kind;
  saveLoadoutChoice(storage, kind);
  // Behind the title the hero shows the choice; a finished run is left alone.
  if (screenBehind(screen) === 'title') {
    run = createRun();
  }
}

/** Remembers what is carried from now on. A finished run keeps what it had. */
function carryRelics(relics: RelicKind[]): void {
  rememberedRelics = relics;
  saveCarriedRelics(storage, relics);
  // As for a loadout: the run waiting behind the title takes up the choice.
  if (screenBehind(screen) === 'title') {
    run = createRun();
  }
}

/** Picks up an owned relic, or puts it down, as pressed on the unlock screen. */
function toggleRelic(relic: RelicKind): void {
  const before = carriedRelics();
  carryRelics(toggleCarried(before, relic, relicSlots(savings.progress.unlocked)));
  const after = carriedRelics();
  unlockList.show(savings.progress, after, relic);
  panel.unlockNews.textContent = carryNewsOf(relic, before, after);
}

/**
 * Buys from the unlock screen, and brings everything on the page up to date. A
 * loadout is also picked and a relic carried, since whoever has just bought one
 * wants to play it.
 */
function buy(kind: UnlockKind): void {
  savings = buyWithBones(storage, savings, kind);
  const before = carriedRelics();
  if (savings.progress.unlocked.includes(kind)) {
    const unlock = UNLOCKS[kind];
    if (unlock.sort === 'Loadout') {
      chooseLoadout(unlock.loadout);
    } else if (unlock.sort === 'Relic' && !before.includes(unlock.relic)) {
      carryRelics(toggleCarried(before, unlock.relic, relicSlots(savings.progress.unlocked)));
    }
  }
  const after = carriedRelics();
  unlockList.show(savings.progress, after);
  showLoadouts();
  // Also puts the focus on Back, as the button pressed is gone. Not on the carry
  // button in its place, which a second Enter would press.
  showPresentScreen();
  panel.unlockNews.textContent = buyNewsOf(kind, savings.progress, before, after);
}

/** Applies something the player or the game did to the app's flow. */
function dispatch(action: FlowAction): void {
  const change = transition(screen, action);
  if (!change) {
    return;
  }

  screen = change.screen;
  if (change.startsNewRun) {
    run = createRun();
    resetInput(input);
    sound.newRun();
  } else {
    // Whatever was held when the game stopped must not carry on afterwards.
    releaseEverything(input);
  }
  if (action === 'openUnlocks') {
    // Another tab may have saved, bought or picked up something since.
    savings = refreshProgress(storage, savings);
    rememberedRelics = refreshCarriedRelics(storage, rememberedRelics);
    if (screenBehind(screen) === 'title') {
      run = createRun();
    }
    unlockList.show(savings.progress, carriedRelics());
    showLoadouts();
  }
  showPresentScreen();
  if (action === 'openUnlocks') {
    // Only now is the list on show, and so able to scroll.
    unlockList.rewind();
  }
  if (action === 'closeUnlocks') {
    // Unseen but still there for a screen reader, and no longer news.
    panel.unlockNews.textContent = '';
    panel.unlocksButton.focus({ preventScroll: true });
  }
}

listenForInput(canvas, input, {
  heroX: () => run.game.hero.x,
  heroLine: () => viewOfCanvas(canvas),
  isSteering: () => screen === 'playing',
});
listenForFlow(panel, dispatch);
listenForSound(soundButton, sound);
const loadoutPicker = createLoadoutPicker(panel.loadoutCards, chooseLoadout);
const unlockList = createUnlockList(panel.unlockList, { buy, toggle: toggleRelic });
showLoadouts();
showPresentScreen();

startFrameLoop(
  // One step of time.
  () => {
    if (screen === 'playing') {
      rememberWorld(motion, run.game);
      const events = advanceGame(run.game, readInput(input, run.game.hero.x), TICK_SECONDS);
      stepEffects(motion, run.effects, events, TICK_SECONDS);
      sound.step(events, run.game);
      shotsFired += events.filter((event) => event.type === 'shotFired').length;
      if (events.some((event) => event.type === 'runEnded')) {
        const { kills, bones, elapsedSeconds, outcome } = run.game;
        // Only here: a run left unfinished is never counted.
        if (runsCount && outcome) {
          record = recordFinishedRun(storage, record.bests, {
            kills,
            seconds: elapsedSeconds,
            outcome,
          });
        }
        if (givesBones && outcome) {
          savings = recordRunBones(storage, savings, { bones, outcome });
        }
        dispatch('runEnded');
      }
    } else if (screenBehind(screen) === 'over') {
      // Let the last flash and burst die away behind the panel.
      holdWorld(motion);
      stepEffects(motion, run.effects, [], TICK_SECONDS);
    } else {
      holdWorld(motion);
      holdParticles(motion);
    }
  },
  // One picture.
  (fraction) => {
    const picture = blendPicture(motion, run.game, run.effects, fraction);
    render(picture.game, picture.effects, screen === 'paused');
    // The numbers, and what steering goes by, are the real ones, not blended.
    writeHud(hud, toHudText(run.game, givesBones, run.effects.bonesGlow));
    writeTestView(canvas, toTestViewAttributes(run.game, shotsFired));
    sound.frame(screen, run.game);
  },
);
