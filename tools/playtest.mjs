// Hands-on playtest: open the game the way a player would, press
// Enter, stroll, gather, build, and check the loop runs with no
// errors at all. Run from the repo root: node tools/playtest.mjs
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';

const cjsRequire = createRequire('/home/hatch/workspace/lemo-opuscar/node_modules/playwright-core/package.json');
const { chromium } = cjsRequire('playwright-core');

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
    if (message.type() === 'error') {
      problems.push('CONSOLE: ' + message.text());
    }
  });
  await page.goto(`http://127.0.0.1:${PORT}/?seed=11`, { waitUntil: 'load' });
  await page.waitForTimeout(1500);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(500);
  await page.keyboard.down('KeyD');
  await page.waitForTimeout(1500);
  await page.keyboard.up('KeyD');
  await page.keyboard.down('KeyW');
  await page.waitForTimeout(1200);
  await page.keyboard.up('KeyW');
  await page.keyboard.down('KeyE');
  await page.waitForTimeout(4000);
  await page.keyboard.up('KeyE');
  await page.keyboard.press('Digit1');
  await page.waitForTimeout(300);
  await page.keyboard.press('Digit3');
  await page.waitForTimeout(300);
  await page.keyboard.press('KeyQ');
  await page.waitForTimeout(500);
  await page.mouse.move(700, 300);
  await page.mouse.click(700, 300);
  await page.waitForTimeout(500);
  await page.keyboard.press('KeyP');
  await page.waitForTimeout(400);
  await page.keyboard.press('KeyP');
  await page.waitForTimeout(2000);
  const state = await page.evaluate(() => {
    const status = document.getElementById('status');
    const text = status ? status.textContent : null;
    return { status: text, shotReady: window.__shotReady };
  });
  console.log('status text:', JSON.stringify(state.status));
  const errorReport = problems.length === 0 ? 'none' : problems.join('\n');
  console.log('errors:', errorReport);
  await page.screenshot({ path: 'screenshots/.playtest-check.jpg', type: 'jpeg', quality: 80 });
  await browser.close();
} finally {
  server.kill();
}
console.log('playtest done');
