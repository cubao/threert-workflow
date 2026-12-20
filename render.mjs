import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, statfsSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { bundleGame } from './.cache/ThreeRT/tools/bundle-game.ts';
import { checkEngine, engine, output, renderer, revision, root } from './tools/engine.mjs';
import { encode, filename, frames, hash, keyframes, pixels, saveJSON, sheet } from './tools/media.mjs';
import { framing } from './tools/framing.mjs';
import { describe, framingBoard } from './tools/framing-board.mjs';
import { fps, seconds } from './shots/cuts.ts';

const profiles = {
  draft: { width: 480, height: 270, spp: 6, preset: 'preview' },
  final: { width: 960, height: 540, spp: 24, preset: 'preview' },
  still: { width: 1920, height: 1080, spp: 48, preset: 'cinematic' },
};

if (import.meta.main) await render(...process.argv.slice(2));

export async function render(name, profile = 'draft', action = 'board') {
  const count = seconds[name] * fps;
  if (!Object.hasOwn(seconds, name) || !Object.hasOwn(profiles, profile) ||
      !(['stats', 'framing', 'board', 'movie', 'seek'].includes(action) || (/^\d+$/.test(action) && +action < count))) {
    throw Error('Usage: node render.mjs <' + Object.keys(seconds).join('|') + '> [draft|final|still] [stats|framing|board|movie|seek|frame number]');
  }
  checkEngine();
  const lock = join(root, '.cache/render.pid');
  try {
    writeFileSync(lock, String(process.pid), { flag: 'wx' });
  } catch (e) {
    if (e.code !== 'EEXIST') throw e;
    throw Error('Render locked by PID ' + readFileSync(lock, 'utf8') + '. Check that process before removing ' + lock);
  }
  try {
    return await run(name, profile, action, count);
  } finally {
    rmSync(lock, { force: true });
  }
}

async function run(name, profile, action, count) {
  const presets = join(engine, 'presets');
  const bundle = join(root, '.cache/shot.js');
  await bundleGame(join(root, 'shots', name + '.ts'), bundle);
  const stats = JSON.parse(output(renderer, 'stats', bundle, '--seed', '42', '--presets', presets, '--assets', root));
  console.log(name, stats);
  if (!stats.triangles || !stats.info.frame) throw Error('Missing geometry or frame script');
  if (stats.objects > 2000 || stats.triangles > 1e6 || stats.instances > 10000)
    console.warn('Review scene cost before increasing the resolution.');
  const binaries = { renderer: hash(readFileSync(renderer)), bundle: hash(readFileSync(bundle)) };
  const settings = p => ({ ...profiles[p], denoise: true, seed: 42 });
  const specification = p => ({ name, profile: p, ...settings(p), fps, count, revision, ...binaries });
  const version = p => p + '-' + hash(JSON.stringify(specification(p))).slice(0, 12);
  if (process.env.REVIEWED_DRAFT && process.env.REVIEWED_DRAFT !== version('draft'))
    throw Error('试片与当前代码或引擎不一致，请先生成新试片并确认。');
  const spec = specification(profile);
  const quality = settings(profile);
  const id = version(profile);
  const history = join(root, 'out', name);
  if (existsSync(history)) {
    const previous = readdirSync(history).filter(d => d.startsWith(profile + '-') && d !== id)
      .map(d => join(history, d, 'manifest.json')).filter(existsSync)
      .map(file => JSON.parse(readFileSync(file, 'utf8'))).sort((a, b) => b.created.localeCompare(a.created))[0];
    if (previous) {
      const keys = ['objects', 'geometries', 'materials', 'triangles', 'instances', 'textures'];
      console.log('Change since', previous.id, Object.fromEntries(keys.map(k => [k, stats[k] - previous.stats[k]])));
    }
  }
  if (action === 'stats') return;
  const dir = join(root, 'out', name, id);
  const folder = join(dir, 'frames');
  mkdirSync(folder, { recursive: true });
  console.log(relative(root, dir));
  const path = join(dir, 'manifest.json');
  const manifest = existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) :
    { ...spec, id, stats, created: new Date().toISOString(), frames: {} };
  const asset = i => join(folder, filename(i));
  const inspect = ['framing', 'board', 'movie'].includes(action);
  const report = inspect ? await framing({ ...spec, id }) : null;
  if (report) {
    console.log('构图检查 · ' + count + ' 帧');
    for (const check of report.checks) {
      const { label, text, periods } = describe(check);
      console.log(' ', label, text, ...periods);
    }
  } else if (action === 'framing') throw Error(name + ' 没有构图检查对象，请用 watch 标记主体。');
  const wanted = action === 'movie' ? frames(count) :
    action === 'board' ? [...new Set([...keyframes(count), ...(report?.picks ?? [])])] :
    action === 'framing' ? report.picks :
    action === 'seek' ? [count - 1, 0, Math.floor(count / 2), count - 1, 0] : [+action];
  const todo = wanted.filter(i => action === 'seek' || !manifest.frames[i] || !existsSync(asset(i)) ||
    hash(readFileSync(asset(i))) !== manifest.frames[i].sha256);
  const { bsize, bavail } = statfsSync(dir);
  const budget = quality.width * quality.height * 5 * todo.length;
  console.log(todo.length, 'to render,', wanted.length - todo.length, 'cached,', Math.ceil(budget / 2 ** 20), 'MiB frame budget');
  if (bsize * bavail < budget + 512 * 2 ** 20) throw Error('Low disk space');

  // One warm native process per batch. Flush the manifest between batches for resumption.
  for (let start = 0; start < todo.length; start += 12) {
    const jobs = todo.slice(start, start + 12).map((i, j) => ({
      id: i, game: bundle, assets: root, time: i / fps, out: join(dir, 'tmp-' + j + '.png'), ...quality,
    }));
    const log = execFileSync(renderer, ['serve', '--presets', presets, '--assets', root], {
      encoding: 'utf8', input: jobs.map(job => JSON.stringify(job)).join('\n') + '\n',
      stdio: ['pipe', 'pipe', 'inherit'],
    });
    const [hello, ...results] = log.trim().split('\n').map(line => JSON.parse(line));
    if (!hello.ready || jobs.length !== results.length) throw Error('Incomplete render batch: ' + log);
    for (const [j, job] of jobs.entries()) {
      const { ok, id, error, stats: s } = results[j];
      if (!ok || id !== job.id || s.scene !== name || s.spp !== quality.spp)
        throw Error(name + ' frame ' + job.id + ': ' + (error ?? 'invalid render response'));
      const info = pixels(job.out, quality);
      const old = manifest.frames[id];
      if (old && old.pixelHash !== info.pixelHash)
        throw Error(name + ' nondeterministic pixels at frame ' + id);
      if (action === 'seek' && old && existsSync(asset(id)) && hash(readFileSync(asset(id))) === old.sha256) {
        rmSync(job.out);
        continue;
      }
      manifest.gpu = { adapter: s.adapter, backend: s.backend, hwrt: s.hwrt, denoise: s.denoise };
      manifest.frames[id] = { ...info, sha256: hash(readFileSync(job.out)), ms: s.timings_ms.total_ms };
      renameSync(job.out, asset(id));
    }
    saveJSON(path, manifest);
    console.log(name, start + jobs.length, '/', todo.length, manifest.gpu);
  }

  if (report) {
    await framingBoard(dir, report);
    saveJSON(join(dir, 'framing.json'), report);
    manifest.framing = report.checks.map(describe);
    saveJSON(path, manifest);
    console.log(relative(root, join(dir, 'framing.json')), report.picks.length ? '· framing.png' : '');
  } else if (inspect && manifest.framing) {
    delete manifest.framing;
    saveJSON(path, manifest);
  }
  if (action === 'framing') return dir;
  if (action === 'seek') {
    if (new Set(wanted.map(i => manifest.frames[i].pixelHash)).size < 3) throw Error('No distinct poses');
    console.log('Pixel replay OK:', wanted);
  } else if (action === 'movie' || action === 'board') {
    sheet(dir, count);
    if (action === 'movie') {
      const existing = join(dir, 'movie.mp4');
      if (todo.length || !manifest.video || !existsSync(existing) || hash(readFileSync(existing)) !== manifest.video.sha256) {
        manifest.video = encode(dir, spec);
        manifest.ffmpeg = output('ffmpeg', '-version').split('\n')[0];
      }
      saveJSON(path, manifest);
      console.log(manifest.video);
    }
  } else console.log(asset(+action));
  return dir;
}
