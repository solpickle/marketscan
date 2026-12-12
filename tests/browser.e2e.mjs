import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const mime = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8' };
const server = createServer(async (req, res) => {
  try {
    const pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    const file = resolve(root, pathname === '/' ? 'index.html' : `.${pathname}`);
    if (!file.startsWith(root + sep) && file !== resolve(root, 'index.html')) throw new Error('Invalid path');
    res.writeHead(200, { 'content-type': mime[extname(file)] || 'application/octet-stream', 'cache-control': 'no-store' });
    res.end(await readFile(file));
  } catch { res.writeHead(404); res.end('Not found'); }
});
await new Promise((resolveListen) => server.listen(0, '127.0.0.1', resolveListen));
const browser = await chromium.launch({ headless: true });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()); });
  const base = `http://127.0.0.1:${server.address().port}`;
  await page.goto(base);
  await page.locator('#passphrase').fill('not-the-demo-passcode');
  await page.locator('#unlock-form button').click();
  await page.locator('#unlock-error:not([hidden])').waitFor();
  assert.equal(await page.locator('#dashboard').isVisible(), false, 'wrong password keeps the library hidden');

  const unlock = async () => {
    await page.locator('#passphrase').fill('marketscan-demo');
    await page.locator('#unlock-form button').click();
    await page.locator('#article-list .report-card').first().waitFor();
  };
  await unlock();
  const registry = await (await page.request.get(`${base}/data/reports.json`)).json();
  assert.equal(await page.locator('.report-card').count(), registry.reports.length);
  await page.locator('#search-input').fill('Amic Forging');
  assert.equal(await page.locator('.report-card').count(), 1, 'search indexes all report companies');
  await page.locator('#search-input').fill('');
  await page.getByLabel('Category').selectOption({ label: 'Quarterly review' });
  assert.equal(await page.locator('.report-card').count(), 1, 'category filter');
  await page.getByLabel('Category').selectOption('');
  await page.getByLabel('Tag').selectOption({ label: 'Q2 FY27' });
  assert.equal(await page.locator('.report-card').count(), 1, 'tag filter');
  await page.getByLabel('Tag').selectOption('');

  const cheetah = page.locator('.report-card').filter({ hasText: 'Cheetah_v1' });
  await cheetah.getByRole('button', { name: /Read report/ }).click();
  await page.getByRole('button', { name: /Back to Library/ }).waitFor();
  const report = page.frameLocator('iframe.report-frame');
  await report.getByRole('heading', { name: /Cheetah_v1/ }).waitFor();
  await report.locator('#stats .metric').first().waitFor();
  assert.equal(await report.locator('#stocks tbody tr').count(), 33, 'report dashboard includes 33 companies');
  await report.locator('#marginChart svg').waitFor();
  await report.locator('#annualChart svg').waitFor();
  await report.locator('#cashChart .bar').first().waitFor();
  assert.equal(await page.locator('body').evaluate((el) => el.classList.contains('reading-mode')), true, 'full-screen reading view opens');
  assert.equal(await page.evaluate(() => getComputedStyle(document.body).overflow), 'hidden', 'reading view has no outer scroll area');
  await report.locator('#sort').selectOption('growth');
  const growthRows = report.locator('#stocks tbody tr');
  const firstGrowth = Number(await growthRows.first().locator('td').nth(2).innerText());
  const secondGrowth = Number(await growthRows.nth(1).locator('td').nth(2).innerText());
  assert.ok(firstGrowth >= secondGrowth, 'report dashboard sorting works');
  await report.locator('#tier').selectOption('A');
  const tierRows = await report.locator('#stocks tbody tr td:nth-child(2)').allInnerTexts();
  assert.ok(tierRows.length > 0 && tierRows.every((tier) => tier === 'A'), 'report dashboard tier filter works');
  await report.locator('#tier').selectOption('');
  await report.locator('#search').fill('Aeroflex');
  assert.equal(await report.locator('#stocks tbody tr').count(), 1, 'report dashboard search works');
  await report.locator('#search').fill('');
  await page.getByRole('button', { name: /Back to Library/ }).click();
  await page.locator('#article-list').waitFor();
  await page.getByRole('button', { name: /Read report/ }).first().click();
  await page.goBack();
  await page.locator('#article-list').waitFor();
  await page.reload();
  assert.equal(await page.locator('#dashboard').isVisible(), true, 'unlocked state persists during the browser session');
  for (const width of [360, 390, 430, 768, 1280, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, `library has no horizontal overflow at ${width}px`);
  }
  await page.getByRole('button', { name: /Read report/ }).first().click();
  await page.getByRole('button', { name: /Back to Library/ }).waitFor();
  for (const width of [360, 390, 430, 768, 1280, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, `reader has no horizontal overflow at ${width}px`);
  }
  await page.getByRole('button', { name: 'Lock MarketScan' }).click();
  await page.locator('#lock-screen:not([hidden])').waitFor();
  assert.equal(await page.evaluate(() => sessionStorage.getItem('marketscanUnlocked')), null, 'Lock clears the session flag');

  const direct = await browser.newPage();
  await direct.goto(`${base}/reports/2026-12-10-cheetah-v1-round2-connecting-the-dots.html`);
  await direct.locator('h1').waitFor();
  assert.match(await direct.locator('body').innerText(), /Cheetah_v1/);
  await direct.close();
  assert.deepEqual(errors, [], `browser JavaScript errors: ${errors.join('; ')}`);
  console.log('Chromium passed: casual gate, session unlock/lock, registry filters, report navigation, SVG/table interaction, direct report access and six viewport widths.');
} finally {
  await browser.close();
  await new Promise((resolveClose) => server.close(resolveClose));
}
