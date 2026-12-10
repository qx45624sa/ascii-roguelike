// The game's rules and state, with no drawing and no browser in it: the seeded mountain
// of nine connected regions, the one quest per seed, the gear that gates danger, the
// foes, and the pass that changes on the way home. step() advances one turn and returns
// what happened as bit flags, so the caller can react without the world knowing about
// screens. The autopilot lives here too, so the headless test and the screenshot scenes
// play by exactly the same rules as a human at the keyboard.
import {
  BAND_COLS, BAND_ROWS, COLS, DRAUGHT_SPOTS, FOES, FOE_COUNTS, GEAR, PLAYER,
  QUESTS, QUEST_HEAL, REGIONS, ROWS, TURN_CAP,
} from './config.js';
import { createRandom, intBelow, pick } from './random.js';

export const EVENT_HIT = 1;
export const EVENT_OVER = 2;
export const EVENT_QUEST = 4;
export const EVENT_CHANGE = 8;
export const EVENT_PICKUP = 16;

/** Tiles: '#': wall, '.': floor, '+': door, ':': dark (torch), '=': chasm (rope),
 *  '^': ice (boots), '*': snow (cloak), 'H': hearth, 'T': signpost, '?': old note. */
const GATED = { ':': 'torch', '=': 'rope', '^': 'boots', '*': 'cloak' };

/** The region id of a tile, from its band. */
export function regionAt(x, y) {
  let bandRow = 0;
  let bandCol = 0;
  for (let i = 0; i < 3; i += 1) {
    if (y >= BAND_ROWS[i] && y < BAND_ROWS[i + 1]) bandRow = i;
    if (x >= BAND_COLS[i] && x < BAND_COLS[i + 1]) bandCol = i;
  }
  const found = REGIONS.find((r) => r.band[0] === bandRow && r.band[1] === bandCol);
  return found ? found.id : 1;
}

export function regionName(id) {
  const found = REGIONS.find((r) => r.id === id);
  return found ? found.name : 'the pass';
}

function inBounds(x, y) {
  return x >= 0 && x < COLS && y >= 0 && y < ROWS;
}

const DIRS8 = [[0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1]];
const DIRS4 = [[0, -1], [1, 0], [0, 1], [-1, 0]];

export function createWorld(seed) {
  const random = createRandom(seed);
  const grid = [];
  for (let y = 0; y < ROWS; y += 1) grid.push(new Array(COLS).fill('#'));

  const questKey = pick(random, ['relic', 'curse', 'beast']);
  const quest = QUESTS[questKey];

  // ---- rooms: one per region, a seeded rectangle inside its band ----
  const rooms = {};
  for (const region of REGIONS) {
    const [br, bc] = region.band;
    const bx0 = BAND_COLS[bc];
    const bx1 = BAND_COLS[bc + 1];
    const by0 = BAND_ROWS[br];
    const by1 = BAND_ROWS[br + 1];
    const w = 15 + intBelow(random, 6);
    const h = 5 + intBelow(random, 2);
    const x0 = bx0 + 1 + intBelow(random, Math.max(1, bx1 - bx0 - w - 1));
    const y0 = by0 + 1 + intBelow(random, Math.max(1, by1 - by0 - h - 1));
    const rect = { x0, y0, x1: x0 + w - 1, y1: y0 + h - 1 };
    rooms[region.id] = rect;
    for (let y = rect.y0; y <= rect.y1; y += 1) {
      for (let x = rect.x0; x <= rect.x1; x += 1) grid[y][x] = '.';
    }
  }

  // ---- corridors: L-shaped, between consecutive rooms in the climbing order ----
  const rockfallDoors = [];
  function carveCorridor(a, b) {
    const ra = rooms[a];
    const rb = rooms[b];
    const sameRow = REGIONS.find((r) => r.id === a).band[0] === REGIONS.find((r) => r.id === b).band[0];
    let doorA;
    let doorB;
    if (sameRow) {
      const ya = Math.round((ra.y0 + ra.y1) / 2);
      const yb = Math.round((rb.y0 + rb.y1) / 2);
      if (rb.x0 > ra.x1) {
        doorA = { x: ra.x1 + 1, y: ya };
        doorB = { x: rb.x0 - 1, y: yb };
      } else {
        doorA = { x: ra.x0 - 1, y: ya };
        doorB = { x: rb.x1 + 1, y: yb };
      }
      for (let x = Math.min(doorA.x, doorB.x); x <= Math.max(doorA.x, doorB.x); x += 1) grid[doorA.y][x] = '.';
      for (let y = Math.min(doorA.y, doorB.y); y <= Math.max(doorA.y, doorB.y); y += 1) grid[y][doorB.x] = '.';
    } else {
      const xa = Math.round((ra.x0 + ra.x1) / 2);
      const xb = Math.round((rb.x0 + rb.x1) / 2);
      if (rb.y0 > ra.y1) {
        doorA = { x: xa, y: ra.y1 + 1 };
        doorB = { x: xb, y: rb.y0 - 1 };
      } else {
        doorA = { x: xa, y: ra.y0 - 1 };
        doorB = { x: xb, y: rb.y1 + 1 };
      }
      for (let y = Math.min(doorA.y, doorB.y); y <= Math.max(doorA.y, doorB.y); y += 1) grid[y][doorA.x] = '.';
      for (let x = Math.min(doorA.x, doorB.x); x <= Math.max(doorA.x, doorB.x); x += 1) grid[doorB.y][x] = '.';
    }
    grid[doorA.y][doorA.x] = '+';
    grid[doorB.y][doorB.x] = '+';
    return { doorA, doorB };
  }
  for (let i = 1; i < 9; i += 1) {
    const doors = carveCorridor(i, i + 1);
    if (i === 4) rockfallDoors.push(doors.doorA, doors.doorB);
  }

  // ---- the goat track: a wall gap between region 5 and region 2, shut until the quest is done ----
  // Pick a column whose gap rows are all still wall, so no corridor already opened it.
  const r5 = rooms[5];
  const r2 = rooms[2];
  const loX = Math.max(r5.x0, r2.x0);
  const hiX = Math.min(r5.x1, r2.x1);
  let trackX = Math.round((loX + hiX) / 2);
  for (let x = loX; x <= hiX; x += 1) {
    let clear = true;
    for (let y = r5.y1 + 1; y < r2.y0; y += 1) if (grid[y][x] !== '#') clear = false;
    if (clear) {
      trackX = x;
      break;
    }
  }
  const trackTiles = [];
  for (let y = r5.y1 + 1; y < r2.y0; y += 1) trackTiles.push({ x: trackX, y });

  // ---- gated terrain: a dark band in 4, a chasm in 6, ice in 7, snow in 8 ----
  const r4 = rooms[4];
  const darkX = r4.x0 + Math.floor((r4.x1 - r4.x0) / 2);
  for (let y = r4.y0; y <= r4.y1; y += 1) {
    grid[y][darkX] = ':';
    grid[y][darkX + 1] = ':';
  }
  const r6 = rooms[6];
  const chasmY = r6.y0 + Math.floor((r6.y1 - r6.y0) / 2);
  for (let x = r6.x0; x <= r6.x1; x += 1) {
    grid[chasmY][x] = '=';
    grid[chasmY + 1][x] = '=';
  }

  function floorTileIn(regionId, avoid) {
    const rect = rooms[regionId];
    for (let tries = 0; tries < 200; tries += 1) {
      const x = rect.x0 + intBelow(random, rect.x1 - rect.x0 + 1);
      const y = rect.y0 + intBelow(random, rect.y1 - rect.y0 + 1);
      if (grid[y][x] !== '.') continue;
      if (avoid && avoid.some((t) => t.x === x && t.y === y)) continue;
      return { x, y };
    }
    return { x: rect.x0, y: rect.y0 };
  }

  // ---- gear, placed before its gate, on the near side of it ----
  const items = [];
  const gearSpots = {};
  for (const key of ['torch', 'rope', 'boots', 'cloak']) {
    const spec = GEAR[key];
    let spot;
    if (key === 'boots') {
      spot = { x: r6.x0 + 1, y: r6.y1 - 1 };
      if (grid[spot.y][spot.x] !== '.') spot = floorTileIn(6);
    } else if (key === 'cloak') {
      const r7 = rooms[7];
      const doorY = Math.round((rooms[6].y0 + rooms[6].y1) / 2);
      spot = { x: r7.x0 + 1, y: Math.min(Math.max(doorY, r7.y0), r7.y1) };
      if (grid[spot.y][spot.x] !== '.') spot = floorTileIn(7);
    } else {
      spot = floorTileIn(spec.region);
    }
    gearSpots[key] = spot;
    items.push({ kind: 'gear', gear: key, x: spot.x, y: spot.y });
  }

  // ---- draughts, the signpost, the old note, the hearth ----
  for (const regionId of DRAUGHT_SPOTS) {
    const spot = floorTileIn(regionId, items);
    items.push({ kind: 'draught', x: spot.x, y: spot.y });
  }
  const r1 = rooms[1];
  const hearth = { x: Math.round((r1.x0 + r1.x1) / 2), y: Math.round((r1.y0 + r1.y1) / 2) };
  grid[hearth.y][hearth.x] = 'H';
  const signpost = floorTileIn(2, items);
  grid[signpost.y][signpost.x] = 'T';
  const note = floorTileIn(4, items);
  grid[note.y][note.x] = '?';

  // ---- ice in 7 and snow in 8, scattered on plain floor away from doors and gear ----
  // `placed` is the items list to keep clear: the build's own list while generating,
  // the live list when the storm moves in after the quest.
  function scatter(regionId, glyph, chance, placed) {
    const rect = rooms[regionId];
    for (let y = rect.y0; y <= rect.y1; y += 1) {
      for (let x = rect.x0; x <= rect.x1; x += 1) {
        if (grid[y][x] !== '.') continue;
        if (placed.some((it) => it.x === x && it.y === y)) continue;
        if (random() < chance) grid[y][x] = glyph;
      }
    }
  }
  scatter(7, '^', 0.25, items);
  scatter(8, '*', 0.3, items);

  // ---- the quest's target, on the Summit ----
  const r9 = rooms[9];
  const target = { x: Math.round((r9.x0 + r9.x1) / 2), y: Math.round((r9.y0 + r9.y1) / 2) };
  if (questKey === 'relic') grid[target.y][target.x] = '$';
  else if (questKey === 'curse') grid[target.y][target.x] = 'A';

  // ---- foes ----
  const enemies = [];
  function spawnFoe(kind, regionId) {
    const spec = FOES[kind];
    const spot = floorTileIn(regionId);
    enemies.push({
      kind, glyph: spec.glyph, name: spec.name,
      x: spot.x, y: spot.y, hp: spec.hp, maxHp: spec.hp, atk: spec.atk, range: spec.range,
    });
  }
  const wolfRegions = [2, 3, 3, 4, 2];
  for (let i = 0; i < FOE_COUNTS.wolf; i += 1) spawnFoe('wolf', wolfRegions[i]);
  const banditRegions = [5, 6, 5, 6];
  for (let i = 0; i < FOE_COUNTS.bandit; i += 1) spawnFoe('bandit', banditRegions[i]);
  spawnFoe('wraith', 8);
  spawnFoe('wraith', 9);
  if (questKey === 'beast') {
    enemies.push({
      kind: 'beast', glyph: FOES.beast.glyph, name: FOES.beast.name,
      x: target.x, y: target.y, hp: FOES.beast.hp, maxHp: FOES.beast.hp,
      atk: FOES.beast.atk, range: FOES.beast.range,
    });
  }

  const state = {
    seed, quest: questKey, questName: quest.name, questTarget: quest.target,
    grid, rooms, hearth, signpost, trackTiles, rockfallDoors, target,
    player: { x: hearth.x, y: hearth.y },
    hp: PLAYER.hp, maxHp: PLAYER.hp, atk: PLAYER.atk,
    draughts: PLAYER.draughts,
    gear: { torch: false, rope: false, boots: false, cloak: false },
    items, enemies,
    turns: 0, kills: 0, questDone: false, clueKnown: false, changed: false,
    over: false, won: false, outcome: '',
    log: [`Seed ${seed}. Quest: ${quest.name}.`, 'A signpost stands in the Foothills — it knows the true clue.'],
  };

  function log(message) {
    state.log.push(message);
    if (state.log.length > 40) state.log.shift();
  }

  function tileAt(x, y) {
    return inBounds(x, y) ? grid[y][x] : '#';
  }

  function passableForPlayer(x, y) {
    const tile = tileAt(x, y);
    if (tile === '#') return false;
    const gate = GATED[tile];
    if (gate && !state.gear[gate]) return false;
    return true;
  }

  function enemyAt(x, y) {
    return state.enemies.find((e) => e.x === x && e.y === y) ?? null;
  }

  /** Shortest path, 8-way, from `from` to `to` (excluding `from`, including `to`), or null. */
  function findPath(from, to, passable) {
    if (from.x === to.x && from.y === to.y) return [];
    const key = (x, y) => y * COLS + x;
    const prev = new Map();
    const seen = new Set([key(from.x, from.y)]);
    const queue = [{ x: from.x, y: from.y }];
    while (queue.length > 0) {
      const cur = queue.shift();
      for (const [dx, dy] of DIRS8) {
        const nx = cur.x + dx;
        const ny = cur.y + dy;
        if (!inBounds(nx, ny) || seen.has(key(nx, ny))) continue;
        if (!passable(nx, ny)) continue;
        // No cutting corners through two walls on a diagonal.
        if (dx !== 0 && dy !== 0 && (!passable(cur.x + dx, cur.y) || !passable(cur.x, cur.y + dy))) continue;
        seen.add(key(nx, ny));
        prev.set(key(nx, ny), cur);
        if (nx === to.x && ny === to.y) {
          const path = [];
          let node = { x: nx, y: ny };
          while (!(node.x === from.x && node.y === from.y)) {
            path.unshift(node);
            node = prev.get(key(node.x, node.y));
          }
          return path;
        }
        queue.push({ x: nx, y: ny });
      }
    }
    return null;
  }

  function playerPassable(x, y) {
    return passableForPlayer(x, y);
  }

  function applyPassChange() {
    state.changed = true;
    for (const door of rockfallDoors) grid[door.y][door.x] = '#';
    for (const tile of trackTiles) grid[tile.y][tile.x] = '.';
    // The storm moves in over the snowfield.
    scatter(8, '*', 0.2, state.items);
    // Wraiths wait near home.
    for (let i = 0; i < 2; i += 1) {
      const spot = floorTileIn(2);
      enemies.push({
        kind: 'wraith', glyph: FOES.wraith.glyph, name: FOES.wraith.name,
        x: spot.x, y: spot.y, hp: FOES.wraith.hp, maxHp: FOES.wraith.hp,
        atk: FOES.wraith.atk, range: FOES.wraith.range,
      });
    }
    log('THE PASS HAS CHANGED: rockfall blocks the old trail; a goat track opens below; wraiths wait near home.');
  }

  function completeQuest() {
    state.questDone = true;
    state.hp = Math.min(state.maxHp, state.hp + QUEST_HEAL);
    log(`Quest complete: ${quest.name}. +${QUEST_HEAL} HP. The mountain answers — the way home has changed.`);
    applyPassChange();
  }

  function collectAt(x, y) {
    let events = 0;
    const tile = tileAt(x, y);
    if (tile === 'T' && !state.clueKnown) {
      state.clueKnown = true;
      log(`The signpost reads: TRUE CLUE — ${quest.name}: ${quest.target}.`);
    } else if (tile === '?') {
      grid[y][x] = '.';
      log('A weathered note claims the prize lies in the Pinewood. The signpost said otherwise.');
    } else if (tile === '$' && questKey === 'relic') {
      grid[y][x] = '.';
      log('You lift the Sky Relic. It is warm as a coal.');
      completeQuest();
      events |= EVENT_QUEST | EVENT_CHANGE;
    } else if (tile === 'A' && questKey === 'curse') {
      grid[y][x] = '.';
      log('You break the cursed shrine. The wind drops all at once.');
      completeQuest();
      events |= EVENT_QUEST | EVENT_CHANGE;
    }
    const itemIndex = state.items.findIndex((it) => it.x === x && it.y === y);
    if (itemIndex !== -1) {
      const item = state.items[itemIndex];
      state.items.splice(itemIndex, 1);
      if (item.kind === 'gear') {
        state.gear[item.gear] = true;
        log(`You take the ${GEAR[item.gear].name} — it opens ${GEAR[item.gear].gates}.`);
      } else if (item.kind === 'draught') {
        state.draughts += 1;
        log('You pocket a draught (+1).');
      }
      events |= EVENT_PICKUP;
    }
    return events;
  }

  function enemiesAct() {
    let events = 0;
    for (const foe of [...state.enemies]) {
      if (state.over) break;
      if (foe.hp <= 0) continue;
      const dx = state.player.x - foe.x;
      const dy = state.player.y - foe.y;
      const cheb = Math.max(Math.abs(dx), Math.abs(dy));
      if (cheb <= 1) {
        state.hp -= foe.atk;
        log(`The ${foe.name} hits you for ${foe.atk}. (${Math.max(0, state.hp)} HP)`);
        events |= EVENT_HIT;
        if (state.hp <= 0) {
          state.hp = 0;
          state.over = true;
          state.won = false;
          state.outcome = `Slain by ${foe.name === 'the Beast' ? 'the Beast' : `a ${foe.name}`} on turn ${state.turns}.`;
          log('THE MOUNTAIN KEEPS YOU.');
          events |= EVENT_OVER;
          break;
        }
        continue;
      }
      let step = null;
      if (cheb <= foe.range) {
        const path = findPath({ x: foe.x, y: foe.y }, { x: state.player.x, y: state.player.y },
          (x, y) => tileAt(x, y) !== '#' && !enemyAt(x, y));
        if (path && path.length > 1) step = path[0];
        else if (path && path.length === 1) step = null; // adjacent: handled above
      }
      if (!step && random() < 0.5) {
        const [wx, wy] = DIRS8[intBelow(random, DIRS8.length)];
        const nx = foe.x + wx;
        const ny = foe.y + wy;
        if (inBounds(nx, ny) && tileAt(nx, ny) !== '#' && !enemyAt(nx, ny)
          && !(nx === state.player.x && ny === state.player.y)) {
          step = { x: nx, y: ny };
        }
      }
      if (step) {
        foe.x = step.x;
        foe.y = step.y;
      }
    }
    return events;
  }

  function step(action) {
    if (state.over) return 0;
    let events = 0;
    const player = state.player;
    if (action.type === 'drink') {
      if (state.draughts > 0 && state.hp < state.maxHp) {
        state.draughts -= 1;
        state.hp = Math.min(state.maxHp, state.hp + PLAYER.draughtHeal);
        log(`You drink a draught. +${PLAYER.draughtHeal} HP. (${state.hp} HP, ${state.draughts} left)`);
        state.turns += 1;
        events |= enemiesAct();
      }
      return events;
    }
    if (action.type === 'wait') {
      state.turns += 1;
      events |= enemiesAct();
      return events;
    }
    if (action.type !== 'move') return 0;
    const tx = player.x + action.dx;
    const ty = player.y + action.dy;
    if (!inBounds(tx, ty) || !passableForPlayer(tx, ty)) return 0;
    const foe = enemyAt(tx, ty);
    if (foe) {
      foe.hp -= state.atk;
      state.turns += 1;
      if (foe.hp <= 0) {
        state.enemies = state.enemies.filter((e) => e !== foe);
        state.kills += 1;
        log(`You slay ${foe.name === 'the Beast' ? 'the Beast' : `the ${foe.name}`}!`);
        if (foe.kind === 'beast' && questKey === 'beast') {
          completeQuest();
          events |= EVENT_QUEST | EVENT_CHANGE;
        }
      } else {
        log(`You hit the ${foe.name} for ${state.atk}. (${Math.max(0, foe.hp)} HP left)`);
      }
      events |= enemiesAct();
      return events;
    }
    player.x = tx;
    player.y = ty;
    state.turns += 1;
    events |= collectAt(tx, ty);
    if (!state.over && state.questDone && tx === hearth.x && ty === hearth.y) {
      state.over = true;
      state.won = true;
      state.outcome = `YOU CAME HOME — ${state.turns} turns, ${state.kills} foes.`;
      log('YOU CAME HOME.');
      events |= EVENT_OVER;
      return events;
    }
    events |= enemiesAct();
    if (state.turns >= TURN_CAP && !state.over) {
      state.over = true;
      state.won = false;
      state.outcome = `Lost on the mountain after ${TURN_CAP} turns.`;
      events |= EVENT_OVER;
    }
    return events;
  }

  function reset() {
    // A fresh world is a fresh build from the same seed: copy the new state's
    // values in (the grid in place, so the closure's reference stays valid).
    const fresh = createWorld(seed).state;
    for (let y = 0; y < ROWS; y += 1) grid[y] = [...fresh.grid[y]];
    for (const key of Object.keys(fresh)) {
      if (key !== 'grid') state[key] = fresh[key];
    }
  }

  /** The autopilot: one action for this turn, by the same rules a player would use. */
  function autopilotAction() {
    if (state.over) return { type: 'wait' };
    const player = state.player;
    // Drink before dying.
    if (state.hp <= PLAYER.lowHp && state.draughts > 0) return { type: 'drink' };
    // An adjacent foe: fight it unless too hurt to stand, then run.
    const adjacent = state.enemies.filter((e) => Math.max(Math.abs(e.x - player.x), Math.abs(e.y - player.y)) <= 1);
    if (adjacent.length > 0) {
      // Fight the weakest neighbour only when the fight is survivable: the foe
      // gets (rounds to kill it − 1) free hits, so the player must stand that
      // much damage and still walk away. Otherwise drink, or run.
      const weakest = [...adjacent].sort((a, b) => a.hp - b.hp)[0];
      const rounds = Math.ceil(weakest.hp / state.atk);
      const cost = (rounds - 1) * weakest.atk;
      if (state.hp - cost > 4 || weakest.hp <= state.atk) {
        return { type: 'move', dx: weakest.x - player.x, dy: weakest.y - player.y };
      }
      if (state.draughts > 0 && state.hp < state.maxHp) return { type: 'drink' };
      let best = null;
      let bestScore = -Infinity;
      for (const [dx, dy] of DIRS8) {
        const nx = player.x + dx;
        const ny = player.y + dy;
        if (!passableForPlayer(nx, ny) || enemyAt(nx, ny)) continue;
        const dist = Math.min(...state.enemies.map((e) => Math.max(Math.abs(e.x - nx), Math.abs(e.y - ny))));
        if (dist > bestScore) {
          bestScore = dist;
          best = { type: 'move', dx, dy };
        }
      }
      return best ?? { type: 'wait' };
    }
    // The objective: the next gear the pass demands, then the quest, then home.
    let objective = null;
    if (!state.questDone) {
      for (const key of ['torch', 'rope', 'boots', 'cloak']) {
        if (!state.gear[key]) {
          const item = state.items.find((it) => it.kind === 'gear' && it.gear === key);
          if (item) {
            objective = { x: item.x, y: item.y };
            break;
          }
        }
      }
      if (!objective) {
        if (questKey === 'beast') {
          const beast = state.enemies.find((e) => e.kind === 'beast');
          if (beast) objective = { x: beast.x, y: beast.y };
        }
        if (!objective) objective = { x: target.x, y: target.y };
      }
    } else {
      objective = { x: hearth.x, y: hearth.y };
    }
    const path = findPath({ x: player.x, y: player.y }, objective, (x, y) => {
      if (!passableForPlayer(x, y)) return false;
      return true;
    });
    if (!path || path.length === 0) return { type: 'wait' };
    const next = path[0];
    return { type: 'move', dx: next.x - player.x, dy: next.y - player.y };
  }

  /** A stable snapshot for the determinism test: two runs of one seed must match byte for byte. */
  function snapshot() {
    const foes = state.enemies.map((e) => `${e.kind}@${e.x},${e.y}:${e.hp}`).join('|');
    const gear = Object.entries(state.gear).filter(([, v]) => v).map(([k]) => k).join(',');
    return JSON.stringify({
      seed, quest: state.quest, turns: state.turns, hp: state.hp,
      x: state.player.x, y: state.player.y, kills: state.kills,
      questDone: state.questDone, over: state.over, won: state.won,
      outcome: state.outcome, draughts: state.draughts, gear, foes,
      itemsLeft: state.items.length, logTail: state.log.slice(-3),
    });
  }

  return { state, step, reset, autopilotAction, snapshot, regionAt, regionName, tileAt };
}
