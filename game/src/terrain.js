// Terrain definitions for Emberfall Tactics.
// One job: describe every tile kind — what it costs to cross, what cover it
// gives, and what bonus it gives an attacker standing on it.

export const TERRAIN = {
  plain: {
    name: 'Plains',
    moveCost: 1,
    defense: 0,
    damageBonus: 0,
    passable: true,
    ground: '#6f8f4e',
    groundEdge: '#57703c',
    detail: '#7fa45c',
  },
  road: {
    name: 'Old Road',
    moveCost: 1,
    defense: 0,
    damageBonus: 0,
    passable: true,
    ground: '#8a7a5a',
    groundEdge: '#6d6046',
    detail: '#9c8c6b',
  },
  forest: {
    name: 'Emberwood',
    moveCost: 2,
    defense: 2,
    damageBonus: 0,
    passable: true,
    ground: '#3f6b3a',
    groundEdge: '#2f522c',
    detail: '#4d8147',
  },
  hill: {
    name: 'High Ground',
    moveCost: 2,
    defense: 0,
    damageBonus: 2,
    passable: true,
    ground: '#a08048',
    groundEdge: '#7d6136',
    detail: '#b3905a',
  },
  water: {
    name: 'Ashwater',
    moveCost: Infinity,
    defense: 0,
    damageBonus: 0,
    passable: false,
    ground: '#3d6d8a',
    groundEdge: '#2c5066',
    detail: '#4d84a3',
  },
};

/** Short letter used in the mission map strings in maps.js. */
export const TERRAIN_LETTER = {
  '.': 'plain',
  'R': 'road',
  'F': 'forest',
  'H': 'hill',
  'W': 'water',
};

/** Human-readable line explaining why a tile matters, for the side panel. */
export function describeTerrain(kind) {
  const t = TERRAIN[kind];
  const parts = [t.name];
  if (!t.passable) parts.push('impassable');
  else if (t.moveCost > 1) parts.push(`costs ${t.moveCost} move`);
  if (t.defense > 0) parts.push(`+${t.defense} defence`);
  if (t.damageBonus > 0) parts.push(`+${t.damageBonus} damage when attacking from here`);
  return parts.join(' · ');
}
