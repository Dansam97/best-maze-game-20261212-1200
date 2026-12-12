// Deterministic screenshot scenes: each one plays the real rules forward
// with an autopilot route, so every shot is a genuine reachable state.
import { createRun, stepPlayer, revealAroundPlayer, setMessage, passableForPlayer } from './world.js';
import { DIRS, cellKey, findPathBfs, openNeighbors } from './maze.js';

function directionBetween(from, to) {
  const dir = DIRS.find((d) => from.x + d.dx === to.x && from.y + d.dy === to.y);
  return dir ? dir.name : null;
}

function walkRouteTo(state, goal, avoid) {
  const open = passableForPlayer(state);
  const passable = avoid
    ? (x, y) => open(x, y) && !avoid.has(cellKey(x, y))
    : open;
  const path = findPathBfs(state.maze, state.player, goal, passable);
  if (!path) return false;
  for (let i = 1; i < path.length; i++) {
    const dir = directionBetween(path[i - 1], path[i]);
    if (!dir || !stepPlayer(state, dir)) return false;
    if (state.mode !== 'playing') break;
  }
  state.player.px = state.player.x;
  state.player.py = state.player.y;
  state.player.moving = null;
  return true;
}

// The best gem detour the autopilot can actually reach right now:
// far enough to be worth it, never behind a locked door.
function reachableGem(state, avoid) {
  const open = passableForPlayer(state);
  const passable = avoid ? (x, y) => open(x, y) && !avoid.has(cellKey(x, y)) : open;
  let best = null;
  let bestLen = -1;
  for (const gem of state.gems) {
    if (gem.taken) continue;
    const path = findPathBfs(state.maze, state.player, gem, passable);
    if (path && path.length > bestLen && path.length <= 46) {
      best = gem;
      bestLen = path.length;
    }
  }
  return best;
}

function prepareAutopilot(state) {
  state.mode = 'playing';
  state.invulnerableUntil = 1e9; // sentries pose for the shot, never catch
  state.events = [];
}

function finishScene(state, elapsed, message) {
  state.elapsed = elapsed;
  state.invulnerableUntil = 0;
  state.events = [];
  state.floaters = [];
  state.waypoint = [];
  revealAroundPlayer(state);
  if (message) setMessage(state, message, 60);
  return state;
}

function markJunctionsAlongSolution(state, every) {
  let placed = 0;
  state.solution.forEach((cell, i) => {
    if (i % every !== 0 || placed >= 4) return;
    const special = state.doors.some((d) => d.x === cell.x && d.y === cell.y)
      || state.keyItems.some((k) => k.x === cell.x && k.y === cell.y)
      || (cell.x === state.exit.x && cell.y === state.exit.y);
    if (!special && openNeighbors(state.maze, cell.x, cell.y).length >= 3 && state.explored.has(cellKey(cell.x, cell.y))) {
      state.marks.add(cellKey(cell.x, cell.y));
      placed++;
    }
  });
  state.chalk = Math.max(1, state.chalk - placed);
}

function poseSentryNearPlayer(state, index, offset) {
  const sentry = state.sentries[index];
  if (!sentry) return;
  const dist = new Map();
  const queue = [{ x: state.player.x, y: state.player.y }];
  dist.set(cellKey(state.player.x, state.player.y), 0);
  for (let head = 0; head < queue.length; head++) {
    const cur = queue[head];
    for (const n of openNeighbors(state.maze, cur.x, cur.y)) {
      const k = cellKey(n.x, n.y);
      if (!dist.has(k)) {
        dist.set(k, dist.get(cellKey(cur.x, cur.y)) + 1);
        queue.push(n);
      }
    }
  }
  let best = null;
  for (const [k, d] of dist) {
    if (d !== offset) continue;
    const [x, y] = k.split(',').map(Number);
    if (x !== state.exit.x || y !== state.exit.y) { best = { x, y }; break; }
  }
  if (best) {
    sentry.x = best.x;
    sentry.y = best.y;
    sentry.px = best.x;
    sentry.py = best.y;
    sentry.alert = true;
    state.explored.add(cellKey(best.x, best.y));
    state.visible.add(cellKey(best.x, best.y));
  }
}

export function applyShotScene(name, seed) {
  if (name === 'start') {
    const state = createRun(0, seed || 'ember-start-5', 0);
    prepareAutopilot(state);
    const goal = state.solution[Math.min(7, state.solution.length - 2)];
    walkRouteTo(state, goal);
    return finishScene(state, 6.4, 'Reach the glowing EXIT. Your map fills as the lantern moves.');
  }
  if (name === 'tools') {
    const state = createRun(2, seed || 'ember-tools-24', 1250);
    prepareAutopilot(state);
    const door = state.doors[0];
    const doorIdx = state.solution.findIndex((c) => c.x === door.x && c.y === door.y);
    const beforeDoor = state.solution[Math.max(1, doorIdx - 1)];
    // Detour to a gem first so the map shows real exploration, then face
    // the locked door without the key: the tool moment. The route avoids
    // the key cell itself, so the key is genuinely still unfound.
    const avoidKey = new Set(state.keyItems.map((k) => cellKey(k.x, k.y)));
    const gem = reachableGem(state, avoidKey);
    if (gem) walkRouteTo(state, gem, avoidKey);
    walkRouteTo(state, beforeDoor, avoidKey);
    // Sketch the key's corner onto the map so the goal of the detour reads.
    const key = state.keyItems[0];
    if (key) {
      for (let y = key.y - 2; y <= key.y + 2; y++) {
        for (let x = key.x - 2; x <= key.x + 2; x++) {
          if (x >= 0 && y >= 0 && x < state.maze.cols && y < state.maze.rows) state.explored.add(cellKey(x, y));
        }
      }
    }
    markJunctionsAlongSolution(state, 9);
    state.compass = 2;
    state.compassUntil = 1e9;
    poseSentryNearPlayer(state, 0, 3);
    const done = finishScene(state, 58.7, 'Locked vault door — brass key marked on your map. Chalk the way back!');
    done.compassUntil = done.elapsed + 4;
    return done;
  }
  if (name === 'win') {
    const state = createRun(2, seed || 'ember-win-5', 1800);
    prepareAutopilot(state);
    const gem = reachableGem(state);
    if (gem) walkRouteTo(state, gem);
    const gem2 = reachableGem(state);
    if (gem2) walkRouteTo(state, gem2);
    for (const key of state.keyItems) walkRouteTo(state, key);
    for (const door of state.doors) walkRouteTo(state, door);
    state.elapsed = 82.6;
    walkRouteTo(state, state.exit);
    state.elapsed = 82.6;
    state.invulnerableUntil = 0;
    state.events = [];
    state.floaters = [];
    revealAroundPlayer(state);
    return state;
  }
  // Cover: deep in vault 4, both doors opened, sentry closing in, EXIT near.
  const state = createRun(3, seed || 'ember-cover-20', 2450);
  prepareAutopilot(state);
  const gem = reachableGem(state);
  if (gem) walkRouteTo(state, gem);
  if (state.keyItems[0]) walkRouteTo(state, state.keyItems[0]);
  if (state.doors[0]) walkRouteTo(state, state.doors[0]);
  const gem2 = reachableGem(state);
  if (gem2) walkRouteTo(state, gem2);
  if (state.keyItems[1]) walkRouteTo(state, state.keyItems[1]);
  if (state.doors[1]) walkRouteTo(state, state.doors[1]);
  const nearExit = state.solution[Math.max(0, state.solution.length - 6)];
  walkRouteTo(state, nearExit);
  markJunctionsAlongSolution(state, 11);
  state.compass = 2;
  poseSentryNearPlayer(state, 0, 3);
  poseSentryNearPlayer(state, 1, 6);
  const done = finishScene(state, 87.4, 'Second door open — EXIT is close. Sentry behind you, keep moving!');
  done.compassUntil = done.elapsed + 4;
  return done;
}
