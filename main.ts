// Entrypoint for The Roaring Game, a make.fun curling entry (Node 22.18+ / 24, standard library only).
//
// The game itself is the static folder beside this file: game/index.html and its ES modules, no
// build step and nothing fetched from the network. This program stages the hand-in directory:
// it copies game/ and screenshots/ next to the dossier, builds dossier.json with the vendored
// buildDossier, and prints a short account of what was written so a local run can be checked by
// eye before entering. In the grader the output goes to /output; locally set MAKEFUN_OUTPUT_DIR.
//
//   node main.ts                       (writes to /output)
//   MAKEFUN_OUTPUT_DIR=out node main.ts
//
// It also doubles as the local gate rehearsal: the same caps the scorer applies are passed to
// buildDossier, so an oversized screenshot, a stray symlink or a fifth image stops the run here
// with buildDossier's own words instead of at the scorer.

import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';
import type { DossierCaps } from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Limits from the competition's scorer: 4 screenshots of at most 256 KiB each, under 1000 files
// and 48 MiB in game/, and 160 KiB of source text in the dossier.
const SCORER_CAPS: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function copyDir(from: string, to: string): void {
  if (!existsSync(from)) throw new Error(`main.ts: ${from} is missing beside main.ts`);
  mkdirSync(to, { recursive: true });
  cpSync(from, to, { recursive: true });
}

function countFiles(dir: string): { files: number; bytes: number } {
  let files = 0;
  let bytes = 0;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) {
      const inner = countFiles(path);
      files += inner.files;
      bytes += inner.bytes;
    } else {
      files += 1;
      bytes += statSync(path).size;
    }
  }
  return { files, bytes };
}

function main(): void {
  mkdirSync(outputDir, { recursive: true });
  copyDir(join(repoRoot, 'game'), join(outputDir, 'game'));
  copyDir(join(repoRoot, 'screenshots'), join(outputDir, 'screenshots'));

  let dossier: Uint8Array;
  try {
    dossier = buildDossier(outputDir, SCORER_CAPS);
  } catch (err) {
    if (err instanceof DossierError) {
      console.error(`main.ts: buildDossier refused the entry: ${err.message}`);
      process.exit(1);
    }
    throw err;
  }
  writeFileSync(join(outputDir, 'dossier.json'), dossier);

  const game = countFiles(join(outputDir, 'game'));
  const shots = readdirSync(join(outputDir, 'screenshots')).filter((n) => !n.startsWith('.')).sort();
  console.log(`The Roaring Game staged in ${outputDir}`);
  console.log(`  game/        ${game.files} files, ${game.bytes} bytes`);
  console.log(`  screenshots/ ${shots.length} images: ${shots.join(', ')}`);
  console.log(`  dossier.json ${dossier.byteLength} bytes`);
}

main();
