// The mountain itself: nine connected regions, one quest per seed, gear that gates the
// way, and a pass that changes behind you. Pure data and rules — no DOM — so the same
// world can be played in a browser and replayed headlessly for its screenshots.
import {
  MAP_W, MAP_H, REGION_W, REGION_H, PLAYER_HP, regionOf,
  T_WALL, T_FLOOR, T_TRAIL, T_TREE, T_STREAM, T_SCREE, T_CHASM, T_SNOW, T_DOOR,
  T_SIGN, T_SHRINE, T_RELIC, T_ALTAR, T_LAIR, T_START,
  QUEST_RELIC, QUEST_CURSE, QUEST_BEAST,
} from './config.js';
import { createRandom } from './random.js';

// Re-exported for the renderer, which names the region the adventurer stands in.
export { regionOf } from './config.js';
import { ENEMIES, ENEMY_REGIONS, GEAR_ITEMS, QUEST_REGIONS, CLUE_TEXT } from './entities.js';
import { enemyWillApproach, strikeEnemy, strikePlayer, quaffDraught } from './combat.js';

const DIRS = [[0, -1], [0, 1], [-1, 0], [1, 0]];

function regionRect(region) {
  const col = (region - 1) % 3;
  const row = Math.floor((region - 1) / 3);
  return { x0: col * REGION_W + 1, x1: col * REGION_W + REGION_W - 2, y0: row * REGION_H + 1, y1: row * REGION_H + REGION_H - 2 };
}

export function createWorld(random, seed) {
  const quest = [QUEST_RELIC, QUEST_CURSE, QUEST_BEAST][seed % 3];
  const questRegion = QUEST_REGIONS[quest];
  const grid = [];
  for (let y = 0; y < MAP_H; y += 1) grid.push(new Array(MAP_W).fill(T_WALL));

  // Carve the nine regions out of the mountain.
  for (let region = 1; region <= 9; region += 1) {
    const r = regionRect(region);
    for (let y = r.y0; y <= r.y1; y += 1) {
      for (let x = r.x0; x <= r.x1; x += 1) grid[y][x] = T_FLOOR;
    }
  }
  // Doors between neighbours: one gap in each shared wall, seeded.
  const doors = [];
  for (let row = 0; row < 3; row += 1) {
    for (let col = 0; col < 2; col += 1) {
      const y = row * REGION_H + 1 + random.int(2, REGION_H - 4);
      const x = (col + 1) * REGION_W - 1;
      grid[y][x] = T_DOOR;
      grid[y][x + 1] = T_DOOR;
      doors.push({ x, y, vertical: false });
    }
  }
  for (let col = 0; col < 3; col += 1) {
    for (let row = 0; row < 2; row += 1) {
      const x = col * REGION_W + 1 + random.int(2, REGION_W - 4);
      const y = (row + 1) * REGION_H - 1;
      grid[y][x] = T_DOOR;
      grid[y + 1][x] = T_DOOR;
      doors.push({ x, y, vertical: true });
    }
  }
  // The old trail: a winding path from the trailhead through every door, for the eye to follow.
  let tx = 4;
  let ty = 6;
  const trailTo = (x, y) => {
    while (tx !== x) { tx += Math.sign(x - tx); if (grid[ty][tx] === T_FLOOR) grid[ty][tx] = T_TRAIL; }
    while (ty !== y) { ty += Math.sign(y - ty); if (grid[ty][tx] === T_FLOOR) grid[ty][tx] = T_TRAIL; }
  };
  for (const d of doors) trailTo(d.x, d.y);

  // Region character: trees everywhere, a stream, scree, a chasm, snow on the high ground.
  const scatter = (region, glyph, count) => {
    const r = regionRect(region);
    let placed = 0;
    let guard = 0;
    while (placed < count && guard < 400) {
      guard += 1;
      const x = random.int(r.x0, r.x1);
      const y = random.int(r.y0, r.y1);
      if (grid[y][x] === T_FLOOR) { grid[y][x] = glyph; placed += 1; }
    }
  };
  for (let region = 1; region <= 9; region += 1) scatter(region, T_TREE, random.int(7, 11));
  for (let y = 2; y <= 11; y += 1) if (grid[y][60] === T_FLOOR) grid[y][60] = T_STREAM;
  scatter(5, T_SCREE, 14);
  scatter(5, T_SCREE, 6);
  for (let x = 54; x <= 61; x += 1) if (grid[20][x] === T_FLOOR) grid[20][x] = T_CHASM;
  scatter(9, T_SNOW, 16);
  scatter(8, T_SNOW, 6);

  const state = {
    seed, quest, questRegion, rng: random,
    clue: CLUE_TEXT[quest],
    grid,
    player: { x: 4, y: 6, hp: PLAYER_HP, maxHp: PLAYER_HP },
    start: { x: 4, y: 6 },
    enemies: [],
    items: [],
    log: [],
    turns: 0,
    kills: 0,
    regionsVisited: new Set([1]),
    questDone: false,
    changed: false,
    over: false,
    outcome: null,
    cause: '',
    draughts: 1, // one draught in the pack from the start: drink early, not late
    gear: { torch: false, rope: false, boots: false, cloak: false },
    hermitMet: false,
    signRead: false,
  };
  grid[6][4] = T_START;
  grid[5][6] = T_SIGN;
  grid[8][10] = T_SHRINE;

  const freeTile = (region) => {
    const r = regionRect(region);
    for (let guard = 0; guard < 400; guard += 1) {
      const x = random.int(r.x0, r.x1);
      const y = random.int(r.y0, r.y1);
      if (grid[y][x] === T_FLOOR) return { x, y };
    }
    return { x: r.x0, y: r.y0 };
  };
  // Gear, one piece per region, on the way up.
  for (const g of GEAR_ITEMS) {
    const at = freeTile(g.region);
    state.items.push({ ...g, x: at.x, y: at.y, kind: 'gear' });
  }
  // Draughts to find: three, spread across the pass.
  for (const region of [2, 5, 8]) {
    const at = freeTile(region);
    state.items.push({ gear: 'draught', glyph: '!', region, line: 'A healing draught, stoppered tight.', x: at.x, y: at.y, kind: 'draught' });
  }
  // The quest itself, in its region.
  const target = freeTile(questRegion);
  state.target = { ...target, kind: quest };
  if (quest === QUEST_RELIC) grid[target.y][target.x] = T_RELIC;
  else if (quest === QUEST_CURSE) grid[target.y][target.x] = T_ALTAR;
  // Enemies, one per named region, plus a doorway ambush: two wolves at the region 3–4 door.
  const spawn = (kind, region) => {
    const at = freeTile(region);
    const def = ENEMIES[kind];
    state.enemies.push({ kind, glyph: def.glyph, name: def.name, hp: def.hp, atk: def.atk, range: def.range, x: at.x, y: at.y, dead: false });
  };
  for (const [kind, regions] of Object.entries(ENEMY_REGIONS)) {
    for (const region of regions) spawn(kind, region);
  }
  if (quest === QUEST_BEAST) {
    // The beast dens on the quest tile itself: the target is the fight, not an
    // empty floor the pilot would stand on while the beast wanders off.
    const def = ENEMIES.beast;
    state.enemies.push({ kind: 'beast', glyph: def.glyph, name: def.name, hp: def.hp, atk: def.atk, range: def.range, x: target.x, y: target.y, dead: false });
    grid[target.y][target.x] = T_LAIR;
  }
  const ambushDoor = doors.find((d) => !d.vertical && d.x === 51) ?? doors[0];
  state.enemies.push({ kind: 'wolf', glyph: 'w', name: 'Grey Wolf', hp: 6, atk: 2, range: 5, x: ambushDoor.x - 1, y: ambushDoor.y, dead: false });
  state.enemies.push({ kind: 'wolf', glyph: 'w', name: 'Grey Wolf', hp: 6, atk: 2, range: 5, x: ambushDoor.x + 2, y: ambushDoor.y + 1, dead: false });
  // The hermit, who knows the way.
  state.hermit = { x: 30, y: 8 };
  state.log.push(`Seed ${seed}. Quest: ${state.quest === QUEST_RELIC ? 'Recover the Sun Relic' : state.quest === QUEST_CURSE ? 'Break the Stone Curse' : 'Drive out the Pale Beast'}.`);
  state.log.push('Read the signpost (Y) — or ask the hermit (h) — for a true clue.');
  return state;
}

/** Can the player stand on this tile with the gear they carry? */
export function walkable(state, x, y) {
  if (x < 0 || y < 0 || x >= MAP_W || y >= MAP_H) return false;
  const t = state.grid[y][x];
  if (t === T_WALL || t === T_TREE) return false;
  if (t === T_SCREE && !state.gear.boots) return false;
  if (t === T_CHASM && !state.gear.rope) return false;
  return true;
}

/** The pass changes behind you: rockfall, storm and new wraiths on the way back. */
function changePass(state) {
  if (state.changed) return;
  state.changed = true;
  const rng = state.rng;
  let blocked = 0;
  let guard = 0;
  // Rockfall: floor tiles along the old trail become wall.
  while (blocked < 14 && guard < 800) {
    guard += 1;
    const x = 2 + rng.int(0, MAP_W - 5);
    const y = 2 + rng.int(0, MAP_H - 5);
    if (state.grid[y][x] === T_TRAIL || state.grid[y][x] === T_FLOOR) {
      if (Math.abs(x - state.player.x) + Math.abs(y - state.player.y) < 4) continue;
      if (x === state.start.x && y === state.start.y) continue;
      state.grid[y][x] = T_WALL;
      blocked += 1;
    }
  }
  // The storm spreads snow through the high regions.
  for (let i = 0; i < 10; i += 1) {
    const x = 52 + rng.int(0, 23);
    const y = 1 + rng.int(0, 25);
    if (state.grid[y][x] === T_FLOOR) state.grid[y][x] = T_SNOW;
  }
  // Wraiths gather near the trailhead — two, not three, so the way home stays a fight
  // and not a wall.
  for (const [x, y] of [[12, 4], [8, 10]]) {
    state.enemies.push({ kind: 'wraith', glyph: 's', name: 'Snow Wraith', hp: 12, atk: 3, range: 5, x, y, dead: false });
  }
  state.log.push('The mountain stirs! Rockfall blocks the old trail; the storm comes down.');
  state.log.push('Something cold is waiting near the trailhead. Find another way home.');
}

/** One keyboard turn: move, bump-attack, wait or drink. Returns the log lines it made. */
export function stepTurn(state, dx, dy, action) {
  if (state.over) return [];
  const lines = [];
  const p = state.player;

  if (action === 'quaff') {
    lines.push(...quaffDraught(state));
    state.turns += 1;
  } else if (dx === 0 && dy === 0) {
    lines.push('You catch your breath and listen.');
    state.turns += 1;
  } else {
    const nx = p.x + dx;
    const ny = p.y + dy;
    const foe = state.enemies.find((e) => !e.dead && e.x === nx && e.y === ny);
    if (foe) {
      lines.push(...strikeEnemy(state, foe));
      state.turns += 1;
      if (state.quest === QUEST_BEAST && foe.kind === 'beast' && foe.dead) completeQuest(state);
    } else if (nx === state.hermit.x && ny === state.hermit.y) {
      lines.push(`The hermit nods: "${state.clue}"`);
      state.hermitMet = true;
      state.turns += 1;
    } else if (!walkable(state, nx, ny)) {
      const t = state.grid[ny]?.[nx];
      if (t === T_SCREE) lines.push('Scree, loose as gravel. Climbing boots would hold.');
      else if (t === T_CHASM) lines.push('A chasm yawns. A rope would carry you across.');
      else lines.push('The mountain does not move.');
      return lines; // a blocked step costs no turn
    } else {
      p.x = nx;
      p.y = ny;
      state.turns += 1;
      state.regionsVisited.add(regionOf(nx, ny));
      // Pick up what lies here.
      const item = state.items.find((it) => it.x === nx && it.y === ny);
      if (item) {
        if (item.kind === 'gear') {
          state.gear[item.gear] = true;
          lines.push(item.line);
        } else {
          state.draughts += 1;
          lines.push('You pocket a healing draught.');
        }
        state.items = state.items.filter((it) => it !== item);
      }
      if (state.grid[ny][nx] === T_SIGN && !state.signRead) {
        state.signRead = true;
        lines.push(`The signpost reads: "${state.clue}"`);
      }
      // The quest, taken where it waits.
      if (!state.questDone && nx === state.target.x && ny === state.target.y) {
        if (state.quest === QUEST_RELIC) {
          state.questDone = true;
          lines.push('You lift the Sun Relic. It is warm as a held coal.');
          completeQuest(state);
        } else if (state.quest === QUEST_CURSE) {
          if (state.gear.torch) {
            state.questDone = true;
            lines.push('You set the torch to the altar. The Stone Curse cracks and lets go.');
            completeQuest(state);
          } else {
            lines.push('The altar is cold and shut. It wants light — a torch would break it.');
          }
        }
      }
      // Snow bites without a cloak.
      if (state.grid[ny][nx] === T_SNOW && !state.gear.cloak) {
        p.hp -= 1;
        lines.push('The snow bites (-1).');
        if (p.hp <= 0) {
          p.hp = 0;
          state.over = true;
          state.outcome = 'frozen';
          state.cause = `Frozen in the snowfields of region ${regionOf(nx, ny)}, ${state.turns} turns in.`;
        }
      }
      // Home, quest done: the run is won.
      if (!state.over && state.questDone && nx === state.start.x && ny === state.start.y) {
        state.over = true;
        state.outcome = 'won';
        state.cause = `Home at the trailhead, quest done in ${state.turns} turns, ${state.kills} foes faced down.`;
      }
    }
  }

  if (!state.over) moveEnemies(state, lines);
  state.log.push(...lines);
  if (state.log.length > 40) state.log.splice(0, state.log.length - 40);
  return lines;
}

function completeQuest(state) {
  state.questDone = true;
  // The quest's warmth steadies the climber: a little health back for the way home.
  const mended = Math.min(8, state.player.maxHp - state.player.hp);
  if (mended > 0) state.player.hp += mended;
  state.log.push('Quest done. Now get home — the way back will not be the way up.');
  if (mended > 0) state.log.push(`The quest's warmth steadies you (+${mended}).`);
  changePass(state);
}

/** Every living enemy takes its turn: close, charge, or strike. */
function moveEnemies(state, lines) {
  const p = state.player;
  const occupied = new Set(state.enemies.filter((e) => !e.dead).map((e) => `${e.x},${e.y}`));
  for (const e of state.enemies) {
    if (e.dead || state.over) continue;
    const dist = Math.abs(e.x - p.x) + Math.abs(e.y - p.y);
    if (dist === 1) {
      lines.push(...strikePlayer(state, e));
      if (state.over) return;
      continue;
    }
    if (dist > e.range || !enemyWillApproach(e, state)) {
      // Out of sight, the mountain still lives: drift a step now and then, so no
      // foe ever camps the one tile of a doorway forever.
      if (state.rng.chance(0.5)) {
        occupied.delete(`${e.x},${e.y}`);
        const [dx, dy] = state.rng.pick(DIRS);
        const nx = e.x + dx;
        const ny = e.y + dy;
        const t = state.grid[ny]?.[nx];
        if (t !== undefined && t !== T_WALL && t !== T_TREE && t !== T_CHASM && t !== T_SCREE
          && !occupied.has(`${nx},${ny}`) && !(nx === p.x && ny === p.y)) {
          e.x = nx;
          e.y = ny;
        }
        occupied.add(`${e.x},${e.y}`);
      }
      continue;
    }
    occupied.delete(`${e.x},${e.y}`);
    // Goats charge straight when they have a clear run; the rest close greedily.
    let steps = 1;
    if (e.kind === 'goat' && (e.x === p.x || e.y === p.y) && dist >= 2 && dist <= 4) steps = 2;
    for (let s = 0; s < steps; s += 1) {
      // Close in: the step that leaves the least distance wins, and where two steps
      // tie, the one that cuts the wider gap wins — so a hunter closes the gap
      // instead of shadowing you sideways, step for step.
      let best = null;
      let bestDist = Math.abs(e.x - p.x) + Math.abs(e.y - p.y);
      let bestWide = Math.max(Math.abs(e.x - p.x), Math.abs(e.y - p.y));
      for (const [dx, dy] of DIRS) {
        const nx = e.x + dx;
        const ny = e.y + dy;
        const t = state.grid[ny]?.[nx];
        if (t === undefined || t === T_WALL || t === T_TREE || t === T_CHASM || t === T_SCREE) continue;
        if (occupied.has(`${nx},${ny}`)) continue;
        if (nx === p.x && ny === p.y) continue;
        const d = Math.abs(nx - p.x) + Math.abs(ny - p.y);
        const wide = Math.max(Math.abs(nx - p.x), Math.abs(ny - p.y));
        if (d < bestDist || (d === bestDist && wide < bestWide)) { bestDist = d; bestWide = wide; best = [nx, ny]; }
      }
      if (!best) break;
      e.x = best[0];
      e.y = best[1];
      occupied.add(`${e.x},${e.y}`);
      if (Math.abs(e.x - p.x) + Math.abs(e.y - p.y) === 1) {
        lines.push(...strikePlayer(state, e));
        if (state.over) return;
        break;
      }
    }
    occupied.add(`${e.x},${e.y}`);
  }
}

/** Reset a world to its first turn, rebuilding from the same seed. */
export function resetWorld(state) {
  const fresh = createWorld(createRandom(state.seed), state.seed);
  for (const key of Object.keys(fresh)) state[key] = fresh[key];
}
