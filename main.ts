// Tumbang! Physics Sandbox — entry program (main.ts).
//
// Hands the game in: copies game/ and screenshots/ from this repository
// into the output directory and writes /output/dossier.json with
// buildDossier from vendor/makefun-game.ts, then verifies the result.
//
//   MAKEFUN_OUTPUT_DIR=out node main.ts   (local run; the grader uses /output)
//
// The program is deterministic: same repository in, same bytes out. It
// writes nothing else, reads nothing outside the repository, and uses only
// the Node standard library plus the kit's vendored dossier builder.
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)));
const OUTPUT_DIR = resolve(process.env.MAKEFUN_OUTPUT_DIR || '/output');

// Dossier caps from the competition gate: 160 KiB of source text, at most
// 4 screenshots of at most 256 KiB each, game/ at most 993 entries / 48 MiB.
const CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 48 * 1024 * 1024,
  game_path_max_bytes: 1000,
};

function listFiles(dir, base = dir) {
  const out = [];
  for (const entry of readdirSync(dir, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1))) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...listFiles(full, base));
    else if (entry.isFile()) out.push(full.slice(base.length + 1));
  }
  return out;
}

function verifyOutput(outDir) {
  const problems = [];
  const gameDir = join(outDir, 'game');
  const shotsDir = join(outDir, 'screenshots');
  const dossierPath = join(outDir, 'dossier.json');
  if (!existsSync(join(gameDir, 'index.html'))) problems.push('game/index.html missing');
  if (!existsSync(dossierPath)) problems.push('dossier.json missing');
  else if (statSync(dossierPath).size > 1536 * 1024) problems.push('dossier.json over 1.5 MiB');
  if (!existsSync(shotsDir)) {
    problems.push('screenshots/ missing');
  } else {
    const shots = readdirSync(shotsDir).filter((n) => !n.startsWith('.')).sort();
    if (shots.length < 3 || shots.length > 4) problems.push(`screenshots/ holds ${shots.length} images, need 3 or 4`);
    for (const name of shots) {
      const size = statSync(join(shotsDir, name)).size;
      if (size > 262144) problems.push(`screenshots/${name} is ${size} bytes, over 256 KiB`);
    }
  }
  const gameFiles = existsSync(gameDir) ? listFiles(gameDir) : [];
  if (gameFiles.length > 993) problems.push(`game/ holds ${gameFiles.length} entries, over 993`);
  return problems;
}

function main() {
  // Start from a clean output directory so a stale file can never leak in.
  rmSync(OUTPUT_DIR, { recursive: true, force: true });
  mkdirSync(join(OUTPUT_DIR, 'game'), { recursive: true });
  mkdirSync(join(OUTPUT_DIR, 'screenshots'), { recursive: true });

  cpSync(join(REPO_ROOT, 'game'), join(OUTPUT_DIR, 'game'), { recursive: true });
  cpSync(join(REPO_ROOT, 'screenshots'), join(OUTPUT_DIR, 'screenshots'), { recursive: true });

  const dossier = buildDossier(OUTPUT_DIR, CAPS);
  writeFileSync(join(OUTPUT_DIR, 'dossier.json'), dossier);

  const problems = verifyOutput(OUTPUT_DIR);
  if (problems.length) {
    for (const p of problems) console.error(`main.ts: ${p}`);
    process.exitCode = 1;
    return;
  }
  const shots = readdirSync(join(OUTPUT_DIR, 'screenshots')).filter((n) => !n.startsWith('.')).sort();
  const gameFiles = listFiles(join(OUTPUT_DIR, 'game'));
  console.log(
    `Tumbang! entry written to ${OUTPUT_DIR} (${gameFiles.length} game files, ` +
    `${shots.length} screenshots, dossier ok)`
  );
}

main();
