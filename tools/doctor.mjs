import { statfsSync } from 'node:fs';
import { totalmem } from 'node:os';
import { checkEngine, output, renderer, revision, root } from './engine.mjs';

checkEngine();
const { bavail, bsize } = statfsSync(root);
const gib = n => Math.round(n / 2 ** 30);
if (!output('ffmpeg', '-hide_banner', '-encoders').match(/\blibx264\b/)) throw Error('ffmpeg lacks libx264');
console.log({
  node: process.version, engine: revision,
  memoryGiB: gib(totalmem()), diskFreeGiB: gib(bavail * bsize),
  ffmpeg: output('ffmpeg', '-version').split('\n')[0],
  ffprobe: output('ffprobe', '-version').split('\n')[0],
  gpu: JSON.parse(output(renderer, 'info')),
});
