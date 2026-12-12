// Run state and rules: levels, doors and keys, sentries, traps, tools,
// scoring, and the lantern fog that fills the map as you explore.
import { levelConfig, SCORE_RULES } from './config.js';
import { rngFromSeed } from './random.js';
import {
  DIRS, cellKey, generateBraidedMaze, openNeighbors, isDeadEnd,
  bfsDistances, findPathBfs, farthestCell,
} from './maze.js';

export function createRun(levelIndex, seed, carryScore) {
  const cfg = levelConfig(levelIndex);
  const rng = rngFromSeed(String(seed) + ':level:' + levelIndex);
  const maze = generateBraidedMaze(cfg.cols, cfg.rows, rng, cfg.braid);
  const start = { x: 0, y: cfg.rows - 1 };
  const exitInfo = farthestCell(maze, start, null);
  const exit = exitInfo.cell;
  const solution = findPathBfs(maze, start, exit, null) || [start, exit];
  const onSolution = new Set(solution.map((c) => cellKey(c.x, c.y)));

  const state = {
    mode: 'menu',
    levelIndex,
    cfg,
    seed,
    maze,
    start,
    exit,
    solution,
    player: { x: start.x, y: start.y, px: start.x, py: start.y, dir: 'east', moving: null },
    hearts: 3,
    keysHeld: 0,
    keysFound: 0,
    gemsGot: 0,
    steps: 0,
    elapsed: 0,
    score: carryScore || 0,
    levelScore: 0,
    scoreBreakdown: null,
    chalk: 6,
    compass: 3,
    compassUntil: -1,
    marks: new Set(),
    explored: new Set(),
    visible: new Set(),
    doors: [],
    keyItems: [],
    gems: [],
    traps: [],
    sentries: [],
    waypoint: [],
    particles: [],
    floaters: [],
    message: '',
    messageUntil: 0,
    invulnerableUntil: 0,
    stamina: 1,
    sprinting: false,
    sentryClock: 0,
    shake: 0,
    muted: false,
    events: [],
    exploredPercent: 0,
  };

  placeDoorsAndKeys(state, rng, onSolution);
  placePickupsAndHazards(state, rng, onSolution);
  placeSentries(state, rng);
  revealAroundPlayer(state);
  setMessage(state, 'Reach the glowing EXIT. Follow the lantern, mark dead ends with chalk.');
  return state;
}

function placeDoorsAndKeys(state, rng, onSolution) {
  const { cfg, maze, solution, start, exit } = state;
  // Doors must truly gate the route: only solution cells whose removal
  // disconnects start from exit qualify, so no loop slips past a lock.
  const gating = [];
  solution.forEach((cell, idx) => {
    if (idx < Math.max(5, solution.length * 0.12) || idx > solution.length * 0.88) return;
    const blocked = cellKey(cell.x, cell.y);
    const stillOpen = findPathBfs(maze, start, exit, (x, y) => cellKey(x, y) !== blocked);
    if (!stillOpen) gating.push({ x: cell.x, y: cell.y, idx });
  });
  const doorCells = [];
  for (let i = 0; i < cfg.doors; i++) {
    const frac = (i + 1) / (cfg.doors + 1);
    const targetIdx = solution.length * frac;
    const pool = gating.length ? gating : solution.map((c, idx) => ({ x: c.x, y: c.y, idx }));
    let best = null;
    for (const spacing of [7, 4, 2, 0]) {
      for (const cand of pool) {
        if (doorCells.some((d) => Math.abs(d.idx - cand.idx) <= spacing)) continue;
        if (!best || Math.abs(cand.idx - targetIdx) < Math.abs(best.idx - targetIdx)) best = cand;
      }
      if (best) break;
    }
    if (!best) {
      // Rare vault with too few gating cells: still place the level's full
      // count of doors on the solution, even if a loop can slip past one.
      for (let idx = 4; idx < solution.length - 4 && !best; idx++) {
        if (doorCells.some((d) => Math.abs(d.idx - idx) <= 2)) continue;
        if (Math.abs(idx - targetIdx) < 3) best = { x: solution[idx].x, y: solution[idx].y, idx };
      }
    }
    if (best && !(best.x === start.x && best.y === start.y) && !(best.x === exit.x && best.y === exit.y)) {
      doorCells.push({ x: best.x, y: best.y, idx: best.idx, locked: true });
    }
  }
  doorCells.sort((a, b) => a.idx - b.idx);
  state.doors = doorCells;
  // Each key sits in the region reachable once earlier doors are open but
  // its own door is still shut, preferring a dead end off the solution:
  // the detour is the price of the shortcut through the door.
  const used = new Set([cellKey(start.x, start.y), cellKey(exit.x, exit.y)]);
  doorCells.forEach((door, i) => {
    const blocked = new Set(doorCells.slice(i).map((d) => cellKey(d.x, d.y)));
    const dist = bfsDistances(maze, start, (x, y) => !blocked.has(cellKey(x, y)));
    const candidates = [];
    for (const [k, d] of dist) {
      if (used.has(k) || d < 5) continue;
      const [x, y] = k.split(',').map(Number);
      let weight = d;
      if (isDeadEnd(maze, x, y)) weight += 14;
      if (!onSolution.has(k)) weight += 10;
      candidates.push({ x, y, weight });
    }
    candidates.sort((a, b) => b.weight - a.weight);
    const pool = candidates.slice(0, Math.max(3, Math.floor(candidates.length / 4)));
    let chosen = pool.length ? rng.pick(pool) : null;
    if (!chosen) {
      // Tiny reachable region before this door: take its farthest free
      // cell rather than guessing a neighbour that may be walled off.
      let bestD = -1;
      for (const [k, d] of dist) {
        if (used.has(k) || d < 1) continue;
        if (d > bestD) {
          bestD = d;
          const [x, y] = k.split(',').map(Number);
          chosen = { x, y };
        }
      }
    }
    if (!chosen) chosen = { x: start.x, y: start.y };
    state.keyItems.push({ x: chosen.x, y: chosen.y, taken: false, doorIndex: i });
    used.add(cellKey(chosen.x, chosen.y));
  });
  state.keysTotal = state.keyItems.length;
}

function placePickupsAndHazards(state, rng, onSolution) {
  const { cfg, maze, start, exit } = state;
  const taken = new Set([
    cellKey(start.x, start.y), cellKey(exit.x, exit.y),
    ...state.doors.map((d) => cellKey(d.x, d.y)),
    ...state.keyItems.map((k) => cellKey(k.x, k.y)),
  ]);
  const dist = bfsDistances(maze, start, null);
  const cells = [];
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      const k = cellKey(x, y);
      if (taken.has(k)) continue;
      cells.push({ x, y, d: dist.get(k) || 0, dead: isDeadEnd(maze, x, y), sol: onSolution.has(k) });
    }
  }
  const shuffled = rng.shuffle(cells);
  const gemPool = shuffled.filter((c) => c.d > 4).sort((a, b) => (b.dead - a.dead) || (b.d - a.d));
  for (const c of gemPool.slice(0, cfg.gems)) {
    state.gems.push({ x: c.x, y: c.y, taken: false });
    taken.add(cellKey(c.x, c.y));
  }
  const trapPool = rng.shuffle(cells.filter((c) => !taken.has(cellKey(c.x, c.y)) && c.d > 6));
  for (const c of trapPool.slice(0, cfg.traps)) {
    state.traps.push({ x: c.x, y: c.y, sprung: false });
    taken.add(cellKey(c.x, c.y));
  }
}

function placeSentries(state, rng) {
  const { cfg, maze, start } = state;
  const dist = bfsDistances(maze, start, null);
  const far = [];
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      if ((dist.get(cellKey(x, y)) || 0) > maze.cols * 0.7) far.push({ x, y });
    }
  }
  const spots = rng.shuffle(far);
  for (let i = 0; i < cfg.sentries && i < spots.length; i++) {
    const s = spots[Math.floor((i * spots.length) / Math.max(1, cfg.sentries)) % spots.length];
    state.sentries.push({
      x: s.x, y: s.y, px: s.x, py: s.y,
      home: { x: s.x, y: s.y }, target: null, alert: false, phase: rng.next() * 6.28,
    });
  }
}

export function doorAt(state, x, y) {
  return state.doors.find((d) => d.x === x && d.y === y) || null;
}

export function passableForPlayer(state) {
  return (x, y) => {
    const door = doorAt(state, x, y);
    return !door || !door.locked;
  };
}

export function revealAroundPlayer(state) {
  const { maze, cfg, player } = state;
  const radius = cfg.lantern;
  state.visible = new Set();
  const r = Math.ceil(radius);
  for (let y = player.y - r; y <= player.y + r; y++) {
    for (let x = player.x - r; x <= player.x + r; x++) {
      if (x < 0 || y < 0 || x >= maze.cols || y >= maze.rows) continue;
      const d = Math.hypot(x - player.x, y - player.y);
      if (d <= radius) {
        state.visible.add(cellKey(x, y));
        state.explored.add(cellKey(x, y));
      }
    }
  }
  state.exploredPercent = Math.round((100 * state.explored.size) / (maze.cols * maze.rows));
}

export function setMessage(state, text, seconds) {
  state.message = text;
  state.messageUntil = state.elapsed + (seconds || 4.5);
}

function emit(state, type, x, y, text) {
  state.events.push({ type, x, y, text });
  if (text) state.floaters.push({ x, y, text, born: state.elapsed });
}

export function burstParticles(state, x, y, color, count) {
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2 + (i % 3) * 0.35;
    state.particles.push({
      x, y, vx: Math.cos(angle) * (1.2 + (i % 4) * 0.5),
      vy: Math.sin(angle) * (1.2 + (i % 5) * 0.4),
      born: state.elapsed, life: 0.85, color,
    });
  }
}

// One grid step. Returns true when the step happened.
export function stepPlayer(state, dirName) {
  if (state.mode !== 'playing') return false;
  const dir = DIRS.find((d) => d.name === dirName);
  if (!dir) return false;
  const { player, maze } = state;
  player.dir = dirName;
  const cell = maze.cells[player.y * maze.cols + player.x];
  if (cell.walls[dir.wall]) {
    emit(state, 'bump', player.x, player.y, null);
    return false;
  }
  const nx = player.x + dir.dx;
  const ny = player.y + dir.dy;
  const door = doorAt(state, nx, ny);
  if (door && door.locked) {
    if (state.keysHeld > 0) {
      state.keysHeld--;
      door.locked = false;
      state.levelScore += SCORE_RULES.door;
      setMessage(state, 'Brass key turns — vault door open! +' + SCORE_RULES.door);
      emit(state, 'door', nx, ny, 'DOOR OPEN +' + SCORE_RULES.door);
      burstParticles(state, nx, ny, '#ffc94d', 16);
    } else {
      setMessage(state, 'Locked vault door. Find a brass key first — check the map.');
      emit(state, 'locked', nx, ny, 'LOCKED');
      state.shake = Math.max(state.shake, 0.18);
      return false;
    }
  }
  player.x = nx;
  player.y = ny;
  state.steps++;
  enterCell(state, nx, ny);
  revealAroundPlayer(state);
  checkSentryCatch(state);
  return true;
}

export function enterCell(state, x, y) {
  for (const key of state.keyItems) {
    if (!key.taken && key.x === x && key.y === y) {
      key.taken = true;
      state.keysHeld++;
      state.keysFound++;
      state.levelScore += SCORE_RULES.key;
      setMessage(state, 'Brass key found! A locked door can open now. +' + SCORE_RULES.key);
      emit(state, 'key', x, y, 'KEY +' + SCORE_RULES.key);
      burstParticles(state, x, y, '#ffd94d', 14);
    }
  }
  for (const gem of state.gems) {
    if (!gem.taken && gem.x === x && gem.y === y) {
      gem.taken = true;
      state.gemsGot++;
      state.levelScore += SCORE_RULES.gem;
      emit(state, 'gem', x, y, '+' + SCORE_RULES.gem);
      burstParticles(state, x, y, '#4dd8ff', 10);
    }
  }
  for (const trap of state.traps) {
    if (!trap.sprung && trap.x === x && trap.y === y) {
      trap.sprung = true;
      state.elapsed += SCORE_RULES.trapPenaltySeconds;
      state.shake = Math.max(state.shake, 0.3);
      setMessage(state, 'Cracked rune trap! +' + SCORE_RULES.trapPenaltySeconds + 's on the clock.');
      emit(state, 'trap', x, y, '+' + SCORE_RULES.trapPenaltySeconds + 's TRAP');
      burstParticles(state, x, y, '#ff4d6d', 12);
    }
  }
  if (x === state.exit.x && y === state.exit.y && state.mode === 'playing') {
    finishLevel(state);
  }
}

export function finishLevel(state) {
  const timeBonus = Math.max(0, Math.round(state.cfg.par - state.elapsed)) * SCORE_RULES.secondUnderPar;
  const stepCost = state.steps * SCORE_RULES.stepCost;
  const total = Math.max(100, SCORE_RULES.levelBase + state.levelScore + timeBonus - stepCost);
  state.scoreBreakdown = {
    base: SCORE_RULES.levelBase,
    pickups: state.levelScore,
    timeBonus,
    stepCost,
    total,
  };
  state.score += total;
  state.mode = 'won';
  state.waypoint = [];
  emit(state, 'win', state.exit.x, state.exit.y, 'EXIT!');
  burstParticles(state, state.exit.x, state.exit.y, '#3dff9e', 34);
  burstParticles(state, state.exit.x, state.exit.y, '#ffc94d', 22);
}

export function useChalkMark(state) {
  if (state.mode !== 'playing') return false;
  const k = cellKey(state.player.x, state.player.y);
  if (state.marks.has(k)) {
    state.marks.delete(k);
    setMessage(state, 'Chalk mark rubbed out.');
    return true;
  }
  if (state.chalk <= 0) {
    setMessage(state, 'No chalk left. Trust the map you have filled.');
    emit(state, 'locked', state.player.x, state.player.y, 'NO CHALK');
    return false;
  }
  state.chalk--;
  state.marks.add(k);
  state.levelScore += SCORE_RULES.chalkBonus;
  setMessage(state, 'Chalk X marked — dead ends stay known. +' + SCORE_RULES.chalkBonus);
  emit(state, 'chalk', state.player.x, state.player.y, 'X');
  return true;
}

export function useCompassPulse(state) {
  if (state.mode !== 'playing') return false;
  if (state.compass <= 0) {
    setMessage(state, 'Compass spent. The exit beacon still glows on the map.');
    emit(state, 'locked', state.player.x, state.player.y, 'NO PULSE');
    return false;
  }
  state.compass--;
  state.compassUntil = state.elapsed + 4;
  // A pulse also sketches the explored map a little wider around you.
  const { player, maze } = state;
  for (let y = player.y - 4; y <= player.y + 4; y++) {
    for (let x = player.x - 4; x <= player.x + 4; x++) {
      if (x >= 0 && y >= 0 && x < maze.cols && y < maze.rows && Math.hypot(x - player.x, y - player.y) <= 4.2) {
        state.explored.add(cellKey(x, y));
      }
    }
  }
  revealAroundPlayer(state);
  setMessage(state, 'Compass pulse! The ember needle points to the EXIT.');
  emit(state, 'compass', player.x, player.y, 'EXIT ->');
  return true;
}

export function setWaypoint(state, x, y) {
  if (state.mode !== 'playing') return false;
  const path = findPathBfs(state.maze, state.player, { x, y }, passableForPlayer(state));
  if (!path || path.length < 2) {
    setMessage(state, 'No open route there yet — a locked door may bar the way.');
    return false;
  }
  state.waypoint = path.slice(1);
  setMessage(state, 'Waypoint set: ' + state.waypoint.length + ' steps. Any key press takes back control.');
  emit(state, 'waypoint', x, y, 'FLAG');
  return true;
}

function moveSentryOneStep(state, sentry) {
  const { maze, player } = state;
  const distToPlayer = Math.abs(sentry.x - player.x) + Math.abs(sentry.y - player.y);
  sentry.alert = distToPlayer <= 5;
  let goal = null;
  if (sentry.alert) {
    goal = { x: player.x, y: player.y };
  } else {
    if (!sentry.target || (sentry.x === sentry.target.x && sentry.y === sentry.target.y)) {
      const dist = bfsDistances(maze, sentry, passableForPlayer(state));
      const far = [];
      for (const [k, d] of dist) {
        if (d >= 6 && d <= 12) {
          const [x, y] = k.split(',').map(Number);
          far.push({ x, y });
        }
      }
      sentry.target = far.length ? far[(sentry.x * 31 + sentry.y * 17 + state.steps) % far.length] : sentry.home;
    }
    goal = sentry.target;
  }
  const path = findPathBfs(maze, sentry, goal, passableForPlayer(state));
  if (path && path.length > 1) {
    sentry.x = path[1].x;
    sentry.y = path[1].y;
  } else {
    const options = openNeighbors(maze, sentry.x, sentry.y)
      .filter((n) => passableForPlayer(state)(n.x, n.y));
    if (options.length) {
      const n = options[(sentry.x + sentry.y + state.steps) % options.length];
      sentry.x = n.x;
      sentry.y = n.y;
    }
  }
}

export function checkSentryCatch(state) {
  if (state.mode !== 'playing' || state.elapsed < state.invulnerableUntil) return false;
  const caught = state.sentries.some((s) => s.x === state.player.x && s.y === state.player.y);
  if (!caught) return false;
  state.hearts--;
  state.elapsed += SCORE_RULES.caughtPenaltySeconds;
  state.shake = 0.45;
  state.waypoint = [];
  emit(state, 'caught', state.player.x, state.player.y, 'CAUGHT! +' + SCORE_RULES.caughtPenaltySeconds + 's');
  burstParticles(state, state.player.x, state.player.y, '#ff4d6d', 18);
  if (state.hearts <= 0) {
    state.mode = 'gameover';
    setMessage(state, 'The sentries snuffed your lantern.');
  } else {
    state.player.x = state.start.x;
    state.player.y = state.start.y;
    state.player.px = state.start.x;
    state.player.py = state.start.y;
    state.player.moving = null;
    state.invulnerableUntil = state.elapsed + 2.5;
    setMessage(state, 'Caught by a sentry! Back to the gate, +' + SCORE_RULES.caughtPenaltySeconds + 's, ' + state.hearts + ' hearts left.');
    revealAroundPlayer(state);
  }
  return true;
}

// Continuous update: clock, smooth cell-to-cell gliding, sentry patrols.
export function updateWorld(state, dt, heldDir, wantSprint) {
  state.events = [];
  if (state.mode !== 'playing') {
    updateParticles(state, dt);
    return;
  }
  state.elapsed += dt;
  state.shake = Math.max(0, state.shake - dt);
  state.sprinting = Boolean(wantSprint) && state.stamina > 0.05;
  state.stamina = Math.max(0, Math.min(1, state.stamina + (state.sprinting ? -dt * 0.45 : dt * 0.3)));
  const speed = state.sprinting ? 11.5 : 7.2; // cells per second
  const player = state.player;
  if (!player.moving) {
    let dirName = heldDir;
    if (!dirName && state.waypoint.length) {
      const next = state.waypoint[0];
      dirName = DIRS.find((d) => player.x + d.dx === next.x && player.y + d.dy === next.y)?.name;
      if (!dirName) state.waypoint = [];
    }
    if (dirName) {
      const fromX = player.x;
      const fromY = player.y;
      if (stepPlayer(state, dirName)) {
        player.moving = { fromX, fromY, toX: player.x, toY: player.y, t: 0 };
        if (state.waypoint.length && state.waypoint[0].x === player.x && state.waypoint[0].y === player.y) {
          state.waypoint.shift();
        }
      } else if (state.waypoint.length) {
        state.waypoint = [];
      }
    }
  }
  if (player.moving) {
    player.moving.t += dt * speed;
    const t = Math.min(1, player.moving.t);
    const ease = t * t * (3 - 2 * t);
    player.px = player.moving.fromX + (player.moving.toX - player.moving.fromX) * ease;
    player.py = player.moving.fromY + (player.moving.toY - player.moving.fromY) * ease;
    if (t >= 1) {
      player.px = player.x;
      player.py = player.y;
      player.moving = null;
    }
  } else {
    player.px = player.x;
    player.py = player.y;
  }
  state.sentryClock += dt;
  const sentryInterval = 0.62;
  while (state.sentryClock >= sentryInterval) {
    state.sentryClock -= sentryInterval;
    for (const sentry of state.sentries) moveSentryOneStep(state, sentry);
    if (checkSentryCatch(state)) break;
  }
  for (const sentry of state.sentries) {
    sentry.px += (sentry.x - sentry.px) * Math.min(1, dt * 7);
    sentry.py += (sentry.y - sentry.py) * Math.min(1, dt * 7);
  }
  updateParticles(state, dt);
}

function updateParticles(state, dt) {
  const now = state.elapsed;
  state.particles = state.particles.filter((p) => now - p.born < p.life);
  for (const p of state.particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += dt * 1.6;
  }
  state.floaters = state.floaters.filter((f) => now - f.born < 1.5);
}

export function objectiveText(state) {
  const locked = state.doors.filter((d) => d.locked).length;
  if (state.mode === 'won') return 'Vault cleared. Press ENTER for the next, deeper maze.';
  if (state.mode === 'gameover') return 'Lantern out. Press R to retry this vault.';
  if (locked && state.keysHeld === 0) return 'Find a brass key, open ' + locked + ' locked door' + (locked > 1 ? 's' : '') + ', reach EXIT.';
  if (locked) return 'Key in hand: open the locked door, then reach the EXIT.';
  return 'Route is open: reach the glowing EXIT before par ' + state.cfg.par + 's.';
}
