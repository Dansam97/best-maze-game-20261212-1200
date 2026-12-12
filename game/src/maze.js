// Procedural braided mazes: generation, distances and route finding.
export const DIRS = [
  { name: 'north', dx: 0, dy: -1, wall: 0, opposite: 2 },
  { name: 'east', dx: 1, dy: 0, wall: 1, opposite: 3 },
  { name: 'south', dx: 0, dy: 1, wall: 2, opposite: 0 },
  { name: 'west', dx: -1, dy: 0, wall: 3, opposite: 1 },
];

export function cellKey(x, y) {
  return x + ',' + y;
}

export function generateBraidedMaze(cols, rows, rng, braidChance) {
  const cells = [];
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      cells.push({ x, y, walls: [true, true, true, true], visited: false });
    }
  }
  const at = (x, y) => cells[y * cols + x];
  const stack = [at(0, rows - 1)];
  stack[0].visited = true;
  while (stack.length) {
    const current = stack[stack.length - 1];
    const options = [];
    for (const dir of DIRS) {
      const nx = current.x + dir.dx;
      const ny = current.y + dir.dy;
      if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
      if (!at(nx, ny).visited) options.push({ dir, next: at(nx, ny) });
    }
    if (!options.length) {
      stack.pop();
      continue;
    }
    const chosen = rng.pick(options);
    current.walls[chosen.dir.wall] = false;
    chosen.next.walls[chosen.dir.opposite] = false;
    chosen.next.visited = true;
    stack.push(chosen.next);
  }
  // Braiding knocks extra holes in dead ends so a wrong turn can loop
  // back instead of always forcing a full retreat: routes, not corridors.
  for (const cell of cells) {
    const open = cell.walls.filter((w) => !w).length;
    if (open !== 1 || !rng.chance(braidChance)) continue;
    const closed = DIRS.filter((dir) => {
      const nx = cell.x + dir.dx;
      const ny = cell.y + dir.dy;
      return cell.walls[dir.wall] && nx >= 0 && ny >= 0 && nx < cols && ny < rows;
    });
    if (!closed.length) continue;
    const dir = rng.pick(closed);
    cell.walls[dir.wall] = false;
    at(cell.x + dir.dx, cell.y + dir.dy).walls[dir.opposite] = false;
  }
  // Extra loops beyond dead-end braiding: a pure backtracker maze is one
  // long snake, so knock a share of remaining inner walls down too. Route
  // choice appears, shortcuts exist, and the solution stops being a slog.
  const loopChance = braidChance * 0.15;
  for (const cell of cells) {
    for (const dir of [DIRS[1], DIRS[2]]) {
      const nx = cell.x + dir.dx;
      const ny = cell.y + dir.dy;
      if (nx >= cols || ny >= rows || !cell.walls[dir.wall]) continue;
      if (!rng.chance(loopChance)) continue;
      cell.walls[dir.wall] = false;
      at(nx, ny).walls[dir.opposite] = false;
    }
  }
  for (const cell of cells) delete cell.visited;
  return { cols, rows, cells };
}

export function cellAt(maze, x, y) {
  if (x < 0 || y < 0 || x >= maze.cols || y >= maze.rows) return null;
  return maze.cells[y * maze.cols + x];
}

export function openNeighbors(maze, x, y) {
  const cell = cellAt(maze, x, y);
  if (!cell) return [];
  const out = [];
  for (const dir of DIRS) {
    if (cell.walls[dir.wall]) continue;
    const nx = x + dir.dx;
    const ny = y + dir.dy;
    if (cellAt(maze, nx, ny)) out.push({ x: nx, y: ny, dir });
  }
  return out;
}

export function isDeadEnd(maze, x, y) {
  return openNeighbors(maze, x, y).length === 1;
}

// Breadth-first distances. `passable(x, y)` may veto cells (locked doors);
// the start cell itself is always allowed so a player standing in a doorway
// can still route out.
export function bfsDistances(maze, start, passable) {
  const dist = new Map();
  const queue = [{ x: start.x, y: start.y }];
  dist.set(cellKey(start.x, start.y), 0);
  for (let head = 0; head < queue.length; head++) {
    const cur = queue[head];
    const d = dist.get(cellKey(cur.x, cur.y));
    for (const n of openNeighbors(maze, cur.x, cur.y)) {
      const k = cellKey(n.x, n.y);
      if (dist.has(k)) continue;
      if (passable && !passable(n.x, n.y)) continue;
      dist.set(k, d + 1);
      queue.push(n);
    }
  }
  return dist;
}

export function findPathBfs(maze, start, goal, passable) {
  if (start.x === goal.x && start.y === goal.y) return [{ x: start.x, y: start.y }];
  const prev = new Map();
  const queue = [{ x: start.x, y: start.y }];
  prev.set(cellKey(start.x, start.y), null);
  for (let head = 0; head < queue.length; head++) {
    const cur = queue[head];
    for (const n of openNeighbors(maze, cur.x, cur.y)) {
      const k = cellKey(n.x, n.y);
      if (prev.has(k)) continue;
      const isGoal = n.x === goal.x && n.y === goal.y;
      if (passable && !passable(n.x, n.y) && !isGoal) continue;
      prev.set(k, cur);
      if (isGoal) {
        const path = [{ x: n.x, y: n.y }];
        let p = cur;
        while (p) {
          path.push({ x: p.x, y: p.y });
          p = prev.get(cellKey(p.x, p.y));
        }
        return path.reverse();
      }
      queue.push(n);
    }
  }
  return null;
}

export function farthestCell(maze, start, passable) {
  const dist = bfsDistances(maze, start, passable);
  let best = { x: start.x, y: start.y };
  let bestD = -1;
  for (const [k, d] of dist) {
    if (d <= bestD) continue;
    const [x, y] = k.split(',').map(Number);
    best = { x, y };
    bestD = d;
  }
  return { cell: best, distance: bestD, distances: dist };
}
