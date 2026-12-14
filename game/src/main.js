// main.js — Bannerfall Tactics rules: initiative order, movement over
// terrain, damage previews, counterattacks, splash magic, healing, and the
// raider AI. Four of yours against six of theirs at a river ford; the map
// ends in victory or a fallen banner. Rendering lives in render.js.

import { COLS, ROWS, makeRng, startingUnits, terrainAt, terrainChar } from './world.js';
import { draw } from './render.js';
import { isMuted, setMuted, sfx } from './audio.js';

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 14);
const shot = params.get('shot');
const rng = makeRng(seed * 104729 + 7);

export const TILE = 68;
export const BOARD_X = 36;
export const BOARD_Y = 96;

export const G = {
  state: 'title',            // title battle victory defeat
  units: [],
  order: [],                 // initiative queue of unit ids, current first
  round: 1,
  cursor: { x: 2, y: 3 },
  hover: null,
  phase: 'move',             // move | act (for the active player unit)
  moveTiles: new Map(),      // "x,y" -> cost
  targets: [],               // unit ids attackable/healable right now
  preview: null,             // combat preview for hovered target
  floaters: [],
  log: [],
  banner: '',
  bannerTimer: 0,
  enemyTimer: 0,
  time: 0,
  kills: 0,
  losses: 0,
  seed,
};

const key = (x, y) => `${x},${y}`;
export const unitAt = (x, y) => G.units.find((u) => u.alive && u.x === x && u.y === y);
export const activeUnit = () => G.units.find((u) => u.id === G.order[0] && u.alive);
const dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

function logLine(text) {
  G.log.unshift(text);
  G.log = G.log.slice(0, 6);
}

function banner(text, seconds = 1.6) {
  G.banner = text;
  G.bannerTimer = seconds;
}

function floater(x, y, text, color) {
  G.floaters.push({ x, y, text, color, life: 1.25 });
}

export function effectiveRange(unit) {
  const [lo, hi] = unit.range;
  const onHill = terrainChar(unit.x, unit.y) === 'H';
  return [lo, hi + (onHill && hi > 1 ? 1 : 0)];
}

export function combatPreview(attacker, defender) {
  const cover = terrainAt(defender.x, defender.y).cover;
  const hillBonus = terrainChar(attacker.x, attacker.y) === 'H' ? 10 : 0;
  const hit = Math.max(35, Math.min(98, attacker.hit - cover + hillBonus));
  const dmg = Math.max(1, attacker.atk - defender.def - terrainAt(defender.x, defender.y).def);
  const [lo, hi] = effectiveRange(defender);
  const d = dist(attacker, defender);
  const counter = defender.alive && d >= lo && d <= hi && defender.hp > dmg
    ? Math.max(1, Math.round((defender.atk - attacker.def - terrainAt(attacker.x, attacker.y).def) * 0.6))
    : 0;
  return { hit, dmg, dmgMax: dmg + 2, counter, cover, hillBonus, lethal: dmg >= defender.hp };
}

function reachable(unit) {
  // Dijkstra over terrain costs; enemies block, allies can be passed through
  // but not stopped on.
  const costs = new Map([[key(unit.x, unit.y), 0]]);
  const frontier = [{ x: unit.x, y: unit.y, cost: 0 }];
  while (frontier.length) {
    frontier.sort((a, b) => a.cost - b.cost);
    const cur = frontier.shift();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const x = cur.x + dx;
      const y = cur.y + dy;
      const terrain = terrainAt(x, y);
      if (!terrain || terrain.move === Infinity) continue;
      const occupant = unitAt(x, y);
      if (occupant && occupant.side !== unit.side) continue;
      const cost = cur.cost + terrain.move;
      if (cost > unit.move) continue;
      if (cost < (costs.get(key(x, y)) ?? Infinity)) {
        costs.set(key(x, y), cost);
        frontier.push({ x, y, cost });
      }
    }
  }
  for (const [k] of [...costs]) {
    const [x, y] = k.split(',').map(Number);
    const occupant = unitAt(x, y);
    if (occupant && occupant.id !== unit.id) costs.delete(k);
  }
  return costs;
}

function refreshTargets(unit) {
  const [lo, hi] = effectiveRange(unit);
  G.targets = G.units
    .filter((u) => u.alive && u.id !== unit.id)
    .filter((u) => {
      const d = dist(unit, u);
      if (d < lo || d > hi) return false;
      if (u.side !== unit.side) return true;
      return unit.heal > 0 && u.hp < u.maxHp;
    })
    .map((u) => u.id);
}

function beginTurn() {
  const unit = activeUnit();
  if (!unit) return advanceOrder();
  G.cursor = { x: unit.x, y: unit.y };
  G.phase = 'move';
  G.preview = null;
  if (unit.side === 'player') {
    G.moveTiles = reachable(unit);
    refreshTargets(unit);
    banner(`${unit.name} — your move`, 1.1);
  } else {
    G.moveTiles = new Map();
    G.targets = [];
    G.enemyTimer = 0.75;
    banner(`${unit.name} advances…`, 1.1);
  }
}

function advanceOrder() {
  G.order.shift();
  // Drop the dead from the queue.
  G.order = G.order.filter((id) => G.units.some((u) => u.id === id && u.alive));
  if (!G.order.length) {
    G.round++;
    buildOrder();
    banner(`Round ${G.round}`, 1.4);
    sfx.turn();
  }
  if (checkEnd()) return;
  beginTurn();
}

function buildOrder() {
  G.order = G.units
    .filter((u) => u.alive)
    .sort((a, b) => b.speed - a.speed || (a.side === 'player' ? -1 : 1) || a.id - b.id)
    .map((u) => u.id);
  for (const u of G.units) { u.acted = false; u.moved = false; }
}

function checkEnd() {
  const players = G.units.some((u) => u.alive && u.side === 'player');
  const enemies = G.units.some((u) => u.alive && u.side === 'enemy');
  if (!enemies && G.state === 'battle') {
    G.state = 'victory';
    sfx.victory();
    return true;
  }
  if (!players && G.state === 'battle') {
    G.state = 'defeat';
    sfx.defeat();
    return true;
  }
  return false;
}

function dealDamage(source, target, amount, label) {
  target.hp -= amount;
  floater(target.x, target.y, `-${amount}`, target.side === 'player' ? '#ff8a7a' : '#ffd24a');
  logLine(`${source.name} hits ${target.name} for ${amount}${label ? ` (${label})` : ''}.`);
  if (target.hp <= 0) {
    target.hp = 0;
    target.alive = false;
    floater(target.x, target.y - 0.4, '✝ fallen', '#ffffff');
    logLine(`${target.name} has fallen!`);
    if (target.side === 'enemy') G.kills++; else G.losses++;
    sfx.death();
  }
}

function attack(attacker, defender) {
  const preview = combatPreview(attacker, defender);
  if (attacker.range[1] > 1 && !attacker.splash) sfx.bow();
  else if (attacker.splash) sfx.magic();
  else sfx.slash();
  if (rng() * 100 < preview.hit) {
    const dmg = preview.dmg + Math.floor(rng() * 3);
    sfx.hit();
    dealDamage(attacker, defender, dmg, preview.cover ? `cover ${preview.cover}%` : '');
    if (attacker.splash) {
      for (const other of G.units.filter((u) => u.alive && u.side === defender.side && u.id !== defender.id && dist(u, defender) === 1)) {
        dealDamage(attacker, other, Math.max(1, Math.floor(dmg / 2)), 'splash');
      }
    }
  } else {
    floater(defender.x, defender.y, 'MISS', '#cfe4f0');
    logLine(`${attacker.name} misses ${defender.name} (${preview.hit}% — ${terrainAt(defender.x, defender.y).name.toLowerCase()} cover).`);
    sfx.miss();
  }
  // Counterattack if the defender stands and can reach back.
  if (defender.alive && attacker.alive) {
    const [lo, hi] = effectiveRange(defender);
    const d = dist(attacker, defender);
    if (d >= lo && d <= hi) {
      const back = combatPreview(defender, attacker);
      if (rng() * 100 < back.hit) {
        dealDamage(defender, attacker, Math.max(1, Math.round((back.dmg + Math.floor(rng() * 3)) * 0.6)), 'counter');
      } else {
        floater(attacker.x, attacker.y, 'counter misses', '#cfe4f0');
      }
    }
  }
}

function healUnit(cleric, ally) {
  const amount = Math.min(cleric.heal, ally.maxHp - ally.hp);
  ally.hp += amount;
  floater(ally.x, ally.y, `+${amount}`, '#8fe89a');
  logLine(`${cleric.name} mends ${ally.name} for ${amount}.`);
  sfx.heal();
}

function finishPlayerTurn(unit) {
  unit.acted = true;
  G.moveTiles = new Map();
  G.targets = [];
  G.preview = null;
  if (!checkEnd()) advanceOrder();
}

function playerClick(x, y) {
  const unit = activeUnit();
  if (!unit || unit.side !== 'player' || G.state !== 'battle') return;
  G.cursor = { x, y };
  const clicked = unitAt(x, y);

  // Attack / heal a highlighted target.
  if (clicked && G.targets.includes(clicked.id)) {
    if (clicked.side === 'player') healUnit(unit, clicked);
    else attack(unit, clicked);
    finishPlayerTurn(unit);
    return;
  }
  // Move to a highlighted tile (or stay by clicking yourself).
  if (G.phase === 'move' && G.moveTiles.has(key(x, y))) {
    if (x !== unit.x || y !== unit.y) {
      unit.x = x;
      unit.y = y;
      unit.moved = true;
      sfx.move();
      logLine(`${unit.name} moves to the ${terrainAt(x, y).name.toLowerCase()}.`);
    }
    G.phase = 'act';
    G.moveTiles = new Map([[key(unit.x, unit.y), 0]]);
    refreshTargets(unit);
    if (!G.targets.length) {
      logLine(`${unit.name} holds position.`);
      finishPlayerTurn(unit);
    } else {
      banner(`${unit.name}: choose a target, or E to wait`, 1.4);
    }
    return;
  }
  sfx.deny();
}

function enemyAct(unit) {
  const players = G.units.filter((u) => u.alive && u.side === 'player');
  if (!players.length) return;
  const moves = reachable(unit);
  // Score every reachable tile: can I hit someone from there, how hard, and
  // how exposed am I? Prefer finishing blows and soft targets.
  let best = null;
  for (const [k] of moves) {
    const [x, y] = k.split(',').map(Number);
    const ghost = { ...unit, x, y };
    const [lo, hi] = effectiveRange(ghost);
    for (const target of players) {
      const d = Math.abs(x - target.x) + Math.abs(y - target.y);
      if (d < lo || d > hi) continue;
      const preview = combatPreview(ghost, target);
      let score = preview.dmg * (preview.hit / 100) + (preview.lethal ? 40 : 0);
      score += (target.maxHp - target.hp) * 0.25;          // focus the wounded
      score += terrainAt(x, y).cover * 0.08;                // like cover
      score -= preview.counter * 0.7;                       // fear counters
      if (!best || score > best.score) best = { x, y, target, score };
    }
  }
  if (best) {
    unit.x = best.x;
    unit.y = best.y;
    attack(unit, best.target);
  } else {
    // No shot: advance on the nearest player, preferring cover on the way.
    const nearest = players.sort((a, b) => dist(unit, a) - dist(unit, b))[0];
    let bestTile = { x: unit.x, y: unit.y };
    let bestScore = Infinity;
    for (const [k] of moves) {
      const [x, y] = k.split(',').map(Number);
      const d = Math.abs(x - nearest.x) + Math.abs(y - nearest.y);
      const score = d - terrainAt(x, y).cover * 0.02;
      if (score < bestScore) { bestScore = score; bestTile = { x, y }; }
    }
    unit.x = bestTile.x;
    unit.y = bestTile.y;
    sfx.move();
    logLine(`${unit.name} advances toward ${nearest.name}.`);
  }
  unit.acted = true;
  if (!checkEnd()) advanceOrder();
}

function update(dt) {
  G.time += dt;
  if (G.bannerTimer > 0) G.bannerTimer -= dt;
  G.floaters = G.floaters.filter((f) => (f.life -= dt) > 0 && (f.y -= dt * 0.55) > -2);
  if (G.state === 'battle') {
    const unit = activeUnit();
    if (unit && unit.side === 'enemy') {
      G.enemyTimer -= dt;
      if (G.enemyTimer <= 0) enemyAct(unit);
    }
  }
}

function resetBattle() {
  G.units = startingUnits();
  G.round = 1;
  G.kills = 0;
  G.losses = 0;
  G.log = ['Raiders at the ford! Hold the west bank.'];
  G.floaters = [];
  G.state = 'battle';
  buildOrder();
  beginTurn();
}

// --- input ---------------------------------------------------------------

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

function tileFromEvent(e) {
  const rect = canvas.getBoundingClientRect();
  const px = ((e.clientX - rect.left) / rect.width) * 1280;
  const py = ((e.clientY - rect.top) / rect.height) * 720;
  const x = Math.floor((px - BOARD_X) / TILE);
  const y = Math.floor((py - BOARD_Y) / TILE);
  if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return null;
  return { x, y };
}

canvas.addEventListener('pointermove', (e) => {
  const tile = tileFromEvent(e);
  G.hover = tile;
  const unit = activeUnit();
  G.preview = null;
  if (tile && unit && unit.side === 'player' && G.state === 'battle') {
    const target = unitAt(tile.x, tile.y);
    if (target && G.targets.includes(target.id) && target.side === 'enemy') {
      G.preview = { attacker: unit, defender: target, ...combatPreview(unit, target) };
    }
  }
});

canvas.addEventListener('pointerdown', (e) => {
  if (G.state === 'title') { resetBattle(); return; }
  if (G.state === 'victory' || G.state === 'defeat') { G.state = 'title'; return; }
  const tile = tileFromEvent(e);
  if (tile) playerClick(tile.x, tile.y);
});

window.addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  if (k === 'enter' || k === ' ') {
    e.preventDefault();
    if (G.state === 'title') resetBattle();
    else if (G.state === 'victory' || G.state === 'defeat') G.state = 'title';
    else playerClick(G.cursor.x, G.cursor.y);
  }
  else if (k === 'arrowleft' || k === 'a') G.cursor.x = Math.max(0, G.cursor.x - 1);
  else if (k === 'arrowright' || k === 'd') G.cursor.x = Math.min(COLS - 1, G.cursor.x + 1);
  else if (k === 'arrowup' || k === 'w') G.cursor.y = Math.max(0, G.cursor.y - 1);
  else if (k === 'arrowdown' || k === 's') G.cursor.y = Math.min(ROWS - 1, G.cursor.y + 1);
  else if (k === 'e') {
    const unit = activeUnit();
    if (unit && unit.side === 'player' && G.state === 'battle') {
      logLine(`${unit.name} waits, watching the ford.`);
      finishPlayerTurn(unit);
    }
  }
  else if (k === 'm') setMuted(!isMuted());
  else if (k === 'r' && G.state !== 'title') resetBattle();
});

// --- screenshot presets ----------------------------------------------------

function applyShot(name) {
  resetBattle();
  const byName = (n) => G.units.find((u) => u.name === n);
  if (name === 'title') { G.state = 'title'; return; }
  if (name === 'battle') {
    // Round 2, mid-fight: Wren the archer is up, bowman in range, preview on.
    G.round = 2;
    const bram = byName('Ser Bram'); bram.x = 5; bram.y = 3; bram.hp = 26;
    const wren = byName('Wren'); wren.x = 4; wren.y = 4; wren.hp = 22;
    const odile = byName('Odile'); odile.x = 2; odile.y = 2; odile.hp = 15;
    const ansel = byName('Brother Ansel'); ansel.x = 2; ansel.y = 5;
    const ghor = byName('Ghor the Mauler'); ghor.x = 6; ghor.y = 3; ghor.hp = 29;
    const spear = G.units.filter((u) => u.cls === 'spearman');
    spear[0].x = 7; spear[0].y = 4; spear[0].hp = 19;
    spear[1].x = 7; spear[1].y = 5;
    const bows = G.units.filter((u) => u.cls === 'bowman');
    bows[0].x = 6; bows[0].y = 4; bows[0].hp = 14;
    bows[1].x = 8; bows[1].y = 6;
    const ska = byName('Hexmother Ska'); ska.x = 8; ska.y = 4;
    buildOrder();
    // Wren (speed 8) leads the round naturally; the raider bowman in the
    // ford is two tiles away, inside her 2–3 range, preview showing.
    beginTurn();
    G.cursor = { x: 6, y: 4 };
    G.hover = { x: 6, y: 4 };
    G.preview = { attacker: wren, defender: bows[0], ...combatPreview(wren, bows[0]) };
    G.log = [
      'Odile splashes the spearman for 6.',
      'Ser Bram holds the ford against Ghor.',
      'Raider Bow hits Odile for 5 (forest cover).',
    ];
    banner('Wren — your move', 9);
    return;
  }
  if (name === 'enemy') {
    G.round = 3;
    const bram = byName('Ser Bram'); bram.x = 5; bram.y = 3; bram.hp = 17;
    const wren = byName('Wren'); wren.x = 3; wren.y = 4; wren.hp = 13;
    const odile = byName('Odile'); odile.x = 3; odile.y = 2; odile.hp = 20;
    const ansel = byName('Brother Ansel'); ansel.x = 3; ansel.y = 5; ansel.hp = 24;
    const ghor = byName('Ghor the Mauler'); ghor.x = 6; ghor.y = 3; ghor.hp = 21;
    const spear = G.units.filter((u) => u.cls === 'spearman');
    spear[0].alive = false; spear[0].hp = 0;
    spear[1].x = 6; spear[1].y = 5; spear[1].hp = 12;
    const bows = G.units.filter((u) => u.cls === 'bowman');
    bows[0].alive = false; bows[0].hp = 0;
    bows[1].x = 7; bows[1].y = 6; bows[1].hp = 21;
    const ska = byName('Hexmother Ska'); ska.x = 7; ska.y = 4; ska.hp = 16;
    G.kills = 2;
    buildOrder();
    G.order = [ghor.id, ...G.order.filter((id) => id !== ghor.id)];
    beginTurn();
    G.enemyTimer = 999; // hold the frame for the screenshot
    floater(bram.x, bram.y, '-9', '#ff8a7a');
    floater(ghor.x, ghor.y, 'counter -4', '#ffd24a');
    G.log = [
      'Ghor the Mauler hits Ser Bram for 9.',
      'Ser Bram counters for 4.',
      'Brother Ansel mends Wren for 9.',
    ];
    banner('Ghor the Mauler advances…', 9);
    return;
  }
  if (name === 'victory') {
    G.round = 5;
    G.kills = 6;
    for (const u of G.units.filter((u) => u.side === 'enemy')) { u.alive = false; u.hp = 0; }
    const bram = byName('Ser Bram'); bram.x = 6; bram.y = 3; bram.hp = 12;
    const wren = byName('Wren'); wren.x = 5; wren.y = 4; wren.hp = 16;
    const odile = byName('Odile'); odile.x = 5; odile.y = 2; odile.hp = 9;
    const ansel = byName('Brother Ansel'); ansel.x = 4; ansel.y = 4; ansel.hp = 20;
    G.state = 'victory';
    G.log = ['Hexmother Ska has fallen!', 'The ford is yours.'];
    return;
  }
}

if (shot) applyShot(shot);
else { G.units = startingUnits(); buildOrder(); }

window.__game = G;

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!shot) update(dt);
  else G.time += dt;
  draw(ctx, G);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
