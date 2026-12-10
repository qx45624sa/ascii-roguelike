// Bump combat: one keyboard turn, one decision. The tactics live here, not in the numbers:
// a torch holds wolves off, scree is high ground, a doorway is worth more than a sword,
// and a draught drunk a turn early beats a draught drunk a turn late.
import { PLAYER_ATK, PLAYER_ATK_SCREE, DRAUGHT_HEAL, T_SCREE, regionOf } from './config.js';

/** Damage the player deals on a bump attack. Standing on scree is high ground. */
export function playerDamage(state) {
  const tile = state.grid[state.player.y][state.player.x];
  let dmg = PLAYER_ATK + (tile === T_SCREE && state.gear.boots ? PLAYER_ATK_SCREE : 0);
  return dmg;
}

/** Whether this enemy will close with the player at all: wolves will not press a torch. */
export function enemyWillApproach(enemy, state) {
  if (enemy.kind === 'wolf' && state.gear.torch) {
    const d = Math.abs(enemy.x - state.player.x) + Math.abs(enemy.y - state.player.y);
    if (d <= 2) return false;
  }
  return true;
}

/** Resolve the player's bump attack on `enemy`. Returns the log lines it caused. */
export function strikeEnemy(state, enemy) {
  const lines = [];
  const dmg = playerDamage(state);
  enemy.hp -= dmg;
  if (enemy.hp <= 0) {
    enemy.dead = true;
    state.kills += 1;
    lines.push(`You strike the ${enemy.name} down (${dmg}).`);
    if (state.quest === 'beast' && enemy.kind === 'beast') {
      lines.push('The Pale Beast is driven out. The pass exhales — and then it stirs.');
    }
  } else {
    lines.push(`You hit the ${enemy.name} (${dmg}). It has ${enemy.hp} left.`);
  }
  return lines;
}

/** Resolve one enemy's attack on the player. Returns the log lines it caused. */
export function strikePlayer(state, enemy) {
  const lines = [];
  state.player.hp -= enemy.atk;
  lines.push(`The ${enemy.name} hits you (${enemy.atk}).`);
  if (state.player.hp <= 0) {
    state.player.hp = 0;
    state.over = true;
    state.outcome = 'slain';
    state.cause = `Slain by a ${enemy.name} in region ${regionOf(state.player.x, state.player.y)}.`;
  }
  return lines;
}

/** Drink a draught: one turn, only when hurt and only when one is carried. */
export function quaffDraught(state) {
  if (state.draughts <= 0) return ['No draught left to drink.'];
  if (state.player.hp >= state.player.maxHp) return ['You are already hale. Save the draught.'];
  const healed = Math.min(DRAUGHT_HEAL, state.player.maxHp - state.player.hp);
  state.player.hp += healed;
  state.draughts -= 1;
  return [`You drink a draught (+${healed} health). ${state.draughts} left.`];
}
