import { after, before, test } from 'node:test';
import { existsSync } from 'node:fs';
import { once } from 'node:events';
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { village } from '../../dist-dev/content/village.js';
import { encounter, attack } from '../../dist-dev/src/game/combat.js';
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
  test(`Select, train and inspect Info at ${width} × ${height}`, async (t) => {
    const { page, tap } = await phone(t, width, height);
    const columns = await page
      .locator('.village-actions')
      .first()
      .evaluate((grid) => getComputedStyle(grid).gridTemplateColumns.split(' ').length);
    assert.equal(columns, 2);
    await tap('Woodshed');
    await page.getByText('Requires Home II.').waitFor();
    await tap('Close');
    await tap('Home I');
    await tap('Add to plan');
    await tap('Prep');
    assert(await page.locator('footer').isHidden());
    await tap('Lift');
    await page.locator('.comparison').getByText('With training').waitFor();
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
    await page.getByRole('button', { name: 'View plan', exact: true }).waitFor();
  });
}

test('Settings dismiss and the dev toggle unlocks target controls', async (t) => {
  const { page, tap } = await phone(t, 360, 740);
  const settings = page.locator('.village-settings');
  const summary = settings.locator('summary');
  await summary.tap();
  await tap('Prep');
  assert.equal(await settings.getAttribute('open'), null);
  await summary.tap();
  await page.keyboard.press('Escape');
  assert.equal(await settings.getAttribute('open'), null);
  await summary.tap();
  await page.getByLabel('Unlock all QoL').check();
  await page.getByRole('heading', { name: 'Bloodlines' }).tap();
  await tap('Lift');
  assert(await page.getByRole('button', { name: 'Target', exact: true }).isVisible());
  await summary.tap();
  await page.getByLabel('Unlock all QoL').uncheck();
  await page.getByRole('heading', { name: 'Bloodlines' }).tap();
  await tap('Lift');
  assert(await page.getByRole('button', { name: 'Target', exact: true }).isHidden());
});

test('Add, train and start from Plan without moving the controls', async (t) => {
  const state = newWorld(village);
  state.life.modifier = 1;
  const { page, tap } = await phone(t, 320, 568, state);
  await page.locator('.village-settings summary').tap();
  await page.getByLabel('Speed ×100').check();
  await tap('Home I');
  assert(await page.getByRole('button', { name: 'Start', exact: true }).isHidden());
  assert(await page.getByText('Work breakdown', { exact: true }).isVisible());
  assert(await page.locator('.time-breakdown').isHidden());
  await page.getByText('Work breakdown', { exact: true }).tap();
  assert(await page.locator('.time-breakdown').isVisible());
  await tap('Add to plan');
  assert(await page.locator('footer').isHidden());
  const play = page.getByRole('button', { name: 'Train', exact: true });
  const start = page.getByRole('button', { name: 'Start Home I', exact: true });
  const controlPosition = await start.boundingBox();
  await page.locator('.plan-forecast').getByText('Train first').waitFor();
  await tap('Prep');
  await tap('Plan');
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await tap('Train');
  await page.getByText('Training complete.').waitFor();
  assert(await play.isDisabled());
  assert.deepEqual(await start.boundingBox(), controlPosition);
  await tap('Start Home I');
  await page.locator('#active-title').getByText('Home I', { exact: true }).waitFor();
  assert.equal(
    await page.getByRole('button', { name: 'Plan', exact: true }).getAttribute('aria-current'),
    'true',
  );
  assert(await page.getByRole('button', { name: 'Start Home I', exact: true }).isDisabled());
});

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
  assert.equal(buttons.length, 3);
  assert.equal(new Set(buttons.map((b) => b.y)).size, 1);
  assert(buttons.every((b) => b.width >= 44 && b.height >= 44));
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await tap('Plan target');
  await tap('Start Training ground I');
  await page.locator('#plan-controls').waitFor({ state: 'hidden' });
  await tap('Build');
  await tap('Training ground II');
  await page.locator('#action-title').getByText('Training ground II').waitFor();
});

test('Changing the default keeps work paused and preserves partial work across reload', async (t) => {
  const { page, tap } = await phone(t, 360, 740);
  await tap('Home I');
  await tap('Add to plan');
  await tap('Start Home I');
  await page.waitForFunction(() => document.querySelector('#active-progress').value > 0);
  await tap('Pause');
  const progress = await page.locator('#active-progress').evaluate((bar) => bar.value);
  await tap('Prep');
  await tap('Set default gold · Farm work');
  assert(await page.getByRole('button', { name: 'Resume' }).isVisible());
  await page.reload();
  assert.equal(await page.locator('#active-progress').evaluate((bar) => bar.value), progress);
  await tap('Prep');
  assert.equal(
    await page
      .getByRole('button', { name: 'Default gold · Farm work', exact: true })
      .getAttribute('aria-pressed'),
    'true',
  );
  await tap('Resume');
  await page.waitForFunction((before) => document.querySelector('#active-progress').value > before, progress);
});

test('Recruiting compares a building, then follows the plan', async (t) => {
  const { page, tap } = await phone(t, 320, 568);
  await tap('Prep');
  await tap('Helper');
  await page.locator('.project-preview select').selectOption('workshop');
  await page.getByLabel('Recruit method').selectOption('F');
  assert.equal(await page.locator('.project-preview select').inputValue(), 'workshop');
  await tap('Close');
  await tap('Build');
  await tap('Home I');
  await tap('Add to plan');
  await tap('Prep');
  await tap('Helper');
  await page.locator('.comparison').getByText('With hire').waitFor();
  assert.equal(await page.locator('.project-preview select').count(), 0);
  assert(await page.locator('.comparison').evaluate((row) => row.scrollWidth <= row.clientWidth));
});

test('Spring is a direct scouting detour and the selected house stays ready', async (t) => {
  const { page, tap } = await phone(t, 320, 568);
  await tap('Home I');
  await tap('Add to plan');
  await tap('Start Home I');
  await page.waitForFunction(() => document.querySelector('#active-progress').value > 0);
  await tap('Explore');
  await tap('Spring');
  assert(await page.getByRole('button', { name: 'Add to plan', exact: true }).isHidden());
  await tap('Scout');
  await page.locator('#active-title').getByText('Spring', { exact: true }).waitFor();
  await tap('Plan');
  assert(await page.getByRole('button', { name: 'Start Home I', exact: true }).isEnabled());
  await tap('Start Home I');
  await page.locator('#active-title').getByText('Home I', { exact: true }).waitFor();
  assert(await page.locator('#active-progress').evaluate((bar) => bar.value > 0));
});

test('Select a craft, keep the same project controls, and clear the row when it finishes', async (t) => {
  const state = newWorld(village);
  state.city.levels.bench = 1;
  const { page, tap } = await phone(t, 360, 740, state);
  await page.locator('.village-settings summary').tap();
  await page.getByLabel('Speed ×100').check();
  await tap('Prep');
  const craft = village.activities.axe.title;
  await tap(craft);
  await tap('Add to plan');
  assert(await page.locator('#plan-next').getByText(craft, { exact: true }).isVisible());
  await tap('Start ' + craft);
  await page.locator('#plan-controls').waitFor({ state: 'hidden' });
  await tap('Prep');
  assert(await page.getByRole('button', { name: 'Equip ' + craft, exact: true }).isVisible());
});

test('Flee and latest turn stay visible after a long fight', async (t) => {
  const state = newWorld(village);
  encounter(village, state, 'spar');
  for (let i = 0; i < 11; i++) attack(village, state, () => 1);
  attack(village, state, () => 0);
  const { page, tap } = await phone(t, 320, 568, state);
  const flee = page.getByRole('button', { name: 'Flee' });
  const { y, height } = await flee.boundingBox();
  assert(y >= 0 && y + height < 568);
  assert.equal(await page.locator('.combat-log li').first().innerText(), state.life.combat.events.at(-1));
  await tap('Flee');
  await page.getByRole('button', { name: 'Build', exact: true }).waitFor();
});

test('A blocked plan order can be reordered without shifting the footer or the row controls', async (t) => {
  const state = newWorld(village);
  state.plan = [{ id: 'woodshed', mode: 'P' }, { id: 'home', mode: 'P' }];
  const { page, tap } = await phone(t, 320, 568, state);
  assert.deepEqual(await page.locator('#tabs button').allTextContents(), ['Build', 'Explore', 'Prep', 'Plan', 'Info']);
  await tap('Plan');
  const footer = page.locator('#plan-start');
  const start = await footer.boundingBox();
  assert(await footer.isDisabled());
  const rowButtons = () => page.locator('.plan-row').first().getByRole('button').evaluateAll(
    (buttons) => buttons.map((button) => {
      const { x, width } = button.getBoundingClientRect();
      return { x, width };
    }),
  );
  const columns = await rowButtons();
  const up = page.getByRole('button', { name: 'Move Home I up' });
  await up.focus();
  await up.press('Enter');
  assert(await footer.isEnabled());
  assert.deepEqual(await footer.boundingBox(), start);
  assert.deepEqual(await rowButtons(), columns);
  assert.equal(await page.evaluate(() => document.activeElement?.textContent), 'Home I');
});

test('Progression report filters and timing fit a small phone', async (t) => {
  if (!existsSync('dist-dev/temp/analysis/progression/index.html')) return t.skip('No temporary report');
  const { page } = await phone(t, 320, 568);
  await page.goto(url + '/balance/');
  await page.waitForURL('**/temp/analysis/progression/');
  const entries = page.locator('#events tr');
  await entries.first().waitFor();
  const first = await entries.count();
  assert(first > 20);
  await page.selectOption('#type', 'all');
  assert((await entries.count()) > first);
  await page.fill('#search', 'Guild founded');
  assert.equal(await entries.count(), 1);
  const finish = () => entries.first().locator('td').first().textContent();
  const initial = await finish();
  await page.selectOption('#delay', '3');
  assert.notEqual(await finish(), initial);
  await page.selectOption('#route', 'Builder');
  assert.equal(await entries.count(), 1);
  await page.fill('#search', '');
  await page.selectOption('#stage', 'Plateau');
  assert((await entries.count()) > 0);
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
});

test('Short landscape keeps the target field, pin comparison, header and tabs reachable', async (t) => {
  const state = newWorld(village);
  state.plan = [{ id: 'home', mode: 'P' }];
  state.city.mastery['train.str'] = 40;
  const { page, tap } = await phone(t, 568, 320, state);
  await tap('Prep');
  await tap('Lift');
  await tap('Target');
  await page.getByLabel('Target level').fill('5');
  for (const selector of [
    '.mast',
    '#routine',
    '#tabs',
    '.comparison',
    '#action-details',
    '#action-buttons',
  ]) {
    const box = await page.locator(selector).boundingBox();
    assert(
      box &&
        box.width > 0 &&
        box.y >= 0 &&
        box.x >= 0 &&
        box.x + box.width <= 568 &&
        box.y + box.height <= 320,
      selector,
    );
  }
  await tap('Start to target');
  assert(await page.locator('footer').isVisible());
  await tap('Build');
  assert(await page.locator('footer').isHidden());
  assert(await page.getByRole('button', { name: 'Pause' }).isVisible());
});
