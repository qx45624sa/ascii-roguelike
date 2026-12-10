// The things that live in the pass: enemies with their own habits, and the gear the
// mountain hides. Each entry names what it does so the encounter, not a stat block, is
// what the player has to answer.
export const ENEMIES = {
  wolf: {
    glyph: 'w', name: 'Grey Wolf', hp: 6, atk: 2, range: 5,
    habit: 'Packs hunt by sight, but a lit torch holds them at two paces.',
  },
  goat: {
    glyph: 'g', name: 'Cliff Goat', hp: 8, atk: 2, range: 4,
    habit: 'Charges in a straight line when it has a clear run at you.',
  },
  bandit: {
    glyph: 'b', name: 'Pass Bandit', hp: 10, atk: 3, range: 5,
    habit: 'Circles a wounded traveller; presses hard when your blood is up — or down.',
  },
  wraith: {
    glyph: 's', name: 'Snow Wraith', hp: 12, atk: 3, range: 5,
    habit: 'Drifts through the storm country; the cold is its own country.',
  },
  beast: {
    glyph: 'W', name: 'The Pale Beast', hp: 14, atk: 4, range: 6,
    habit: 'The quest itself. It does not flee, and it hits like a falling rock.',
  },
};

// Where each kind of trouble lives, by region number (1 to 9).
export const ENEMY_REGIONS = {
  wolf: [2, 3, 4],
  goat: [5, 6],
  bandit: [7, 8],
  wraith: [9],
};

// Gear on the ground: its glyph, its region, and the line the game shows when it is found.
export const GEAR_ITEMS = [
  { gear: 'torch', glyph: 'f', region: 2, line: 'You lift the torch. The dark thins; the wolves will think twice.' },
  { gear: 'rope', glyph: 'o', region: 3, line: 'You coil the rope. The chasm can be crossed now.' },
  { gear: 'boots', glyph: 'u', region: 4, line: 'Climbing boots, laced tight. The scree is a road now — and high ground.' },
  { gear: 'cloak', glyph: 'c', region: 6, line: 'A warm cloak, still holding someone else’s summer. The snow cannot bite.' },
];

// The quest's home region, by quest: far from the trailhead, so the whole pass is crossed.
export const QUEST_REGIONS = { relic: 9, curse: 7, beast: 8 };

// Clues the signpost and the hermit give: true, naming the region the quest waits in.
export const CLUE_TEXT = {
  relic: 'The Sun Relic waits in the high tarn — region 9, where the snow never melts.',
  curse: 'The Stone Curse sits on its altar in region 7. Bring light to break it.',
  beast: 'The Pale Beast dens in region 8. It does not flee. Go ready, or not at all.',
};
