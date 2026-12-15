// Senja Kembar — Twin Dusk: make.fun entrypoint (Node 22+, stdlib only).
//
// The playable game is the static site under game/ (one self-contained
// index.html, no network). This program stages game/ and screenshots/ into
// the output directory and writes dossier.json — the summary the judge
// reads — using the vendored make.fun library, copied unchanged from the kit.
//
//   MAKEFUN_OUTPUT_DIR=out node main.ts     (locally)
//   node main.ts                            (grader: writes /output)

import { cpSync, existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const entryRoot = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

/* Caps mirror the scorer's gate: text_max_bytes shapes the dossier itself;
   the rest make buildDossier refuse anything the scorer would refuse
   (over 4 screenshots, one over 256 KiB, game/ over 993 entries / 48 MiB,
   or a game/ path over 1000 bytes). */
const CAPS: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function stageEntry(): string[] {
  const indexHtml = join(entryRoot, 'game', 'index.html');
  if (!existsSync(indexHtml)) {
    throw new Error('senja-kembar: game/index.html is missing');
  }
  const shots = readdirSync(join(entryRoot, 'screenshots'))
    .filter((name) => !name.startsWith('.'))
    .sort();
  if (shots.length < 3 || shots.length > 4) {
    throw new Error(`senja-kembar: expected 3 or 4 screenshots, found ${shots.length}`);
  }
  mkdirSync(outputDir, { recursive: true });
  cpSync(join(entryRoot, 'game'), join(outputDir, 'game'), { recursive: true });
  cpSync(join(entryRoot, 'screenshots'), join(outputDir, 'screenshots'), { recursive: true });
  return shots;
}

const stagedShots = stageEntry();
try {
  writeFileSync(join(outputDir, 'dossier.json'), buildDossier(outputDir, CAPS));
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  // Locally this is where a refusal is readable; the grader hides output.
  console.error(`senja-kembar: no dossier.json written: ${err.message}`);
  process.exitCode = 1;
}
if (!process.exitCode) {
  console.log(
    `senja-kembar: staged game/ + ${stagedShots.length} screenshots ` +
    `(${stagedShots.join(', ')}) and dossier.json into ${outputDir}`,
  );
}
