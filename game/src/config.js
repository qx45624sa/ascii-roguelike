// The shape of the mountain: a seeded pass of nine connected regions, and the numbers the
// rules run on. Nothing here touches the DOM: the world is pure data the renderer paints.
export const MAP_W = 78;
export const MAP_H = 42;
export const REGION_COLS = 3;
export const REGION_ROWS = 3;
export const REGION_W = 26;
export const REGION_H = 14;

// Tiles. Walls and trees block movement; scree needs boots, chasm needs rope, snow bites
// without a cloak. The trail is the old path; the pass is what changes on the way back.
export const T_WALL = '#';
export const T_FLOOR = '.';
export const T_TRAIL = ',';
export const T_TREE = 'T';
export const T_STREAM = '~';
export const T_SCREE = '^';
export const T_CHASM = '=';
export const T_SNOW = '*';
export const T_DOOR = 'D';
export const T_SIGN = 'Y';
export const T_SHRINE = '?';
export const T_RELIC = '$';
export const T_ALTAR = 'A';
export const T_LAIR = 'W';
export const T_START = 'S';

// The adventurer and what they carry.
export const PLAYER_GLYPH = '@';
export const PLAYER_HP = 30;
export const PLAYER_ATK = 5;
export const PLAYER_ATK_SCREE = 1; // high ground: standing on scree hits harder
export const DRAUGHT_HEAL = 10;

// Quests, one per seed.
export const QUEST_RELIC = 'relic';
export const QUEST_CURSE = 'curse';
export const QUEST_BEAST = 'beast';
export const QUEST_NAMES = {
  [QUEST_RELIC]: 'Recover the Sun Relic',
  [QUEST_CURSE]: 'Break the Stone Curse',
  [QUEST_BEAST]: 'Drive out the Pale Beast',
};

// Gear: what it is, where it lies, what it opens.
export const GEAR_TORCH = 'torch';
export const GEAR_ROPE = 'rope';
export const GEAR_BOOTS = 'boots';
export const GEAR_CLOAK = 'cloak';
export const GEAR_LABELS = {
  [GEAR_TORCH]: 'Torch — wolves keep their distance',
  [GEAR_ROPE]: 'Rope — cross the chasm',
  [GEAR_BOOTS]: 'Climbing boots — cross the scree',
  [GEAR_CLOAK]: 'Warm cloak — the snow cannot bite',
};

// Canvas: the map is 78x42 cells; the panel on the right carries the quest, clue, gear
// and log so the judge can read the whole game at a glance.
export const CELL_W = 14;
export const CELL_H = 18;
export const TOP_BAR_H = 28;
export const PANEL_W = 172;
export const CANVAS_W = 8 + MAP_W * CELL_W + 8 + PANEL_W;
export const CANVAS_H = TOP_BAR_H + MAP_H * CELL_H + 8;

export const BEST_KEY = 'when-the-mountain-calls-best';
export const STEP = 1; // one keyboard turn per step

/** Which of the nine regions a tile belongs to (1 to 9, row-major). */
export function regionOf(x, y) {
  const col = Math.min(2, Math.max(0, Math.floor(x / REGION_W)));
  const row = Math.min(2, Math.max(0, Math.floor(y / REGION_H)));
  return row * 3 + col + 1;
}
