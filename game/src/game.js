// Game state for Emberfall Tactics.
// One job: the state machine — title, deployment, battle, victory, defeat —
// plus the turn order, the player's actions, and the enemy phase. Drawing
// lives in renderer.js, input in input.js.

import { MISSIONS } from './maps.js';
import { TERRAIN, describeTerrain } from './terrain.js';
import { makeUnit, livingUnits, refreshUnits } from './units.js';
import { keyOf, terrainAt, reachableTiles, attackTiles } from './pathfinding.js';
import { previewAttack, resolveAttack } from './combat.js';
import { planEnemyTurn } from './ai.js';
import { sfx } from './audio.js';

export const VIEW_W = 1280;
export const VIEW_H = 720;
export const TOP_BAR_H = 64;
export const PANEL_X = 960;
export const BOARD = { x: 16, y: 76, w: 928, h: 628 };

/** Board geometry for a mission: tile size and top-left pixel origin. */
export function boardGeometry(mission) {
  const tile = Math.floor(Math.min(BOARD.w / mission.cols, BOARD.h / mission.rows));
  const w = tile * mission.cols;
  const h = tile * mission.rows;
  return {
    tile,
    ox: BOARD.x + Math.floor((BOARD.w - w) / 2),
    oy: BOARD.y + Math.floor((BOARD.h - h) / 2),
    w,
    h,
  };
}

export class Game {
  constructor() {
    this.screen = 'title'; // title | deploy | battle | missionVictory | campaignVictory | defeat
    this.missionIndex = 0;
    this.mission = MISSIONS[0];
    this.units = [];
    this.turnOrder = [];
    this.currentIndex = 0;
    this.round = 1;
    this.selected = null; // selected unit (any side, for inspection)
    this.hover = null; // {x,y} tile under the mouse
    this.cursor = { x: 0, y: 0 }; // keyboard cursor tile
    this.hoverTarget = null; // enemy unit hovered for a damage preview
    this.log = [];
    this.floats = [];
    this.buttons = []; // rebuilt by the renderer each frame: {id,x,y,w,h}
    this.stats = { kills: 0, unitsLost: 0, rounds: 0 };
    this.campaign = { kills: 0, lost: 0, rounds: 0 };
    this.aiBusy = false;
    this.aiTimer = 0;
    this.aiPlan = null;
    this.banner = '';
    this.unlocked = 1; // missions unlocked on the title screen
    this.shot = null; // ?shot= scene name, set by main.js
  }

  // ---- mission flow ----

  startMission(index) {
    this.missionIndex = index;
    this.mission = MISSIONS[index];
    this.units = [];
    for (const p of this.mission.player) this.units.push(makeUnit(p.type, 'wardens', p.x, p.y));
    for (const e of this.mission.enemy) {
      const unit = makeUnit(e.type, 'horde', e.x, e.y);
      // A mission may soften its Horde (mission 1's scouts): optional
      // per-unit hp / damage overrides on the placement.
      if (e.hp !== undefined) {
        unit.hp = e.hp;
        unit.maxHp = e.hp;
      }
      if (e.damage !== undefined) unit.damage = e.damage;
      this.units.push(unit);
    }
    this.round = 1;
    this.selected = null;
    this.hover = null;
    this.hoverTarget = null;
    this.log = [`${this.mission.name} — ${this.mission.objective}`];
    this.floats = [];
    this.stats = { kills: 0, unitsLost: 0, rounds: 0 };
    // A fresh campaign starts at mission 1; a retry of a later mission
    // keeps the campaign totals so far.
    if (index === 0) this.campaign = { kills: 0, lost: 0, rounds: 0 };
    this.aiBusy = false;
    this.aiPlan = null;
    this.cursor = { x: this.mission.player[0].x, y: this.mission.player[0].y };
    this.screen = 'deploy';
    this.banner = 'Deploy your Wardens';
  }

  beginBattle() {
    this.screen = 'battle';
    this.banner = 'Round 1 — your Wardens move first';
    this.buildTurnOrder();
    this.currentIndex = 0;
    this.selectCurrentUnit();
    this.log.push('Battle begins. Click a highlighted tile to move, a red-ringed enemy to attack.');
    sfx.turn();
  }

  buildTurnOrder() {
    this.turnOrder = livingUnits(this.units)
      .slice()
      .sort((a, b) => b.initiative - a.initiative || (a.side === 'wardens' ? -1 : 1) || a.id - b.id)
      .map((u) => u.id);
  }

  currentUnit() {
    return this.units.find((u) => u.id === this.turnOrder[this.currentIndex]) || null;
  }

  unitAt(x, y) {
    return this.units.find((u) => u.alive && u.x === x && u.y === y) || null;
  }

  occupiedSet(exceptId = null) {
    return new Set(
      this.units.filter((u) => u.alive && u.id !== exceptId).map((u) => keyOf(u.x, u.y)),
    );
  }

  // ---- selection and actions ----

  selectCurrentUnit() {
    const cur = this.currentUnit();
    this.selected = cur && cur.side === 'wardens' ? cur : null;
    if (cur) this.cursor = { x: cur.x, y: cur.y };
  }

  /** Click on a board tile. Returns true when the click did something. */
  clickTile(x, y) {
    if (this.screen === 'deploy') return this.clickDeployTile(x, y);
    if (this.screen !== 'battle' || this.aiBusy) return false;
    const cur = this.currentUnit();
    const clicked = this.unitAt(x, y);
    // Clicking an enemy in range attacks it with the active unit.
    if (clicked && clicked.side === 'horde' && this.selected === cur && cur && !cur.hasActed) {
      const preview = previewAttack(this.mission.terrain, cur, clicked);
      if (preview) {
        this.attackWith(cur, clicked);
        return true;
      }
    }
    // Clicking one of your own units selects it (to inspect, or to act).
    if (clicked && clicked.side === 'wardens') {
      this.selected = clicked;
      this.cursor = { x, y };
      sfx.select();
      return true;
    }
    // Clicking a reachable tile moves the active unit.
    if (this.selected === cur && cur && !cur.hasMoved) {
      const reach = reachableTiles(this.mission.terrain, cur, this.occupiedSet(cur.id));
      if (reach.has(keyOf(x, y)) && !(x === cur.x && y === cur.y)) {
        this.moveUnit(cur, x, y);
        return true;
      }
    }
    this.selected = null;
    return false;
  }

  clickDeployTile(x, y) {
    const z = this.mission.deployZone;
    const inZone = x >= z.x0 && x <= z.x1 && y >= z.y0 && y <= z.y1;
    const clicked = this.unitAt(x, y);
    if (clicked && clicked.side === 'wardens') {
      this.selected = clicked;
      this.cursor = { x, y };
      sfx.select();
      return true;
    }
    if (this.selected && inZone && !this.unitAt(x, y)) {
      this.selected.x = x;
      this.selected.y = y;
      this.cursor = { x, y };
      sfx.move();
      return true;
    }
    return false;
  }

  moveUnit(unit, x, y) {
    unit.x = x;
    unit.y = y;
    unit.hasMoved = true;
    this.cursor = { x, y };
    this.log.push(`${unit.name} moves to (${x + 1}, ${y + 1}).`);
    sfx.move();
  }

  attackWith(attacker, target) {
    const result = resolveAttack(this.mission.terrain, attacker, target);
    if (!result) return;
    attacker.hasActed = true;
    if (result.hit) {
      this.floats.push({ x: target.x, y: target.y, text: `-${result.damage}`, color: '#ffd27a', life: 1.2 });
      this.log.push(`${attacker.name} hits ${target.name} for ${result.damage}.`);
      sfx.hit();
      if (result.killed) {
        this.floats.push({ x: target.x, y: target.y, text: 'DOWN', color: '#ff6b5e', life: 1.6 });
        this.log.push(`${target.name} falls.`);
        sfx.kill();
        if (target.side === 'horde') this.stats.kills++;
        else this.stats.unitsLost++;
      }
    } else {
      this.floats.push({ x: target.x, y: target.y, text: 'MISS', color: '#c9c9c9', life: 1.2 });
      this.log.push(`${attacker.name} ${result.missReason}.`);
      sfx.miss();
    }
    this.checkEnd();
  }

  /** End the active unit's turn and hand over to the next unit. */
  endUnitTurn() {
    if (this.screen !== 'battle' || this.aiBusy) return;
    const cur = this.currentUnit();
    if (cur) {
      cur.hasMoved = true;
      cur.hasActed = true;
    }
    this.selected = null;
    this.advanceTurn();
  }

  advanceTurn() {
    // Skip the dead; when the order wraps, a new round begins.
    for (let steps = 0; steps <= this.turnOrder.length; steps++) {
      this.currentIndex++;
      if (this.currentIndex >= this.turnOrder.length) {
        this.currentIndex = 0;
        this.round++;
        this.stats.rounds = this.round;
        refreshUnits(this.units);
        this.buildTurnOrder();
        this.banner = `Round ${this.round}`;
      }
      const cur = this.currentUnit();
      if (cur && cur.alive) break;
    }
    const cur = this.currentUnit();
    if (!cur) return;
    this.selectCurrentUnit();
    if (cur.side === 'horde') {
      this.aiBusy = true;
      this.aiTimer = 0.7;
      this.aiPlan = null;
      this.banner = `${cur.name} thinks…`;
    } else {
      this.banner = `${cur.name}'s turn — move, then strike`;
      sfx.turn();
    }
  }

  /** One enemy turn, stepped by update() so the player can watch it. */
  stepEnemyTurn() {
    const cur = this.currentUnit();
    if (!cur || !cur.alive || cur.side !== 'horde') {
      this.aiBusy = false;
      return;
    }
    if (!this.aiPlan) {
      this.aiPlan = planEnemyTurn(this, cur);
      if (this.aiPlan.move) {
        this.moveUnit(cur, this.aiPlan.move.x, this.aiPlan.move.y);
        this.aiTimer = 0.7;
        return;
      }
    }
    if (this.aiPlan.target && this.aiPlan.target.alive) {
      this.attackWith(cur, this.aiPlan.target);
    } else {
      cur.hasMoved = true;
      cur.hasActed = true;
    }
    this.aiPlan = null;
    this.aiBusy = false;
    if (this.screen === 'battle') this.advanceTurn();
  }

  checkEnd() {
    const wardens = livingUnits(this.units, 'wardens');
    const horde = livingUnits(this.units, 'horde');
    if (horde.length === 0) {
      this.aiBusy = false;
      this.unlocked = Math.max(this.unlocked, Math.min(3, this.missionIndex + 2));
      this.campaign.kills += this.stats.kills;
      this.campaign.lost += this.stats.unitsLost;
      this.campaign.rounds += this.round;
      if (this.missionIndex >= 2) {
        this.screen = 'campaignVictory';
      } else {
        this.screen = 'missionVictory';
      }
      sfx.victory();
      this.log.push(`${this.mission.name} is won.`);
    } else if (wardens.length === 0) {
      this.aiBusy = false;
      this.screen = 'defeat';
      sfx.defeat();
      this.log.push('The Wardens have fallen.');
    }
  }

  nextMission() {
    this.startMission(Math.min(2, this.missionIndex + 1));
  }

  retryMission() {
    this.startMission(this.missionIndex);
  }

  toTitle() {
    this.screen = 'title';
    this.selected = null;
    this.units = [];
  }

  // ---- per-frame update ----

  update(dt) {
    for (const f of this.floats) f.life -= dt;
    this.floats = this.floats.filter((f) => f.life > 0);
    if (this.aiBusy && this.screen === 'battle') {
      this.aiTimer -= dt;
      if (this.aiTimer <= 0) this.stepEnemyTurn();
    }
  }

  // ---- helpers for the renderer and input ----

  moveRangeOf(unit) {
    if (!unit || unit.side !== 'wardens') return new Map();
    return reachableTiles(this.mission.terrain, unit, this.occupiedSet(unit.id));
  }

  attackRangeOf(unit) {
    if (!unit) return [];
    return attackTiles(unit);
  }

  terrainDescriptionAt(x, y) {
    return describeTerrain(terrainAt(this.mission.terrain, x, y));
  }

  previewForTarget(target) {
    const cur = this.currentUnit();
    if (!cur || cur.side !== 'wardens' || !target || target.side !== 'horde') return null;
    if (cur.hasActed) return null;
    return previewAttack(this.mission.terrain, cur, target);
  }

  // ---- screenshot scenes (?shot=) ----

  /** Put the game into a fixed, readable state for a screenshot. */
  applyShotScene(name) {
    this.shot = name;
    if (name === 'deploy') {
      this.startMission(0);
      this.selected = this.units[0];
      this.cursor = { x: this.units[0].x, y: this.units[0].y };
      return;
    }
    if (name === 'cover') {
      this.startMission(1);
      this.beginBattle();
      const place = (type, side, x, y, hp) => {
        const u = this.units.find((v) => v.type === type && v.side === side && v.hp === v.maxHp);
        if (!u) return;
        u.x = x;
        u.y = y;
        if (hp !== undefined) u.hp = hp;
      };
      place('blade', 'wardens', 5, 4);
      place('bow', 'wardens', 4, 5);
      place('shield', 'wardens', 6, 5);
      place('mage', 'wardens', 7, 6);
      place('blade', 'horde', 6, 3, 18);
      place('mage', 'horde', 6, 4, 10);
      place('bow', 'horde', 8, 2);
      place('shield', 'horde', 9, 3);
      this.round = 3;
      this.stats.rounds = 3;
      this.stats.kills = 2;
      // Active unit: the Ash Ranger, with the wounded Cinder Witch in range.
      const bow = this.units.find((u) => u.type === 'bow' && u.side === 'wardens');
      this.turnOrder = this.units.filter((u) => u.alive).map((u) => u.id);
      this.currentIndex = this.turnOrder.indexOf(bow.id);
      this.selected = bow;
      this.cursor = { x: bow.x, y: bow.y };
      this.hoverTarget = this.units.find((u) => u.type === 'mage' && u.side === 'horde');
      this.hover = { x: this.hoverTarget.x, y: this.hoverTarget.y };
      this.banner = 'Round 3 — Ash Ranger to act';
      this.log = [
        'Ash Ranger to act — the Cinder Witch is in range.',
        'Ember Bulwark holds the middle of the wood.',
        'Warden Blade cut down a Gloom Archer.',
        'Round 3 — Ash Ranger to act',
      ];
      return;
    }
    if (name === 'mission3') {
      this.startMission(2);
      this.beginBattle();
      const set = (id, x, y, hp) => {
        const u = this.units[id];
        u.x = x;
        u.y = y;
        if (hp !== undefined) u.hp = hp;
      };
      // units order: 5 wardens then 7 horde, as built in startMission.
      set(0, 6, 6);
      set(1, 7, 7);
      set(2, 8, 6);
      set(3, 9, 7);
      set(4, 5, 7);
      set(5, 7, 4, 40); // warchief
      set(6, 5, 4);
      set(7, 6, 3);
      set(8, 7, 2, 12); // mage
      set(9, 10, 5);
      this.round = 2;
      this.stats.rounds = 2;
      this.stats.kills = 1;
      const bow = this.units[1];
      this.turnOrder = this.units.filter((u) => u.alive).map((u) => u.id);
      this.currentIndex = this.turnOrder.indexOf(bow.id);
      this.selected = bow;
      this.cursor = { x: bow.x, y: bow.y };
      this.hoverTarget = this.units[5];
      this.hover = { x: this.hoverTarget.x, y: this.hoverTarget.y };
      this.banner = 'Round 2 — Ash Ranger to act';
      this.log = [
        'The Warchief advances on the bridge.',
        'Cinder Mage burned a Rust Shield.',
        'Round 2 — Ash Ranger to act',
      ];
      return;
    }
    if (name === 'victory') {
      this.startMission(2);
      this.beginBattle();
      for (const u of this.units) {
        if (u.side === 'horde') {
          u.alive = false;
          u.hp = 0;
        }
      }
      this.stats = { kills: 5, unitsLost: 1, rounds: 6 };
      this.campaign = { kills: 12, lost: 2, rounds: 24 };
      this.screen = 'campaignVictory';
      this.log = ['The Cinder Gate is won. The Ember Wardens stand.'];
    }
  }
}
