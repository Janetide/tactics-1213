// Enemy AI for Emberfall Tactics.
// One job: decide what one Ashen Horde unit does on its turn. The rule is
// simple and readable on the board: if a Warden is in reach, finish one it
// can kill, otherwise fight the nearest; if none is in reach, walk toward
// the nearest Warden by foot (so a river with one bridge sends it to the
// bridge) and hit if the walk brings one into reach. Ties break toward the
// lowest unit id, so the AI never surprises the player with a coin flip.

import { TERRAIN } from './terrain.js';
import { keyOf, terrainAt, manhattan, reachableTiles, attackTiles, pathDistance } from './pathfinding.js';
import { previewAttack } from './combat.js';

/**
 * Pick a target in range. A Horde unit finishes a Warden it can kill, and
 * otherwise fights the nearest one — it does not spend every turn deleting
 * the same fragile Ranger from across the wood, which no player could plan
 * around. Ties go to the lowest HP, then the lowest unit id.
 */
function chooseTarget(game, unit) {
  const inRange = attackTiles(unit);
  let killable = null;
  let nearest = null;
  let nearestDist = Infinity;
  for (const t of inRange) {
    const target = game.unitAt(t.x, t.y);
    if (!target || target.side !== 'wardens' || !target.alive) continue;
    const preview = previewAttack(game.mission.terrain, unit, target);
    if (!preview) continue;
    if (preview.damage >= target.hp) {
      if (!killable || target.hp < killable.hp || (target.hp === killable.hp && target.id < killable.id)) {
        killable = target;
      }
    }
    const d = manhattan(unit.x, unit.y, target.x, target.y);
    if (d < nearestDist || (d === nearestDist && (!nearest || target.hp < nearest.hp))) {
      nearest = target;
      nearestDist = d;
    }
  }
  return killable || nearest;
}

/** The weakest living Warden inside `unit`'s attack range, or null. */
function weakestInRange(game, unit) {
  return chooseTarget(game, unit);
}

/** Nearest living Warden by Manhattan distance, ties to the lowest id. */
function nearestWarden(game, unit) {
  let best = null;
  let bestDist = Infinity;
  for (const w of game.units) {
    if (w.side !== 'wardens' || !w.alive) continue;
    const d = manhattan(unit.x, unit.y, w.x, w.y);
    if (d < bestDist || (d === bestDist && w.id < best.id)) {
      best = w;
      bestDist = d;
    }
  }
  return best;
}

/**
 * Plan one enemy turn. Returns { move: {x,y} | null, target: unit | null }.
 * The game applies the move, then the attack, so the screen shows both.
 */
export function planEnemyTurn(game, unit) {
  // Already in reach: hit the weakest Warden and stay put.
  const standing = weakestInRange(game, unit);
  if (standing) return { move: null, target: standing };

  const prey = nearestWarden(game, unit);
  if (!prey) return { move: null, target: null };

  // Walk: every tile the unit can reach, scored by how close it leaves the
  // unit to its prey by foot — not by air, so a river with one bridge sends
  // the unit to the bridge instead of shuffling at the water's edge.
  // Prefer a tile that also puts a Warden in range, and high ground over
  // flat land. The unit never steps onto a Warden.
  const occupied = new Set(game.units.filter((u) => u.alive && u.id !== unit.id).map((u) => keyOf(u.x, u.y)));
  const reach = reachableTiles(game.mission.terrain, unit, occupied);
  let bestTile = null;
  let bestScore = -Infinity;
  for (const tile of reach.values()) {
    if (tile.x === unit.x && tile.y === unit.y) continue;
    const walk = pathDistance(game.mission.terrain, tile.x, tile.y, prey.x, prey.y);
    const dist = walk === Infinity ? manhattan(tile.x, tile.y, prey.x, prey.y) + 100 : walk;
    const terrain = TERRAIN[terrainAt(game.mission.terrain, tile.x, tile.y)];
    let score = -dist * 10 + terrain.damageBonus * 3 - tile.cost;
    // A tile that brings a Warden into range wins over a merely closer one.
    const probe = { ...unit, x: tile.x, y: tile.y };
    const victim = weakestInRange({ ...game, unitAt: (x, y) => game.unitAt(x, y) }, probe);
    if (victim) score += 50 - victim.hp;
    if (score > bestScore) {
      bestScore = score;
      bestTile = tile;
    }
  }
  if (!bestTile) return { move: null, target: null };

  // After the walk, hit the weakest Warden now in range, if any.
  const moved = { ...unit, x: bestTile.x, y: bestTile.y };
  const victim = weakestInRange(game, moved);
  return { move: { x: bestTile.x, y: bestTile.y }, target: victim };
}

/** Expected damage text the AI weighs — kept for the dossier's outline. */
export function expectedDamage(terrainRows, attacker, target) {
  const preview = previewAttack(terrainRows, attacker, target);
  if (!preview) return 0;
  return (preview.damage * preview.hitChance) / 100;
}
