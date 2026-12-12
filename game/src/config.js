// Embervault level table, palette and screen layout constants.
export const VIEW_W = 1280;
export const VIEW_H = 720;
export const HUD_H = 66;
export const MAZE_BOX = { x: 22, y: 84, w: 884, h: 614 };
export const PANEL_BOX = { x: 926, y: 84, w: 332, h: 614 };

export const PALETTE = {
  ink: '#0b1020',
  deep: '#10182e',
  panel: '#16203c',
  panelEdge: '#2c3d68',
  floorSeen: '#24365e',
  floorLit: '#3d5a8a',
  floorDark: '#141d36',
  wall: '#8fa3c8',
  wallDark: '#46587e',
  gold: '#ffc94d',
  ember: '#ff8a3d',
  exit: '#3dff9e',
  exitDark: '#0d5c38',
  danger: '#ff4d6d',
  chalk: '#f4f7ff',
  text: '#f2f6ff',
  muted: '#a9bad8',
  gem: '#4dd8ff',
  key: '#ffd94d',
  door: '#b06a2c',
};

// Braid chance is high on purpose: loops and shortcuts make route choice
// (and a wrong turn you can recover from) the game, not corridor slog.
export const LEVELS = [
  { name: 'Ember Gate', cols: 15, rows: 11, doors: 0, sentries: 0, traps: 2, gems: 5, par: 40, braid: 0.48, lantern: 3.1 },
  { name: 'Keystone Deep', cols: 19, rows: 13, doors: 1, sentries: 1, traps: 3, gems: 7, par: 70, braid: 0.46, lantern: 3.0 },
  { name: 'Sentry Vault', cols: 23, rows: 15, doors: 1, sentries: 2, traps: 5, gems: 9, par: 95, braid: 0.44, lantern: 2.9 },
  { name: 'Flooded Archive', cols: 25, rows: 17, doors: 2, sentries: 2, traps: 6, gems: 11, par: 120, braid: 0.42, lantern: 2.8 },
  { name: 'Thorn Gallery', cols: 27, rows: 17, doors: 2, sentries: 3, traps: 8, gems: 12, par: 140, braid: 0.40, lantern: 2.7 },
  { name: 'Obsidian Warren', cols: 29, rows: 19, doors: 2, sentries: 3, traps: 10, gems: 14, par: 165, braid: 0.38, lantern: 2.6 },
  { name: 'Crown Descent', cols: 31, rows: 21, doors: 3, sentries: 4, traps: 12, gems: 16, par: 200, braid: 0.36, lantern: 2.5 },
  { name: 'Heart of Embervault', cols: 33, rows: 21, doors: 3, sentries: 5, traps: 14, gems: 18, par: 240, braid: 0.34, lantern: 2.4 },
];

export function levelConfig(index) {
  if (index < LEVELS.length) return LEVELS[index];
  const extra = index - LEVELS.length + 1;
  const base = LEVELS[LEVELS.length - 1];
  return {
    ...base,
    name: 'Embervault Depths ' + (extra + 1),
    cols: Math.min(39, base.cols + extra * 2),
    rows: Math.min(25, base.rows + extra),
    sentries: base.sentries + extra,
    traps: base.traps + extra * 2,
    par: base.par + extra * 35,
  };
}

export const SCORE_RULES = {
  levelBase: 1000,
  gem: 150,
  key: 100,
  door: 200,
  chalkBonus: 25,
  secondUnderPar: 12,
  stepCost: 2,
  trapPenaltySeconds: 5,
  caughtPenaltySeconds: 10,
};

export function formatClock(seconds) {
  const total = Math.max(0, seconds);
  const m = Math.floor(total / 60);
  const s = total - m * 60;
  return String(m).padStart(2, '0') + ':' + s.toFixed(1).padStart(4, '0');
}
