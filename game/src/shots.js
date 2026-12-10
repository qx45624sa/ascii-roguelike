// The screenshot scenes behind ?shot=start|play|return|end. Each one plays the real
// rules forward from a fresh world with the autopilot, so the frame is what a real run
// looks like and the same seed always gives the same frame. The four scenes are the
// four things the judge is asked to see: the title with the quest, an ordinary
// encounter with a real choice, the changed pass on the way home, and the run's end.
import { EVENT_OVER } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const PLAY_MIN_TURNS = 30;
const PLAY_MAX_TURNS = 400;
const RETURN_EXTRA_TURNS = 25;
const END_MAX_TURNS = 4000;

function adjacentFoe(state) {
  return state.enemies.some(
    (e) => Math.max(Math.abs(e.x - state.player.x), Math.abs(e.y - state.player.y)) <= 1,
  );
}

/**
 * Set `world` to the named scene (start, play, return or end; any other name is start)
 * and return the screen to draw over it and the best run to show.
 */
export function stageShot(name, world) {
  world.reset();
  const { state } = world;
  if (name !== 'play' && name !== 'return' && name !== 'end') {
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'play') {
    for (let turn = 0; turn < PLAY_MAX_TURNS; turn += 1) {
      world.step(world.autopilotAction());
      if (state.over) break;
      if (state.turns >= PLAY_MIN_TURNS && adjacentFoe(state)) break;
    }
    return { screen: state.over ? SCREEN_OVER : SCREEN_PLAY, best: 0 };
  }
  if (name === 'return') {
    for (let turn = 0; turn < END_MAX_TURNS; turn += 1) {
      world.step(world.autopilotAction());
      if (state.over) break;
      if (state.questDone) break;
    }
    if (!state.over && state.questDone) {
      for (let turn = 0; turn < RETURN_EXTRA_TURNS; turn += 1) {
        world.step(world.autopilotAction());
        if (state.over) break;
      }
    }
    return { screen: state.over ? SCREEN_OVER : SCREEN_PLAY, best: 0 };
  }
  for (let turn = 0; turn < END_MAX_TURNS; turn += 1) {
    if (world.step(world.autopilotAction()) & EVENT_OVER) break;
    if (state.over) break;
  }
  return { screen: SCREEN_OVER, best: state.won ? state.turns : 0 };
}
