// world.js — Bannerfall Tactics data: the ford map, terrain rules, and the
// two warbands. Your four hold the west bank; six raiders cross from the
// east. Terrain is the tactics: forest hides, hills extend a bow's reach,
// the fort shrugs off blows, and the river only lets you cross at the ford.

export const COLS = 11;
export const ROWS = 8;

// . plain   F forest (cover, slow)   H hill (range + sight)   ~ river
// = ford    * fort (defence)         R rocks (blocked)
export const MAP = [
  '..F...~..F.',
  '.F..H.~.F..',
  '....F.~..H.',
  '..*...=..F.',
  '.H....=....',
  '...F..~.R..',
  '..F...~..F.',
  '....H.~....',
];

export const TERRAIN = {
  '.': { name: 'Plain', move: 1, cover: 0, def: 0 },
  F: { name: 'Forest', move: 2, cover: 25, def: 1 },
  H: { name: 'Hill', move: 2, cover: 10, def: 1 },
  '~': { name: 'River', move: Infinity, cover: 0, def: 0 },
  '=': { name: 'Ford', move: 1, cover: 0, def: 0 },
  '*': { name: 'Fort', move: 1, cover: 20, def: 3 },
  R: { name: 'Rocks', move: Infinity, cover: 0, def: 0 },
};

export function terrainAt(x, y) {
  if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return null;
  return TERRAIN[MAP[y][x]];
}

export function terrainChar(x, y) {
  return MAP[y][x];
}

// range: [min, max] Manhattan distance. speed decides initiative order.
export const CLASSES = {
  knight:  { label: 'Knight',  icon: '♞', hp: 34, move: 4, range: [1, 1], atk: 11, def: 4, speed: 5, hit: 88, weapon: 'longsword' },
  archer:  { label: 'Archer',  icon: '➶', hp: 22, move: 3, range: [2, 3], atk: 9,  def: 1, speed: 8, hit: 86, weapon: 'longbow' },
  mage:    { label: 'Mage',    icon: '✦', hp: 20, move: 3, range: [1, 2], atk: 12, def: 0, speed: 6, hit: 90, weapon: 'ember bolt', splash: true },
  cleric:  { label: 'Cleric',  icon: '✚', hp: 24, move: 3, range: [1, 2], atk: 5,  def: 2, speed: 7, hit: 92, weapon: 'mace', heal: 13 },
  brute:   { label: 'Brute',   icon: '♟', hp: 38, move: 3, range: [1, 1], atk: 12, def: 2, speed: 4, hit: 80, weapon: 'maul' },
  spearman:{ label: 'Spearman',icon: '♜', hp: 27, move: 4, range: [1, 1], atk: 9,  def: 3, speed: 6, hit: 86, weapon: 'spear' },
  bowman:  { label: 'Bowman',  icon: '➹', hp: 21, move: 3, range: [2, 3], atk: 8,  def: 1, speed: 7, hit: 84, weapon: 'shortbow' },
  shaman:  { label: 'Shaman',  icon: '☾', hp: 21, move: 3, range: [1, 2], atk: 10, def: 1, speed: 6, hit: 88, weapon: 'hexfire', splash: true },
};

let nextId = 1;
export function makeUnit(side, cls, name, x, y) {
  const c = CLASSES[cls];
  return {
    id: nextId++, side, cls, name, x, y,
    hp: c.hp, maxHp: c.hp, move: c.move, range: [...c.range],
    atk: c.atk, def: c.def, speed: c.speed, hit: c.hit,
    icon: c.icon, label: c.label, weapon: c.weapon,
    heal: c.heal || 0, splash: !!c.splash,
    acted: false, moved: false, alive: true,
  };
}

export function startingUnits() {
  nextId = 1;
  return [
    makeUnit('player', 'knight', 'Ser Bram', 2, 3),
    makeUnit('player', 'archer', 'Wren', 1, 4),
    makeUnit('player', 'mage', 'Odile', 1, 2),
    makeUnit('player', 'cleric', 'Brother Ansel', 0, 3),
    makeUnit('enemy', 'brute', 'Ghor the Mauler', 8, 3),
    makeUnit('enemy', 'spearman', 'Raider Spear', 7, 4),
    makeUnit('enemy', 'spearman', 'Raider Spear', 8, 5),
    makeUnit('enemy', 'bowman', 'Raider Bow', 9, 2),
    makeUnit('enemy', 'bowman', 'Raider Bow', 9, 6),
    makeUnit('enemy', 'shaman', 'Hexmother Ska', 10, 4),
  ];
}

export function makeRng(seed) {
  let a = (seed >>> 0) || 1;
  return function rng() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const OBJECTIVE = 'Defeat all six raiders before they break your banner.';
