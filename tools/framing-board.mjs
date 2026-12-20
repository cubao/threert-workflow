import { join } from 'node:path';
import { renameSync } from 'node:fs';
import sharp from '../.cache/ThreeRT/node_modules/sharp/dist/index.mjs';
import { filename } from './media.mjs';

const edgeNames = { left: '左', top: '上', right: '右', bottom: '下' };
const states = { outside: '出画', close: '贴边', inside: '画内', covered: '四角覆盖', uncovered: '覆盖不足',
  missing: '主体缺失', depth: '深度越界' };

export function describe({ label, worst, ranges }) {
  const { frame, status, edge, px } = worst;
  const value = edge ? edgeNames[edge] + '边 ' + px.toFixed(2) + ' px' : states[status];
  const periods = ranges.map(r => states[r.status] + ' ' + r.start + (r.end > r.start ? '–' + r.end : ''));
  const text = status === 'covered' ? value : 'F' + frame + ' · ' + value;
  return { label, text, frame, status, periods };
}

const escape = text => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
const svg = (width, height, content) => Buffer.from(
  `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" font-family="sans-serif">${content}</svg>`);

// Draw corner marks on a copy only. A full outline would obscure small subjects like the wake.
function corners({ margins: m }, scale) {
  if (!m) return '';
  const x = m.left * scale - 3, y = m.top * scale - 3;
  const r = 483 - m.right * scale, b = 273 - m.bottom * scale;
  const w = Math.min(14, (r - x) / 3), h = Math.min(14, (b - y) / 3);
  const d = `M${x},${y+h}v-${h}h${w} M${r-w},${y}h${w}v${h} M${x},${b-h}v${h}h${w} M${r-w},${b}h${w}v-${h}`;
  return `<path d="${d}" stroke="#13232a" stroke-width="3.5" fill="none"/>
          <path d="${d}" stroke="white" stroke-width="1.8" fill="none"/>`;
}

export async function framingBoard(dir, report) {
  const checks = report.checks.filter(c => c.worst.status !== 'covered');
  if (!checks.length) return;
  const cols = Math.min(3, checks.length);
  const width = cols * 492 + 12, height = Math.ceil(checks.length / cols) * 342 + 12;
  const layers = [];
  for (const [i, c] of checks.entries()) {
    const { label, text, frame, periods } = describe(c);
    const left = 12 + i % cols * 492, top = 12 + Math.floor(i / cols) * 342;
    const photo = await sharp(join(dir, 'frames', filename(frame))).resize(480, 270).png().toBuffer();
    const color = !periods.length ? '#116960' : c.worst.status === 'close' ? '#ab5106' : '#b72f20';
    const detail = periods.length ? periods.join(' · ') : 'F' + c.start + '–' + c.end + '　' + states[c.worst.status];
    const caption = `<rect y="270" width="480" height="60" fill="white"/>
      <rect y="270" width="4" height="60" fill="${color}"/>
      <text x="16" y="295" font-size="18" font-weight="bold" fill="#192e33">${escape(label)}</text>
      <text x="464" y="295" text-anchor="end" font-size="17" font-weight="bold" fill="${color}">${text}</text>
      <text x="16" y="318" fill="${color}" font-size="14">${escape(detail.length > 42 ? detail.slice(0, 40) + '…' : detail)}</text>`;
    layers.push({ input: photo, left, top },
      { input: svg(480, 330, corners(c.worst, 480 / report.width) + caption), left, top });
  }
  const tmp = join(dir, 'framing.tmp.png');
  await sharp({ create: { width, height, channels: 3, background: '#e1e8e6' } }).composite(layers).png().toFile(tmp);
  renameSync(tmp, join(dir, 'framing.png'));
}
