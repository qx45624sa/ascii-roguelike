// Boot and the one loop: one keypress is one turn, and the world answers it. The game
// moves between four screens: title, play, paused and the run's end.
//
// ?seed=N fixes the mountain. ?shot=start|play|return|end (with &seed=N) stages that
// scene instead of running the loop, paints it twice and sets window.__shotReady.
import { BEST_KEY } from './config.js';
import { createRandom } from './random.js';
import { createWorld, resetWorld, stepTurn } from './world.js';
import { ACTION_CONFIRM, ACTION_PAUSE, ACTION_QUAFF, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed), seed);
const renderer = createRenderer(canvas);

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best run then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world, scene.screen, scene.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    resetWorld(world);
    screen = SCREEN_PLAY;
    announce('Playing. The mountain is listening.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    if (world.outcome === 'won' && (best === 0 || world.turns < best)) {
      best = world.turns;
      saveBest(best);
    }
    announce(world.outcome === 'won' ? `Home! Quest done in ${world.turns} turns.` : `The run ends. ${world.cause}`);
  }

  function frame() {
    requestAnimationFrame(frame);
    const actions = input.takeActions();
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) {
      startGame();
    } else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
    if (screen === SCREEN_PLAY) {
      const { move, waited } = input.takeMove();
      if (actions & ACTION_QUAFF) stepTurn(world, 0, 0, 'quaff');
      else if (move[0] !== 0 || move[1] !== 0 || waited) stepTurn(world, move[0], move[1], null);
      if (world.over) endGame();
    }
    renderer.draw(world, screen, best);
  }

  // Leaving the tab pauses a running game rather than letting the mountain move unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('When the Mountain Calls. Press Enter or click to climb.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
