// Combat resolution for Emberfall Tactics.
// One job: work out what an attack does before it happens (so the game can
// preview it) and apply it when it happens. Terrain is the whole story:
// high ground adds damage, woods and shields blunt it, woods make a shot
// likelier to miss.

import { TERRAIN } from './terrain.js';
import { terrainAt, manhattan } from './pathfinding.js';

/**
 * Preview an attack. Returns the numbers the side panel shows and the
 * reason text when a shot is likely to miss or be blunted, or null when
 * the target is out of range.
 */
export function previewAttack(terrainRows, attacker, target) {
  const dist = manhattan(attacker.x, attacker.y, target.x, target.y);
  if (dist > attacker.range || dist === 0) return null;
  const atkTerrain = TERRAIN[terrainAt(terrainRows, attacker.x, attacker.y)];
  const defTerrain = TERRAIN[terrainAt(terrainRows, target.x, target.y)];
  const raw = attacker.damage + atkTerrain.damageBonus;
  const soaked = defTerrain.defense + target.defense;
  const damage = Math.max(1, raw - soaked);
  let hitChance = 95;
  if (defTerrain.defense > 0) hitChance -= 15;
  if (atkTerrain.damageBonus > 0) hitChance += 5;
  hitChance = Math.max(55, Math.min(100, hitChance));
  const reasons = [];
  if (atkTerrain.damageBonus > 0) reasons.push(`+${atkTerrain.damageBonus} high ground`);
  if (defTerrain.defense > 0) reasons.push(`−${defTerrain.defense} ${defTerrain.name.toLowerCase()} cover`);
  if (target.defense > 0) reasons.push(`−${target.defense} armour`);
  return { damage, hitChance, raw, soaked, reasons, dist };
}

/**
 * Resolve an attack. Rolls the hit chance, applies damage, and returns
 * what happened for the log and the floating text.
 */
export function resolveAttack(terrainRows, attacker, target) {
  const preview = previewAttack(terrainRows, attacker, target);
  if (!preview) return null;
  const roll = Math.random() * 100;
  const hit = roll < preview.hitChance;
  let damage = 0;
  let killed = false;
  if (hit) {
    damage = preview.damage;
    target.hp = Math.max(0, target.hp - damage);
    if (target.hp === 0) {
      target.alive = false;
      killed = true;
    }
  }
  return {
    hit,
    damage,
    killed,
    hitChance: preview.hitChance,
    missReason: hit ? null : missReason(terrainRows, target),
  };
}

/** Why a shot missed, in words the player can act on. */
function missReason(terrainRows, target) {
  const defTerrain = TERRAIN[terrainAt(terrainRows, target.x, target.y)];
  if (defTerrain.defense > 0) return `missed — ${defTerrain.name.toLowerCase()} cover`;
  return 'missed — bad luck';
}
