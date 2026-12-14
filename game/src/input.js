// Input for Emberfall Tactics.
// One job: turn mouse and keyboard events into game actions. Clicks on
// canvas buttons go first; clicks on the board go to the game; keys drive
// the cursor and the common commands.

import { VIEW_W, VIEW_H, boardGeometry } from './game.js';
import { sfx, toggleMute } from './audio.js';

function canvasPoint(canvas, event) {
  const rect = canvas.getBoundingClientRect();
  const scaleX = VIEW_W / rect.width;
  const scaleY = VIEW_H / rect.height;
  return {
    x: (event.clientX - rect.left) * scaleX,
    y: (event.clientY - rect.top) * scaleY,
  };
}

function tileAt(game, px, py) {
  const geo = boardGeometry(game.mission);
  const x = Math.floor((px - geo.ox) / geo.tile);
  const y = Math.floor((py - geo.oy) / geo.tile);
  if (x < 0 || y < 0 || x >= game.mission.cols || y >= game.mission.rows) return null;
  return { x, y };
}

export function attachInput(canvas, game) {
  canvas.addEventListener('mousemove', (event) => {
    const p = canvasPoint(canvas, event);
    const tile = tileAt(game, p.x, p.y);
    game.hover = tile;
    if (tile) {
      const unit = game.unitAt(tile.x, tile.y);
      game.hoverTarget = unit && unit.side === 'horde' ? unit : null;
    } else {
      game.hoverTarget = null;
    }
  });

  canvas.addEventListener('mouseleave', () => {
    game.hover = null;
    game.hoverTarget = null;
  });

  canvas.addEventListener('click', (event) => {
    sfx.unlock();
    const p = canvasPoint(canvas, event);
    // Canvas buttons first.
    for (const b of game.buttons) {
      if (!b.disabled && p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h) {
        handleButton(game, b.id);
        return;
      }
    }
    // Then the board.
    const tile = tileAt(game, p.x, p.y);
    if (tile) {
      game.cursor = { x: tile.x, y: tile.y };
      game.clickTile(tile.x, tile.y);
    }
  });

  window.addEventListener('keydown', (event) => {
    const key = event.key;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(key)) {
      event.preventDefault();
    }
    sfx.unlock();
    if (key === 'm' || key === 'M') {
      toggleMute();
      return;
    }
    if (game.screen === 'title') {
      if (key === 'Enter' || key === ' ') game.startMission(0);
      if (key === '1') game.startMission(0);
      if (key === '2' && game.unlocked >= 2) game.startMission(1);
      if (key === '3' && game.unlocked >= 3) game.startMission(2);
      return;
    }
    if (game.screen === 'deploy') {
      if (key === 'Enter' || key === ' ') game.beginBattle();
      moveCursor(game, key);
      return;
    }
    if (game.screen === 'battle') {
      if (key === 'Escape') {
        game.selected = null;
        return;
      }
      if (key === 'e' || key === 'E') {
        game.endUnitTurn();
        return;
      }
      if (key === 'Enter' || key === ' ') {
        game.clickTile(game.cursor.x, game.cursor.y);
        return;
      }
      moveCursor(game, key);
      return;
    }
    if (game.screen === 'missionVictory') {
      if (key === 'Enter' || key === ' ') game.nextMission();
      return;
    }
    if (game.screen === 'defeat') {
      if (key === 'Enter' || key === ' ') game.retryMission();
      return;
    }
    if (game.screen === 'campaignVictory') {
      if (key === 'Enter' || key === ' ') game.toTitle();
    }
  });
}

function moveCursor(game, key) {
  const c = game.cursor;
  if (key === 'ArrowUp') c.y = Math.max(0, c.y - 1);
  else if (key === 'ArrowDown') c.y = Math.min(game.mission.rows - 1, c.y + 1);
  else if (key === 'ArrowLeft') c.x = Math.max(0, c.x - 1);
  else if (key === 'ArrowRight') c.x = Math.min(game.mission.cols - 1, c.x + 1);
  else return;
  game.hover = { x: c.x, y: c.y };
  const unit = game.unitAt(c.x, c.y);
  game.hoverTarget = unit && unit.side === 'horde' ? unit : null;
}

function handleButton(game, id) {
  if (id === 'beginBattle') game.beginBattle();
  else if (id === 'endTurn') game.endUnitTurn();
  else if (id === 'nextMission') game.nextMission();
  else if (id === 'retry') game.retryMission();
  else if (id === 'replay') game.startMission(0);
  else if (id === 'menu') game.toTitle();
  else if (id === 'mission1') game.startMission(0);
  else if (id === 'mission2') game.startMission(1);
  else if (id === 'mission3') game.startMission(2);
}
