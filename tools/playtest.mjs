// Interactive playtest: open the game as a player would, press Enter,
// walk, gather, build, and confirm the loop runs with no errors. Run
// from the repo root: node tools/playtest.mjs
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';

const require = createRequire('/home/hatch/workspace/lemo-opuscar/node_modules/playwright-core/package.json');
const { chromium } = require('playwright-core');

const PORT = 8124;
const server = spawn('node', ['serve.ts', '--port', String(PORT)], {
  cwd: new URL('..', import.meta.url).pathname,
  stdio: 'pipe',
});
await new Promise((resolve) => setTimeout(resolve, 1200));

try {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const problems = [];
  page.on('pageerror', (error) => problems.push('PAGE ERROR: ' + error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') problems.push('CONSOLE: ' + message.text());
  });
  await page.goto(`http://127.0.0.1:${PORT}/?seed=11`, { waitUntil: 'load' });
  await page.waitForTimeout(1500);
  // Start the game.
  await page.keyboard.press('Enter');
  await page.waitForTimeout(500);
  // Walk around for a while: right, then up.
  await page.keyboard.down('KeyD');
  await page.waitForTimeout(1500);
  await page.keyboard.up('KeyD');
  await page.keyboard.down('KeyW');
  await page.waitForTimeout(1200);
  await page.keyboard.up('KeyW');
  // Hold E to gather whatever is near, then try to build.
  await page.keyboard.down('KeyE');
  await page.waitForTimeout(4000);
  await page.keyboard.up('KeyE');
  await page.keyboard.press('Digit1');
  await page.waitForTimeout(300);
  await page.keyboard.press('Digit3');
  await page.waitForTimeout(300);
  await page.keyboard.press('KeyQ');
  await page.waitForTimeout(500);
  // Swing at the mouse position.
  await page.mouse.move(700, 300);
  await page.mouse.click(700, 300);
  await page.waitForTimeout(500);
  // Pause and resume.
  await page.keyboard.press('KeyP');
  await page.waitForTimeout(400);
  await page.keyboard.press('KeyP');
  await page.waitForTimeout(2000);
  const state = await page.evaluate(() => {
    const status = document.getElementById('status');
    return { status: status ? status.textContent : null, shotReady: window.__shotReady };
  });
  console.log('status text:', JSON.stringify(state.status));
  console.log('errors:', problems.length === 0 ? 'none' : problems.join('\n'));
  await page.screenshot({ path: 'screenshots/.playtest-check.jpg', type: 'jpeg', quality: 80 });
  await browser.close();
} finally {
  server.kill();
}
console.log('playtest done');
