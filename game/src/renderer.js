// Rendering for Emberfall Tactics.
// One job: draw every screen on the canvas — the board, the units, the
// range overlays, the turn-order bar, the side panel and the menus. It
// never changes game state; it only reads it (and records button rects
// for input.js).

import { VIEW_W, VIEW_H, TOP_BAR_H, PANEL_X, BOARD, boardGeometry } from './game.js';
import { TERRAIN, describeTerrain } from './terrain.js';
import { FACTIONS, UNIT_TYPES } from './units.js';
import { keyOf, terrainAt, tilesWithin } from './pathfinding.js';
import { previewAttack } from './combat.js';

const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, s, x, y, size, color, weight = 'normal', align = 'left') {
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(s, x, y);
}

function button(game, ctx, id, x, y, w, h, label, opts = {}) {
  const { disabled = false, accent = false } = opts;
  game.buttons.push({ id, x, y, w, h, disabled });
  ctx.fillStyle = disabled ? '#3a3f46' : accent ? '#c98a2b' : '#2e4a3a';
  rr(ctx, x, y, w, h, 8);
  ctx.fill();
  ctx.strokeStyle = disabled ? '#555' : accent ? '#ffd27a' : '#5a7a68';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  text(ctx, label, x + w / 2, y + h / 2 + 5, 15, disabled ? '#888' : '#f2ead8', 'bold', 'center');
}

function hpBar(ctx, x, y, w, hp, maxHp) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(x, y, w, 6);
  const frac = Math.max(0, hp / maxHp);
  ctx.fillStyle = frac > 0.5 ? '#7fc25e' : frac > 0.25 ? '#e8a33d' : '#e05a4e';
  ctx.fillRect(x, y, w * frac, 6);
}

/** Class silhouette drawn inside a unit disc — distinct per class. */
function drawClassGlyph(ctx, type, cx, cy, r, color) {
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  if (type === 'blade') {
    // Sword: a blade triangle with a crossguard.
    ctx.beginPath();
    ctx.moveTo(cx, cy - r * 0.95);
    ctx.lineTo(cx + r * 0.28, cy + r * 0.1);
    ctx.lineTo(cx - r * 0.28, cy + r * 0.1);
    ctx.closePath();
    ctx.fill();
    ctx.fillRect(cx - r * 0.55, cy + r * 0.18, r * 1.1, r * 0.18);
    ctx.fillRect(cx - r * 0.1, cy + r * 0.3, r * 0.2, r * 0.55);
  } else if (type === 'bow') {
    // Bow: an arc with a string.
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.8, -Math.PI * 0.7, Math.PI * 0.7);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx + r * 0.62, cy - r * 0.51);
    ctx.lineTo(cx + r * 0.62, cy + r * 0.51);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx - r * 0.2, cy);
    ctx.lineTo(cx + r * 0.62, cy);
    ctx.stroke();
  } else if (type === 'shield') {
    // Shield: a square plate with a boss.
    rr(ctx, cx - r * 0.6, cy - r * 0.6, r * 1.2, r * 1.2, 4);
    ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.28, 0, Math.PI * 2);
    ctx.fill();
  } else if (type === 'mage') {
    // Ember star: a four-point star.
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const ang = (i * Math.PI) / 4 - Math.PI / 2;
      const rad = i % 2 === 0 ? r * 0.95 : r * 0.38;
      const px = cx + Math.cos(ang) * rad;
      const py = cy + Math.sin(ang) * rad;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
  } else if (type === 'warchief') {
    // Crowned blade: sword plus three crown spikes.
    ctx.beginPath();
    ctx.moveTo(cx, cy - r * 0.9);
    ctx.lineTo(cx + r * 0.26, cy + r * 0.05);
    ctx.lineTo(cx - r * 0.26, cy + r * 0.05);
    ctx.closePath();
    ctx.fill();
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.moveTo(cx + i * r * 0.5 - r * 0.16, cy - r * 0.5);
      ctx.lineTo(cx + i * r * 0.5, cy - r * 0.95);
      ctx.lineTo(cx + i * r * 0.5 + r * 0.16, cy - r * 0.5);
      ctx.closePath();
      ctx.fill();
    }
  }
}

function drawUnit(ctx, game, unit, geo) {
  const { tile, ox, oy } = geo;
  const cx = ox + unit.x * tile + tile / 2;
  const cy = oy + unit.y * tile + tile / 2;
  const faction = FACTIONS[unit.side];
  const r = tile * 0.34;
  const isCurrent = game.currentUnit() === unit && game.screen === 'battle';
  const isSelected = game.selected === unit;
  // Base disc.
  ctx.beginPath();
  ctx.arc(cx, cy, r + 3, 0, Math.PI * 2);
  ctx.fillStyle = faction.dark;
  ctx.fill();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = faction.color;
  ctx.fill();
  // Glyph.
  drawClassGlyph(ctx, unit.type, cx, cy, r * 0.85, '#fff8ea');
  // Rings: gold for the active unit, white for the selected one.
  if (isCurrent) {
    ctx.beginPath();
    ctx.arc(cx, cy, r + 7, 0, Math.PI * 2);
    ctx.strokeStyle = '#ffd27a';
    ctx.lineWidth = 3;
    ctx.stroke();
  }
  if (isSelected && !isCurrent) {
    ctx.beginPath();
    ctx.arc(cx, cy, r + 7, 0, Math.PI * 2);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  // HP bar.
  hpBar(ctx, cx - tile * 0.42, cy + r + 6, tile * 0.84, unit.hp, unit.maxHp);
  text(ctx, `${unit.hp}`, cx, cy + r + 20, 11, '#ffffff', 'bold', 'center');
}

function drawTerrainTile(ctx, kind, x, y, tile) {
  const t = TERRAIN[kind];
  ctx.fillStyle = t.ground;
  ctx.fillRect(x, y, tile, tile);
  ctx.strokeStyle = t.groundEdge;
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, tile - 1, tile - 1);
  if (kind === 'forest') {
    ctx.fillStyle = t.detail;
    for (const [dx, dy, s] of [[0.22, 0.3, 0.16], [0.6, 0.22, 0.2], [0.45, 0.62, 0.18]]) {
      ctx.beginPath();
      ctx.moveTo(x + tile * dx, y + tile * (dy - s));
      ctx.lineTo(x + tile * (dx + s * 0.7), y + tile * (dy + s * 0.6));
      ctx.lineTo(x + tile * (dx - s * 0.7), y + tile * (dy + s * 0.6));
      ctx.closePath();
      ctx.fill();
    }
  } else if (kind === 'hill') {
    ctx.fillStyle = t.detail;
    ctx.beginPath();
    ctx.moveTo(x + tile * 0.15, y + tile * 0.7);
    ctx.lineTo(x + tile * 0.5, y + tile * 0.25);
    ctx.lineTo(x + tile * 0.85, y + tile * 0.7);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.beginPath();
    ctx.arc(x + tile * 0.5, y + tile * 0.32, tile * 0.06, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === 'water') {
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 2;
    for (const wy of [0.35, 0.6]) {
      ctx.beginPath();
      for (let i = 0; i <= 4; i++) {
        const px = x + tile * (0.15 + i * 0.17);
        const py = y + tile * wy + Math.sin(i * 1.6) * tile * 0.05;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
    }
  } else if (kind === 'road') {
    ctx.fillStyle = t.detail;
    ctx.fillRect(x + tile * 0.1, y + tile * 0.45, tile * 0.8, tile * 0.1);
  } else {
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    ctx.fillRect(x + tile * 0.12, y + tile * 0.12, tile * 0.1, tile * 0.1);
  }
}

function drawBoard(ctx, game, opts = {}) {
  const { showDeployZone = false } = opts;
  const geo = boardGeometry(game.mission);
  const { tile, ox, oy } = geo;
  // Board frame.
  ctx.fillStyle = '#20242a';
  rr(ctx, ox - 8, oy - 8, geo.w + 16, geo.h + 16, 10);
  ctx.fill();
  for (let y = 0; y < game.mission.rows; y++) {
    for (let x = 0; x < game.mission.cols; x++) {
      drawTerrainTile(ctx, terrainAt(game.mission.terrain, x, y), ox + x * tile, oy + y * tile, tile);
    }
  }
  // Deployment zone.
  if (showDeployZone) {
    const z = game.mission.deployZone;
    ctx.fillStyle = 'rgba(232,163,61,0.18)';
    ctx.fillRect(ox + z.x0 * tile, oy + z.y0 * tile, (z.x1 - z.x0 + 1) * tile, (z.y1 - z.y0 + 1) * tile);
    ctx.strokeStyle = '#e8a33d';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 4]);
    ctx.strokeRect(ox + z.x0 * tile + 1, oy + z.y0 * tile + 1, (z.x1 - z.x0 + 1) * tile - 2, (z.y1 - z.y0 + 1) * tile - 2);
    ctx.setLineDash([]);
  }
  // Move range (blue) and attack range (red ring) for the selected unit.
  const cur = game.currentUnit();
  if (game.screen === 'battle' && game.selected === cur && cur && cur.side === 'wardens') {
    const reach = game.moveRangeOf(cur);
    ctx.fillStyle = 'rgba(90,160,255,0.30)';
    for (const t of reach.values()) {
      if (t.x === cur.x && t.y === cur.y) continue;
      ctx.fillRect(ox + t.x * tile + 2, oy + t.y * tile + 2, tile - 4, tile - 4);
    }
    if (!cur.hasActed) {
      ctx.fillStyle = 'rgba(224,90,78,0.28)';
      for (const t of game.attackRangeOf(cur)) {
        const enemy = game.unitAt(t.x, t.y);
        if (enemy && enemy.side === 'horde') {
          ctx.fillRect(ox + t.x * tile + 2, oy + t.y * tile + 2, tile - 4, tile - 4);
        }
      }
    }
    // Reachable attack tiles from anywhere the unit could move to.
    ctx.strokeStyle = 'rgba(224,90,78,0.45)';
    ctx.lineWidth = 1.5;
    for (const t of reach.values()) {
      for (const a of tilesWithin(t.x, t.y, cur.range)) {
        const enemy = game.unitAt(a.x, a.y);
        if (enemy && enemy.side === 'horde') {
          ctx.strokeRect(ox + a.x * tile + 3, oy + a.y * tile + 3, tile - 6, tile - 6);
        }
      }
    }
  }
  // Hover + keyboard cursor.
  if (game.hover) {
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = 2;
    ctx.strokeRect(ox + game.hover.x * tile + 1, oy + game.hover.y * tile + 1, tile - 2, tile - 2);
  }
  if (game.screen === 'battle' || game.screen === 'deploy') {
    ctx.strokeStyle = '#ffd27a';
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 3]);
    ctx.strokeRect(ox + game.cursor.x * tile + 2, oy + game.cursor.y * tile + 2, tile - 4, tile - 4);
    ctx.setLineDash([]);
  }
  // Units.
  for (const u of game.units) {
    if (u.alive) drawUnit(ctx, game, u, geo);
  }
  // Damage preview line + label.
  if (game.screen === 'battle' && game.hoverTarget && game.hoverTarget.alive) {
    const preview = previewAttack(game.mission.terrain, game.currentUnit(), game.hoverTarget);
    if (preview && game.currentUnit() && game.currentUnit().side === 'wardens') {
      const a = game.currentUnit();
      const ax = ox + a.x * tile + tile / 2;
      const ay = oy + a.y * tile + tile / 2;
      const bx = ox + game.hoverTarget.x * tile + tile / 2;
      const by = oy + game.hoverTarget.y * tile + tile / 2;
      ctx.strokeStyle = 'rgba(255,210,122,0.9)';
      ctx.lineWidth = 2;
      ctx.setLineDash([8, 5]);
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.lineTo(bx, by);
      ctx.stroke();
      ctx.setLineDash([]);
      const label = `${preview.hitChance}% · ${preview.damage} dmg` +
        (preview.reasons.length > 0 ? ` (${preview.reasons.join(', ')})` : '');
      // Above the target, so the label never covers the unit it describes.
      const lx = Math.min(Math.max(bx - 98, ox + 8), ox + geo.w - 204);
      const ly = Math.max(by - tile - 40, oy + 8);
      ctx.fillStyle = 'rgba(20,22,26,0.92)';
      rr(ctx, lx, ly, 196, 30, 6);
      ctx.fill();
      ctx.strokeStyle = '#ffd27a';
      ctx.lineWidth = 1;
      ctx.stroke();
      text(ctx, label, lx + 10, ly + 20, 14, '#ffd27a', 'bold');
    }
  }
  // Floating combat text.
  for (const f of game.floats) {
    const fx = ox + f.x * tile + tile / 2;
    const fy = oy + f.y * tile + tile / 2 - 14 - (1.2 - f.life) * 24;
    ctx.globalAlpha = Math.min(1, f.life);
    text(ctx, f.text, fx, fy, 18, f.color, 'bold', 'center');
    ctx.globalAlpha = 1;
  }
  return geo;
}

function drawTopBar(ctx, game) {
  ctx.fillStyle = '#1c1f24';
  ctx.fillRect(0, 0, VIEW_W, TOP_BAR_H);
  ctx.fillStyle = '#e8a33d';
  ctx.fillRect(0, TOP_BAR_H - 2, VIEW_W, 2);
  text(ctx, 'EMBERFALL TACTICS', 16, 26, 20, '#f2ead8', 'bold');
  const missionLabel = game.units.length > 0
    ? `${game.mission.name} · Round ${game.round}`
    : 'A turn-based tactics game';
  text(ctx, missionLabel, 16, 48, 13, '#b8b0a0');
  // Turn order bar: portraits in initiative order, current one raised.
  if (game.screen === 'battle' && game.turnOrder.length > 0) {
    let x = 486;
    text(ctx, 'TURN ORDER', x - 12, 26, 11, '#8a8378', 'bold', 'right');
    for (let i = 0; i < game.turnOrder.length; i++) {
      const u = game.units.find((v) => v.id === game.turnOrder[i]);
      if (!u || !u.alive) continue;
      const isCurrent = i === game.currentIndex;
      const cy = isCurrent ? 26 : 32;
      const r = isCurrent ? 17 : 13;
      const faction = FACTIONS[u.side];
      ctx.beginPath();
      ctx.arc(x, cy, r, 0, Math.PI * 2);
      ctx.fillStyle = faction.color;
      ctx.fill();
      if (isCurrent) {
        ctx.strokeStyle = '#ffd27a';
        ctx.lineWidth = 3;
        ctx.stroke();
      }
      drawClassGlyph(ctx, u.type, x, cy, r * 0.7, '#fff8ea');
      x += 42;
    }
  }
  // Banner (current instruction) on the right.
  if (game.banner) {
    text(ctx, game.banner, VIEW_W - 16, 30, 14, '#ffd27a', 'bold', 'right');
  }
}

function drawSidePanel(ctx, game) {
  const x = PANEL_X;
  const y = 76;
  const w = VIEW_W - PANEL_X - 16;
  ctx.fillStyle = '#22262c';
  rr(ctx, x, y, w, 628, 10);
  ctx.fill();
  let cy = y + 28;
  text(ctx, 'UNIT', x + 16, cy, 12, '#8a8378', 'bold');
  cy += 8;
  const sel = game.selected;
  if (sel) {
    const faction = FACTIONS[sel.side];
    const type = UNIT_TYPES[sel.type];
    text(ctx, sel.name, x + 16, cy + 18, 18, '#f2ead8', 'bold');
    text(ctx, `${type.name} · ${faction.name}`, x + 16, cy + 40, 13, faction.light);
    hpBar(ctx, x + 16, cy + 52, w - 32, sel.hp, sel.maxHp);
    text(ctx, `HP ${sel.hp} / ${sel.maxHp}`, x + 16, cy + 78, 13, '#f2ead8');
    text(ctx, `Move ${sel.move} · Range ${sel.range} · Dmg ${sel.damage} · Def ${sel.defense}`, x + 16, cy + 100, 13, '#cfc8ba');
    wrapText(ctx, type.blurb, x + 16, cy + 122, w - 32, 12, '#9a938a');
    const status = sel.hasMoved && sel.hasActed
      ? 'Done for this round'
      : sel.hasMoved ? 'Moved — can still attack' : sel.hasActed ? 'Attacked — can still move' : 'Ready: move + attack';
    text(ctx, status, x + 16, cy + 162, 12, sel.hasMoved && sel.hasActed ? '#8a8378' : '#7fc25e');
    cy += 188;
  } else {
    text(ctx, 'Click one of your Wardens', x + 16, cy + 18, 14, '#9a938a');
    text(ctx, 'to inspect it. Click an enemy', x + 16, cy + 40, 14, '#9a938a');
    text(ctx, 'in range to see its preview.', x + 16, cy + 62, 14, '#9a938a');
    cy += 92;
  }
  // Damage preview box.
  const cur = game.currentUnit();
  if (game.screen === 'battle' && cur && cur.side === 'wardens' && game.hoverTarget && game.hoverTarget.alive) {
    const preview = game.previewForTarget(game.hoverTarget);
    ctx.fillStyle = '#2a2f26';
    rr(ctx, x + 12, cy, w - 24, 74, 8);
    ctx.fill();
    if (preview) {
      text(ctx, `vs ${game.hoverTarget.name}`, x + 26, cy + 22, 14, '#f2ead8', 'bold');
      text(ctx, `${preview.hitChance}% to hit · ${preview.damage} damage`, x + 26, cy + 44, 14, '#ffd27a', 'bold');
      text(ctx, preview.reasons.length > 0 ? preview.reasons.join(' · ') : 'Clean shot', x + 26, cy + 64, 12, '#9a938a');
    } else {
      text(ctx, `vs ${game.hoverTarget.name}`, x + 26, cy + 22, 14, '#f2ead8', 'bold');
      text(ctx, cur.hasActed ? 'Already attacked this turn' : 'Out of range — move closer', x + 26, cy + 44, 13, '#c9a06a');
    }
    cy += 86;
  }
  // Terrain under the cursor.
  if (game.hover && game.mission) {
    const kind = terrainAt(game.mission.terrain, game.hover.x, game.hover.y);
    text(ctx, 'TERRAIN', x + 16, cy + 16, 12, '#8a8378', 'bold');
    text(ctx, describeTerrain(kind), x + 16, cy + 38, 13, '#cfc8ba');
    cy += 56;
  }
  // Objective.
  if (game.mission) {
    text(ctx, 'OBJECTIVE', x + 16, cy + 16, 12, '#8a8378', 'bold');
    wrapText(ctx, game.mission.objective, x + 16, cy + 38, w - 32, 13, '#cfc8ba');
    cy += 62;
  }
  // Buttons.
  if (game.screen === 'deploy') {
    button(game, ctx, 'beginBattle', x + 16, cy + 8, w - 32, 44, 'Begin Battle  (Enter)', { accent: true });
    cy += 60;
  }
  if (game.screen === 'battle') {
    const curUnit = game.currentUnit();
    const canEnd = curUnit && curUnit.side === 'wardens' && !game.aiBusy;
    button(game, ctx, 'endTurn', x + 16, cy + 8, w - 32, 44, 'End Turn  (E)', { disabled: !canEnd, accent: canEnd });
    cy += 60;
  }
  // Battle log.
  text(ctx, 'BATTLE LOG', x + 16, 700 - 108, 12, '#8a8378', 'bold');
  const lines = game.log.slice(-5);
  lines.forEach((line, i) => {
    text(ctx, line, x + 16, 700 - 86 + i * 18, 12, i === lines.length - 1 ? '#f2ead8' : '#9a938a');
  });
}

function wrapText(ctx, s, x, y, maxW, size, color) {
  ctx.font = `${size}px ${FONT}`;
  const words = s.split(' ');
  let line = '';
  let ly = y;
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxW && line) {
      ctx.fillStyle = color;
      ctx.fillText(line, x, ly);
      line = word;
      ly += size + 4;
    } else {
      line = test;
    }
  }
  if (line) {
    ctx.fillStyle = color;
    ctx.fillText(line, x, ly);
  }
}

function drawTitle(ctx, game) {
  // Dimmed board backdrop.
  ctx.fillStyle = '#181b1f';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.save();
  ctx.globalAlpha = 0.16;
  const fake = { ...game, mission: game.mission, units: [] };
  drawBoard(ctx, fake);
  ctx.restore();
  ctx.fillStyle = 'rgba(16,18,21,0.72)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  text(ctx, 'EMBERFALL', VIEW_W / 2, 190, 72, '#e8a33d', 'bold', 'center');
  text(ctx, 'TACTICS', VIEW_W / 2, 258, 72, '#f2ead8', 'bold', 'center');
  text(ctx, 'A turn-based tactics game of ground, cover and nerve.', VIEW_W / 2, 300, 17, '#cfc8ba', 'normal', 'center');
  text(ctx, 'Lead the Ember Wardens through three missions. Every tile matters:', VIEW_W / 2, 330, 14, '#9a938a', 'normal', 'center');
  text(ctx, 'woods blunt arrows · high ground sharpens them · water stops everyone.', VIEW_W / 2, 352, 14, '#9a938a', 'normal', 'center');
  // Mission buttons.
  const labels = ['1 · Ashen Crossing', '2 · Emberwood Stand', '3 · The Cinder Gate'];
  labels.forEach((label, i) => {
    const locked = i >= game.unlocked;
    button(game, ctx, `mission${i + 1}`, VIEW_W / 2 - 260, 392 + i * 56, 520, 44, locked ? `${label}  —  locked` : label, { disabled: locked, accent: i === 0 });
  });
  text(ctx, 'Mouse: click a unit, then a highlighted tile to move or a red-ringed enemy to attack.', VIEW_W / 2, 590, 13, '#8a8378', 'normal', 'center');
  text(ctx, 'Keyboard: arrows move the cursor · Enter selects · Esc cancels · E ends the turn · M mutes.', VIEW_W / 2, 612, 13, '#8a8378', 'normal', 'center');
  text(ctx, 'An original game — its own names, art and maps.', VIEW_W / 2, 648, 12, '#6a635a', 'normal', 'center');
}

function drawCenterPanel(ctx, game, title, lines, buttons) {
  ctx.fillStyle = 'rgba(12,14,17,0.72)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const w = 560;
  const h = 200 + lines.length * 22 + buttons.length * 56;
  const x = (VIEW_W - w) / 2;
  const y = (VIEW_H - h) / 2;
  ctx.fillStyle = '#22262c';
  rr(ctx, x, y, w, h, 12);
  ctx.fill();
  ctx.strokeStyle = '#e8a33d';
  ctx.lineWidth = 2;
  ctx.stroke();
  text(ctx, title, VIEW_W / 2, y + 56, 32, '#ffd27a', 'bold', 'center');
  lines.forEach((line, i) => {
    text(ctx, line, VIEW_W / 2, y + 100 + i * 24, 15, '#cfc8ba', 'normal', 'center');
  });
  buttons.forEach((b, i) => {
    button(game, ctx, b.id, x + 40, y + 108 + lines.length * 22 + i * 56, w - 80, 44, b.label, { accent: b.accent });
  });
}

export function draw(ctx, game) {
  game.buttons = [];
  ctx.clearRect(0, 0, VIEW_W, VIEW_H);
  ctx.fillStyle = '#181b1f';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  if (game.screen === 'title') {
    drawTitle(ctx, game);
    return;
  }
  drawTopBar(ctx, game);
  if (game.screen === 'deploy') {
    drawBoard(ctx, game, { showDeployZone: true });
    drawSidePanel(ctx, game);
    return;
  }
  if (game.screen === 'battle') {
    drawBoard(ctx, game);
    drawSidePanel(ctx, game);
    return;
  }
  // End screens draw the board behind the panel.
  drawBoard(ctx, game);
  drawSidePanel(ctx, game);
  if (game.screen === 'missionVictory') {
    drawCenterPanel(ctx, game, `${game.mission.name} — Won`, [
      `Won in ${game.round} round${game.round === 1 ? '' : 's'} · ${game.stats.kills} enemies down · ${game.stats.unitsLost} Warden${game.stats.unitsLost === 1 ? '' : 's'} lost`,
      game.missionIndex >= 1 ? 'One more mission stands between you and the gate.' : 'The crossing is yours. The wood awaits.',
    ], [
      { id: 'nextMission', label: 'Next Mission  (Enter)', accent: true },
      { id: 'menu', label: 'Back to Title' },
    ]);
  } else if (game.screen === 'campaignVictory') {
    drawCenterPanel(ctx, game, 'The Cinder Gate Falls', [
      'All three missions won. The Ashen Horde is broken.',
      `Campaign: ${game.campaign.kills} enemies down · ${game.campaign.lost} Warden${game.campaign.lost === 1 ? '' : 's'} lost · ${game.campaign.rounds} rounds fought`,
      'Thank you for playing Emberfall Tactics.',
    ], [
      { id: 'menu', label: 'Back to Title', accent: true },
      { id: 'replay', label: 'Play Again from Mission 1' },
    ]);
  } else if (game.screen === 'defeat') {
    drawCenterPanel(ctx, game, 'The Wardens Have Fallen', [
      `${game.mission.name} — the Horde holds the field.`,
      'Reposition: woods blunt their arrows, high ground sharpens yours.',
    ], [
      { id: 'retry', label: 'Retry Mission  (Enter)', accent: true },
      { id: 'menu', label: 'Back to Title' },
    ]);
  }
}
