// Playtest + screenshots for THE UNPAINTING.
import { chromium } from 'playwright-core';
import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';

const ENTRY = '/home/hatch/workspace/makefun/point-click-game-entry';
const PORT = 8902;
const SHELL = '/home/hatch/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell';

const server = spawn('node', ['serve.ts', '--port', String(PORT)], { cwd: ENTRY, stdio: 'pipe' });
await new Promise((r) => setTimeout(r, 1200));

const browser = await chromium.launch({ executablePath: SHELL, args: ['--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${m.text()}`); });
page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
page.on('requestfailed', (r) => errors.push(`requestfailed: ${r.url()}`));

try {
  // 1. Fresh load: dialogue, inventory with 2 objects, 6 studio hotspots.
  await page.goto(`http://localhost:${PORT}/`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(800);
  let st = await page.evaluate(() => window.__debugState());
  console.log('fresh:', JSON.stringify(st));

  // 2. Click the cat (545, 460) -> un-painted, key revealed.
  await page.mouse.click(545, 460);
  await page.waitForTimeout(1200);
  st = await page.evaluate(() => window.__debugState());
  console.log('after cat:', JSON.stringify(st));

  // 3. Click the revealed key (545, 500) -> Brass Key in inventory.
  await page.mouse.click(545, 500);
  await page.waitForTimeout(400);
  st = await page.evaluate(() => window.__debugState());
  console.log('after key:', JSON.stringify(st));

  // 4. Click the door (1220, 280) -> travel to garden.
  await page.mouse.click(1220, 280);
  await page.waitForTimeout(400);
  st = await page.evaluate(() => window.__debugState());
  console.log('after door:', JSON.stringify(st));

  // 5. Keyboard: Tab then Enter on the sun hotspot? Just verify no errors on keys.
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(400);
  st = await page.evaluate(() => window.__debugState());
  console.log('after tab+enter:', JSON.stringify(st));

  // 6. Staged shots -> real screenshots, using shots.json as the source of truth.
  const shots = JSON.parse(readFileSync(`${ENTRY}/shots.json`, 'utf8'));
  for (const { name, query } of shots) {
    await page.goto(`http://localhost:${PORT}/${query}`, { waitUntil: 'networkidle' });
    await page.waitForFunction(() => window.__shotReady === true, null, { timeout: 30000 });
    await page.waitForTimeout(300);
    await page.screenshot({ path: `${ENTRY}/screenshots/${name}`, type: 'jpeg', quality: 82 });
    console.log('shot saved:', name);
  }
} finally {
  await browser.close();
  server.kill();
}

console.log('ERRORS:', errors.length ? errors.join('\n') : 'none');
process.exit(errors.length ? 1 : 0);
