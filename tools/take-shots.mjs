// Take Ember Hollow's screenshots honestly: serve game/, open every
// ?shot= scene in headless Chromium at 1280x720, wait for the game's
// own __shotReady flag (two painted frames of the staged scene), and
// save the frame as a JPEG. Run from the repo root:
// node tools/take-shots.mjs
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { join } from 'node:path';

const cjsRequire = createRequire('/home/hatch/workspace/lemo-opuscar/node_modules/playwright-core/package.json');
const { chromium } = cjsRequire('playwright-core');

const ROOT = new URL('..', import.meta.url).pathname;
const PORT = 8123;
const manifest = JSON.parse(readFileSync(join(ROOT, 'shots.json'), 'utf8'));

const server = spawn('node', ['serve.ts', '--port', String(PORT)], { cwd: ROOT, stdio: 'pipe' });
await new Promise((resolve) => setTimeout(resolve, 1200));

try {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('pageerror', (error) => console.error('PAGE ERROR:', error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') {
      console.error('CONSOLE ERROR:', message.text());
    }
  });
  for (const shot of manifest) {
    const url = `http://127.0.0.1:${PORT}/${shot.query}`;
    await page.goto(url, { waitUntil: 'load' });
    await page.waitForFunction(() => window.__shotReady === true, { timeout: 15000 });
    const target = join(ROOT, 'screenshots', shot.name);
    await page.screenshot({ path: target, type: 'jpeg', quality: 82 });
    console.log('saved', shot.name);
  }
  await browser.close();
} finally {
  server.kill();
}
console.log('done');
