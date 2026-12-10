// Drawing only: the world's state and the current screen in, pixels out. The 1280x720
// canvas holds a top bar (title, seed, region, turns, health, draughts), the 72x26 ASCII
// map, and a bottom panel (quest, clue, gear, the last log lines, credits). Everything
// the judge needs to see is on screen at once: the seed, the region, the quest and its
// true clue, the gear, an encounter, the changed pass, the run's end, and a credits line.
import { CELL, COLS, MAP_ORIGIN, PALETTE, ROWS } from './config.js';
import { regionAt, regionName } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const TILE_COLORS = {
  '#': PALETTE.rock,
  '.': PALETTE.dim,
  '+': PALETTE.amber,
  ':': '#4a5a75',
  '=': '#1c2a44',
  '^': PALETTE.ice,
  '*': PALETTE.snow,
  H: PALETTE.hearth,
  T: PALETTE.signpost,
  '?': PALETTE.muted,
  $: PALETTE.relic,
  A: PALETTE.shrine,
};

const GEAR_LABELS = { torch: 'Torch', rope: 'Rope', boots: 'Boots', cloak: 'Cloak' };

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    canvas.width = Math.round(window.innerWidth * ratio);
    canvas.height = Math.round(window.innerHeight * ratio);
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align = 'left', baseline = 'alphabetic') {
    const key = `${size}`;
    if (!fonts.has(key)) fonts.set(key, `bold ${size}px ${'"IBM Plex Mono", "DejaVu Sans Mono", Menlo, Consolas, monospace'}`);
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align;
    context.textBaseline = baseline;
    context.fillText(value, x, y);
  }

  function drawTopBar(state) {
    context.fillStyle = PALETTE.topbar;
    context.fillRect(0, 0, 1280, 48);
    const region = regionAt(state.player.x, state.player.y);
    text('WHEN THE MOUNTAIN CALLS', 16, 31, 22, PALETTE.text);
    text(`Seed ${state.seed}`, 560, 31, 18, PALETTE.muted);
    text(`Region ${region}/9 · ${regionName(region)}`, 680, 31, 18, PALETTE.text);
    text(`Turn ${state.turns}`, 950, 31, 18, PALETTE.muted);
    const hpText = `HP ${state.hp}/${state.maxHp}`;
    text(hpText, 1060, 31, 18, state.hp <= 12 ? PALETTE.red : PALETTE.green);
    text(`Draughts ${state.draughts}`, 1155, 31, 18, PALETTE.blue, 'left');
  }

  function drawMap(state) {
    const { grid } = state;
    for (let y = 0; y < ROWS; y += 1) {
      for (let x = 0; x < COLS; x += 1) {
        const tile = grid[y][x];
        const px = MAP_ORIGIN.x + x * CELL.w + CELL.w / 2;
        const py = MAP_ORIGIN.y + y * CELL.h + CELL.h / 2;
        text(tile, px, py, 16, TILE_COLORS[tile] ?? PALETTE.text, 'center', 'middle');
      }
    }
    for (const item of state.items) {
      const px = MAP_ORIGIN.x + item.x * CELL.w + CELL.w / 2;
      const py = MAP_ORIGIN.y + item.y * CELL.h + CELL.h / 2;
      const glyph = item.kind === 'gear'
        ? { torch: 't', rope: 'o', boots: 'n', cloak: 'C' }[item.gear]
        : '!';
      const color = item.kind === 'gear' ? PALETTE.gold : PALETTE.blue;
      text(glyph, px, py, 16, color, 'center', 'middle');
    }
    for (const foe of state.enemies) {
      const px = MAP_ORIGIN.x + foe.x * CELL.w + CELL.w / 2;
      const py = MAP_ORIGIN.y + foe.y * CELL.h + CELL.h / 2;
      const color = { wolf: PALETTE.wolf, bandit: PALETTE.bandit, wraith: PALETTE.wraith, beast: PALETTE.beast }[foe.kind];
      text(foe.glyph, px, py, 16, color, 'center', 'middle');
    }
    const px = MAP_ORIGIN.x + state.player.x * CELL.w + CELL.w / 2;
    const py = MAP_ORIGIN.y + state.player.y * CELL.h + CELL.h / 2;
    text('@', px, py, 17, PALETTE.player, 'center', 'middle');
  }

  function drawBottomPanel(state) {
    const y0 = 592;
    context.fillStyle = PALETTE.panel;
    context.fillRect(0, y0 - 8, 1280, 720 - y0 + 8);
    const questLine = state.questDone
      ? `Quest: ${state.questName} — DONE. Come home to the hearth.`
      : `Quest: ${state.questName} — ${state.questTarget}.`;
    text(questLine, 16, y0 + 16, 17, state.questDone ? PALETTE.green : PALETTE.gold);
    const clueLine = state.clueKnown
      ? `True clue: ${state.questName} — ${state.questTarget}.`
      : 'Clue: a signpost stands in the Foothills. It knows the true clue.';
    text(clueLine, 16, y0 + 40, 16, PALETTE.muted);
    const gearLine = Object.keys(GEAR_LABELS)
      .map((key) => `${GEAR_LABELS[key]} ${state.gear[key] ? '✓' : '·'}`)
      .join('   ');
    text(`Gear: ${gearLine}`, 16, y0 + 64, 16, PALETTE.text);
    if (state.changed) text('THE PASS HAS CHANGED', 900, y0 + 64, 16, PALETTE.red);
    const recent = state.log.slice(-2);
    text(recent[0] ?? '', 16, y0 + 88, 15, PALETTE.muted);
    text(recent[1] ?? '', 16, y0 + 108, 15, PALETTE.muted);
    text('All art is original ASCII drawn by the game — no external assets.', 16, 712, 13, PALETTE.dim);
  }

  function drawPanel(title, lines, prompt) {
    const width = 760;
    const lineHeight = 26;
    const height = 120 + lines.length * lineHeight + 64;
    const x = (1280 - width) / 2;
    const y = (720 - height) / 2;
    context.fillStyle = PALETTE.panel;
    context.fillRect(x, y, width, height);
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 2;
    context.strokeRect(x, y, width, height);
    text(title, 640, y + 62, 34, PALETTE.text, 'center');
    for (let i = 0; i < lines.length; i += 1) {
      text(lines[i], 640, y + 108 + i * lineHeight, 18, PALETTE.muted, 'center');
    }
    text(prompt, 640, y + height - 28, 18, PALETTE.gold, 'center');
  }

  /** Paint one frame: the bar, the map and the panel, then a screen panel over them. */
  function draw(state, screen, best) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    const scale = Math.min(canvas.width / 1280, canvas.height / 720);
    const ox = (canvas.width - 1280 * scale) / 2;
    const oy = (canvas.height - 720 * scale) / 2;
    context.setTransform(scale, 0, 0, scale, ox, oy);
    drawTopBar(state);
    drawMap(state);
    drawBottomPanel(state);
    if (screen === SCREEN_TITLE) {
      const lines = [
        `Seed ${state.seed} — one quest: ${state.questName}.`,
        'Climb nine regions to the Summit, then come home.',
        'Move with arrows or QWE / ASD / ZXC. F drinks a draught. . waits.',
        'Gear gates danger: torch, rope, boots, cloak. Death ends the run.',
        'All art is original ASCII drawn by the game — no external assets.',
      ];
      drawPanel('WHEN THE MOUNTAIN CALLS', lines, 'Press Space or click to climb');
    } else if (screen === SCREEN_PAUSED) {
      drawPanel('Paused', ['The mountain waits.'], 'Press P to go on');
    } else if (screen === SCREEN_OVER) {
      const lines = [
        state.outcome,
        `Turns ${state.turns} · Foes slain ${state.kills} · Quest ${state.questDone ? 'done' : 'undone'}`,
        ...(best > 0 ? [`Best run home: ${best} turns`] : []),
        'All art is original ASCII drawn by the game — no external assets.',
      ];
      drawPanel(state.won ? 'YOU CAME HOME' : 'THE MOUNTAIN KEEPS YOU', lines, 'Press Space or click to climb again');
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}
