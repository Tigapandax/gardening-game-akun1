// Dawnbeds hand-in program (Node 22, standard library only).
//
// The game itself is the static site in game/ (index.html plus its ES modules,
// no build step, no network). This program copies game/ and screenshots/ into
// the output directory and writes dossier.json with the vendored make.fun
// library, which is the summary the judge reads.
//
// Local run:  mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Play it:    node serve.ts   then open http://localhost:8080

import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// The scorer's caps for this competition: dossier text 160 KiB, at most 4
// screenshots of 256 KiB each, game/ at most 993 entries and 48 MiB in all.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function listFiles(dir: string, prefix = ''): { path: string; bytes: number }[] {
  const found: { path: string; bytes: number }[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const rel = prefix ? `${prefix}/${entry.name}` : entry.name;
    const full = join(dir, entry.name);
    if (entry.isDirectory()) found.push(...listFiles(full, rel));
    else if (entry.isFile()) found.push({ path: rel, bytes: statSync(full).size });
  }
  return found;
}

function explainRefusal(err: Error): string {
  const lines = [`main.ts: buildDossier refused this entry: ${err.message}`];
  const gameFiles = listFiles(join(out, 'game'));
  const gameBytes = gameFiles.reduce((sum, file) => sum + file.bytes, 0);
  lines.push(`  game/: ${gameFiles.length} files, ${gameBytes} bytes (caps: 993 entries, 50331648 bytes)`);
  const shots = readdirSync(join(out, 'screenshots')).filter((name) => !name.startsWith('.')).sort();
  for (const name of shots) {
    const bytes = statSync(join(out, 'screenshots', name)).size;
    lines.push(`  screenshots/${name}: ${bytes} bytes (cap: 262144)`);
  }
  if (shots.length === 0) lines.push('  screenshots/: empty — put 3 or 4 PNG/JPEG renders there');
  if (shots.length > 4) lines.push(`  screenshots/: ${shots.length} files (cap: 4)`);
  return lines.join('\n');
}

try {
  const dossier = buildDossier(out, caps);
  writeFileSync(join(out, 'dossier.json'), dossier);
  console.log(`dossier.json written (${dossier.length} bytes)`);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(explainRefusal(err));
  process.exitCode = 1;
}
