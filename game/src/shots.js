// The screenshot scenes behind ?shot=start|play|return|end. Each one plays the real rules
// forward from a fresh world, steered by a simple autopilot (breadth-first to the next
// objective, fight what stands next to it, drink when hurt), so every frame is what a
// short game really looks like — and the same seed always gives the same frame.
import { MAP_W, MAP_H } from './config.js';
import { walkable, stepTurn, resetWorld } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const DIRS = [[0, -1], [0, 1], [-1, 0], [1, 0]];

/** Breadth-first path from (sx, sy) to (tx, ty); enemy tiles and the hermit count as
 * walls, and snow counts as a wall until the cloak is carried — the pilot walks
 * around the cold rather than through it. */
function findPath(state, sx, sy, tx, ty) {
  const key = (x, y) => `${x},${y}`;
  const blocked = new Set(state.enemies.filter((e) => !e.dead).map((e) => key(e.x, e.y)));
  blocked.add(key(state.hermit.x, state.hermit.y));
  const prev = new Map([[key(sx, sy), null]]);
  const queue = [[sx, sy]];
  while (queue.length > 0) {
    const [x, y] = queue.shift();
    if (x === tx && y === ty) {
      const path = [];
      let cur = key(x, y);
      while (prev.get(cur)) {
        const [cx, cy] = cur.split(',').map(Number);
        path.unshift([cx, cy]);
        cur = prev.get(cur);
      }
      return path;
    }
    for (const [dx, dy] of DIRS) {
      const nx = x + dx;
      const ny = y + dy;
      const k = key(nx, ny);
      if (prev.has(k) || blocked.has(k)) continue;
      if (!walkable(state, nx, ny)) continue;
      if (state.grid[ny][nx] === '*' && !state.gear.cloak) continue;
      prev.set(k, key(x, y));
      queue.push([nx, ny]);
    }
  }
  return null;
}

/** The next thing worth walking to: the signpost, the gear, the quest, then home. */
function objective(state) {
  if (!state.signRead) return { x: 6, y: 5 };
  for (const gear of ['torch', 'rope', 'boots', 'cloak']) {
    const it = state.items.find((i) => i.gear === gear);
    if (it) return it;
  }
  // The beast moves: chase the beast itself, not the empty den it left.
  if (!state.questDone) {
    if (state.quest === 'beast') {
      const beast = state.enemies.find((e) => e.kind === 'beast' && !e.dead);
      if (beast) return { x: beast.x, y: beast.y };
    }
    return state.target;
  }
  return state.start;
}

/** One autopilot turn: fight what is next to you, drink when hurt, else walk the path. */
function autopilotTurn(state) {
  const p = state.player;
  const adjacent = state.enemies.filter((e) => !e.dead && Math.abs(e.x - p.x) + Math.abs(e.y - p.y) === 1);
  // Outnumbered and hurt: give ground. A doorway is worth more than a sword — step
  // to the tile farthest from the pack and let them come one at a time.
  if (p.hp <= 12 && adjacent.length >= 2) {
    let best = null;
    let bestScore = -1;
    for (const [dx, dy] of DIRS) {
      const nx = p.x + dx;
      const ny = p.y + dy;
      if (!walkable(state, nx, ny)) continue;
      if (state.enemies.some((e) => !e.dead && e.x === nx && e.y === ny)) continue;
      const nearest = Math.min(...state.enemies.filter((e) => !e.dead).map((e) => Math.abs(e.x - nx) + Math.abs(e.y - ny)));
      if (nearest > bestScore) { bestScore = nearest; best = [dx, dy]; }
    }
    if (best) {
      stepTurn(state, best[0], best[1], null);
      return;
    }
  }
  if (adjacent.length > 0) {
    const foe = adjacent.sort((a, b) => a.hp - b.hp)[0];
    stepTurn(state, foe.x - p.x, foe.y - p.y, null);
    return;
  }
  // The beast is a fight to walk into ready: drink first when hurt.
  const beastNear = state.enemies.find((e) => !e.dead && e.kind === 'beast'
    && Math.abs(e.x - p.x) + Math.abs(e.y - p.y) <= 4);
  if (beastNear && p.hp < 20 && state.draughts > 0) {
    stepTurn(state, 0, 0, 'quaff');
    return;
  }
  // On the way home the pass has changed and the wraiths wait: drink sooner.
  if (p.hp < (state.questDone ? 20 : 12) && state.draughts > 0) {
    stepTurn(state, 0, 0, 'quaff');
    return;
  }
  const goal = objective(state);
  // The goal itself may be held by a foe (the beast's den): walk up beside it instead.
  let path = findPath(state, p.x, p.y, goal.x, goal.y);
  if (!path) {
    const den = DIRS.map(([dx, dy]) => [goal.x + dx, goal.y + dy])
      .filter(([x, y]) => walkable(state, x, y) && !state.enemies.some((e) => !e.dead && e.x === x && e.y === y));
    for (const [x, y] of den) {
      const cand = findPath(state, p.x, p.y, x, y);
      if (cand && (!path || cand.length < path.length)) path = cand;
    }
  }
  if (!path || path.length === 0) {
    // No route through: the way is held by something with teeth. Step toward the
    // goal anyway — a step onto a foe is a fight, and a fight clears the way.
    let best = null;
    let bestDist = Math.abs(goal.x - p.x) + Math.abs(goal.y - p.y);
    for (const [dx, dy] of DIRS) {
      const nx = p.x + dx;
      const ny = p.y + dy;
      if (nx < 0 || ny < 0 || nx >= MAP_W || ny >= MAP_H) continue;
      const foe = state.enemies.find((e) => !e.dead && e.x === nx && e.y === ny);
      if (!foe && !walkable(state, nx, ny)) continue;
      const d = Math.abs(goal.x - nx) + Math.abs(goal.y - ny);
      if (d < bestDist) { bestDist = d; best = [dx, dy]; }
    }
    if (best) {
      stepTurn(state, best[0], best[1], null);
      return;
    }
    // Nowhere closer to go: wait a turn and let the pass move.
    stepTurn(state, 0, 0, null);
    return;
  }
  const [nx, ny] = path[0];
  stepTurn(state, nx - p.x, ny - p.y, null);
}

/**
 * Set `world` to the named scene and return the screen to draw over it and the best
 * run to show. Any other name is the title.
 */
export function stageShot(name, world) {
  resetWorld(world);
  if (name !== 'play' && name !== 'return' && name !== 'end') {
    return { screen: SCREEN_TITLE, best: 0 };
  }
  let turns = 0;
  // The return scene has to finish the quest first, then walk the changed pass.
  const limit = name === 'end' ? 1200 : name === 'return' ? 900 : 400;
  while (!world.over && turns < limit) {
    autopilotTurn(world);
    turns += 1;
    if (name === 'play') {
      // An ordinary encounter: stop once a fight is joined and a foe stands close.
      const near = world.enemies.some((e) => !e.dead && Math.abs(e.x - world.player.x) + Math.abs(e.y - world.player.y) <= 2);
      if (world.kills >= 1 && near) break;
      if (turns >= 200) break;
    }
    if (name === 'return' && world.questDone) {
      // A dozen turns into the changed pass, on the way home.
      let home = 0;
      while (!world.over && home < 14) {
        autopilotTurn(world);
        home += 1;
      }
      break;
    }
  }
  const best = world.over && world.outcome === 'won' ? world.turns : 0;
  return { screen: world.over ? SCREEN_OVER : SCREEN_PLAY, best };
}
