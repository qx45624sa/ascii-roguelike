// The painter: the mountain as ASCII on canvas, and a panel that names the seed, the
// region, the quest, the clue and the gear, so the whole game reads at a glance —
// including when the screenshots are shrunk to a contact sheet.
import {
  MAP_W, MAP_H, REGION_W, REGION_H, CELL_W, CELL_H, TOP_BAR_H, PANEL_W,
  CANVAS_W, CANVAS_H, T_WALL, T_FLOOR, T_TRAIL, T_TREE, T_STREAM, T_SCREE,
  T_CHASM, T_SNOW, T_DOOR, T_SIGN, T_SHRINE, T_RELIC, T_ALTAR, T_LAIR, T_START,
  QUEST_NAMES, GEAR_LABELS,
} from './config.js';
import { regionOf } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const BG = '#0e1116';
const PANEL_BG = '#151a23';
const LINE = '#2a3242';
const INK = '#d7dde8';
const DIM = '#7c8798';

const TILE_STYLE = {
  [T_WALL]: { fg: '#9aa7b8', bg: '#1c222c' },
  [T_FLOOR]: { fg: '#5a6472', bg: '#12161d' },
  [T_TRAIL]: { fg: '#8a7a55', bg: '#171510' },
  [T_TREE]: { fg: '#3f7a4e', bg: '#12161d' },
  [T_STREAM]: { fg: '#4a90b8', bg: '#0f1c26' },
  [T_SCREE]: { fg: '#8a8f96', bg: '#181a1e' },
  [T_CHASM]: { fg: '#39415a', bg: '#0a0d14' },
  [T_SNOW]: { fg: '#dfe8f2', bg: '#1a2029' },
  [T_DOOR]: { fg: '#c9a86a', bg: '#171510' },
  [T_SIGN]: { fg: '#d8b25c', bg: '#12161d' },
  [T_SHRINE]: { fg: '#b48ce8', bg: '#12161d' },
  [T_RELIC]: { fg: '#ffd75e', bg: '#1d1a10' },
  [T_ALTAR]: { fg: '#c97bff', bg: '#1a1420' },
  [T_LAIR]: { fg: '#ff5a4e', bg: '#1d1214' },
  [T_START]: { fg: '#7fd08a', bg: '#12161d' },
};
const ENEMY_STYLE = {
  w: '#c96a4a', g: '#b8a88a', b: '#e07a5f', s: '#9fd8e8', W: '#ff3b30',
};
const ITEM_STYLE = { f: '#ffb347', o: '#d8c9a0', u: '#a8c8e8', c: '#e8a8c8', '!': '#7be08a' };

function wrap(text, width) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const w of words) {
    if ((line + ' ' + w).trim().length > width) {
      if (line) lines.push(line);
      line = w;
    } else line = (line + ' ' + w).trim();
  }
  if (line) lines.push(line);
  return lines;
}

export function createRenderer(canvas) {
  canvas.width = CANVAS_W;
  canvas.height = CANVAS_H;
  const ctx = canvas.getContext('2d');

  function drawMap(state) {
    const ox = 8;
    const oy = TOP_BAR_H;
    for (let y = 0; y < MAP_H; y += 1) {
      for (let x = 0; x < MAP_W; x += 1) {
        const t = state.grid[y][x];
        const s = TILE_STYLE[t] ?? TILE_STYLE[T_FLOOR];
        ctx.fillStyle = s.bg;
        ctx.fillRect(ox + x * CELL_W, oy + y * CELL_H, CELL_W, CELL_H);
        ctx.fillStyle = s.fg;
        ctx.font = '13px "Courier New", monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(t, ox + x * CELL_W + CELL_W / 2, oy + y * CELL_H + CELL_H / 2 + 0.5);
      }
    }
    // Region numbers, faint, at each region's corner: the map reads at a glance.
    ctx.font = 'bold 11px "Courier New", monospace';
    ctx.fillStyle = '#4a5568';
    for (let region = 1; region <= 9; region += 1) {
      const col = (region - 1) % 3;
      const row = Math.floor((region - 1) / 3);
      ctx.fillText(String(region), ox + col * REGION_W * CELL_W + 8, oy + row * REGION_H * CELL_H + 9);
    }
    // Items on the ground.
    for (const it of state.items) {
      ctx.fillStyle = ITEM_STYLE[it.glyph] ?? '#7be08a';
      ctx.font = 'bold 14px "Courier New", monospace';
      ctx.fillText(it.glyph, ox + it.x * CELL_W + CELL_W / 2, oy + it.y * CELL_H + CELL_H / 2 + 0.5);
    }
    // The hermit.
    ctx.fillStyle = '#f2f2f2';
    ctx.font = 'bold 14px "Courier New", monospace';
    ctx.fillText('h', ox + state.hermit.x * CELL_W + CELL_W / 2, oy + state.hermit.y * CELL_H + CELL_H / 2 + 0.5);
    // Enemies.
    for (const e of state.enemies) {
      if (e.dead) continue;
      ctx.fillStyle = ENEMY_STYLE[e.glyph] ?? '#ff5a4e';
      ctx.font = 'bold 14px "Courier New", monospace';
      ctx.fillText(e.glyph, ox + e.x * CELL_W + CELL_W / 2, oy + e.y * CELL_H + CELL_H / 2 + 0.5);
    }
    // The adventurer, last so nothing covers them.
    ctx.fillStyle = '#ffe14d';
    ctx.font = 'bold 15px "Courier New", monospace';
    ctx.fillText('@', ox + state.player.x * CELL_W + CELL_W / 2, oy + state.player.y * CELL_H + CELL_H / 2 + 0.5);
    // A ring on the quest's home when it is done: the way back is the game now.
    if (state.questDone) {
      ctx.strokeStyle = '#7fd08a';
      ctx.lineWidth = 1;
      ctx.strokeRect(ox + state.start.x * CELL_W + 1, oy + state.start.y * CELL_H + 1, CELL_W - 2, CELL_H - 2);
    }
  }

  function drawTopBar(state) {
    ctx.fillStyle = PANEL_BG;
    ctx.fillRect(0, 0, CANVAS_W, TOP_BAR_H);
    ctx.fillStyle = LINE;
    ctx.fillRect(0, TOP_BAR_H - 1, CANVAS_W, 1);
    ctx.font = 'bold 13px "Courier New", monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffe14d';
    ctx.fillText('WHEN THE MOUNTAIN CALLS', 10, TOP_BAR_H / 2 + 0.5);
    const region = regionOf(state.player.x, state.player.y);
    ctx.fillStyle = INK;
    ctx.font = '12px "Courier New", monospace';
    const mid = `Seed ${state.seed}   Region ${region}/9   ${QUEST_NAMES[state.quest]}${state.questDone ? ' — DONE, get home!' : ''}`;
    ctx.fillText(mid, 268, TOP_BAR_H / 2 + 0.5);
    const hp = `HP ${state.player.hp}/${state.player.maxHp}   Turns ${state.turns}   Foes ${state.kills}`;
    ctx.textAlign = 'right';
    ctx.fillText(hp, CANVAS_W - 10, TOP_BAR_H / 2 + 0.5);
    ctx.textAlign = 'left';
  }

  function drawPanel(state) {
    const x0 = 8 + MAP_W * CELL_W + 8;
    const w = PANEL_W;
    ctx.fillStyle = PANEL_BG;
    ctx.fillRect(x0, TOP_BAR_H, w, MAP_H * CELL_H);
    ctx.fillStyle = LINE;
    ctx.fillRect(x0, TOP_BAR_H, 1, MAP_H * CELL_H);
    let y = TOP_BAR_H + 16;
    const head = (text) => {
      ctx.fillStyle = '#ffe14d';
      ctx.font = 'bold 11px "Courier New", monospace';
      ctx.fillText(text, x0 + 10, y);
      y += 15;
    };
    const body = (text, color) => {
      ctx.fillStyle = color ?? INK;
      ctx.font = '11px "Courier New", monospace';
      // The panel holds 22 characters a line at this font; wider lines run past
      // the canvas edge, so wrap short.
      for (const line of wrap(text, 22)) {
        ctx.fillText(line, x0 + 10, y);
        y += 13;
      }
      y += 4;
    };
    head('QUEST');
    body(QUEST_NAMES[state.quest] + (state.questDone ? ' — done!' : ''), state.questDone ? '#7fd08a' : INK);
    head('CLUE');
    body(state.clue, DIM);
    head('GEAR');
    const gear = state.gear;
    body(`Torch ${gear.torch ? '✓' : '·'}  Rope ${gear.rope ? '✓' : '·'}`, INK);
    body(`Boots ${gear.boots ? '✓' : '·'}  Cloak ${gear.cloak ? '✓' : '·'}`, INK);
    body(`Draughts ${state.draughts} (Q)`, INK);
    head('THE PASS');
    body(state.changed
      ? 'CHANGED: rockfall blocks the old trail; wraiths wait near home.'
      : 'The old trail winds up through all nine regions.', DIM);
    head('LOG');
    const lines = state.log.slice(-6);
    for (const line of lines) body(line, DIM);
    y = TOP_BAR_H + MAP_H * CELL_H - 34;
    ctx.fillStyle = LINE;
    ctx.fillRect(x0 + 10, y, w - 20, 1);
    y += 14;
    ctx.fillStyle = DIM;
    ctx.font = '10px "Courier New", monospace';
    ctx.fillText('Art: original ASCII.', x0 + 10, y);
    ctx.fillText('No external assets.', x0 + 10, y + 12);
  }

  function overlay(title, lines, accent) {
    ctx.fillStyle = 'rgba(8, 10, 14, 0.82)';
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    const boxW = 560;
    const boxH = 64 + lines.length * 20;
    const bx = (CANVAS_W - boxW) / 2;
    const by = (CANVAS_H - boxH) / 2;
    ctx.fillStyle = '#151a23';
    ctx.fillRect(bx, by, boxW, boxH);
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2;
    ctx.strokeRect(bx, by, boxW, boxH);
    ctx.textAlign = 'center';
    ctx.fillStyle = accent;
    ctx.font = 'bold 22px "Courier New", monospace';
    ctx.fillText(title, CANVAS_W / 2, by + 38);
    ctx.fillStyle = INK;
    ctx.font = '13px "Courier New", monospace';
    lines.forEach((line, i) => ctx.fillText(line, CANVAS_W / 2, by + 68 + i * 20));
    ctx.textAlign = 'left';
  }

  function draw(state, screen, best) {
    ctx.fillStyle = BG;
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    if (screen === SCREEN_TITLE) {
      drawMap(state);
      drawTopBar(state);
      drawPanel(state);
      overlay('WHEN THE MOUNTAIN CALLS', [
        'An ASCII roguelike: nine regions, one @, one quest.',
        `${QUEST_NAMES[state.quest]} — seed ${state.seed}.`,
        'Arrows / WASD / HJKL to move · . to wait · Q to drink · P to pause',
        'Read the signpost. Mind the wolves. Come home.',
        'Press Enter or click to climb.',
      ], '#ffe14d');
      return;
    }
    drawMap(state);
    drawTopBar(state);
    drawPanel(state);
    if (screen === SCREEN_PAUSED) {
      overlay('PAUSED', ['The mountain waits.', 'Press P or Enter to go on.'], DIM);
    } else if (screen === SCREEN_OVER) {
      const won = state.outcome === 'won';
      overlay(won ? 'YOU CAME HOME' : 'THE RUN ENDS', [
        state.cause,
        `Turns ${state.turns} · Foes faced down ${state.kills} · Regions seen ${state.regionsVisited.size}/9`,
        `Quest: ${QUEST_NAMES[state.quest]} — ${state.questDone ? 'done' : 'left undone'}`,
        `Best run: ${best} turns home.`,
        'Press Enter to climb again.',
      ], won ? '#7fd08a' : '#ff5a4e');
    }
  }

  return { draw };
}
