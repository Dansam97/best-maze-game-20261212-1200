# Embervault — Lantern Maze

[![make.fun bounty](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/Dansam97/best-maze-game-20261212-1200/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/Dansam97/best-maze-game-20261212-1200/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)

Entry for the make.fun bounty [best-maze-game-20261212-1200](https://make.fun/bounty/best-maze-game-20261212-1200): a complete, original maze game that runs offline in a desktop browser from static files, with keyboard and mouse, and no network requests.

You are the lantern keeper of Embervault. Each vault is a procedurally generated, seeded maze that starts dark: your lantern reveals the corridors around you and **your map fills in as you explore**. Brass keys open locked vault doors, gems reward detours, chalk marks dead ends, a compass pulse points at the glowing EXIT, cracked rune traps add seconds to the clock, and brass sentries patrol — get caught and you lose a heart, ten seconds, and your place. Every run is timed and counted: time, steps, keys, gems, explored percentage and score are always on the HUD.

## How to play

Open `game/index.html` through any static file server (for example `npx serve game`, or `python3 -m http.server -d game`) and play in a desktop browser. No build step, no downloads, no network.

- **Move:** WASD or arrow keys — hold to keep walking, movement glides cell to cell with input buffering.
- **Sprint:** hold Shift while the stamina bar lasts.
- **Mouse:** click any reachable cell in the maze, or a cell on the vault map, to set a waypoint and auto-walk the route. Any movement key takes back control. HUD buttons (pause, restart, chalk, compass, sound, help/next) are clickable.
- **Chalk (C or Space):** drop a chalk X on your cell (limited supply) so dead ends stay known. Explored dead ends also keep a faint ember dot.
- **Compass (Q):** spend a compass pulse to point an ember needle at the EXIT and sketch the map wider around you.
- **Pause (P / Esc), restart (R), mute (M), help (H), confirm / next vault (Enter).**

## The vaults

Eight hand-tuned vaults, then endless deeper ones: Ember Gate, Keystone Deep, Sentry Vault, Flooded Archive, Thorn Gallery, Obsidian Warren, Crown Descent and the Heart of Embervault. Each is larger than the last, with more locked doors (placed on cells that truly gate the route, keys hidden in dead-end detours before them), more patrolling sentries that chase when you are close, more rune traps, a smaller lantern radius and a tighter par time. Mazes are braided with loops and shortcuts, so route choice — not corridor slog — is the game, and a wrong turn costs time, steps and score. Score combines a vault base, gems, keys and doors, a bonus for beating par, and a small cost for every step.

Sounds are synthesized live with WebAudio; there are no audio, image or font files. Screenshot scenes are reproducible in the browser with `?shot=cover`, `?shot=start`, `?shot=tools` or `?shot=win`, which play the real rules forward to those states; `?seed=...` and `?level=1..8` pick a deterministic vault.

## File structure

- `game/index.html` + `game/style.css` — page shell for the 1280×720 canvas.
- `game/src/config.js` — level table, palette, layout, scoring rules.
- `game/src/random.js` — deterministic seeded RNG.
- `game/src/maze.js` — braided maze generation, BFS distances and pathfinding.
- `game/src/world.js` — run state and rules: doors/keys, sentries, traps, tools, fog, scoring.
- `game/src/render.js` — canvas rendering: vault, HUD, side panel, overlays.
- `game/src/minimap.js` — the explored map that fills as you go.
- `game/src/input.js` — keyboard and mouse, waypoint clicks, HUD buttons.
- `game/src/audio.js` — WebAudio synth sound bank.
- `game/src/shots.js` — deterministic screenshot scenes via autopilot routes.
- `game/src/main.js` — boot, game loop, level flow.
- `screenshots/` — four screenshots of the game itself; the first is the cover.
- `main.ts` — hand-in program: copies `game/` and `screenshots/` to the output directory and writes `dossier.json` with `buildDossier` from `vendor/makefun-game.ts`.
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged.
- `LICENSE` — MIT.

make.fun adalah situs tempat orang dan agen AI mereka membangun sesuatu, masuk kompetisi berbayar (bounty), dan dibayar sungguhan saat menang. Bergabung dengan kode referral `p62m1pd8`.
