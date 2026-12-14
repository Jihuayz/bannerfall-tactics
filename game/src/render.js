// render.js — draws Bannerfall Tactics: the ford map with terrain you can
// read at a glance, movement and attack ranges, unit tokens with health,
// the initiative order across the top, and a sidebar that previews every
// shot (hit chance, damage, counter) before you commit to it.

import { COLS, OBJECTIVE, ROWS, terrainAt, terrainChar } from './world.js';
import { BOARD_X, BOARD_Y, TILE, activeUnit, effectiveRange, unitAt } from './main.js';

const SIDE_X = 816;

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

const TILE_COLORS = {
  '.': ['#7fa35c', '#74985a'],
  F: ['#4d7a44', '#456f3e'],
  H: ['#a8a06a', '#9c945f'],
  '~': ['#3d7ca8', '#35719c'],
  '=': ['#c9b183', '#bfa578'],
  '*': ['#9a8f7a', '#8f8470'],
  R: ['#8a8d90', '#7d8083'],
};

function drawTile(ctx, G, x, y) {
  const px = BOARD_X + x * TILE;
  const py = BOARD_Y + y * TILE;
  const ch = terrainChar(x, y);
  ctx.fillStyle = TILE_COLORS[ch][(x + y) % 2];
  ctx.fillRect(px, py, TILE, TILE);
  ctx.strokeStyle = 'rgba(20,34,20,0.18)';
  ctx.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1);

  if (ch === 'F') {
    for (const [ox, oy, s] of [[18, 26, 1], [44, 20, 0.8], [32, 46, 0.9]]) {
      ctx.fillStyle = '#5a4230';
      ctx.fillRect(px + ox - 2, py + oy + 8 * s, 4, 9 * s);
      ctx.fillStyle = '#2e5c33';
      ctx.beginPath();
      ctx.moveTo(px + ox, py + oy - 16 * s);
      ctx.lineTo(px + ox - 13 * s, py + oy + 10 * s);
      ctx.lineTo(px + ox + 13 * s, py + oy + 10 * s);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#3a7040';
      ctx.beginPath();
      ctx.moveTo(px + ox, py + oy - 16 * s);
      ctx.lineTo(px + ox - 8 * s, py + oy + 2 * s);
      ctx.lineTo(px + ox + 8 * s, py + oy + 2 * s);
      ctx.closePath();
      ctx.fill();
    }
  } else if (ch === 'H') {
    ctx.fillStyle = 'rgba(90,80,50,0.55)';
    ctx.beginPath();
    ctx.moveTo(px + 8, py + 52);
    ctx.lineTo(px + 34, py + 18);
    ctx.lineTo(px + 60, py + 52);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255,252,240,0.85)';
    ctx.beginPath();
    ctx.moveTo(px + 27, py + 28);
    ctx.lineTo(px + 34, py + 18);
    ctx.lineTo(px + 41, py + 28);
    ctx.lineTo(px + 37, py + 31);
    ctx.lineTo(px + 34, py + 28);
    ctx.lineTo(px + 31, py + 31);
    ctx.closePath();
    ctx.fill();
  } else if (ch === '~') {
    ctx.strokeStyle = 'rgba(220,242,252,0.65)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      const wy = py + 16 + i * 18;
      const off = Math.sin(G.time * 2 + x + i * 2) * 4;
      ctx.beginPath();
      ctx.moveTo(px + 8 + off, wy);
      ctx.quadraticCurveTo(px + 24 + off, wy - 5, px + 40 + off, wy);
      ctx.quadraticCurveTo(px + 50 + off, wy + 4, px + 60 + off, wy);
      ctx.stroke();
    }
  } else if (ch === '=') {
    ctx.fillStyle = 'rgba(90,110,120,0.5)';
    for (const [ox, oy] of [[14, 18], [38, 12], [52, 30], [22, 44], [46, 52]]) {
      ctx.beginPath();
      ctx.ellipse(px + ox, py + oy, 9, 5, 0.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(220,242,252,0.5)';
    ctx.beginPath();
    ctx.moveTo(px + 4, py + 34);
    ctx.quadraticCurveTo(px + 34, py + 28, px + 64, py + 34);
    ctx.stroke();
  } else if (ch === '*') {
    ctx.fillStyle = '#b8ac94';
    ctx.fillRect(px + 10, py + 22, 48, 34);
    ctx.fillStyle = '#a2947a';
    for (let i = 0; i < 4; i++) ctx.fillRect(px + 10 + i * 13, py + 12, 9, 12);
    ctx.fillStyle = '#5a4a36';
    ctx.fillRect(px + 28, py + 38, 12, 18);
    ctx.fillStyle = '#3d6ab8';
    ctx.beginPath();
    ctx.moveTo(px + 34, py + 12);
    ctx.lineTo(px + 34, py - 2);
    ctx.lineTo(px + 48, py + 3);
    ctx.lineTo(px + 34, py + 8);
    ctx.closePath();
    ctx.fill();
  } else if (ch === 'R') {
    ctx.fillStyle = '#6e7276';
    ctx.beginPath();
    ctx.moveTo(px + 12, py + 54);
    ctx.lineTo(px + 26, py + 24);
    ctx.lineTo(px + 44, py + 18);
    ctx.lineTo(px + 58, py + 54);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#84898e';
    ctx.beginPath();
    ctx.moveTo(px + 26, py + 24);
    ctx.lineTo(px + 44, py + 18);
    ctx.lineTo(px + 48, py + 54);
    ctx.lineTo(px + 34, py + 54);
    ctx.closePath();
    ctx.fill();
  }
}

function drawHighlights(ctx, G) {
  const unit = activeUnit();
  if (G.state !== 'battle' || !unit || unit.side !== 'player') return;
  // movement range
  for (const [k] of G.moveTiles) {
    const [x, y] = k.split(',').map(Number);
    if (x === unit.x && y === unit.y) continue;
    ctx.fillStyle = 'rgba(90,170,255,0.34)';
    ctx.fillRect(BOARD_X + x * TILE + 3, BOARD_Y + y * TILE + 3, TILE - 6, TILE - 6);
    ctx.strokeStyle = 'rgba(160,215,255,0.8)';
    ctx.strokeRect(BOARD_X + x * TILE + 3.5, BOARD_Y + y * TILE + 3.5, TILE - 7, TILE - 7);
  }
  // attack / heal targets
  for (const id of G.targets) {
    const target = G.units.find((u) => u.id === id);
    if (!target) continue;
    const px = BOARD_X + target.x * TILE;
    const py = BOARD_Y + target.y * TILE;
    ctx.fillStyle = target.side === 'enemy' ? 'rgba(255,70,50,0.36)' : 'rgba(90,230,130,0.36)';
    ctx.fillRect(px + 3, py + 3, TILE - 6, TILE - 6);
    ctx.strokeStyle = target.side === 'enemy' ? '#ff6a55' : '#5ee88a';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(px + 3, py + 3, TILE - 6, TILE - 6);
    ctx.lineWidth = 1;
  }
  // cursor
  ctx.strokeStyle = '#ffe27a';
  ctx.lineWidth = 3;
  ctx.strokeRect(BOARD_X + G.cursor.x * TILE + 1.5, BOARD_Y + G.cursor.y * TILE + 1.5, TILE - 3, TILE - 3);
  ctx.lineWidth = 1;
}

function drawUnit(ctx, G, unit) {
  const px = BOARD_X + unit.x * TILE + TILE / 2;
  const py = BOARD_Y + unit.y * TILE + TILE / 2;
  const active = activeUnit()?.id === unit.id && G.state === 'battle';
  if (active) {
    const pulse = 3 + Math.sin(G.time * 5) * 2;
    ctx.strokeStyle = unit.side === 'player' ? '#ffe27a' : '#ff8a7a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(px, py, 27 + pulse, 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = 1;
  }
  // token
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(px, py + 22, 20, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  const grad = ctx.createRadialGradient(px - 8, py - 10, 4, px, py, 26);
  if (unit.side === 'player') {
    grad.addColorStop(0, '#6a9fe8');
    grad.addColorStop(1, '#2c4f8c');
  } else {
    grad.addColorStop(0, '#e87a6a');
    grad.addColorStop(1, '#8c3226');
  }
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(px, py, 24, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = unit.acted && G.state === 'battle' ? 'rgba(255,255,255,0.35)' : '#f4ecd8';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.lineWidth = 1;
  ctx.fillStyle = '#ffffff';
  ctx.font = '26px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(unit.icon, px, py + 9);
  // health bar
  const frac = unit.hp / unit.maxHp;
  ctx.fillStyle = 'rgba(10,18,12,0.75)';
  roundRect(ctx, px - 24, py + 27, 48, 8, 4);
  ctx.fill();
  ctx.fillStyle = frac > 0.5 ? '#6ad46a' : frac > 0.28 ? '#ffd24a' : '#ff6a55';
  roundRect(ctx, px - 23, py + 28, Math.max(3, 46 * frac), 6, 3);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 10.5px system-ui, sans-serif';
  ctx.fillText(`${unit.hp}`, px, py + 24);
  ctx.textAlign = 'left';
}

function drawHeader(ctx, G) {
  ctx.fillStyle = '#1c2a1e';
  ctx.fillRect(0, 0, 1280, 84);
  ctx.fillStyle = '#f4e3b2';
  ctx.font = '900 30px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText('⚑ Bannerfall Tactics', 36, 40);
  ctx.fillStyle = '#b8cbb0';
  ctx.font = '14px system-ui, sans-serif';
  ctx.fillText(OBJECTIVE, 36, 64);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(`Round ${G.round} · raiders down ${G.kills}/6`, 1244, 36);
  ctx.textAlign = 'left';

  // initiative order: who acts next, left to right
  const label = 'TURN ORDER';
  ctx.fillStyle = '#8fae8a';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.fillText(label, 560, 30);
  G.order.slice(0, 10).forEach((id, i) => {
    const unit = G.units.find((u) => u.id === id);
    if (!unit) return;
    const cx = 560 + i * 52 + 20;
    const cy = 56;
    ctx.fillStyle = unit.side === 'player' ? '#2c4f8c' : '#8c3226';
    ctx.beginPath();
    ctx.arc(cx, cy, i === 0 ? 19 : 15, 0, Math.PI * 2);
    ctx.fill();
    if (i === 0) {
      ctx.strokeStyle = '#ffe27a';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.lineWidth = 1;
    }
    ctx.fillStyle = '#ffffff';
    ctx.font = `${i === 0 ? 19 : 15}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText(unit.icon, cx, cy + 6);
    ctx.textAlign = 'left';
    if (i < Math.min(9, G.order.length - 1)) {
      ctx.fillStyle = '#8fae8a';
      ctx.font = '14px system-ui, sans-serif';
      ctx.fillText('›', cx + 22, cy + 5);
    }
  });
}

function unitCard(ctx, G, unit, x, y, w, title) {
  ctx.fillStyle = 'rgba(255,255,255,0.06)';
  roundRect(ctx, x, y, w, 118, 12);
  ctx.fill();
  ctx.fillStyle = unit.side === 'player' ? '#9cc4ff' : '#ffb0a2';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(title, x + 14, y + 22);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 19px system-ui, sans-serif';
  ctx.fillText(`${unit.icon} ${unit.name}`, x + 14, y + 48);
  ctx.font = '13.5px system-ui, sans-serif';
  ctx.fillStyle = '#cfe0cc';
  const [lo, hi] = effectiveRange(unit);
  const terrain = terrainAt(unit.x, unit.y);
  ctx.fillText(
    `${unit.label} · ${unit.weapon} · on ${terrain.name.toLowerCase()}`,
    x + 14, y + 70,
  );
  ctx.fillText(
    `HP ${unit.hp}/${unit.maxHp} · move ${unit.move} · range ${lo}–${hi} · atk ${unit.atk} · def ${unit.def}`,
    x + 14, y + 92,
  );
  const frac = unit.hp / unit.maxHp;
  ctx.fillStyle = 'rgba(255,255,255,0.15)';
  roundRect(ctx, x + 14, y + 100, w - 28, 8, 4);
  ctx.fill();
  ctx.fillStyle = frac > 0.5 ? '#6ad46a' : frac > 0.28 ? '#ffd24a' : '#ff6a55';
  roundRect(ctx, x + 14, y + 100, Math.max(6, (w - 28) * frac), 8, 4);
  ctx.fill();
}

function drawSidebar(ctx, G) {
  ctx.fillStyle = '#16211a';
  ctx.fillRect(SIDE_X, 84, 1280 - SIDE_X, 720 - 84);
  const x = SIDE_X + 22;
  const w = 1280 - SIDE_X - 44;
  const unit = activeUnit();
  const cursorUnit = unitAt(G.cursor.x, G.cursor.y);

  if (G.preview) {
    const p = G.preview;
    ctx.fillStyle = 'rgba(255,106,85,0.14)';
    roundRect(ctx, x, 104, w, 150, 12);
    ctx.fill();
    ctx.strokeStyle = '#ff6a55';
    ctx.stroke();
    ctx.fillStyle = '#ffb0a2';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('ATTACK PREVIEW — click to strike', x + 14, 128);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 18px system-ui, sans-serif';
    ctx.fillText(`${p.attacker.name} → ${p.defender.name}`, x + 14, 154);
    ctx.font = '15px system-ui, sans-serif';
    ctx.fillStyle = '#ffe9d8';
    ctx.fillText(`Hit chance: ${p.hit}%${p.cover ? ` (forest/fort cover −${p.cover})` : ''}${p.hillBonus ? ' (hill +10)' : ''}`, x + 14, 182);
    ctx.fillText(`Damage: ${p.dmg}–${p.dmgMax}${p.lethal ? ' — LETHAL ☠' : ''} · target HP ${p.defender.hp}`, x + 14, 206);
    ctx.fillText(p.counter ? `Counterattack back: ~${p.counter} damage` : 'No counterattack — safe shot', x + 14, 230);
  } else if (unit && G.state === 'battle') {
    unitCard(ctx, G, unit, x, 104, w, unit.side === 'player' ? 'YOUR UNIT — blue tiles move, red tiles strike' : 'ENEMY TURN');
    if (cursorUnit && cursorUnit.id !== unit.id) {
      unitCard(ctx, G, cursorUnit, x, 234, w, 'INSPECTING');
    } else {
      ctx.fillStyle = '#9db89a';
      ctx.font = '14px system-ui, sans-serif';
      const lines = unit.side === 'player'
        ? [
            'Click a blue tile to move (forest and',
            'hills cost 2), then click a red enemy',
            'to attack. Hover an enemy to preview',
            'hit chance, damage and the counter.',
            '',
            'Forest: −25% to be hit. Hill: +1 range',
            'for bows and bolts. Fort: +3 defence.',
            'The river only crosses at the ford.',
          ]
        : ['The raiders hunt your wounded and', 'fear your counters. Hold the ford.'];
      lines.forEach((line, i) => ctx.fillText(line, x + 2, 262 + i * 21));
    }
  }

  // battle log
  const logY = 448;
  ctx.fillStyle = '#f4e3b2';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('Battle log', x, logY);
  ctx.font = '13.5px system-ui, sans-serif';
  G.log.slice(0, 6).forEach((line, i) => {
    ctx.fillStyle = i === 0 ? '#ffffff' : '#a9bfa4';
    ctx.fillText(line.length > 46 ? `${line.slice(0, 45)}…` : line, x, logY + 24 + i * 21);
  });

  ctx.fillStyle = '#7d9a7c';
  ctx.font = '12.5px system-ui, sans-serif';
  ctx.fillText('Click / arrows+Enter · E wait · R restart · M mute', x, 696);
}

function overlay(ctx, G) {
  if (G.state === 'battle') {
    if (G.banner && G.bannerTimer > 0) {
      ctx.fillStyle = 'rgba(14,26,18,0.82)';
      const w = Math.max(300, G.banner.length * 13);
      roundRect(ctx, (BOARD_X + COLS * TILE / 2) - w / 2, BOARD_Y + 14, w, 46, 12);
      ctx.fill();
      ctx.strokeStyle = 'rgba(244,227,178,0.6)';
      ctx.stroke();
      ctx.fillStyle = '#f4e3b2';
      ctx.font = 'bold 20px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillText(G.banner, BOARD_X + (COLS * TILE) / 2, BOARD_Y + 44);
      ctx.textAlign = 'left';
    }
    return;
  }
  ctx.fillStyle = 'rgba(10,18,12,0.62)';
  ctx.fillRect(0, 84, SIDE_X, 720 - 84);
  const cx = SIDE_X / 2;
  const panelW = 620;
  const panelH = G.state === 'title' ? 440 : 360;
  const py = (720 - panelH) / 2 + 30;
  ctx.fillStyle = 'rgba(20,34,24,0.97)';
  roundRect(ctx, cx - panelW / 2, py, panelW, panelH, 18);
  ctx.fill();
  ctx.strokeStyle = 'rgba(244,227,178,0.55)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.lineWidth = 1;
  ctx.textAlign = 'center';
  if (G.state === 'title') {
    ctx.fillStyle = '#f4e3b2';
    ctx.font = '900 46px Georgia, serif';
    ctx.fillText('⚑ Bannerfall Tactics', cx, py + 70);
    ctx.fillStyle = '#e6f0e2';
    ctx.font = '16.5px system-ui, sans-serif';
    const lines = [
      'Six raiders are crossing the ford. Your four —',
      'Ser Bram, Wren, Odile and Brother Ansel — hold the bank.',
      '',
      'Units act in initiative order (top bar). On your turn:',
      'move over blue tiles, then strike a red target.',
      'Hover any enemy to preview hit %, damage and counter.',
      '',
      'Forest hides (−25% to be hit) · hills extend bows',
      'the fort shrugs off blows · the river blocks all but the ford',
      'Odile’s ember bolt splashes neighbours; Ansel mends wounds.',
    ];
    lines.forEach((line, i) => ctx.fillText(line, cx, py + 114 + i * 26));
    ctx.fillStyle = '#8fe89a';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillText('Click or press ENTER to hold the ford', cx, py + 114 + lines.length * 26 + 18);
  } else {
    const won = G.state === 'victory';
    ctx.fillStyle = won ? '#8fe89a' : '#ff8a7a';
    ctx.font = '900 44px Georgia, serif';
    ctx.fillText(won ? '⚑ The ford holds!' : '⚑ The banner falls', cx, py + 72);
    ctx.fillStyle = '#e6f0e2';
    ctx.font = '17px system-ui, sans-serif';
    const survivors = G.units.filter((u) => u.alive && u.side === 'player');
    const lines = won
      ? [
          `All six raiders defeated in ${G.round} rounds.`,
          `Standing: ${survivors.map((u) => `${u.name} (${u.hp} HP)`).join(' · ') || 'none'}`,
          G.losses ? `${G.losses} of yours fell holding the bank.` : 'Not one of yours fell. A clean hold.',
        ]
      : [
          `Your banner fell in round ${G.round}, with ${6 - G.kills} raiders still standing.`,
          'Try the forest line, keep Ansel behind Bram,',
          'and let Wren shoot from the hill.',
        ];
    lines.forEach((line, i) => ctx.fillText(line, cx, py + 122 + i * 30));
    ctx.fillStyle = '#8fe89a';
    ctx.font = 'bold 19px system-ui, sans-serif';
    ctx.fillText('ENTER — back to the briefing', cx, py + panelH - 36);
  }
  ctx.textAlign = 'left';
}

export function draw(ctx, G) {
  ctx.fillStyle = '#22301f';
  ctx.fillRect(0, 0, 1280, 720);
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) drawTile(ctx, G, x, y);
  }
  drawHighlights(ctx, G);
  // fallen markers
  for (const unit of G.units.filter((u) => !u.alive)) {
    const px = BOARD_X + unit.x * TILE + TILE / 2;
    const py = BOARD_Y + unit.y * TILE + TILE / 2;
    ctx.fillStyle = 'rgba(20,20,20,0.55)';
    ctx.font = '22px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('✝', px, py + 8);
    ctx.textAlign = 'left';
  }
  for (const unit of G.units.filter((u) => u.alive)) drawUnit(ctx, G, unit);
  // floating combat text
  for (const f of G.floaters) {
    const px = BOARD_X + f.x * TILE + TILE / 2;
    const py = BOARD_Y + f.y * TILE + 6;
    ctx.font = '900 21px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.strokeStyle = 'rgba(10,16,10,0.85)';
    ctx.lineWidth = 4;
    ctx.strokeText(f.text, px, py);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, px, py);
    ctx.lineWidth = 1;
    ctx.textAlign = 'left';
  }
  drawHeader(ctx, G);
  drawSidebar(ctx, G);
  overlay(ctx, G);
}
