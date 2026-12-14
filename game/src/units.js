// Unit types and unit construction for Emberfall Tactics.
// One job: the four classes both sides field, their stats, and how a unit
// on the board is made. No combat maths here — see combat.js.

export const UNIT_TYPES = {
  blade: {
    key: 'blade',
    name: 'Blade',
    hp: 32,
    move: 4,
    range: 1,
    damage: 10,
    defense: 1,
    initiative: 5,
    blurb: 'Steady front-line fighter. Strong up close, short reach.',
  },
  bow: {
    key: 'bow',
    name: 'Ranger',
    hp: 20,
    move: 4,
    range: 3,
    damage: 8,
    defense: 0,
    initiative: 7,
    blurb: 'Long reach, fragile. Keep a Blade between it and the enemy.',
  },
  shield: {
    key: 'shield',
    name: 'Bulwark',
    hp: 44,
    move: 3,
    range: 1,
    damage: 7,
    defense: 3,
    initiative: 3,
    blurb: 'A walking wall. Holds a tile so the others can work.',
  },
  mage: {
    key: 'mage',
    name: 'Embermage',
    hp: 18,
    move: 3,
    range: 2,
    damage: 13,
    defense: 0,
    initiative: 6,
    blurb: 'Heavy burst from two tiles away. One good hit ends it.',
  },
  warchief: {
    key: 'warchief',
    name: 'Warchief',
    hp: 56,
    move: 3,
    range: 1,
    damage: 12,
    defense: 2,
    initiative: 4,
    blurb: 'Boss of the Ashen Horde. Break him and the gate falls.',
  },
};

export const FACTIONS = {
  wardens: {
    key: 'wardens',
    name: 'Ember Wardens',
    color: '#e8a33d',
    dark: '#a86f1c',
    light: '#ffd27a',
    names: {
      blade: 'Warden Blade',
      bow: 'Ash Ranger',
      shield: 'Ember Bulwark',
      mage: 'Cinder Mage',
      warchief: 'Warden Blade',
    },
  },
  horde: {
    key: 'horde',
    name: 'Ashen Horde',
    color: '#9a6fd0',
    dark: '#6b439a',
    light: '#c9a6ec',
    names: {
      blade: 'Ash Blade',
      bow: 'Gloom Archer',
      shield: 'Rust Shield',
      mage: 'Cinder Witch',
      warchief: 'Ashen Warchief',
    },
  },
};

let nextId = 1;

/** Make one unit on the board. `side` is 'wardens' (player) or 'horde'. */
export function makeUnit(typeKey, side, x, y) {
  const type = UNIT_TYPES[typeKey];
  const faction = FACTIONS[side];
  return {
    id: nextId++,
    type: typeKey,
    side,
    name: faction.names[typeKey],
    x,
    y,
    hp: type.hp,
    maxHp: type.hp,
    move: type.move,
    range: type.range,
    damage: type.damage,
    defense: type.defense,
    initiative: type.initiative,
    hasMoved: false,
    hasActed: false,
    alive: true,
  };
}

/** Reset the per-turn flags of every living unit. */
export function refreshUnits(units) {
  for (const u of units) {
    if (u.alive) {
      u.hasMoved = false;
      u.hasActed = false;
    }
  }
}

export function livingUnits(units, side) {
  return units.filter((u) => u.alive && (!side || u.side === side));
}
