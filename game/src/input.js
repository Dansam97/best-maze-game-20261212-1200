// Keyboard and mouse: held-key gliding with buffering, click-to-waypoint
// on the maze or the map, and clickable HUD buttons.
import { mazeGeometry, minimapBox, layoutButtons } from './render.js';
import { minimapCellAt } from './minimap.js';
import { setWaypoint, useChalkMark, useCompassPulse } from './world.js';

const KEY_DIRS = {
  ArrowUp: 'north', KeyW: 'north',
  ArrowRight: 'east', KeyD: 'east',
  ArrowDown: 'south', KeyS: 'south',
  ArrowLeft: 'west', KeyA: 'west',
};

export function createInputController(canvas, getState, actions) {
  const held = [];
  let sprint = false;

  function heldDirection() {
    return held.length ? held[held.length - 1] : null;
  }
  function isSprinting() {
    return sprint;
  }

  function onKeyDown(event) {
    const state = getState();
    actions.unlockAudio();
    if (KEY_DIRS[event.code]) {
      event.preventDefault();
      const dir = KEY_DIRS[event.code];
      if (!held.includes(dir)) held.push(dir);
      state.waypoint = [];
      if (state.mode === 'menu') actions.start();
      return;
    }
    if (event.code === 'ShiftLeft' || event.code === 'ShiftRight') sprint = true;
    else if (event.code === 'KeyC' || event.code === 'Space') { event.preventDefault(); if (useChalkMark(state)) actions.sound('chalk'); }
    else if (event.code === 'KeyQ') { if (useCompassPulse(state)) actions.sound('compass'); }
    else if (event.code === 'KeyP' || event.code === 'Escape') actions.togglePause();
    else if (event.code === 'KeyR') actions.restart();
    else if (event.code === 'KeyM') actions.toggleMute();
    else if (event.code === 'KeyH') state.showHelp = !state.showHelp;
    else if (event.code === 'Enter') actions.confirm();
  }

  function onKeyUp(event) {
    if (KEY_DIRS[event.code]) {
      const dir = KEY_DIRS[event.code];
      const i = held.indexOf(dir);
      if (i >= 0) held.splice(i, 1);
    }
    if (event.code === 'ShiftLeft' || event.code === 'ShiftRight') sprint = false;
  }

  function canvasPoint(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * canvas.width,
      y: ((event.clientY - rect.top) / rect.height) * canvas.height,
    };
  }

  function onPointerDown(event) {
    const state = getState();
    actions.unlockAudio();
    const p = canvasPoint(event);
    for (const button of layoutButtons(state)) {
      if (p.x >= button.x && p.x <= button.x + button.w && p.y >= button.y && p.y <= button.y + button.h) {
        actions.button(button.id);
        return;
      }
    }
    if (state.mode === 'menu') { actions.start(); return; }
    if (state.mode === 'won') { actions.confirm(); return; }
    if (state.mode !== 'playing') return;
    const mapCell = minimapCellAt(state, minimapBox(), p.x, p.y);
    if (mapCell) {
      if (setWaypoint(state, mapCell.x, mapCell.y)) actions.sound('waypoint');
      return;
    }
    const g = mazeGeometry(state);
    const cx = Math.floor((p.x - g.x) / g.cell);
    const cy = Math.floor((p.y - g.y) / g.cell);
    if (cx >= 0 && cy >= 0 && cx < state.maze.cols && cy < state.maze.rows) {
      if (setWaypoint(state, cx, cy)) actions.sound('waypoint');
    }
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('pointerdown', onPointerDown);
  return { heldDirection, isSprinting };
}
