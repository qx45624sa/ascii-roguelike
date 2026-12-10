// Boot and the one loop: the game is turn-based, so each queued keypress is one turn
// and the world only moves when the player does. The game moves between four screens:
// title, play, paused and game over.
//
// ?seed=N fixes the mountain. ?shot=start|play|return|end (with &seed=N) stages that
// scene instead of running the loop, paints it twice and sets window.__shotReady for a
// screenshot.
import { BEST_KEY } from './config.js';
import { createWorld, EVENT_HIT, EVENT_OVER } from './world.js';
import { ACTION_CONFIRM, ACTION_DRINK, ACTION_PAUSE, ACTION_WAIT, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(seed);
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
    renderer.draw(world.state, scene.screen, scene.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput();
  let screen = SCREEN_TITLE;
  let best = readBest();

  // Screen readers (and anyone watching the page's text) hear the screen changes and each hit.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    screen = SCREEN_PLAY;
    announce(`Playing. Seed ${world.state.seed}. ${world.state.questName}.`);
  }

  function endGame() {
    screen = SCREEN_OVER;
    if (world.state.won && (best === 0 || world.state.turns < best)) {
      best = world.state.turns;
      saveBest(best);
    }
    announce(world.state.outcome);
  }

  function frame() {
    requestAnimationFrame(frame);
    const action = input.takeAction();
    if (!action) {
      renderer.draw(world.state, screen, best);
      return;
    }
    if (action.type === ACTION_CONFIRM) {
      if (screen === SCREEN_TITLE || screen === SCREEN_OVER) startGame();
      else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      }
      renderer.draw(world.state, screen, best);
      return;
    }
    if (action.type === ACTION_PAUSE) {
      if (screen === SCREEN_PLAY) {
        screen = SCREEN_PAUSED;
        announce('Paused.');
      } else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      }
      renderer.draw(world.state, screen, best);
      return;
    }
    if (screen !== SCREEN_PLAY) {
      renderer.draw(world.state, screen, best);
      return;
    }
    let events = 0;
    if (action.type === ACTION_DRINK) events = world.step({ type: 'drink' });
    else if (action.type === ACTION_WAIT) events = world.step({ type: 'wait' });
    else if (action.type === 'move') events = world.step({ type: 'move', dx: action.dx, dy: action.dy });
    if (events & EVENT_OVER) endGame();
    else if (events & EVENT_HIT) announce(world.state.log[world.state.log.length - 1] ?? '');
    renderer.draw(world.state, screen, best);
  }

  // Leaving the tab pauses a running game rather than letting the mountain wait unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('When the Mountain Calls. Press Space or click to climb.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
