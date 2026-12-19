import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import pngjs from '../.cache/ThreeRT/node_modules/pngjs/lib/png.js';
import { filename, keyframes, pixels } from '../tools/media.mjs';
import { render } from '../render.mjs';

test('board spans both endpoints, rejects out-of-bounds render requests', async () => {
  assert.deepEqual(keyframes(96), [0, 19, 38, 57, 76, 95]);
  assert.equal(filename(38), '00038.png');
  for (const args of [['camera', 'draft', '96'], ['camera', 'draft', '-1'], ['camera', 'typo'], ['../etc']])
    await assert.rejects(render(...args), /Usage/);
});

test('failure on blank, corrupt and incorrectly sized frames', t => {
  const tmp = mkdtempSync(join(tmpdir(), 'threert-media-'));
  t.after(() => rmSync(tmp, { recursive: true, force: true }));
  const path = join(tmp, 'test.png');
  const size = { width: 4, height: 4 };
  const img = new pngjs.PNG(size);
  img.data.fill(0);
  writeFileSync(path, pngjs.PNG.sync.write(img));
  assert.throws(() => pixels(path, size), /Blank/);
  assert.throws(() => pixels(path, { ...size, width: 8 }), /dimensions/);
  img.data[0] = 255;
  writeFileSync(path, pngjs.PNG.sync.write(img));
  assert.equal(pixels(path, size).pixelHash.length, 64);
  writeFileSync(path, 'bad');
  assert.throws(() => pixels(path, size));
});
