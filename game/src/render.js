// Canvas rendering: lantern-lit vault, big readable HUD, side panel with
// the explored map, tools and clickable buttons. Pure 2D canvas, no assets.
import { VIEW_W, VIEW_H, MAZE_BOX, PANEL_BOX, PALETTE, formatClock } from './config.js';
import { cellKey } from './maze.js';
import { objectiveText } from './world.js';
import { drawExploredMinimap } from './minimap.js';

export function mazeGeometry(state) {
  const cell = Math.min(MAZE_BOX.w / state.maze.cols, MAZE_BOX.h / state.maze.rows);
  const w = cell * state.maze.cols;
  const h = cell * state.maze.rows;
  return { x: MAZE_BOX.x + (MAZE_BOX.w - w) / 2, y: MAZE_BOX.y + (MAZE_BOX.h - h) / 2, cell, w, h };
}

export function minimapBox() {
  return { x: PANEL_BOX.x + 16, y: PANEL_BOX.y + 44, w: PANEL_BOX.w - 32, h: 238 };
}

export function layoutButtons(state) {
  const x = PANEL_BOX.x + 16;
  const y = PANEL_BOX.y + 436;
  const w = (PANEL_BOX.w - 42) / 2;
  const h = 36;
  const defs = [
    { id: 'pause', label: state.mode === 'paused' ? 'RESUME' : 'PAUSE' },
    { id: 'restart', label: 'RESTART' },
    { id: 'chalk', label: 'CHALK X (' + state.chalk + ')' },
    { id: 'compass', label: 'COMPASS (' + state.compass + ')' },
    { id: 'mute', label: state.muted ? 'SOUND OFF' : 'SOUND ON' },
    { id: 'next', label: state.mode === 'won' ? 'NEXT VAULT' : state.mode === 'menu' ? 'PLAY' : 'HELP' },
  ];
  return defs.map((d, i) => ({
    ...d,
    x: x + (i % 2) * (w + 10),
    y: y + Math.floor(i / 2) * (h + 8),
    w,
    h,
  }));
}

function roundedRectPath(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.arc(x + w - r, y + r, r, -Math.PI / 2, 0);
  ctx.lineTo(x + w, y + h - r);
  ctx.arc(x + w - r, y + h - r, r, 0, Math.PI / 2);
  ctx.lineTo(x + r, y + h);
  ctx.arc(x + r, y + h - r, r, Math.PI / 2, Math.PI);
  ctx.lineTo(x, y + r);
  ctx.arc(x + r, y + r, r, Math.PI, Math.PI * 1.5);
  ctx.closePath();
}

function panel(ctx, x, y, w, h, fill) {
  roundedRectPath(ctx, x, y, w, h, 12);
  ctx.fillStyle = fill || PALETTE.panel;
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 2;
  ctx.stroke();
}

function text(ctx, value, x, y, size, color, align, weight) {
  ctx.fillStyle = color || PALETTE.text;
  ctx.font = (weight || 700) + ' ' + size + 'px system-ui, sans-serif';
  ctx.textAlign = align || 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(value, x, y);
}

function wrapLines(value, maxChars) {
  const words = value.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    if ((line + ' ' + word).trim().length > maxChars && line) {
      lines.push(line);
      line = word;
    } else {
      line = (line + ' ' + word).trim();
    }
  }
  if (line) lines.push(line);
  return lines;
}

export function drawGame(ctx, state, now) {
  ctx.fillStyle = PALETTE.ink;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  drawTopHud(ctx, state);
  panel(ctx, MAZE_BOX.x - 6, MAZE_BOX.y - 6, MAZE_BOX.w + 12, MAZE_BOX.h + 12, '#0d1528');
  drawMaze(ctx, state, now);
  drawSidePanel(ctx, state, now);
  if (state.mode === 'menu') drawMenuOverlay(ctx, state);
  if (state.mode === 'won') drawWonOverlay(ctx, state);
  if (state.mode === 'gameover') drawGameOverOverlay(ctx, state);
  if (state.mode === 'paused') drawPausedOverlay(ctx, state);
  if (state.showHelp && state.mode === 'playing') drawHelpOverlay(ctx, state);
}

function drawTopHud(ctx, state) {
  ctx.fillStyle = PALETTE.deep;
  ctx.fillRect(0, 0, VIEW_W, 66);
  ctx.fillStyle = PALETTE.ember;
  ctx.fillRect(0, 64, VIEW_W, 3);
  text(ctx, 'EMBERVAULT', 22, 26, 30, PALETTE.gold, 'left', 900);
  text(ctx, 'LANTERN MAZE', 24, 52, 13, PALETTE.muted, 'left', 700);
  const stats = [
    ['LEVEL', String(state.levelIndex + 1) + ' · ' + state.cfg.name],
    ['TIME', formatClock(state.elapsed)],
    ['STEPS', String(state.steps)],
    ['SCORE', String(state.mode === 'won' ? state.score : state.score + state.levelScore)],
    ['KEYS HELD · FOUND', state.keysHeld + ' · ' + state.keysFound + '/' + state.keysTotal],
    ['GEMS', state.gemsGot + '/' + state.gems.length],
  ];
  let x = 268;
  const widths = [230, 118, 88, 112, 150, 84];
  stats.forEach(([label, value], i) => {
    text(ctx, label, x, 18, 12, PALETTE.muted, 'left', 800);
    const color = label === 'TIME' ? PALETTE.exit : label === 'SCORE' ? PALETTE.gold : PALETTE.text;
    text(ctx, value, x, 44, label === 'LEVEL' ? 19 : 24, color, 'left', 900);
    x += widths[i];
  });
  // Hearts at the far right.
  for (let i = 0; i < 3; i++) {
    drawHeart(ctx, 1196 + i * 30, 32, 11, i < state.hearts ? PALETTE.danger : '#3a4767');
  }
}

function drawHeart(ctx, cx, cy, r, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(cx - r * 0.45, cy - r * 0.25, r * 0.55, 0, Math.PI * 2);
  ctx.arc(cx + r * 0.45, cy - r * 0.25, r * 0.55, 0, Math.PI * 2);
  ctx.moveTo(cx - r, cy);
  ctx.lineTo(cx, cy + r * 1.15);
  ctx.lineTo(cx + r, cy);
  ctx.closePath();
  ctx.fill();
}

function cellCenter(g, x, y) {
  return { x: g.x + (x + 0.5) * g.cell, y: g.y + (y + 0.5) * g.cell };
}

function drawMaze(ctx, state, now) {
  const g = mazeGeometry(state);
  const shakeX = state.shake > 0 ? Math.sin(now * 70) * state.shake * 10 : 0;
  ctx.save();
  ctx.translate(shakeX, 0);
  // Floors: dark until explored, warm where the lantern reaches.
  for (let y = 0; y < state.maze.rows; y++) {
    for (let x = 0; x < state.maze.cols; x++) {
      const k = cellKey(x, y);
      const seen = state.explored.has(k);
      const lit = state.visible.has(k);
      const dist = Math.hypot(x - state.player.px, y - state.player.py);
      let fill = PALETTE.floorDark;
      if (lit) fill = dist < 1.4 ? '#52719f' : dist < 2.4 ? PALETTE.floorLit : '#2f4a75';
      else if (seen) fill = PALETTE.floorSeen;
      ctx.fillStyle = fill;
      ctx.fillRect(g.x + x * g.cell, g.y + y * g.cell, g.cell, g.cell);
      if ((x * 7 + y * 13) % 5 === 0) {
        ctx.fillStyle = 'rgba(255,255,255,0.045)';
        ctx.fillRect(g.x + x * g.cell + g.cell * 0.18, g.y + y * g.cell + g.cell * 0.18, g.cell * 0.2, g.cell * 0.2);
      }
    }
  }
  drawWaypointTrail(ctx, state, g);
  drawExploredDeadEndHints(ctx, state, g);
  drawExitBeaconBeam(ctx, state, g, now);
  drawStartRune(ctx, state, g);
  for (const trap of state.traps) drawTrap(ctx, state, g, trap);
  for (const gem of state.gems) if (!gem.taken) drawGem(ctx, state, g, gem, now);
  for (const key of state.keyItems) if (!key.taken) drawKeyItem(ctx, state, g, key, now);
  for (const door of state.doors) drawDoor(ctx, state, g, door);
  drawExitPortal(ctx, state, g, now);
  for (const mark of state.marks) {
    const [x, y] = mark.split(',').map(Number);
    drawChalkMark(ctx, g, x, y);
  }
  for (const sentry of state.sentries) drawSentry(ctx, state, g, sentry, now);
  drawMazeWalls(ctx, state, g);
  drawLanternGlow(ctx, state, g);
  drawPlayerKeeper(ctx, state, g, now);
  if (state.elapsed < state.compassUntil) drawCompassNeedle(ctx, state, g, now);
  drawParticlesAndFloaters(ctx, state, g);
  ctx.restore();
  if (state.message && state.elapsed < state.messageUntil && state.mode === 'playing') {
    const w = Math.min(760, 34 + state.message.length * 9.2);
    panel(ctx, MAZE_BOX.x + (MAZE_BOX.w - w) / 2, MAZE_BOX.y + MAZE_BOX.h - 52, w, 40, 'rgba(10,16,32,0.92)');
    text(ctx, state.message, MAZE_BOX.x + MAZE_BOX.w / 2, MAZE_BOX.y + MAZE_BOX.h - 31, 18, PALETTE.text, 'center', 800);
  }
}

function drawMazeWalls(ctx, state, g) {
  ctx.lineCap = 'round';
  for (let pass = 0; pass < 2; pass++) {
    ctx.strokeStyle = pass === 0 ? '#26355a' : PALETTE.wall;
    ctx.lineWidth = g.cell * (pass === 0 ? 0.24 : 0.15);
    ctx.beginPath();
    for (let y = 0; y < state.maze.rows; y++) {
      for (let x = 0; x < state.maze.cols; x++) {
        const cell = state.maze.cells[y * state.maze.cols + x];
        const px = g.x + x * g.cell;
        const py = g.y + y * g.cell;
        const seen = state.explored.has(cellKey(x, y));
        if (pass === 1 && !seen) continue;
        if (cell.walls[0]) { ctx.moveTo(px, py); ctx.lineTo(px + g.cell, py); }
        if (cell.walls[3]) { ctx.moveTo(px, py); ctx.lineTo(px, py + g.cell); }
        if (y === state.maze.rows - 1 && cell.walls[2]) { ctx.moveTo(px, py + g.cell); ctx.lineTo(px + g.cell, py + g.cell); }
        if (x === state.maze.cols - 1 && cell.walls[1]) { ctx.moveTo(px + g.cell, py); ctx.lineTo(px + g.cell, py + g.cell); }
      }
    }
    ctx.stroke();
  }
  ctx.lineCap = 'butt';
}

function drawLanternGlow(ctx, state, g) {
  const c = cellCenter(g, state.player.px, state.player.py);
  const radius = g.cell * (state.cfg.lantern + 0.7);
  const grad = ctx.createRadialGradient(c.x, c.y, g.cell * 0.4, c.x, c.y, radius);
  grad.addColorStop(0, 'rgba(255,190,80,0.30)');
  grad.addColorStop(0.55, 'rgba(255,140,60,0.13)');
  grad.addColorStop(1, 'rgba(255,120,40,0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(c.x, c.y, radius, 0, Math.PI * 2);
  ctx.fill();
}

// A dead end you have already walked into earns a faint ember dot, so the
// cost of a wrong turn stays visible without chalk. Unexplored dead ends
// stay secret: the hint is memory, not a reveal.
function drawExploredDeadEndHints(ctx, state, g) {
  ctx.fillStyle = 'rgba(255,138,61,0.5)';
  for (let y = 0; y < state.maze.rows; y++) {
    for (let x = 0; x < state.maze.cols; x++) {
      if (!state.explored.has(cellKey(x, y))) continue;
      const cell = state.maze.cells[y * state.maze.cols + x];
      if (cell.walls.filter((w) => !w).length !== 1) continue;
      if ((x === state.exit.x && y === state.exit.y) || (x === state.start.x && y === state.start.y)) continue;
      const c = cellCenter(g, x, y);
      ctx.beginPath();
      ctx.arc(c.x, c.y, Math.max(2, g.cell * 0.09), 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

// A thin pillar of green light over the portal: the way out stays findable
// across the whole vault, even through unexplored dark.
function drawExitBeaconBeam(ctx, state, g, now) {
  const c = cellCenter(g, state.exit.x, state.exit.y);
  const beam = ctx.createRadialGradient(c.x, c.y, 2, c.x, c.y, g.cell * 2.6);
  beam.addColorStop(0, 'rgba(61,255,158,0.20)');
  beam.addColorStop(1, 'rgba(61,255,158,0)');
  ctx.fillStyle = beam;
  ctx.fillRect(c.x - g.cell * 0.16, g.y, g.cell * 0.32, c.y - g.y);
  ctx.fillStyle = 'rgba(184,255,217,' + (0.35 + 0.15 * Math.sin(now * 4.5)) + ')';
  ctx.fillRect(c.x - 1.5, g.y, 3, c.y - g.y);
}

function drawStartRune(ctx, state, g) {
  const c = cellCenter(g, state.start.x, state.start.y);
  ctx.strokeStyle = PALETTE.muted;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(c.x, c.y, g.cell * 0.3, 0, Math.PI * 2);
  ctx.stroke();
  text(ctx, 'S', c.x, c.y + 1, Math.max(11, g.cell * 0.42), PALETTE.muted, 'center', 900);
}

function drawExitPortal(ctx, state, g, now) {
  const c = cellCenter(g, state.exit.x, state.exit.y);
  const pulse = 1 + 0.08 * Math.sin(now * 4.5);
  const glow = ctx.createRadialGradient(c.x, c.y, 2, c.x, c.y, g.cell * 1.5 * pulse);
  glow.addColorStop(0, 'rgba(61,255,158,0.55)');
  glow.addColorStop(1, 'rgba(61,255,158,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(c.x, c.y, g.cell * 1.5 * pulse, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.exitDark;
  roundedRectPath(ctx, c.x - g.cell * 0.36, c.y - g.cell * 0.42, g.cell * 0.72, g.cell * 0.84, g.cell * 0.3);
  ctx.fill();
  ctx.strokeStyle = PALETTE.exit;
  ctx.lineWidth = Math.max(2.5, g.cell * 0.1);
  ctx.stroke();
  ctx.fillStyle = '#b8ffd9';
  ctx.beginPath();
  ctx.arc(c.x, c.y + g.cell * 0.08, g.cell * 0.2 * pulse, 0, Math.PI * 2);
  ctx.fill();
  const labelY = c.y - g.cell * 0.72 < MAZE_BOX.y + 14 ? c.y + g.cell * 0.78 : c.y - g.cell * 0.72;
  panel(ctx, c.x - 34, labelY - 12, 68, 24, 'rgba(6,40,26,0.94)');
  text(ctx, 'EXIT', c.x, labelY + 1, 16, PALETTE.exit, 'center', 900);
}

function drawDoor(ctx, state, g, door) {
  const seen = state.explored.has(cellKey(door.x, door.y));
  if (!seen && door.locked) {
    // A locked door still glints faintly through the dark: a goal, not a secret.
    const c = cellCenter(g, door.x, door.y);
    ctx.fillStyle = 'rgba(255,138,61,0.5)';
    ctx.beginPath();
    ctx.arc(c.x, c.y, Math.max(3, g.cell * 0.14), 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  const x = g.x + door.x * g.cell + g.cell * 0.12;
  const y = g.y + door.y * g.cell + g.cell * 0.08;
  const w = g.cell * 0.76;
  const h = g.cell * 0.84;
  ctx.fillStyle = door.locked ? PALETTE.door : '#54402a';
  roundedRectPath(ctx, x, y, w, h, 4);
  ctx.fill();
  ctx.strokeStyle = door.locked ? PALETTE.gold : '#8a6a44';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(30,16,4,0.75)';
  ctx.lineWidth = Math.max(2, g.cell * 0.07);
  ctx.beginPath();
  for (let i = 1; i <= 3; i++) {
    ctx.moveTo(x + (w * i) / 4, y + 3);
    ctx.lineTo(x + (w * i) / 4, y + h - 3);
  }
  ctx.stroke();
  const c = cellCenter(g, door.x, door.y);
  if (door.locked) {
    ctx.fillStyle = PALETTE.gold;
    ctx.beginPath();
    ctx.arc(c.x, c.y, g.cell * 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#3a2400';
    ctx.beginPath();
    ctx.arc(c.x, c.y - g.cell * 0.03, g.cell * 0.07, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(c.x - g.cell * 0.035, c.y, g.cell * 0.07, g.cell * 0.13);
  } else {
    text(ctx, 'OPEN', c.x, c.y, Math.max(9, g.cell * 0.3), '#d8b98a', 'center', 900);
  }
}

function drawKeyItem(ctx, state, g, key, now) {
  if (!state.explored.has(cellKey(key.x, key.y))) return;
  const c = cellCenter(g, key.x, key.y);
  const bob = Math.sin(now * 3.4 + key.x) * g.cell * 0.05;
  ctx.strokeStyle = PALETTE.key;
  ctx.lineWidth = Math.max(3, g.cell * 0.11);
  ctx.beginPath();
  ctx.arc(c.x - g.cell * 0.14, c.y + bob, g.cell * 0.17, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(c.x, c.y + bob);
  ctx.lineTo(c.x + g.cell * 0.34, c.y + bob);
  ctx.moveTo(c.x + g.cell * 0.22, c.y + bob);
  ctx.lineTo(c.x + g.cell * 0.22, c.y + bob + g.cell * 0.16);
  ctx.moveTo(c.x + g.cell * 0.34, c.y + bob);
  ctx.lineTo(c.x + g.cell * 0.34, c.y + bob + g.cell * 0.2);
  ctx.stroke();
}

function drawGem(ctx, state, g, gem, now) {
  if (!state.explored.has(cellKey(gem.x, gem.y))) return;
  const c = cellCenter(g, gem.x, gem.y);
  const r = g.cell * (0.2 + 0.03 * Math.sin(now * 3 + gem.x * 2 + gem.y));
  ctx.fillStyle = PALETTE.gem;
  ctx.beginPath();
  ctx.moveTo(c.x, c.y - r * 1.25);
  ctx.lineTo(c.x + r, c.y);
  ctx.lineTo(c.x, c.y + r * 1.25);
  ctx.lineTo(c.x - r, c.y);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.beginPath();
  ctx.moveTo(c.x, c.y - r * 1.25);
  ctx.lineTo(c.x + r * 0.45, c.y - r * 0.2);
  ctx.lineTo(c.x - r * 0.45, c.y - r * 0.2);
  ctx.closePath();
  ctx.fill();
}

function drawTrap(ctx, state, g, trap) {
  if (!state.explored.has(cellKey(trap.x, trap.y))) return;
  const c = cellCenter(g, trap.x, trap.y);
  const r = g.cell * 0.3;
  ctx.strokeStyle = trap.sprung ? '#5a6478' : PALETTE.danger;
  ctx.lineWidth = Math.max(2, g.cell * 0.08);
  ctx.beginPath();
  ctx.moveTo(c.x - r, c.y - r);
  ctx.lineTo(c.x + r, c.y + r);
  ctx.moveTo(c.x + r, c.y - r);
  ctx.lineTo(c.x - r, c.y + r);
  ctx.stroke();
  ctx.strokeStyle = trap.sprung ? '#454f63' : 'rgba(255,77,109,0.55)';
  ctx.beginPath();
  ctx.arc(c.x, c.y, r * 1.15, 0, Math.PI * 2);
  ctx.stroke();
}

function drawChalkMark(ctx, g, x, y) {
  const c = cellCenter(g, x, y);
  const r = g.cell * 0.3;
  ctx.strokeStyle = PALETTE.chalk;
  ctx.lineWidth = Math.max(3, g.cell * 0.12);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(c.x - r, c.y - r);
  ctx.lineTo(c.x + r, c.y + r);
  ctx.moveTo(c.x + r, c.y - r);
  ctx.lineTo(c.x - r, c.y + r);
  ctx.stroke();
  ctx.lineCap = 'butt';
}

function drawWaypointTrail(ctx, state, g) {
  if (!state.waypoint.length) return;
  ctx.fillStyle = 'rgba(255,201,77,0.85)';
  for (const step of state.waypoint) {
    const c = cellCenter(g, step.x, step.y);
    ctx.beginPath();
    ctx.arc(c.x, c.y, Math.max(2.4, g.cell * 0.1), 0, Math.PI * 2);
    ctx.fill();
  }
  const last = state.waypoint[state.waypoint.length - 1];
  const c = cellCenter(g, last.x, last.y);
  ctx.strokeStyle = PALETTE.gold;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(c.x, c.y + g.cell * 0.32);
  ctx.lineTo(c.x, c.y - g.cell * 0.36);
  ctx.stroke();
  ctx.fillStyle = PALETTE.ember;
  ctx.beginPath();
  ctx.moveTo(c.x, c.y - g.cell * 0.36);
  ctx.lineTo(c.x + g.cell * 0.34, c.y - g.cell * 0.22);
  ctx.lineTo(c.x, c.y - g.cell * 0.08);
  ctx.closePath();
  ctx.fill();
}

function drawSentry(ctx, state, g, sentry, now) {
  if (!state.visible.has(cellKey(sentry.x, sentry.y)) && !state.explored.has(cellKey(sentry.x, sentry.y))) return;
  const c = cellCenter(g, sentry.px, sentry.py);
  const s = g.cell;
  const bob = Math.sin(now * 6 + sentry.phase) * s * 0.03;
  ctx.fillStyle = '#2a2118';
  ctx.fillRect(c.x - s * 0.3, c.y + s * 0.28 + bob, s * 0.6, s * 0.14);
  ctx.fillStyle = sentry.alert ? '#8a4a1d' : '#6e5326';
  roundedRectPath(ctx, c.x - s * 0.32, c.y - s * 0.34 + bob, s * 0.64, s * 0.64, s * 0.14);
  ctx.fill();
  ctx.strokeStyle = '#d8a84d';
  ctx.lineWidth = 2.2;
  ctx.stroke();
  ctx.strokeStyle = '#d8a84d';
  ctx.beginPath();
  ctx.moveTo(c.x, c.y - s * 0.34 + bob);
  ctx.lineTo(c.x, c.y - s * 0.52 + bob);
  ctx.stroke();
  ctx.fillStyle = PALETTE.danger;
  ctx.beginPath();
  ctx.arc(c.x, c.y - s * 0.56 + bob, s * 0.07, 0, Math.PI * 2);
  ctx.fill();
  const eyeR = s * (sentry.alert ? 0.17 : 0.13);
  ctx.fillStyle = '#1a0505';
  ctx.beginPath();
  ctx.arc(c.x, c.y - s * 0.05 + bob, eyeR * 1.35, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.danger;
  ctx.beginPath();
  ctx.arc(c.x, c.y - s * 0.05 + bob, eyeR, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffd9de';
  ctx.beginPath();
  ctx.arc(c.x - eyeR * 0.3, c.y - s * 0.05 - eyeR * 0.3 + bob, eyeR * 0.32, 0, Math.PI * 2);
  ctx.fill();
  if (sentry.alert) text(ctx, '!', c.x + s * 0.42, c.y - s * 0.42, Math.max(16, s * 0.55), PALETTE.danger, 'center', 900);
}

function drawPlayerKeeper(ctx, state, g, now) {
  const c = cellCenter(g, state.player.px, state.player.py);
  const s = g.cell;
  const blink = state.elapsed < state.invulnerableUntil && Math.floor(now * 8) % 2 === 0;
  ctx.globalAlpha = blink ? 0.45 : 1;
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.arc(c.x, c.y + s * 0.34, s * 0.3, 0, Math.PI * 2);
  ctx.fill();
  // Cloak.
  ctx.fillStyle = '#0e7c86';
  ctx.beginPath();
  ctx.moveTo(c.x, c.y - s * 0.46);
  ctx.lineTo(c.x + s * 0.36, c.y + s * 0.38);
  ctx.lineTo(c.x - s * 0.36, c.y + s * 0.38);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#7de8f0';
  ctx.lineWidth = 2.2;
  ctx.stroke();
  // Hood and face.
  ctx.fillStyle = '#0a5a63';
  ctx.beginPath();
  ctx.arc(c.x, c.y - s * 0.22, s * 0.27, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffd9a8';
  ctx.beginPath();
  ctx.arc(c.x, c.y - s * 0.18, s * 0.17, 0, Math.PI * 2);
  ctx.fill();
  const look = { north: [0, -1], south: [0, 1], east: [1, 0], west: [-1, 0] }[state.player.dir] || [1, 0];
  ctx.fillStyle = '#1c2438';
  ctx.beginPath();
  ctx.arc(c.x + look[0] * s * 0.06 - s * 0.06, c.y - s * 0.18 + look[1] * s * 0.05, s * 0.028, 0, Math.PI * 2);
  ctx.arc(c.x + look[0] * s * 0.06 + s * 0.06, c.y - s * 0.18 + look[1] * s * 0.05, s * 0.028, 0, Math.PI * 2);
  ctx.fill();
  // Lantern in hand, toward facing.
  const lx = c.x + look[0] * s * 0.42 + (look[1] !== 0 ? s * 0.3 : 0);
  const ly = c.y + s * 0.12 + look[1] * s * 0.3;
  ctx.fillStyle = '#3a2a10';
  ctx.fillRect(lx - s * 0.11, ly - s * 0.14, s * 0.22, s * 0.28);
  ctx.fillStyle = PALETTE.gold;
  ctx.beginPath();
  ctx.arc(lx, ly, s * 0.085 + Math.sin(now * 9) * s * 0.012, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
}

function drawCompassNeedle(ctx, state, g, now) {
  const from = cellCenter(g, state.player.px, state.player.py);
  const to = cellCenter(g, state.exit.x, state.exit.y);
  const angle = Math.atan2(to.y - from.y, to.x - from.x);
  const len = g.cell * 2.1;
  const tipX = from.x + Math.cos(angle) * len;
  const tipY = from.y + Math.sin(angle) * len;
  ctx.strokeStyle = PALETTE.gold;
  ctx.lineWidth = 4;
  ctx.setLineDash([10, 8]);
  ctx.beginPath();
  ctx.moveTo(from.x, from.y);
  ctx.lineTo(tipX, tipY);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = PALETTE.gold;
  ctx.beginPath();
  ctx.moveTo(tipX + Math.cos(angle) * 14, tipY + Math.sin(angle) * 14);
  ctx.lineTo(tipX + Math.cos(angle + 2.5) * 12, tipY + Math.sin(angle + 2.5) * 12);
  ctx.lineTo(tipX + Math.cos(angle - 2.5) * 12, tipY + Math.sin(angle - 2.5) * 12);
  ctx.closePath();
  ctx.fill();
  text(ctx, 'EXIT', tipX, tipY - 22, 15, PALETTE.gold, 'center', 900);
}

function drawParticlesAndFloaters(ctx, state, g) {
  for (const p of state.particles) {
    const age = state.elapsed - p.born;
    ctx.globalAlpha = Math.max(0, 1 - age / p.life);
    ctx.fillStyle = p.color;
    const c = cellCenter(g, p.x, p.y);
    ctx.beginPath();
    ctx.arc(c.x, c.y, Math.max(2, g.cell * 0.09), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (const f of state.floaters) {
    const age = state.elapsed - f.born;
    const c = cellCenter(g, f.x, f.y);
    ctx.globalAlpha = Math.max(0, 1 - age / 1.5);
    text(ctx, f.text, c.x, c.y - g.cell * (0.6 + age * 0.55), Math.max(14, g.cell * 0.5), PALETTE.gold, 'center', 900);
  }
  ctx.globalAlpha = 1;
}

function drawSidePanel(ctx, state, now) {
  panel(ctx, PANEL_BOX.x, PANEL_BOX.y, PANEL_BOX.w, PANEL_BOX.h, PALETTE.panel);
  text(ctx, 'VAULT MAP', PANEL_BOX.x + 16, PANEL_BOX.y + 22, 20, PALETTE.gold, 'left', 900);
  text(ctx, state.exploredPercent + '% explored', PANEL_BOX.x + PANEL_BOX.w - 16, PANEL_BOX.y + 22, 16, PALETTE.exit, 'right', 800);
  drawExploredMinimap(ctx, state, minimapBox(), now);
  let y = PANEL_BOX.y + 300;
  text(ctx, 'OBJECTIVE', PANEL_BOX.x + 16, y, 13, PALETTE.muted, 'left', 800);
  y += 22;
  for (const line of wrapLines(objectiveText(state), 34)) {
    text(ctx, line, PANEL_BOX.x + 16, y, 16, PALETTE.text, 'left', 700);
    y += 20;
  }
  y = PANEL_BOX.y + 364;
  // Tool counts with icons.
  text(ctx, 'TOOLS', PANEL_BOX.x + 16, y, 13, PALETTE.muted, 'left', 800);
  const tools = [
    ['Chalk X', state.chalk, PALETTE.chalk],
    ['Compass', state.compass, PALETTE.gold],
    ['Keys', state.keysHeld, PALETTE.key],
  ];
  tools.forEach(([label, count, color], i) => {
    const tx = PANEL_BOX.x + 16 + i * 104;
    panel(ctx, tx, y + 12, 96, 34, '#101a33');
    text(ctx, label + ' ' + count, tx + 48, y + 30, 15, color, 'center', 800);
  });
  // Stamina.
  const sy = PANEL_BOX.y + 418;
  ctx.fillStyle = '#101a33';
  ctx.fillRect(PANEL_BOX.x + 16, sy, PANEL_BOX.w - 32, 8);
  ctx.fillStyle = state.sprinting ? PALETTE.ember : PALETTE.exit;
  ctx.fillRect(PANEL_BOX.x + 16, sy, (PANEL_BOX.w - 32) * state.stamina, 8);
  for (const button of layoutButtons(state)) drawButton(ctx, button, state);
  const ly = PANEL_BOX.y + PANEL_BOX.h - 40;
  text(ctx, 'WASD move · Shift sprint · Click = waypoint', PANEL_BOX.x + PANEL_BOX.w / 2, ly, 13.5, PALETTE.muted, 'center', 700);
  text(ctx, 'C chalk · Q compass · P pause · R restart', PANEL_BOX.x + PANEL_BOX.w / 2, ly + 20, 13.5, PALETTE.muted, 'center', 700);
}

function drawButton(ctx, button, state) {
  const active = (button.id === 'chalk' && state.chalk > 0) || (button.id === 'compass' && state.compass > 0) || button.id === 'next';
  panel(ctx, button.x, button.y, button.w, button.h, active ? '#1d2c52' : '#141f3a');
  text(ctx, button.label, button.x + button.w / 2, button.y + button.h / 2 + 1, 16, active ? PALETTE.text : PALETTE.muted, 'center', 800);
}

function overlayPanel(ctx, title, titleColor) {
  const w = 620;
  const h = 400;
  const x = MAZE_BOX.x + (MAZE_BOX.w - w) / 2;
  const y = MAZE_BOX.y + (MAZE_BOX.h - h) / 2;
  panel(ctx, x, y, w, h, 'rgba(9,14,28,0.94)');
  text(ctx, title, x + w / 2, y + 52, 44, titleColor, 'center', 900);
  return { x, y, w, h };
}

function drawMenuOverlay(ctx, state) {
  const o = overlayPanel(ctx, 'EMBERVAULT', PALETTE.gold);
  text(ctx, 'The lantern maze beneath the vault', o.x + o.w / 2, o.y + 92, 20, PALETTE.muted, 'center', 700);
  const lines = [
    'Explore by lantern light — your map fills as you go.',
    'Find brass keys, open locked doors, dodge sentries,',
    'mark dead ends with chalk, and reach the glowing EXIT.',
    '',
    'WASD / arrows move · Shift sprint · Click a cell = waypoint',
    'C chalk mark · Q compass pulse · P pause · R restart',
    '8 vaults, each larger, darker and better guarded.',
  ];
  lines.forEach((line, i) => text(ctx, line, o.x + o.w / 2, o.y + 140 + i * 30, 18, PALETTE.text, 'center', 700));
  panel(ctx, o.x + o.w / 2 - 130, o.y + o.h - 72, 260, 48, '#14532d');
  text(ctx, 'PLAY  (ENTER)', o.x + o.w / 2, o.y + o.h - 47, 22, PALETTE.exit, 'center', 900);
}

function drawWonOverlay(ctx, state) {
  const o = overlayPanel(ctx, 'VAULT CLEARED!', PALETTE.exit);
  const b = state.scoreBreakdown || { base: 0, pickups: 0, timeBonus: 0, stepCost: 0, total: 0 };
  const rows = [
    ['Time', formatClock(state.elapsed) + '  (par ' + state.cfg.par + 's)'],
    ['Steps', String(state.steps)],
    ['Gems', state.gemsGot + ' / ' + state.gems.length],
    ['Map explored', state.exploredPercent + '%'],
    ['Vault base + pickups', String(b.base + b.pickups)],
    ['Time bonus', '+' + b.timeBonus],
    ['Step cost', '-' + b.stepCost],
    ['Level score', String(b.total)],
    ['TOTAL SCORE', String(state.score)],
  ];
  rows.forEach(([label, value], i) => {
    const y = o.y + 104 + i * 26;
    const big = i >= rows.length - 2;
    text(ctx, label, o.x + 90, y, big ? 21 : 18, big ? PALETTE.gold : PALETTE.muted, 'left', 800);
    text(ctx, value, o.x + o.w - 90, y, big ? 24 : 19, big ? PALETTE.gold : PALETTE.text, 'right', 900);
  });
  panel(ctx, o.x + o.w / 2 - 150, o.y + o.h - 58, 300, 44, '#14532d');
  text(ctx, 'NEXT VAULT  (ENTER)', o.x + o.w / 2, o.y + o.h - 35, 20, PALETTE.exit, 'center', 900);
}

function drawGameOverOverlay(ctx, state) {
  const o = overlayPanel(ctx, 'LANTERN OUT', PALETTE.danger);
  text(ctx, 'The sentries caught you three times in ' + state.cfg.name + '.', o.x + o.w / 2, o.y + 110, 19, PALETTE.text, 'center', 700);
  text(ctx, 'Time ' + formatClock(state.elapsed) + ' · Steps ' + state.steps + ' · Score ' + state.score, o.x + o.w / 2, o.y + 160, 21, PALETTE.gold, 'center', 900);
  text(ctx, 'Chalk the dead ends. Pulse the compass before you guess.', o.x + o.w / 2, o.y + 210, 18, PALETTE.muted, 'center', 700);
  panel(ctx, o.x + o.w / 2 - 140, o.y + o.h - 72, 280, 48, '#4a1420');
  text(ctx, 'RETRY  (R)', o.x + o.w / 2, o.y + o.h - 47, 22, PALETTE.danger, 'center', 900);
}

function drawPausedOverlay(ctx, state) {
  const o = overlayPanel(ctx, 'PAUSED', PALETTE.gold);
  text(ctx, state.cfg.name + ' · Time ' + formatClock(state.elapsed) + ' · Steps ' + state.steps, o.x + o.w / 2, o.y + 120, 20, PALETTE.text, 'center', 800);
  text(ctx, 'Press P or click RESUME to keep exploring.', o.x + o.w / 2, o.y + 170, 18, PALETTE.muted, 'center', 700);
}

function drawHelpOverlay(ctx, state) {
  const o = overlayPanel(ctx, 'HOW TO PLAY', PALETTE.gold);
  const lines = [
    'Move: WASD or arrow keys (hold to keep walking)',
    'Sprint: Shift, while the stamina bar lasts',
    'Mouse: click any reachable cell or the map for a waypoint',
    'C: chalk X mark (limited) · Q: compass pulse to EXIT',
    'Brass keys open locked doors. Gems are worth a detour.',
    'Cracked runes add 5s. Sentries cost a heart and 10s.',
    'Score: speed under par, gems, keys — minus every step.',
  ];
  lines.forEach((line, i) => text(ctx, line, o.x + o.w / 2, o.y + 120 + i * 34, 18, PALETTE.text, 'center', 700));
}
