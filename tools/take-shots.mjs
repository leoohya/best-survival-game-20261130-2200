// Take Ember Hollow's screenshots honestly: serve game/, open each ?shot=
// scene in headless Chromium at 1280x720, wait for the game's own
// __shotReady flag (two painted frames of the staged scene), and save the
// frame as a JPEG. Run from the repo root: node tools/take-shots.mjs
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { join } from 'node:path';

const require = createRequire('/home/hatch/workspace/lemo-opuscar/node_modules/playwright-core/package.json');
const { chromium } = require('playwright-core');

const ROOT = new URL('..', import.meta.url).pathname;
const shots = JSON.parse(readFileSync(join(ROOT, 'shots.json'), 'utf8'));

const server = spawn('node', ['serve.ts', '--port', '8123'], { cwd: ROOT, stdio: 'pipe' });
await new Promise((resolve) => setTimeout(resolve, 1200));

try {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('pageerror', (error) => console.error('PAGE ERROR:', error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') console.error('CONSOLE ERROR:', message.text());
  });
  for (const shot of shots) {
    await page.goto(`http://127.0.0.1:8123/${shot.query}`, { waitUntil: 'load' });
    await page.waitForFunction(() => window.__shotReady === true, { timeout: 15000 });
    await page.screenshot({ path: join(ROOT, 'screenshots', shot.name), type: 'jpeg', quality: 82 });
    console.log('saved', shot.name);
  }
  await browser.close();
} finally {
  server.kill();
}
console.log('done');
