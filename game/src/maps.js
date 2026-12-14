// Mission maps for Emberfall Tactics.
// One job: the three missions — their terrain, starting forces and briefing.
// Map letters: '.' plains, 'R' old road, 'F' emberwood, 'H' high ground,
// 'W' ashwater. Terrain rules live in terrain.js.

export const MISSIONS = [
  {
    name: 'Ashen Crossing',
    subtitle: 'Mission 1 · Learn the field',
    briefing:
      'The Ashen Horde holds the far bank. Cross the bridge, use the woods for cover, and rout them all.',
    objective: 'Defeat all Ashen Horde units.',
    cols: 10,
    rows: 8,
    terrain: [
      '..........',
      '..F....F..',
      '..F.RR.F..',
      '....RR....',
      'WWWWRRWWWW',
      '....RR....',
      '..H....H..',
      '..........',
    ],
    deployZone: { x0: 0, y0: 6, x1: 9, y1: 7 },
    player: [
      { type: 'blade', x: 2, y: 6 },
      { type: 'bow', x: 4, y: 7 },
      { type: 'shield', x: 6, y: 6 },
    ],
    // Mission 1's Horde are scouts, not veterans: softer hits and fewer
    // hit points, so a first-time player can learn the field and win.
    enemy: [
      { type: 'blade', x: 3, y: 1, hp: 26, damage: 8 },
      { type: 'bow', x: 5, y: 0, hp: 16, damage: 6 },
      { type: 'mage', x: 7, y: 1, hp: 14, damage: 11 },
    ],
  },
  {
    name: 'Emberwood Stand',
    subtitle: 'Mission 2 · Hold the wood',
    briefing:
      'The Horde pushes through the Emberwood. High ground and thickets decide this one — hold the middle, pick them off from the trees.',
    objective: 'Defeat all Ashen Horde units.',
    cols: 12,
    rows: 9,
    terrain: [
      '............',
      '.F...H...F..',
      '.F........F.',
      '...FFF.FFF..',
      '..H.......H.',
      '.....RR.....',
      '..F..RR..F..',
      '.F........F.',
      '............',
    ],
    deployZone: { x0: 0, y0: 7, x1: 11, y1: 8 },
    player: [
      { type: 'blade', x: 2, y: 7 },
      { type: 'bow', x: 5, y: 8 },
      { type: 'shield', x: 8, y: 7 },
      { type: 'mage', x: 10, y: 8 },
    ],
    enemy: [
      { type: 'blade', x: 2, y: 1 },
      { type: 'bow', x: 5, y: 0 },
      { type: 'mage', x: 7, y: 1 },
      { type: 'shield', x: 10, y: 0 },
    ],
  },
  {
    name: 'The Cinder Gate',
    subtitle: 'Mission 3 · Break the Warchief',
    briefing:
      'The gate, the river, and the Warchief himself. His guard stands with him — use the bridge, the hills, and every trick you have learned.',
    objective: 'Defeat the Ashen Warchief and his guard.',
    cols: 14,
    rows: 10,
    terrain: [
      '..............',
      '..F...HH...F..',
      '..F........F..',
      '....WWWW......',
      '..H.WWWW..H...',
      '....WWWW......',
      '..F...RR...F..',
      '..F...RR...F..',
      '.H....RR....H.',
      '..............',
    ],
    deployZone: { x0: 0, y0: 8, x1: 13, y1: 9 },
    player: [
      { type: 'blade', x: 2, y: 9 },
      { type: 'bow', x: 5, y: 8 },
      { type: 'shield', x: 7, y: 9 },
      { type: 'mage', x: 10, y: 8 },
      { type: 'blade', x: 12, y: 9 },
    ],
    // Mission 3's Horde hit softer than the Wardens: the final mission is
    // won by outlasting them at the bridge, not by trading blows head-on.
    enemy: [
      { type: 'warchief', x: 7, y: 1, hp: 48, damage: 9 },
      { type: 'blade', x: 3, y: 1, damage: 8 },
      { type: 'bow', x: 5, y: 0, damage: 6 },
      { type: 'mage', x: 6, y: 2, damage: 10 },
      { type: 'shield', x: 12, y: 2, damage: 6 },
    ],
  },
];
