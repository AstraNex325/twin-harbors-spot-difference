// Twin Harbors — submission entry point.
//
// Copies the static game and its screenshots next to this file into the
// output directory (MAKEFUN_OUTPUT_DIR, default /output), then builds the
// dossier describing them and writes it as dossier.json. Node standard
// library only; the dossier itself comes from the vendored kit helper.

import { cpSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';

const here = import.meta.dirname;
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const caps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  const dossier = buildDossier(here, caps);
  mkdirSync(outputDir, { recursive: true });
  cpSync(join(here, 'game'), join(outputDir, 'game'), { recursive: true });
  cpSync(join(here, 'screenshots'), join(outputDir, 'screenshots'), { recursive: true });
  writeFileSync(join(outputDir, 'dossier.json'), dossier);
  console.log(`Twin Harbors: game, screenshots, and dossier.json (${dossier.length} bytes) written to ${outputDir}`);
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`dossier error: ${err.message}`);
    process.exit(1);
  }
  throw err;
}
