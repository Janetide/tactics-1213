# Revision pass — Emberfall Tactics

What was written first, what running it showed, and what changed because of it.
The game was written from scratch in this session; the kit's starter was read
only for the hand-in layout (main.ts / vendor / screenshots), never for game code.

## Pass 1 — first playable build (write, serve, screenshot)

Wrote the full game (game.js state machine, renderer.js, maps.js, units.js,
terrain.js, pathfinding.js, combat.js, ai.js, input.js, audio.js, main.js),
plus main.ts, README.md and LICENSE. Served game/ locally and rendered all
four `?shot=` scenes in headless Chromium.

What the screenshots showed wrong:

- The side panel clipped the unit blurb to one line ("…between it and the e…")
  and the status line overlapped the wrapped second line.
- The "TURN ORDER" label sat under the first turn-order portrait.
- The damage-preview label sat on top of the unit it described.
- The deploy screen's footer line ran into the board's bottom edge.

Fixed: blurb now wraps with `wrapText` and the status line moved below it;
turn-order portraits start further right; the preview label sits above its
target; the deploy footer line was removed (the banner and the Begin button
already say it).

## Pass 2 — headless balance play (logic test, no browser)

A scripted player (move toward the weakest enemy, attack the weakest in
range) played each mission repeatedly; a second, more careful bot (attack
from where it stands, retreat when hurt) played them too.

What it showed wrong:

- Mission 1 was unwinnable for the charging bot (0/5): the Horde closed
  in and focus-fired the fragile Ranger down in two rounds.
- The enemy AI scored moves by Manhattan distance, so on mission 3 it
  shuffled at the riverbank instead of using the bridge — and a 1v1
  endgame once ran 253 rounds without meeting.
- Mission 2 (0/5 for the charging bot) and mission 3 (0/5, ~1 kill) were
  too hard even for the careful bot.

Fixed:

- `pathfinding.js` gained `pathDistance` (shortest walking cost, water
  impassable); the AI now scores moves by walking distance, so it routes
  around rivers and over bridges instead of shuffling at the water.
- The AI's target choice changed from "always the weakest in range" to
  "finish one it can kill, otherwise fight the nearest" — still dangerous,
  but a player can plan around it instead of watching one unit deleted.
- Mission 1's Horde are now scouts (lower HP and damage via per-unit
  overrides in maps.js, applied in game.js).
- Mission 2 lost one Blade (4v4); mission 3 lost one Blade (5v5) and its
  Horde hit softer (damage overrides), with the Warchief at 48 HP.

After the fixes, over repeated bot games: mission 1 ~4–6/8 wins, mission 2
8/8, mission 3 2/8 with several near-misses. The bots play badly — they
never hold formation or wait at a chokepoint — so a thinking human does
better than these numbers; the campaign is completable and the final
mission is a real challenge rather than a wall. One known edge remains:
a 1v1 where the hurt side keeps retreating at equal speed can stalemate,
but only if the player keeps running — turning to fight always ends it.

## Pass 3 — wording and numbers

- `describeTerrain` printed "costs Infinity move" for water; now it just
  says "impassable".
- The campaign-victory panel quoted mission-3 kills as campaign kills
  ("6 enemies down" for a 5-enemy mission). The game now accumulates
  campaign totals across missions and the panel shows them (12 down,
  2 lost, 24 rounds in the staged shot).
- The end-screen panel had ~150 px of empty space at the bottom; its
  height formula was tightened.

## Verification (this session)

- All `game/src/*.js` files parse as ES modules.
- Headless logic test: full mission 1 plays to a conclusion; all four
  `?shot=` scenes build without throwing.
- Four screenshots are real renders of the game's own code in headless
  Chromium (Playwright's headless shell; the system Chrome refused to
  start without a domain policy), cropped to the canvas and saved as
  1280×720 JPEGs, 67–104 KiB each — inside the gate's limits.
- `MAKEFUN_OUTPUT_DIR=out node main.ts` writes out/dossier.json; see the
  run log for the exact byte count.
