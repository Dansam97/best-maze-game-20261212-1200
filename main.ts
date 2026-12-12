// Embervault hand-in: copy game/ and screenshots/ to the output directory
// and write the dossier the judge reads. Deterministic: sorted entries,
// no timestamps, identical bytes on every run.
import { cpSync, existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const here = dirname(fileURLToPath(import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';

function copyTreeSorted(source: string, target: string): void {
  mkdirSync(target, { recursive: true });
  const entries = readdirSync(source, { withFileTypes: true })
    .sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
  for (const entry of entries) {
    const from = join(source, entry.name);
    const to = join(target, entry.name);
    if (entry.isDirectory()) copyTreeSorted(from, to);
    else if (entry.isFile()) cpSync(from, to);
    else throw new Error('refusing to copy non-file entry: ' + from);
  }
}

function main(): void {
  for (const required of ['game', 'screenshots']) {
    if (!existsSync(join(here, required))) {
      throw new Error('missing required directory beside main.ts: ' + required);
    }
  }
  mkdirSync(outputDir, { recursive: true });
  copyTreeSorted(join(here, 'game'), join(outputDir, 'game'));
  copyTreeSorted(join(here, 'screenshots'), join(outputDir, 'screenshots'));
  const dossier = buildDossier(outputDir, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 256 * 1024 },
    game_max_files: 993,
    game_max_bytes: 48 * 1024 * 1024,
    game_path_max_bytes: 1000,
  });
  writeFileSync(join(outputDir, 'dossier.json'), dossier);
  console.log('Embervault handed in: game/, screenshots/ and dossier.json written to ' + outputDir);
}

try {
  main();
} catch (error) {
  console.error('Embervault hand-in failed: ' + (error instanceof Error ? error.message : String(error)));
  process.exit(1);
}
