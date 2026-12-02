// LUMENMOTH — "Catch the Light, Dodge the Dark"
// Entry point for the best-arcade-game-20261201-2000 bounty (Node 22, standard library only).
//
// What this program does, end to end:
//   1. stages this repository's game/ and screenshots/ into the output directory
//      (/output inside the grader, or $MAKEFUN_OUTPUT_DIR when set for a local run),
//   2. asks the kit's vendored library (vendor/makefun-game.ts, unchanged) to build
//      /output/dossier.json from the staged files,
//   3. prints a short summary on success, or every reason the dossier was refused
//      on failure, and exits non-zero.
//
// The game itself is plain static files under game/ (game/index.html plus its ES
// modules under game/src/, no library, no network request) and is served locally
// with `node serve.ts` on http://localhost:8080. This file never runs the game; it
// only hands it in. Run it locally with:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//
// The grader runs this program twice in a fresh container and requires both runs
// to write the same bytes, so nothing here depends on the clock, on randomness,
// or on the order a directory happens to list in: staging is a plain copy, the
// dossier bytes come only from buildDossier, and my own diagnostics sort every
// listing they print.

import {
  cpSync,
  existsSync,
  lstatSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildDossier,
  DOSSIER_MAX_BYTES,
  DOSSIER_MAX_IMAGES,
  DossierError,
  GAME_PATH_MAX_BYTES,
  INDEX_HTML_MAX_BYTES,
  type DossierCaps,
} from './vendor/makefun-game.ts';

// ------------------------------------------------------------------ locations

/** The repository root: the directory this file lives in. */
const REPO_ROOT = fileURLToPath(new URL('.', import.meta.url));

/** Where the entry is handed in: /output in the grader, overridable locally. */
const OUTPUT_DIR = resolve(process.env.MAKEFUN_OUTPUT_DIR ?? '/output');

const GAME_DIR = 'game';
const SHOTS_DIR = 'screenshots';
const DOSSIER_FILE = 'dossier.json';

// ------------------------------------------------------------------ the caps
//
// The scorer's own caps (see the kit's reference/gate.json): the text cap shapes
// the dossier's bytes, the rest refuse an entry the scorer would refuse — more
// than 4 screenshots or one over 256 KiB; more than 993 entries in game/ or
// 48 MiB of game files in all, or a path under game/ over 1000 bytes. Keep these
// numbers in step with the scorer: a dossier built under looser caps would not
// match the one the gate rebuilds.

const CAPS: DossierCaps = {
  text_max_bytes: 163_840,
  screenshots: { max: 4, max_bytes: 262_144 },
  game_max_files: 993,
  game_max_bytes: 50_331_648,
  game_path_max_bytes: 1000,
};

// ------------------------------------------------------------------ staging

/**
 * Copy game/ and screenshots/ from the repository into the output directory.
 * Anything a previous run staged is removed first, so a re-run can never carry
 * stale files forward: what the dossier is built from is exactly what is in
 * this repository now.
 */
function stageEntry(repoRoot: string, outDir: string): void {
  for (const name of [GAME_DIR, SHOTS_DIR, DOSSIER_FILE]) {
    rmSync(join(outDir, name), { recursive: true, force: true });
  }
  mkdirSync(outDir, { recursive: true });
  cpSync(join(repoRoot, GAME_DIR), join(outDir, GAME_DIR), { recursive: true });
  mkdirSync(join(outDir, SHOTS_DIR), { recursive: true });
  if (existsSync(join(repoRoot, SHOTS_DIR))) {
    cpSync(join(repoRoot, SHOTS_DIR), join(outDir, SHOTS_DIR), { recursive: true });
  }
}

// ------------------------------------------------------- refusal diagnostics
//
// buildDossier stops at the first thing it refuses. When it does, these helpers
// walk the staged output themselves and list every problem, so one local run
// shows all of them instead of one at a time. They only ever run after a
// refusal, never on the success path, and they only read.

interface TreeWalk {
  /** Files and directories together, the count the game cap limits. */
  entries: number;
  files: number;
  bytes: number;
  /** Paths over the path cap, as game/<rel>. */
  longPaths: string[];
  /** Symlinks or special files, which game/ must not hold. */
  nonPlain: string[];
  indexBytes: number | null;
}

function walkGameTree(dir: string, rel: string, caps: DossierCaps, seen: TreeWalk): void {
  let listing;
  try {
    listing = readdirSync(dir, { withFileTypes: true });
  } catch {
    return;
  }
  listing.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
  for (const entry of listing) {
    const relPath = rel === '' ? entry.name : `${rel}/${entry.name}`;
    if (Buffer.byteLength(relPath) > (caps.game_path_max_bytes ?? GAME_PATH_MAX_BYTES)) {
      seen.longPaths.push(`${GAME_DIR}/${relPath}`);
    }
    seen.entries += 1;
    const full = join(dir, entry.name);
    let stat;
    try {
      stat = lstatSync(full);
    } catch {
      seen.nonPlain.push(`${GAME_DIR}/${relPath} (unreadable)`);
      continue;
    }
    if (stat.isSymbolicLink() || (!stat.isFile() && !stat.isDirectory())) {
      seen.nonPlain.push(`${GAME_DIR}/${relPath} (not a plain file or directory)`);
    } else if (stat.isDirectory()) {
      walkGameTree(full, relPath, caps, seen);
    } else {
      seen.files += 1;
      seen.bytes += stat.size;
      if (relPath === 'index.html') seen.indexBytes = stat.size;
    }
  }
}

const fmt = (n: number): string => n.toLocaleString('en-US');
const PNG_MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

/** Every refusal a fresh walk of the staged output finds, one line each. */
function findRefusals(outDir: string, caps: DossierCaps): string[] {
  const problems: string[] = [];

  const gameDir = join(outDir, GAME_DIR);
  let gameIsDir = false;
  try {
    gameIsDir = lstatSync(gameDir).isDirectory();
  } catch {
    gameIsDir = false;
  }
  if (!gameIsDir) {
    problems.push(`dossier: ${GAME_DIR}/ is missing or not a directory (it holds the game, its index.html at its root)`);
  } else {
    const seen: TreeWalk = { entries: 0, files: 0, bytes: 0, longPaths: [], nonPlain: [], indexBytes: null };
    walkGameTree(gameDir, '', caps, seen);
    problems.push(...seen.longPaths.slice(0, 5).map((p) => `dossier cap: ${p} is over ${fmt(caps.game_path_max_bytes ?? GAME_PATH_MAX_BYTES)} bytes long`));
    if (seen.longPaths.length > 5) {
      problems.push(`dossier cap: ... and ${fmt(seen.longPaths.length - 5)} more paths under ${GAME_DIR}/ over the path cap`);
    }
    problems.push(...seen.nonPlain);
    if (seen.entries > (caps.game_max_files ?? Infinity)) {
      problems.push(`dossier cap: ${GAME_DIR}/ has ${fmt(seen.entries)} files and directories (max ${fmt(caps.game_max_files!)})`);
    }
    if (seen.bytes > (caps.game_max_bytes ?? Infinity)) {
      problems.push(`dossier cap: ${GAME_DIR}/'s files come to ${fmt(seen.bytes)} bytes (max ${fmt(caps.game_max_bytes!)})`);
    }
    if (seen.indexBytes === null) {
      problems.push(`dossier: ${GAME_DIR}/index.html is missing (the page a browser opens, at ${GAME_DIR}/'s root)`);
    } else if (seen.indexBytes > INDEX_HTML_MAX_BYTES) {
      problems.push(`dossier cap: ${GAME_DIR}/index.html is ${fmt(seen.indexBytes)} bytes (max ${fmt(INDEX_HTML_MAX_BYTES)})`);
    }
  }

  const shotsDir = join(outDir, SHOTS_DIR);
  let shotsIsDir = false;
  try {
    shotsIsDir = lstatSync(shotsDir).isDirectory();
  } catch {
    shotsIsDir = false;
  }
  const maxShots = Math.min(caps.screenshots?.max ?? DOSSIER_MAX_IMAGES, DOSSIER_MAX_IMAGES);
  const maxShotBytes = Math.min(caps.screenshots?.max_bytes ?? DOSSIER_MAX_BYTES, DOSSIER_MAX_BYTES);
  if (!shotsIsDir) {
    problems.push('dossier: screenshots/ is missing or not a directory (it holds the screenshots, the first by name the cover)');
  } else {
    const shots = readdirSync(shotsDir, { withFileTypes: true })
      .filter((e) => e.isFile() && !e.name.startsWith('.'))
      .map((e) => e.name)
      .sort();
    if (shots.length === 0) problems.push('dossier: screenshots/ holds no image (the first by name is the cover)');
    if (shots.length > maxShots) {
      problems.push(`dossier cap: screenshots/ has ${fmt(shots.length)} files (max ${fmt(maxShots)}): ${shots.join(', ')}`);
    }
    for (const name of shots) {
      const full = join(shotsDir, name);
      if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) {
        problems.push(`dossier: screenshots/${name}: a name is letters, digits and . _ -, 1 to 128 characters, not starting with . or -`);
      }
      const size = lstatSync(full).size;
      if (size > maxShotBytes) {
        problems.push(`dossier cap: screenshots/${name} is ${fmt(size)} bytes (max ${fmt(maxShotBytes)})`);
      }
      const head = readFileSync(full).subarray(0, 8);
      const isPng = head.equals(PNG_MAGIC);
      const isJpeg = head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
      if (!isPng && !isJpeg) {
        problems.push(`dossier: screenshots/${name} is neither a PNG nor a JPEG (screenshots/ holds only the images)`);
      }
    }
  }
  return problems;
}

/** What this program prints on stderr when buildDossier refuses the entry. */
function refusalReport(outDir: string, caps: DossierCaps, err: Error): string {
  let found: string[] = [];
  try {
    found = findRefusals(outDir, caps);
  } catch {
    // A file that went away mid-walk: buildDossier's own words below still say why.
  }
  if (found.length === 0) return `main.ts: no dossier.json written: ${err.message}`;
  return [
    `main.ts: no dossier.json written: buildDossier refuses this entry (${found.length === 1 ? '1 reason' : `${found.length} reasons`}):`,
    ...found.map((line) => `  ${line}`),
    `(buildDossier stopped at the first it met: ${err.message})`,
  ].join('\n');
}

// ------------------------------------------------------------------ the run

/** Stage the entry, build its dossier, write it out. Returns the exit code. */
function main(): number {
  stageEntry(REPO_ROOT, OUTPUT_DIR);

  let dossier: Uint8Array;
  try {
    dossier = buildDossier(OUTPUT_DIR, CAPS);
  } catch (err) {
    if (!(err instanceof DossierError)) throw err;
    console.error(refusalReport(OUTPUT_DIR, CAPS, err));
    return 1;
  }

  writeFileSync(join(OUTPUT_DIR, DOSSIER_FILE), dossier);
  console.log(
    `LUMENMOTH entry staged in ${OUTPUT_DIR}: ${DOSSIER_FILE} (${fmt(dossier.length)} bytes)`,
  );
  return 0;
}

process.exitCode = main();
