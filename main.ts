// Ember Hollow — a make.fun best-survival-game entry (Node 22,
// standard library only). The game is this directory's game/ folder:
// plain static files a desktop browser loads offline (game/index.html
// and its ES modules, no library and no network request). This program
// hands it in: it copies game/ and screenshots/ from beside this file
// to /output and writes /output/dossier.json, the summary the judge
// reads, with the vendored make.fun library.
//
// Serve it locally with `node serve.ts`, then open
// http://localhost:8080. Outside the grader's container,
// MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { closeSync, lstatSync, openSync, readdirSync, readSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';
import { DOSSIER_MAX_BYTES, DOSSIER_MAX_IMAGES, DossierError, GAME_PATH_MAX_BYTES, INDEX_HTML_MAX_BYTES, type DossierCaps } from './vendor/makefun-game.ts';

const baseDir = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(outDir, { recursive: true });
cpSync(join(baseDir, 'game'), join(outDir, 'game'), { recursive: true });
mkdirSync(join(outDir, 'screenshots'), { recursive: true });
if (existsSync(join(baseDir, 'screenshots'))) {
  cpSync(join(baseDir, 'screenshots'), join(outDir, 'screenshots'), { recursive: true });
}

// The scorer's own caps (reference/gate.json): only text_max_bytes
// shapes the bytes; the rest refuse an entry the scorer would refuse
// (more than 4 screenshots or one over 256 KiB; more than 993 files in
// game/ or 48 MiB of game files, in all, or a path under game/ over
// 1000 bytes: game/ counts beside /output's own 1000-entry cap, its
// screenshots/ and dossier.json).
const limits: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};
try {
  const dossierText = buildDossier(outDir, limits);
  writeFileSync(join(outDir, 'dossier.json'), dossierText);
} catch (err) {
  if (!(err instanceof DossierError)) {
    throw err;
  }
  // buildDossier stops at its first refusal; print every one, each
  // path with the cap it is over, and exit 1. The grader keeps a run's
  // output from you, so a local run (above) is where you read this
  // before you submit.
  console.error(describeRefusal(outDir, 'game', limits, err));
  process.exitCode = 1;
}

// ---- dossier refusals: this block is the same in every make.fun game and app kit's main.ts ----

// Every refusal buildDossier would make of `dir` under `caps`, one
// line each, where buildDossier itself stops at the first: a cap
// (`dossier cap:`) with the path over it and what was measured, a
// count or bytes, or another rule a file breaks (`dossier:`). `root`
// is the directory the kit hands in, game or app. It reads only
// directory listings and each screenshot's first 8 bytes.
function collectRefusals(dir: string, root: 'game' | 'app', caps: DossierCaps): string[] {
  const issues: string[] = [];
  const formatCount = (v: number): string => v.toLocaleString('en-US');
  const capLookup = (k: 'max_files' | 'max_bytes' | 'path_max_bytes'): number | undefined => {
    const table = caps as unknown as Record<string, number | undefined>;
    return table[`${root}_${k}`];
  };
  const isFolder = (path: string): boolean => {
    try {
      return lstatSync(path).isDirectory();
    } catch {
      return false;
    }
  };
  const readEntries = (path: string, shown: string) => {
    try {
      return readdirSync(path, { withFileTypes: true });
    } catch {
      issues.push(`dossier: ${shown} cannot be read`);
      return [];
    }
  };

  // The tree, walked the way buildDossier walks it: every file,
  // directory and link counts as an entry, and the files' sizes add up.
  const treeRoot = join(dir, root);
  const entryCap = capLookup('max_files') ?? Infinity;
  const byteCap = capLookup('max_bytes') ?? Infinity;
  const pathCap = capLookup('path_max_bytes') ?? GAME_PATH_MAX_BYTES;
  if (!isFolder(treeRoot)) {
    issues.push(`dossier: ${root}/ is missing or not a directory (it is a directory of static files, its index.html at its root)`);
  } else {
    const files: { path: string; bytes: number }[] = [];
    const folders: string[] = [];
    const overlong: string[] = [];
    const under = new Map<string, number>();
    let entries = 0;
    const stack = [''];
    while (stack.length > 0) {
      const rel = stack.pop()!;
      const shownDir = rel === '' ? `${root}/` : `${root}/${rel}/`;
      const listing = readEntries(rel === '' ? treeRoot : join(treeRoot, rel), shownDir);
      for (const e of listing) {
        const path = rel === '' ? e.name : `${rel}/${e.name}`;
        const pathBytes = Buffer.byteLength(path);
        if (pathBytes > pathCap) {
          overlong.push(`dossier cap: ${root}/${path} is a path of ${formatCount(pathBytes)} bytes (max ${formatCount(pathCap)})`);
        }
        entries++;
        const top = path.split('/')[0]!;
        const info = lstatSync(join(treeRoot, path));
        if (info.isDirectory()) {
          folders.push(path);
          stack.push(path);
        } else if (info.isFile()) {
          files.push({ path, bytes: info.size });
        } else {
          issues.push(`dossier: ${root}/${path} is a symbolic link or special file (${root}/ holds plain files and directories only)`);
        }
        if (rel !== '') {
          under.set(top, (under.get(top) ?? 0) + 1);
        }
      }
    }
    issues.push(...overlong.slice(0, 5));
    if (overlong.length > 5) {
      const extra = formatCount(overlong.length - 5);
      issues.push(`dossier cap: ... and ${extra} more paths under ${root}/ over ${formatCount(pathCap)} bytes`);
    }
    if (entries > entryCap) {
      const biggest = [...under].sort((a, b) => b[1] - a[1]).slice(0, 3);
      const most = biggest.map(([top, count]) => `${root}/${top}/ (${formatCount(count)})`);
      const tail = most.length > 0 ? `; the most in ${most.join(', ')}` : '';
      issues.push(`dossier cap: ${root}/ has ${formatCount(entries)} files and directories (max ${formatCount(entryCap)})${tail}`);
    }
    const total = files.reduce((sum, f) => sum + f.bytes, 0);
    if (total > byteCap) {
      const sorted = [...files].sort((a, b) => b.bytes - a.bytes).slice(0, 3);
      const largest = sorted.map((f) => `${root}/${f.path} (${formatCount(f.bytes)} bytes)`);
      issues.push(`dossier cap: ${root}/'s files come to ${formatCount(total)} bytes (max ${formatCount(byteCap)}); the largest: ${largest.join(', ')}`);
    }
    const index = files.find((f) => f.path === 'index.html');
    if (folders.includes('index.html')) {
      issues.push(`dossier: ${root}/index.html is a directory, not the page`);
    } else if (index === undefined) {
      issues.push(`dossier: ${root}/index.html is missing (the page a browser opens, at ${root}/'s root)`);
    } else if (index.bytes > INDEX_HTML_MAX_BYTES) {
      issues.push(`dossier cap: ${root}/index.html is ${formatCount(index.bytes)} bytes (max ${formatCount(INDEX_HTML_MAX_BYTES)})`);
    }
  }

  // screenshots/: its plain files whose names do not start with '.', in
  // name order, as buildDossier reads them.
  const shotsDir = join(dir, 'screenshots');
  const shotCap = Math.min(caps.screenshots?.max ?? DOSSIER_MAX_IMAGES, DOSSIER_MAX_IMAGES);
  const shotByteCap = Math.min(caps.screenshots?.max_bytes ?? DOSSIER_MAX_BYTES, DOSSIER_MAX_BYTES);
  if (!isFolder(shotsDir)) {
    issues.push('dossier: screenshots/ is missing or not a directory (it holds your PNG or JPEG screenshots, the first by name the cover)');
  } else {
    const shots = readEntries(shotsDir, 'screenshots/')
      .filter((e) => e.isFile() && !e.name.startsWith('.'))
      .map((e) => e.name)
      .sort();
    if (shots.length === 0) {
      issues.push('dossier: screenshots/ holds no image (the first by name is the cover)');
    }
    if (shots.length > shotCap) {
      issues.push(`dossier cap: screenshots/ has ${formatCount(shots.length)} files (max ${formatCount(shotCap)}): ${shots.join(', ')}`);
    }
    const pngMagic = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    for (const name of shots) {
      const path = join(shotsDir, name);
      if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) {
        issues.push(`dossier: screenshots/${name}: a name is letters, digits and . _ -, 1 to 128 characters, not starting with . or -`);
      }
      const bytes = lstatSync(path).size;
      if (bytes > shotByteCap) {
        issues.push(`dossier cap: screenshots/${name} is ${formatCount(bytes)} bytes (max ${formatCount(shotByteCap)})`);
      }
      const head = Buffer.alloc(8);
      const fd = openSync(path, 'r');
      try {
        readSync(fd, head, 0, 8, 0);
      } finally {
        closeSync(fd);
      }
      const isPng = head.equals(pngMagic);
      const isJpeg = head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
      if (!isPng && !isJpeg) {
        issues.push(`dossier: screenshots/${name} is neither a PNG nor a JPEG (screenshots/ holds only the images: keep a file such as shots.json beside it)`);
      }
    }
  }
  return issues;
}

// What main.ts prints on stderr when buildDossier refuses: every
// refusal collectRefusals finds, then buildDossier's own words.
function describeRefusal(dir: string, root: 'game' | 'app', caps: DossierCaps, err: Error): string {
  let found: string[] = [];
  try {
    found = collectRefusals(dir, root, caps);
  } catch {
    // A file that went away mid-walk: buildDossier's own words below
    // still name what it refused.
  }
  if (found.length === 0) {
    return `main.ts: no dossier.json written: ${err.message}`;
  }
  const countWord = found.length === 1 ? '1 reason' : `${found.length} reasons`;
  const lines = [
    `main.ts: no dossier.json written: buildDossier refuses this entry (${countWord}):`,
    ...found.map((line) => `  ${line}`),
    `(buildDossier stopped at the first it met: ${err.message})`,
  ];
  return lines.join('\n');
}
