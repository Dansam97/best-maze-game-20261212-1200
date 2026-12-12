// Boot, game loop and level flow for Embervault.
import { createRun, updateWorld, useChalkMark, useCompassPulse, setMessage } from './world.js';
import { drawGame } from './render.js';
import { createInputController } from './input.js';
import { createAudioBank } from './audio.js';
import { applyShotScene } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const audio = createAudioBank();
const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const baseSeed = params.get('seed') || 'embervault-' + Math.floor(Math.random() * 1e9);

let state;
if (shotName) {
  state = applyShotScene(shotName, params.get('seed') || undefined);
} else {
  const startLevel = Math.max(0, Math.min(7, Number(params.get('level') || 1) - 1));
  state = createRun(startLevel, baseSeed, 0);
  state.mode = 'menu';
}

function newLevel(levelIndex, carryScore) {
  const muted = state ? state.muted : false;
  state = createRun(levelIndex, baseSeed, carryScore);
  state.muted = muted;
  state.mode = 'playing';
  setMessage(state, 'Vault ' + (levelIndex + 1) + ': ' + state.cfg.name + ' — reach the EXIT.');
}

const actions = {
  unlockAudio() {
    audio.unlock();
  },
  sound(type) {
    audio.play(type);
  },
  start() {
    if (state.mode === 'menu') {
      state.mode = 'playing';
      audio.play('click');
    }
  },
  confirm() {
    if (state.mode === 'menu') actions.start();
    else if (state.mode === 'won') newLevel(state.levelIndex + 1, state.score);
    else if (state.mode === 'gameover') newLevel(state.levelIndex, 0);
  },
  togglePause() {
    if (state.mode === 'playing') state.mode = 'paused';
    else if (state.mode === 'paused') state.mode = 'playing';
    audio.play('click');
  },
  restart() {
    const keepScore = state.mode === 'gameover' ? 0 : state.score;
    newLevel(state.levelIndex, keepScore);
    audio.play('click');
  },
  toggleMute() {
    state.muted = !state.muted;
    audio.setMuted(state.muted);
  },
  button(id) {
    audio.unlock();
    if (id === 'pause') actions.togglePause();
    else if (id === 'restart') actions.restart();
    else if (id === 'chalk') { if (useChalkMark(state)) audio.play('chalk'); }
    else if (id === 'compass') { if (useCompassPulse(state)) audio.play('compass'); }
    else if (id === 'mute') actions.toggleMute();
    else if (id === 'next') {
      if (state.mode === 'won' || state.mode === 'menu' || state.mode === 'gameover') actions.confirm();
      else state.showHelp = !state.showHelp;
    }
  },
};

const input = createInputController(canvas, () => state, actions);

let last = performance.now();
function frame(nowMs) {
  const dt = Math.min(0.05, (nowMs - last) / 1000);
  last = nowMs;
  if (!shotName) {
    updateWorld(state, dt, input.heldDirection(), input.isSprinting());
    for (const event of state.events) audio.play(event.type);
  }
  drawGame(ctx, state, nowMs / 1000);
  window.requestAnimationFrame(frame);
}
window.requestAnimationFrame(frame);
