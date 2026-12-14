// Boot for Emberfall Tactics.
// One job: set up the canvas, run the frame loop, and honour ?shot= — a
// query the maker uses to stage a screenshot of the game's own code.

import { Game, VIEW_W, VIEW_H } from './game.js';
import { draw } from './renderer.js';
import { attachInput } from './input.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW_W;
canvas.height = VIEW_H;

const game = new Game();
window.__game = game;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
if (shot) {
  game.applyShotScene(shot);
  window.__shotReady = true;
}

attachInput(canvas, game);

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  game.update(dt);
  draw(ctx, game);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
