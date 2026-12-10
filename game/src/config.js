// Every tuning number and colour in one place. The mountain is one grid, 72 columns by
// 26 rows, drawn as monospace ASCII on a 1280x720 canvas; nothing below depends on the
// window size, so the headless test and the browser render the same game.

export const COLS = 72;
export const ROWS = 26;

/** Pixels per map cell in the browser render. */
export const CELL = { w: 16, h: 20 };
/** Top-left corner of the map on the 1280x720 canvas. */
export const MAP_ORIGIN = { x: 16, y: 56 };

/** The nine regions, in the order the pass climbs them: a serpentine chain from Home
 *  (bottom-left) to the Summit (top-right). Each entry names its cell in the 3x3 grid
 *  of region bands: [row band, column band]. */
export const REGIONS = [
  { id: 1, name: 'Home', band: [2, 0] },
  { id: 2, name: 'Foothills', band: [2, 1] },
  { id: 3, name: 'Pinewood', band: [2, 2] },
  { id: 4, name: 'Dark Caves', band: [1, 2] },
  { id: 5, name: 'Old Shrine', band: [1, 1] },
  { id: 6, name: 'The Chasm', band: [1, 0] },
  { id: 7, name: 'Scree Slope', band: [0, 0] },
  { id: 8, name: 'Snowfield', band: [0, 1] },
  { id: 9, name: 'Summit', band: [0, 2] },
];

/** Column bands and row bands of the 3x3 region grid, in tiles. */
export const BAND_COLS = [0, 24, 48, 72];
export const BAND_ROWS = [0, 8, 17, 26];

/** The three quests; the seed picks exactly one. */
export const QUESTS = {
  relic: { key: 'relic', name: 'Recover the Sky Relic', target: 'the Sky Relic on the Summit' },
  curse: { key: 'curse', name: 'Break the Mountain Curse', target: 'the cursed shrine on the Summit' },
  beast: { key: 'beast', name: 'Drive Out the Beast', target: 'the beast denning on the Summit' },
};

/** Gear, in the order the pass demands it: each gates one danger further up. */
export const GEAR = {
  torch: { key: 'torch', name: 'Torch', glyph: 't', region: 3, gates: 'the dark caves' },
  rope: { key: 'rope', name: 'Rope', glyph: 'r', region: 5, gates: 'the chasm' },
  boots: { key: 'boots', name: 'Boots', glyph: 'b', region: 6, gates: 'the scree ice' },
  cloak: { key: 'cloak', name: 'Cloak', glyph: 'c', region: 7, gates: 'the snowfield' },
};

/** The player. */
export const PLAYER = { hp: 34, atk: 5, draughts: 2, draughtHeal: 12, lowHp: 14 };

/** Enemies: glyph, hit points, attack, chase range, and the regions they haunt. */
export const FOES = {
  wolf: { glyph: 'w', name: 'wolf', hp: 6, atk: 2, range: 6, regions: [2, 3, 4] },
  bandit: { glyph: 'b', name: 'bandit', hp: 10, atk: 3, range: 6, regions: [5, 6] },
  wraith: { glyph: 'W', name: 'wraith', hp: 8, atk: 3, range: 7, regions: [8, 9] },
  beast: { glyph: 'B', name: 'the Beast', hp: 14, atk: 4, range: 8, regions: [9] },
};

/** Foes per region, by kind: how many of each the pass holds (seeded placement). */
export const FOE_COUNTS = { wolf: 5, bandit: 4, wraith: 2 };

/** A run ends after this many turns without an outcome (a safety net, never reached). */
export const TURN_CAP = 4000;

/** Healing when the quest is completed, and the draughts the pass hides. */
export const QUEST_HEAL = 8;
export const DRAUGHT_SPOTS = [3, 5, 7];

/** Where the best run is kept between visits (this browser only). */
export const BEST_KEY = 'when-the-mountain-calls.best';

export const PALETTE = {
  backdrop: '#0d1117',
  topbar: '#161d27',
  panel: '#1b2432',
  panelEdge: '#3a4a63',
  text: '#e8eef7',
  muted: '#93a1b5',
  dim: '#5b6b80',
  gold: '#f2c94c',
  green: '#7dd87d',
  red: '#e5534b',
  blue: '#6cb6ff',
  amber: '#e8a33d',
  snow: '#cfe3f5',
  rock: '#8d97a8',
  grass: '#6f9e5f',
  dark: '#232c3d',
  ice: '#9fd8e8',
  chasm: '#0a0e14',
  hearth: '#ff9d5c',
  player: '#ffd75e',
  wolf: '#b0b8c8',
  bandit: '#e08a5c',
  wraith: '#b48ce8',
  beast: '#ff6b5e',
  relic: '#ffe98a',
  shrine: '#c9a7ff',
  signpost: '#d8b25c',
};

export const FONT = '"IBM Plex Mono", "DejaVu Sans Mono", Menlo, Consolas, monospace';
