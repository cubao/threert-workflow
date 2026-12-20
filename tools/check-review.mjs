// Exercise the production UI against real footage. Review notes go in a disposable directory.
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium } from '../.cache/ThreeRT/node_modules/playwright-core/index.mjs';
import { reviewServer } from '../review.mjs';
import { catalog, record } from '../review/store.mjs';
import { root } from './engine.mjs';

const entries = catalog();
const draft = entries.find(v => v.profile === 'draft' &&
  entries.some(w => w.name === v.name && w.profile === 'final' && w.bundle === v.bundle));
assert(draft, 'Render a draft and final movie from the same shot first');
const final = entries.find(v => v.profile === 'final' && v.name === draft.name && v.bundle === draft.bundle);
const folder = mkdtempSync(join(tmpdir(), 'threert-review-'));
const server = reviewServer(folder);
server.listen(0, '127.0.0.1');
await once(server, 'listening');
const origin = 'http://127.0.0.1:' + server.address().port;
let browser;
try {
  browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : { channel: 'chrome' });
  const p = await browser.newPage({ viewport: { width: 1320, height: 850 } });
  const errors = [];
  p.on('pageerror', e => errors.push(e.message));
  p.setDefaultTimeout(10000);
  const measured = entries.filter(v => v.profile === 'draft' && v.framing)
    .filter((v, i, all) => all.findIndex(w => w.name === v.name) === i);
  for (const v of measured) {
    const item = v.framing.find(c => c.periods.length) ?? v.framing.find(c => c.status !== 'covered');
    if (!item) continue;
    await p.goto(origin + '/?v=' + v.id);
    await p.waitForSelector('#subjects button');
    const button = p.locator('#subjects button').filter({ hasText: item.label }).first();
    await button.click();
    await p.waitForSelector('#measurement');
    assert.equal(+await p.inputValue('#seek'), item.frame);
    assert.equal(new URL(p.url()).searchParams.get('f'), String(item.frame));
    const hasBox = ['inside', 'outside', 'close'].includes(item.status);
    assert.equal(await p.isVisible('#guide'), hasBox);
    const href = await p.getAttribute('#framing-board', 'href');
    const board = await p.request.get(origin + href);
    assert.equal(board.headers()['content-type'], 'image/png');
    const report = await (await p.request.get(origin + href.replace(/png$/, 'json'))).json();
    const check = report.checks.find(c => c.label === item.label);
    if (hasBox) assert((await p.textContent('#distance')).includes(check.worst.px.toFixed(2) + ' px'));
    if (item.periods.length) {
      assert(await button.evaluate(b => b.classList.contains('warning')));
      await p.locator('#current').evaluate(img => img.decode());
      await p.screenshot({ path: join(root, 'out/framing-review.png'), fullPage: true });
      await p.setViewportSize({ width: 390, height: 844 });
      await p.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      await p.screenshot({ path: join(root, 'out/framing-mobile.png'), fullPage: true });
      await p.setViewportSize({ width: 1320, height: 850 });
    }
    await p.keyboard.press(item.frame ? 'ArrowLeft' : 'ArrowRight');
    const next = item.frame ? item.frame - 1 : 1;
    assert.equal(+await p.inputValue('#seek'), next);
    const sample = check.samples[next - check.start];
    if (sample?.margins) assert((await p.textContent('#distance')).includes(sample.px.toFixed(2) + ' px'));
    assert.equal(new URL(p.url()).searchParams.get('guide'), item.label);
    await p.reload();
    await p.waitForSelector('#measurement');
    assert.equal(+await p.inputValue('#seek'), next);
    assert((await p.textContent('#distance')).startsWith(item.label));
    if (v.id === draft.id) {
      await p.selectOption('#compare', final.id);
      assert(!await p.isVisible('#guide'));
      await p.selectOption('#compare', '');
      assert.equal(await p.isVisible('#guide'), !!sample?.margins);
    }
    await p.locator('#seek').press('Home');
    assert.equal(+await p.inputValue('#seek'), 0);
    await p.click('#play');
    await p.waitForSelector('video');
    assert(!await p.isVisible('#guide'));
    await p.waitForFunction(() => document.querySelector('video').ended && document.querySelector('video').hidden,
      null, { timeout: 5000 + v.count / v.fps * 1000 });
    assert.equal(+await p.inputValue('#seek'), v.count - 1);
    await p.click('#hide-guide');
    assert(!await p.isVisible('#guide'));
    assert(!new URL(p.url()).searchParams.has('guide'));
    assert.equal(record(v, null, folder).revision, 0);
    const old = entries.find(w => w.name === v.name && !w.framing);
    if (old) {
      await p.selectOption('#version', old.id);
      assert(!await p.isVisible('#framing'));
    }
  }
  console.log('Checked framing on', measured.length, 'drafts');
  await p.goto(origin + '/?v=' + draft.id + '&f=8');
  await p.waitForSelector('#screen');
  await p.click('#play');
  await p.waitForFunction(() => document.querySelector('video').currentTime > 0.7);
  await p.click('#play');
  assert(Number(await p.inputValue('#seek')) > 8);
  await p.click('#prev');
  await p.selectOption('#compare', final.id);
  await p.waitForFunction(() => document.querySelector('#before').naturalWidth === 960);
  await p.locator('#split input').focus();
  await p.keyboard.press('ArrowLeft');
  assert.equal(await p.inputValue('#split input'), '49');
  await p.reload();
  await p.waitForSelector('#before');
  assert.equal(await p.inputValue('#split input'), '49');
  assert.equal(await p.inputValue('#compare'), final.id);
  await p.selectOption('#compare', '');
  await p.click('#approve');
  await p.waitForSelector('#export');
  await p.click('#export');
  await p.waitForFunction(id => document.querySelector('#version').value === id, final.id);
  await p.selectOption('#version', draft.id);
  await p.click('#approve');
  const rect = await p.locator('#marks').boundingBox();
  await p.mouse.move(rect.x + rect.width * 0.3, rect.y + rect.height * 0.2);
  await p.mouse.down();
  await p.mouse.move(rect.x + rect.width * 0.55, rect.y + rect.height * 0.8, { steps: 4 });
  await p.mouse.up();
  await p.fill('#message', 'Test <em>plain</em> text');
  await p.click('#post');
  await p.waitForSelector('.entry');
  assert.equal(await p.locator('.entry em').count(), 0);
  await p.getByText('回复', { exact: true }).click();
  await p.fill('.entry textarea', 'Reply');
  await p.getByText('保存回复', { exact: true }).click();
  await p.waitForSelector('.entry p');
  await p.reload();
  await p.waitForSelector('#marks ellipse');
  await p.click('#ready');
  await p.waitForSelector('#ready:disabled');
  const note = record(draft, null, folder).rounds[0].notes[0];
  assert.equal(note.replies[0], 'Reply');
  assert(Math.abs(note.region[0] - 0.3) < 0.01);
  await p.click('#next');
  await p.click('#pins button');
  assert.equal(+await p.inputValue('#seek'), note.frame);
  await p.setViewportSize({ width: 390, height: 844 });
  assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  mkdirSync(join(root, 'out'), { recursive: true });
  await p.screenshot({ path: join(root, 'out/mobile.png'), fullPage: true });
  assert.deepEqual(errors, []);
  console.log('PASS', draft.name, 'play, seek, compare, approve, export, annotate, reply, reload, submit, mobile');
} finally {
  await browser?.close();
  server.close();
  rmSync(folder, { recursive: true, force: true });
}
