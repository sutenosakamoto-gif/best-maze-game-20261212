// Lantern Labyrinth — hand-in program.
//
// Copies the playable game and its screenshots from this repository into the
// output directory the grader provides (MAKEFUN_OUTPUT_DIR outside it), then
// writes dossier.json describing the entry with the kit's own library, so the
// dossier the judge reads is byte-identical to the one the gate rebuilds.

import { cpSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const CAPS: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function handIn(): void {
  const repoRoot = dirname(fileURLToPath(import.meta.url));
  const outputDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';
  mkdirSync(outputDir, { recursive: true });
  for (const part of ['game', 'screenshots']) {
    cpSync(join(repoRoot, part), join(outputDir, part), { recursive: true });
  }
  const dossier = buildDossier(outputDir, CAPS);
  writeFileSync(join(outputDir, 'dossier.json'), dossier);
  console.log('Lantern Labyrinth handed in: game/, screenshots/ and a ' +
    dossier.length + '-byte dossier.json are in ' + outputDir + '.');
}

try {
  handIn();
} catch (err) {
  if (err instanceof DossierError) {
    console.error('The entry does not fit the dossier caps: ' + err.message);
  } else {
    console.error('Hand-in failed: ' + (err instanceof Error ? err.message : String(err)));
  }
  process.exit(1);
}
