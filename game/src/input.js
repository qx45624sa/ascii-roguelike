// Keyboard input for a turn-based game: every keypress is one turn, queued in order,
// so a press between two frames is never lost and never counted twice. Arrows or the
// QWE / ASD / ZXC keys move in eight directions, . waits a turn, F drinks a draught,
// Space or Enter confirms, P pauses.

export const ACTION_CONFIRM = 'confirm';
export const ACTION_PAUSE = 'pause';
export const ACTION_DRINK = 'drink';
export const ACTION_WAIT = 'wait';

const MOVES = {
  ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0],
  KeyW: [0, -1], KeyS: [0, 1], KeyA: [-1, 0], KeyD: [1, 0],
  KeyQ: [-1, -1], KeyE: [1, -1], KeyZ: [-1, 1], KeyC: [1, 1],
};
const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const DRINK = new Set(['KeyF']);
const WAIT = new Set(['Period', 'NumpadDecimal']);

export function createInput() {
  const queue = [];

  window.addEventListener('keydown', (event) => {
    const move = MOVES[event.code];
    if (move) {
      queue.push({ type: 'move', dx: move[0], dy: move[1] });
    } else if (CONFIRM.has(event.code)) {
      if (!event.repeat) queue.push({ type: ACTION_CONFIRM });
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) queue.push({ type: ACTION_PAUSE });
    } else if (DRINK.has(event.code)) {
      if (!event.repeat) queue.push({ type: ACTION_DRINK });
    } else if (WAIT.has(event.code)) {
      queue.push({ type: ACTION_WAIT });
    } else {
      return;
    }
    event.preventDefault();
  });
  // A key released while the tab is hidden never sends keyup: the queue is one-shot
  // presses only, so nothing is left held; clear it on blur all the same.
  window.addEventListener('blur', () => {
    queue.length = 0;
  });

  return {
    /** The next queued action, or null when the player has pressed nothing. */
    takeAction() {
      return queue.shift() ?? null;
    },
  };
}
