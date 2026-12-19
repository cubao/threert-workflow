import { createHash } from 'node:crypto';
import { readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { output } from './engine.mjs';
import { createRequire } from 'node:module';

const engineRequire = createRequire(new URL('../.cache/ThreeRT/package.json', import.meta.url));

export const hash = data => createHash('sha256').update(data).digest('hex');
export const frames = n => Array.from({ length: n }, (_, i) => i);
export const filename = i => String(i).padStart(5, '0') + '.png';
export const keyframes = n => frames(6).map(i => Math.round(i * (n - 1) / 5));

export function saveJSON(path, data) {
  writeFileSync(path + '.tmp', JSON.stringify(data, null, 2) + '\n');
  renameSync(path + '.tmp', path);
}

export function pixels(file, { width, height }) {
  const { PNG } = engineRequire('pngjs');
  const png = PNG.sync.read(readFileSync(file));
  if (png.width !== width || png.height !== height) throw Error('Wrong dimensions: ' + file);
  const { data } = png;
  let lo = 255, hi = 0, sum = 0;
  for (let j = 0; j < data.length; j += 4) {
    const y = (data[j] + 2 * data[j + 1] + data[j + 2]) / 4;
    lo = Math.min(y, lo);
    hi = Math.max(y, hi);
    sum += y;
  }
  if (hi - lo < 8) throw Error('Blank or near-flat frame: ' + file);
  return { pixelHash: hash(data), mean: +(sum / (width * height)).toFixed(2) };
}

const ffmpeg = (...args) => output('ffmpeg', '-hide_banner', '-loglevel', 'error', '-y', ...args);

export function sheet(dir, count) {
  const { PNG } = engineRequire('pngjs');
  const images = keyframes(count).map(i => readFileSync(join(dir, 'frames', filename(i))));
  // Use exactly the same indices for a sparse board and a complete movie.
  const png = new PNG({ width: 3 * 480 + 16, height: 2 * 270 + 8 });
  png.data.fill(255);
  images.forEach((data, i) => {
    const src = PNG.sync.read(data);
    const scale = src.width / 480;
    for (let y = 0; y < 270; y++) {
      for (let x = 0; x < 480; x++) {
        const from = (Math.floor(y * scale) * src.width + Math.floor(x * scale)) * 4;
        const to = ((y + Math.floor(i / 3) * 278) * png.width + x + (i % 3) * 488) * 4;
        png.data.writeUInt32LE(src.data.readUInt32LE(from), to);
      }
    }
  });
  writeFileSync(join(dir, 'board.png'), PNG.sync.write(png));
}

export function encode(dir, spec) {
  const { fps, count } = spec;
  const tmp = join(dir, 'encoding.mp4');
  ffmpeg('-framerate', String(fps), '-start_number', '0', '-i', join(dir, 'frames/%05d.png'),
    '-frames:v', String(count), '-an', '-c:v', 'libx264', '-crf', '16', '-pix_fmt', 'yuv420p',
    '-movflags', '+faststart', tmp);
  const probe = inspectVideo(tmp, spec);
  renameSync(tmp, join(dir, 'movie.mp4'));
  return probe;
}

export function inspectVideo(tmp, { width, height, fps, count }) {
  const probe = JSON.parse(output('ffprobe', '-v', 'error', '-select_streams', 'v:0', '-count_frames',
    '-show_entries', 'stream=codec_name,width,height,avg_frame_rate,nb_read_frames,duration,pix_fmt', '-of', 'json', tmp)).streams[0];
  const [n, d] = probe.avg_frame_rate.split('/').map(Number);
  if (probe.width !== width || probe.height !== height || +probe.nb_read_frames !== count ||
      n / d !== fps || Math.abs(+probe.duration - count / fps) > 0.001 ||
      probe.codec_name !== 'h264' || probe.pix_fmt !== 'yuv420p') throw Error(JSON.stringify(probe));
  ffmpeg('-xerror', '-i', tmp, '-f', 'null', '-');
  return { ...probe, sha256: hash(readFileSync(tmp)) };
}
