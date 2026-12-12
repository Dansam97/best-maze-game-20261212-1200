// The explored map: cells you have seen fill in, the rest stays dark.
import { PALETTE } from './config.js';
import { cellKey } from './maze.js';

export function minimapGeometry(state, box) {
  const cell = Math.min(box.w / state.maze.cols, box.h / state.maze.rows);
  const w = cell * state.maze.cols;
  const h = cell * state.maze.rows;
  return { x: box.x + (box.w - w) / 2, y: box.y + (box.h - h) / 2, cell, w, h };
}

export function minimapCellAt(state, box, px, py) {
  const g = minimapGeometry(state, box);
  const x = Math.floor((px - g.x) / g.cell);
  const y = Math.floor((py - g.y) / g.cell);
  if (x < 0 || y < 0 || x >= state.maze.cols || y >= state.maze.rows) return null;
  return { x, y };
}

export function drawExploredMinimap(ctx, state, box, now) {
  const g = minimapGeometry(state, box);
  ctx.fillStyle = '#0a1122';
  ctx.fillRect(box.x, box.y, box.w, box.h);
  for (let y = 0; y < state.maze.rows; y++) {
    for (let x = 0; x < state.maze.cols; x++) {
      const k = cellKey(x, y);
      const seen = state.explored.has(k);
      const lit = state.visible.has(k);
      ctx.fillStyle = lit ? '#5b7fb8' : seen ? '#2e4470' : '#131c33';
      ctx.fillRect(g.x + x * g.cell, g.y + y * g.cell, g.cell - 0.5, g.cell - 0.5);
    }
  }
  // Walls only where the lantern has actually been: the map is earned.
  ctx.strokeStyle = '#c7d6f2';
  ctx.lineWidth = Math.max(1, g.cell * 0.16);
  ctx.beginPath();
  for (let y = 0; y < state.maze.rows; y++) {
    for (let x = 0; x < state.maze.cols; x++) {
      if (!state.explored.has(cellKey(x, y))) continue;
      const cell = state.maze.cells[y * state.maze.cols + x];
      const px = g.x + x * g.cell;
      const py = g.y + y * g.cell;
      if (cell.walls[0]) { ctx.moveTo(px, py); ctx.lineTo(px + g.cell, py); }
      if (cell.walls[3]) { ctx.moveTo(px, py); ctx.lineTo(px, py + g.cell); }
      if (y === state.maze.rows - 1 && cell.walls[2]) { ctx.moveTo(px, py + g.cell); ctx.lineTo(px + g.cell, py + g.cell); }
      if (x === state.maze.cols - 1 && cell.walls[1]) { ctx.moveTo(px + g.cell, py); ctx.lineTo(px + g.cell, py + g.cell); }
    }
  }
  ctx.stroke();
  const dot = (cx, cy, color, radius) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(g.x + (cx + 0.5) * g.cell, g.y + (cy + 0.5) * g.cell, radius, 0, Math.PI * 2);
    ctx.fill();
  };
  for (const mark of state.marks) {
    const [x, y] = mark.split(',').map(Number);
    dot(x, y, PALETTE.chalk, Math.max(1.6, g.cell * 0.18));
  }
  for (const key of state.keyItems) {
    if (!key.taken && state.explored.has(cellKey(key.x, key.y))) dot(key.x, key.y, PALETTE.key, Math.max(2.4, g.cell * 0.3));
  }
  for (const door of state.doors) {
    if (door.locked) dot(door.x, door.y, PALETTE.ember, Math.max(2.6, g.cell * 0.32));
  }
  for (const sentry of state.sentries) {
    if (state.visible.has(cellKey(sentry.x, sentry.y))) dot(sentry.x, sentry.y, PALETTE.danger, Math.max(2.6, g.cell * 0.32));
  }
  // Exit beacon always glows: the way out is worth finding, never hidden.
  const pulse = 1 + 0.25 * Math.sin(now * 4);
  dot(state.exit.x, state.exit.y, PALETTE.exit, Math.max(3.4, g.cell * 0.42) * pulse);
  ctx.fillStyle = '#06281a';
  ctx.font = '700 ' + Math.max(8, g.cell * 0.9) + 'px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('E', g.x + (state.exit.x + 0.5) * g.cell, g.y + (state.exit.y + 0.55) * g.cell);
  // Player arrow.
  const px = g.x + (state.player.px + 0.5) * g.cell;
  const py = g.y + (state.player.py + 0.5) * g.cell;
  ctx.fillStyle = PALETTE.gold;
  ctx.beginPath();
  ctx.arc(px, py, Math.max(3.2, g.cell * 0.4), 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#231300';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 2;
  ctx.strokeRect(box.x, box.y, box.w, box.h);
  return g;
}
