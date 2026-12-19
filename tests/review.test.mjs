import { test } from 'node:test';
import assert from 'node:assert/strict';
import { apply } from '../review/store.mjs';

const v = { name: 'camera', id: 'draft-abc', count: 96, fps: 24 };
const init = () => ({ revision: 0, draft: [], rounds: [] });
const note = { type: 'note', revision: 0, text: ' lighten ', frame: 12, region: [0.3, 0.2, 0.9, 0.8] };

test('snapshot a discussion and keep follow-up drafts separate', () => {
  const state = apply(init(), note, v);
  assert.throws(() => apply(state, note, v), /刷新/);
  apply(state, { type: 'reply', revision: 1, index: 0, text: 'only glass' }, v);
  apply(state, { type: 'ready', revision: 2 }, v);
  apply(state, { ...note, revision: 3, frame: 0 }, v);
  const [first] = state.rounds[0].notes;
  assert.equal(first.seconds, 0.5);
  assert.equal(first.source, 'out/camera/draft-abc/frames/00012.png');
  assert.deepEqual(first.replies, ['only glass']);
  assert.equal(state.draft.length, 1);
  assert.throws(() => apply(state, { type: 'approve', revision: 4 }, v));
});

test('reject malformed notes and empty submissions', () => {
  for (const field of [{ frame: 96 }, { frame: 0.5 }, { text: '' }, { region: [0, 0, 1, 2] },
    { region: [0.5, 0.2, 0.1, 0.8] }, { type: 'ready' }])
    assert.throws(() => apply(init(), { ...note, ...field }, v));
});

test('inbox ignores drafts, retains unanswered rounds without media, and clears resolved work', async t => {
  const { inbox, record } = await import('../review/store.mjs');
  const { mkdtempSync, rmSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const { join } = await import('node:path');
  const dir = mkdtempSync(join(tmpdir(), 'review-test-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const shot = { ...v, id: 'draft-000000000001' };
  record(shot, note, dir);
  assert.deepEqual(inbox(dir), []);
  record(shot, { type: 'ready', revision: 1 }, dir);
  assert.equal(inbox(dir)[0].notes[0].frame, 12);
  record(shot, { type: 'resolve', revision: 2, number: 1, to: 'draft-000000000002', text: 'Adjusted' }, dir);
  assert.deepEqual(inbox(dir), []);
  assert.equal(record(shot, null, dir).rounds[0].result.summary, 'Adjusted');
});
