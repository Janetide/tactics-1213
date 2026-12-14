// Grid movement and range maths for Emberfall Tactics.
// One job: where a unit can walk, how it gets there, and what it can hit.
// Pure functions over (x, y) tiles — no drawing, no game state.

import { TERRAIN } from './terrain.js';

export const keyOf = (x, y) => `${x},${y}`;

/** Terrain kind at a tile of a mission's terrain grid (array of strings). */
export function terrainAt(terrainRows, x, y) {
  if (y < 0 || y >= terrainRows.length) return 'water';
  const row = terrainRows[y];
  if (x < 0 || x >= row.length) return 'water';
  const letter = row[x];
  if (letter === '.') return 'plain';
  if (letter === 'R') return 'road';
  if (letter === 'F') return 'forest';
  if (letter === 'H') return 'hill';
  return 'water';
}

/** Manhattan distance between two tiles. */
export function manhattan(ax, ay, bx, by) {
  return Math.abs(ax - bx) + Math.abs(ay - by);
}

/**
 * All tiles a unit can reach this turn, with the move cost spent to get
 * there. Walls are water and other units; entering a tile costs its
 * terrain move cost. Returns a Map from "x,y" to { x, y, cost }.
 */
export function reachableTiles(terrainRows, unit, occupied) {
  const start = keyOf(unit.x, unit.y);
  const best = new Map([[start, { x: unit.x, y: unit.y, cost: 0 }]]);
  const queue = [{ x: unit.x, y: unit.y, cost: 0 }];
  while (queue.length > 0) {
    const cur = queue.shift();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cur.x + dx;
      const ny = cur.y + dy;
      const kind = terrainAt(terrainRows, nx, ny);
      const t = TERRAIN[kind];
      if (!t.passable) continue;
      if (occupied.has(keyOf(nx, ny))) continue;
      const cost = cur.cost + t.moveCost;
      if (cost > unit.move) continue;
      const k = keyOf(nx, ny);
      const prev = best.get(k);
      if (prev && prev.cost <= cost) continue;
      best.set(k, { x: nx, y: ny, cost });
      queue.push({ x: nx, y: ny, cost });
    }
  }
  return best;
}

/** Shortest path (list of tiles) from a unit to a reachable tile. */
export function pathTo(terrainRows, unit, tx, ty, occupied) {
  const start = keyOf(unit.x, unit.y);
  const came = new Map([[start, null]]);
  const costSoFar = new Map([[start, 0]]);
  const queue = [{ x: unit.x, y: unit.y, cost: 0 }];
  while (queue.length > 0) {
    const cur = queue.shift();
    if (cur.x === tx && cur.y === ty) break;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cur.x + dx;
      const ny = cur.y + dy;
      const kind = terrainAt(terrainRows, nx, ny);
      const t = TERRAIN[kind];
      if (!t.passable) continue;
      const k = keyOf(nx, ny);
      if (occupied.has(k) && !(nx === tx && ny === ty)) continue;
      const cost = cur.cost + t.moveCost;
      if (cost > unit.move) continue;
      if (costSoFar.has(k) && costSoFar.get(k) <= cost) continue;
      costSoFar.set(k, cost);
      came.set(k, keyOf(cur.x, cur.y));
      queue.push({ x: nx, y: ny, cost });
    }
  }
  const target = keyOf(tx, ty);
  if (!came.has(target)) return null;
  const path = [];
  let k = target;
  while (k !== start) {
    const [x, y] = k.split(',').map(Number);
    path.unshift({ x, y });
    k = came.get(k);
  }
  return path;
}

/** Every tile within a unit's attack range (Manhattan), from its tile. */
export function attackTiles(unit) {
  const tiles = [];
  for (let dy = -unit.range; dy <= unit.range; dy++) {
    for (let dx = -unit.range; dx <= unit.range; dx++) {
      if (Math.abs(dx) + Math.abs(dy) === 0) continue;
      if (Math.abs(dx) + Math.abs(dy) > unit.range) continue;
      tiles.push({ x: unit.x + dx, y: unit.y + dy });
    }
  }
  return tiles;
}

/** All tiles within `range` of a tile — for drawing range previews. */
export function tilesWithin(x, y, range) {
  const tiles = [];
  for (let dy = -range; dy <= range; dy++) {
    for (let dx = -range; dx <= range; dx++) {
      if (Math.abs(dx) + Math.abs(dy) > range) continue;
      tiles.push({ x: x + dx, y: y + dy });
    }
  }
  return tiles;
}

/**
 * Shortest walking cost between two tiles over passable terrain, ignoring
 * units (used to judge how far away a target really is — a river with one
 * bridge makes the far bank close by air and far by foot). Infinity when
 * no walkable route exists.
 */
export function pathDistance(terrainRows, fx, fy, tx, ty) {
  const start = keyOf(fx, fy);
  const target = keyOf(tx, ty);
  if (start === target) return 0;
  const costSoFar = new Map([[start, 0]]);
  const queue = [{ x: fx, y: fy, cost: 0 }];
  while (queue.length > 0) {
    const cur = queue.shift();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cur.x + dx;
      const ny = cur.y + dy;
      const kind = terrainAt(terrainRows, nx, ny);
      const t = TERRAIN[kind];
      if (!t.passable) continue;
      const cost = cur.cost + t.moveCost;
      const k = keyOf(nx, ny);
      if (costSoFar.has(k) && costSoFar.get(k) <= cost) continue;
      costSoFar.set(k, cost);
      if (k === target) return cost;
      queue.push({ x: nx, y: ny, cost });
    }
  }
  return Infinity;
}
