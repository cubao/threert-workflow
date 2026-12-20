import { existsSync, mkdirSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { root } from '../tools/engine.mjs';
import { filename, saveJSON } from '../tools/media.mjs';
import { seconds } from '../shots/cuts.ts';

const read = path => JSON.parse(readFileSync(path, 'utf8'));
export const reviews = join(root, 'reviews');

// Feedback should still be discoverable after clearing the render cache.
export function inbox(folder = reviews) {
  if (!existsSync(folder)) return [];
  const pending = [];
  for (const dir of readdirSync(folder, { withFileTypes: true })) {
    if (!dir.isDirectory()) continue;
    for (const file of readdirSync(join(folder, dir.name))) {
      if (!/^(draft|final|still)-[a-f0-9]{12}\.json$/.test(file)) continue;
      const { shot, version, fps, rounds } = read(join(folder, dir.name, file));
      for (const round of rounds) if (!round.result) pending.push({ shot, version, fps, ...round });
    }
  }
  return pending.sort((a, b) => a.sent.localeCompare(b.sent));
}

export function catalog() {
  const versions = [];
  for (const name of Object.keys(seconds)) {
    const folder = join(root, 'out', name);
    if (!existsSync(folder)) continue;
    for (const id of readdirSync(folder)) {
      if (!/^(draft|final|still)-[a-f0-9]{12}$/.test(id)) continue;
      const file = join(folder, id, 'manifest.json');
      if (!existsSync(file)) continue;
      const m = read(file);
      if (!m.video || m.name !== name || m.id !== id || !existsSync(join(folder, id, 'movie.mp4'))) continue;
      const { fps, count, bundle, profile, created, width, height, spp } = m;
      const framing = m.framing && existsSync(join(folder, id, 'framing.json')) ? m.framing : undefined;
      versions.push({ name, id, fps, count, bundle, profile, created, width, height, spp, framing });
    }
  }
  return versions.sort((a, b) => b.created.localeCompare(a.created));
}

function message(text) {
  if (typeof text !== 'string' || !text.trim() || text.length > 2000) throw Error('请填写 1 至 2000 字的意见');
  return text.trim();
}

// Sent rounds are snapshots. A new note always starts in a separate draft.
export function apply(state, change, version) {
  if (state.revision !== change.revision) throw Error('本页已有更新，请刷新后重试');
  const now = new Date().toISOString();
  switch (change.type) {
    case 'note': {
      const { frame, region } = change;
      if (!Number.isInteger(frame) || frame < 0 || frame >= version.count) throw Error('帧号越界');
      if (region !== null && (!Array.isArray(region) || region.length !== 4 ||
          region.some(v => !Number.isFinite(v) || v < 0 || v > 1) ||
          region[0] >= region[2] || region[1] >= region[3])) throw Error('圈注位置无效');
      state.draft.push({ frame, seconds: frame / version.fps, region, text: message(change.text), replies: [],
        source: ['out', version.name, version.id, 'frames', filename(frame)].join('/') });
      state.approved = null;
      break;
    }
    case 'reply': {
      if (!Number.isInteger(change.index) || !state.draft[change.index]) throw Error('批注已提交或不存在');
      state.draft[change.index].replies.push(message(change.text));
      break;
    }
    case 'ready':
      if (!state.draft.length) throw Error('暂无可提交的批注');
      state.rounds.push({ number: state.rounds.length + 1, sent: now, notes: state.draft });
      state.draft = [];
      break;
    case 'approve':
      if (state.draft.length || state.rounds.some(r => !r.result)) throw Error('请先处理待办意见');
      state.approved = now;
      break;
    case 'reopen':
      state.approved = null;
      break;
    case 'resolve': {
      const round = state.rounds.find(r => r.number === change.number);
      if (!round || round.result) throw Error('反馈轮次不存在或已有回执');
      round.result = { version: change.to, summary: message(change.text), time: now };
      break;
    }
    default: throw Error('未知操作');
  }
  state.revision++;
  return state;
}

export function record(v, change, folder = reviews) {
  const path = join(folder, v.name, v.id + '.json');
  const state = existsSync(path) ? read(path) :
    { shot: v.name, version: v.id, bundle: v.bundle, fps: v.fps, revision: 0, approved: null, draft: [], rounds: [] };
  if (change) {
    apply(state, change, v);
    mkdirSync(join(folder, v.name), { recursive: true });
    saveJSON(path, state);
  }
  return state;
}
