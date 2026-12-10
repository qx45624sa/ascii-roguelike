// Keyboard turns: arrows, WASD and vi keys move; '.' or Space waits a turn; Q drinks a
// draught; P or Escape pauses; Enter starts. One keypress is one turn, never more.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_QUAFF = 4;

const MOVE_KEYS = {
  ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0],
  w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0],
  W: [0, -1], S: [0, 1], A: [-1, 0], D: [1, 0],
  k: [0, -1], j: [0, 1], h: [-1, 0], l: [1, 0],
  K: [0, -1], J: [0, 1], H: [-1, 0], L: [1, 0],
};

export function createInput(element) {
  let dx = 0;
  let dy = 0;
  let wait = false;
  let actions = 0;

  function onKey(event) {
    const move = MOVE_KEYS[event.key];
    if (move) {
      dx = move[0];
      dy = move[1];
      event.preventDefault();
      return;
    }
    if (event.key === '.' || event.key === ' ') {
      wait = true;
      event.preventDefault();
      return;
    }
    if (event.key === 'Enter') actions |= ACTION_CONFIRM;
    else if (event.key === 'p' || event.key === 'P' || event.key === 'Escape') actions |= ACTION_PAUSE;
    else if (event.key === 'q' || event.key === 'Q') actions |= ACTION_QUAFF;
  }

  element.addEventListener('keydown', onKey);
  // A click on the canvas is a confirm, so mouse players can start too.
  element.addEventListener('pointerdown', () => {
    actions |= ACTION_CONFIRM;
  });

  return {
    /** The move queued since the last read, or [0, 0]; waiting counts as a turn. */
    takeMove() {
      const move = wait ? [0, 0] : [dx, dy];
      const tookWait = wait;
      dx = 0;
      dy = 0;
      wait = false;
      return { move, waited: tookWait };
    },
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
