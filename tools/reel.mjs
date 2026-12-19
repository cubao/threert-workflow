import { readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { render } from '../render.mjs';
import { fps, seconds } from '../shots/cuts.ts';
import { output, root } from './engine.mjs';
import { inspectVideo, saveJSON } from './media.mjs';

const dir = join(root, 'out');
const profile = process.argv[2] ?? 'final';
if (!['draft', 'final'].includes(profile)) throw Error('Use draft or final');
const clips = [];
for (const shot of Object.keys(seconds)) {
  const folder = await render(shot, profile, 'movie');
  const m = JSON.parse(readFileSync(join(folder, 'manifest.json')));
  const video = inspectVideo(join(folder, 'movie.mp4'), m);
  const poses = new Set(Object.values(m.frames).map(f => f.pixelHash));
  if (poses.size < 3 || video.sha256 !== m.video.sha256) throw Error('Check motion or encoding in ' + shot);
  clips.push({ shot, version: m.id, fps, count: m.count, width: m.width, height: m.height,
    video: video.sha256, distinctFrames: poses.size, stats: m.stats, gpu: m.gpu });
}
const stem = join(dir, 'reel-' + profile);
const tmp = stem + '.tmp.mp4';
writeFileSync(stem + '.txt', clips.map(c => 'file ' + c.shot + '/' + c.version + '/movie.mp4\n').join(''));
output('ffmpeg', '-loglevel', 'error', '-y', '-f', 'concat', '-safe', '1', '-i', stem + '.txt',
  '-c', 'copy', '-movflags', '+faststart', tmp);
const count = clips.reduce((n, clip) => n + clip.count, 0);
const video = inspectVideo(tmp, { ...clips[0], count });
renameSync(tmp, stem + '.mp4');
saveJSON(stem + '.json', { clips, video });
console.log(stem + '.mp4', video);
