import { after, before, test } from 'node:test';
import { once } from 'node:events';
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { village } from '../../dist-dev/content/village.js';
import { newWorld } from '../../dist-dev/src/game/state.js';
import { createPreviewServer } from '../../scripts/preview.mjs';

let server, browser, url;
before(async () => {
  server = await createPreviewServer(true);
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  url = 'http://127.0.0.1:' + server.address().port;
  const channel = process.env.BLOODLINES_BROWSER || (process.platform === 'win32' ? 'msedge' : 'chrome');
  browser = await chromium.launch({ channel });
});
after(async () => {
  await browser?.close();
  server?.close();
});

async function phone(t, width, height, seed) {
  const page = await browser.newPage({ viewport: { width, height }, isMobile: true, hasTouch: true });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  t.after(async () => {
    await page.close();
    assert.deepEqual(errors, []);
  });
  page.setDefaultTimeout(5000);
  if (seed)
    await page.addInitScript(
      (state) => localStorage.setItem('bloodlines-content1-dev', JSON.stringify(state)),
      seed,
    );
  await page.goto(url);
  const tap = (name) => page.getByRole('button', { name, exact: true }).tap();
  return { page, tap };
}

for (const [width, height] of [
  [320, 568],
  [360, 740],
]) {
  test(`Pin, train and inspect Info at ${width} × ${height}`, async (t) => {
    const { page, tap } = await phone(t, width, height);
    await tap('Woodshed');
    await page.getByText('Requires Home II.').waitFor();
    await tap('Close');
    await tap('Home I');
    await tap('Pin');
    await tap('Actions');
    assert(await page.locator('footer').isHidden());
    await tap('Lift');
    await page.locator('.comparison').getByText('Home I').waitFor();
    await page.getByText('+1 level ≈ 3 mo', { exact: true }).waitFor();
    await tap('+1 level');
    await page.getByText('+1 level ≈ 6 mo', { exact: true }).waitFor();
    assert(await page.locator('footer').isVisible());
    assert(await page.locator('#pause').isHidden());
    await tap('Info');
    assert(await page.locator('footer').isHidden());
    assert.equal(await page.locator('.hero-stat').count(), 5);
    await tap('Logs');
    await page.locator('#screen').getByText('STR Lv 2').waitFor();
    await tap('Glossary');
    assert.equal(await page.locator('.combat-badge').count(), 5);
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await page.reload();
    await page.getByRole('button', { name: 'Home I', exact: true }).waitFor();
    await tap('Home I');
    await page.getByRole('button', { name: 'Unpin', exact: true }).waitFor();
  });
}

test('Target controls fit beside the project and advance to its next level', async (t) => {
  const state = newWorld(village);
  state.city.mastery.training = 40;
  state.city.progress.training = village.activities.training.effort(1) - 0.01;
  const { page, tap } = await phone(t, 320, 568, state);
  await tap('Training ground I');
  await tap('Target');
  await page.getByLabel('Last level').fill('1');
  const buttons = await page
    .locator('.action-head button:visible')
    .evaluateAll((nodes) =>
      nodes.map((node) => ({ y: node.offsetTop, width: node.offsetWidth, height: node.offsetHeight })),
    );
  assert.equal(buttons.length, 4);
  assert.equal(new Set(buttons.map((b) => b.y)).size, 1);
  assert(buttons.every((b) => b.width >= 44 && b.height >= 44));
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await tap('Start to target');
  await page.locator('#action-title').getByText('Training ground II').waitFor();
});

test('Changing the default keeps work paused and preserves partial work across reload', async (t) => {
  const { page, tap } = await phone(t, 360, 740);
  await tap('Home I');
  await tap('Start');
  await page.waitForFunction(() => document.querySelector('#active-progress').value > 0);
  await tap('Pause');
  const progress = await page.locator('#active-progress').evaluate((bar) => bar.value);
  await tap('Actions');
  await tap('Set default gold · Farm work');
  assert(await page.getByRole('button', { name: 'Resume' }).isVisible());
  await page.reload();
  assert.equal(await page.locator('#active-progress').evaluate((bar) => bar.value), progress);
  await tap('Actions');
  assert.equal(
    await page
      .getByRole('button', { name: 'Default gold · Farm work', exact: true })
      .getAttribute('aria-pressed'),
    'true',
  );
  await tap('Resume');
  await page.waitForFunction((before) => document.querySelector('#active-progress').value > before, progress);
});

test('Recruiting compares the selected project, then follows a pin', async (t) => {
  const { page, tap } = await phone(t, 320, 568);
  await tap('Helper');
  await page.locator('.project-preview select').selectOption('workshop');
  await page.getByLabel('Recruit method').selectOption('F');
  assert.equal(await page.locator('.project-preview select').inputValue(), 'workshop');
  await tap('Close');
  await tap('Home I');
  await tap('Pin');
  await tap('Close');
  await tap('Helper');
  await page.locator('.comparison').getByText('Home I').waitFor();
  assert.equal(await page.locator('.project-preview select').count(), 0);
  assert(await page.locator('.comparison').evaluate((row) => row.scrollWidth <= row.clientWidth));
});
