import { mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { pathToFileURL } from 'node:url';
import { build } from '../.cache/ThreeRT/node_modules/esbuild/lib/main.js';
import { buildScene, createStore, FrameRunner, initialWorld } from '../.cache/ThreeRT/packages/gameplay/src/index.ts';
import { Matrix4, Vector3 } from '../.cache/ThreeRT/packages/scene/src/math.ts';
import { engine, root } from './engine.mjs';

// Build a separate, short-lived authoring copy. Replace only the inert annotations,
// leaving bundleGame, the native scene, and the approved version hash untouched.
async function loadShot(name) {
  const dir = mkdtempSync(join(tmpdir(), 'threert-framing-'));
  const outfile = join(dir, 'shot.mjs');
  try {
    await build({
      stdin: { resolveDir: root, contents: `
        export { default as game } from './shots/${name}.ts';
        export { markers } from './assets/framing.ts';
      ` },
      outfile, bundle: true, format: 'esm', platform: 'node', nodePaths: [join(engine, 'node_modules')],
      plugins: [{
        name: 'framing',
        setup(b) {
          b.onLoad({ filter: /framing\.ts$/ }, ({ path }) => {
            if (path === join(root, 'assets/framing.ts')) return { contents: `
              export const markers = [];
              export function watch(label, object, options = {}) {
                const before = options.addedChildren ? new Set(object.children) : null;
                markers.push({ label, object, options, before });
              }
            ` };
          });
        },
      }],
    });
    return await import(pathToFileURL(outfile));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

const edges = ['left', 'top', 'right', 'bottom'];

// Rigid geometry in camera space. Child subjects have their own margins, e.g. a
// wake cannot make the hull appear cropped. Traverse after posing every frame.
function project(subject, roots, scene, camera, view, width, height, focal) {
  const v = new Vector3(), instance = new Matrix4();
  let left = Infinity, top = Infinity, right = Infinity, bottom = Infinity, depth = false;
  function visit(node) {
    if (!node.visible) return;
    if (node.isGLTFModel || node.isSkinnedMesh) throw Error('Unsupported geometry in ' + subject.label);
    if (node.isMesh) {
      const position = node.geometry.getAttribute?.('position');
      if (!position) throw Error('No vertex positions in ' + subject.label);
      const modelView = new Matrix4().multiplyMatrices(view, node.matrixWorld);
      const count = node.isInstancedMesh ? node.count : 1;
      for (let k = 0; k < count; k++) {
        let matrix = modelView;
        if (node.isInstancedMesh) {
          node.getMatrixAt(k, instance);
          if (instance.determinant() === 0) continue;
          matrix = new Matrix4().multiplyMatrices(modelView, instance);
        }
        for (let j = 0; j < position.count; j++) {
          v.fromBufferAttribute(position, j).applyMatrix4(matrix);
          if (-v.z < camera.near || -v.z > camera.far) { depth = true; continue; }
          const x = width / 2 - focal * v.x / v.z, y = height / 2 + focal * v.y / v.z;
          if (!Number.isFinite(x + y)) throw Error('Invalid projection in ' + subject.label);
          left = Math.min(left, x);
          top = Math.min(top, y);
          right = Math.min(right, width - x);
          bottom = Math.min(bottom, height - y);
        }
      }
    }
    for (const child of node.children) if (!roots.has(child)) visit(child);
  }
  for (const node of subject.nodes) {
    if (!shown(node, scene)) return { status: 'missing' };
    visit(node);
  }
  if (depth) return { status: 'depth' };
  if (!Number.isFinite(left)) return { status: 'missing' };
  const margins = { left, top, right, bottom };
  const edge = subject.edges.reduce((a, b) => margins[b] < margins[a] ? b : a);
  const px = margins[edge];
  return { status: px < 0 ? 'outside' : px < subject.marginPx ? 'close' : 'inside', edge, px, margins };
}

function shown(node, scene) {
  for (let p = node; p; p = p.parent) {
    if (!p.visible) return false;
    if (p === scene) return true;
  }
  return false;
}

// Intersect all four corner rays with the local top of a transformed box.
function coverage(node, scene, camera, tan) {
  if (!shown(node, scene)) return { status: 'missing' };
  const { width, height, depth } = node.geometry.parameters;
  const inverse = node.matrixWorld.clone().invert().multiply(camera.matrixWorld);
  const origin = new Vector3().applyMatrix4(inverse);
  const misses = [];
  for (const x of [-1, 1]) for (const y of [-1, 1]) {
    const ray = new Vector3(x * camera.aspect * tan, y * tan, -1).applyMatrix4(inverse).sub(origin);
    const t = (height / 2 - origin.y) / ray.y;
    const hit = origin.clone().addScaledVector(ray, t);
    if (!(t > 0 && Math.abs(hit.x) <= width / 2 && Math.abs(hit.z) <= depth / 2))
      misses.push((y > 0 ? 'top' : 'bottom') + (x > 0 ? 'Right' : 'Left'));
  }
  return { status: misses.length ? 'uncovered' : 'covered', misses };
}

function subjects(markers, { count, height }) {
  const checks = [];
  for (const { label, object, options = {}, before } of markers) {
    const { edges: sides = edges, range: [start, end] = [0, count - 1], margin = 6, cover = false } = options;
    const nodes = before ? object.children.filter(node => !before.has(node)) : [object];
    if (typeof label !== 'string' || !label.trim() || checks.some(s => s.label === label) || !nodes.length ||
        (cover && (before || object.geometry?.type !== 'BoxGeometry' || object.isInstancedMesh)) ||
        !Number.isInteger(start) || !Number.isInteger(end) || start < 0 || end >= count || end < start ||
        !Number.isFinite(margin) || margin < 0 || !sides.length || !sides.every(x => edges.includes(x)))
      throw Error('Invalid or duplicate framing check: ' + label);
    checks.push({ label, nodes, start, end, cover, edges: sides, marginPx: margin * height / 270, samples: [] });
  }
  return checks;
}

const severity = { missing: 3, depth: 3, uncovered: 2, outside: 2, close: 1, inside: 0, covered: 0 };
function worse(a, b) {
  const delta = severity[b.status] - severity[a.status];
  return delta > 0 || (delta === 0 && (b.px < a.px || b.misses?.length > a.misses?.length)) ? b : a;
}

function summarize({ nodes, samples, ...rule }) {
  const ranges = [];
  for (const s of samples) {
    if (!severity[s.status]) continue;
    const last = ranges.at(-1);
    if (last?.status === s.status && last.end + 1 === s.frame) last.end++;
    else ranges.push({ status: s.status, start: s.frame, end: s.frame });
  }
  return { ...rule, worst: samples.reduce(worse), ranges, samples };
}

export function scan(scene, camera, pose, markers, spec) {
  const { name, id, width, height, count, fps } = spec;
  const targets = subjects(markers, spec);
  const objects = targets.flatMap(t => t.nodes);
  const roots = new Set(objects);
  if (roots.size !== objects.length) throw Error('Duplicate framing object');
  for (let i = 0; i < count; i++) {
    pose(i / fps);
    scene.updateMatrixWorld();
    const tan = Math.tan(camera.fov * Math.PI / 360);
    if (!camera.isPerspectiveCamera || !(Math.abs(camera.aspect - width / height) < 1e-6) ||
        !(camera.fov > 0 && camera.fov < 180)) throw Error(name + ' frame ' + i + ': invalid camera');
    const view = camera.matrixWorld.clone().invert();
    for (const t of targets) {
      if (i < t.start || i > t.end) continue;
      const result = t.cover ? coverage(t.nodes[0], scene, camera, tan) :
        project(t, roots, scene, camera, view, width, height, height / (2 * tan));
      t.samples.push({ frame: i, ...result });
    }
  }
  const checks = targets.map(summarize);
  const picks = [...new Set(checks.filter(c => c.worst.status !== 'covered').map(c => c.worst.frame))].sort((a, b) => a - b);
  return { name, id, width, height, count, fps, checks, picks };
}

export async function framing(spec) {
  const { game, markers } = await loadShot(spec.name);
  const { scene, camera, seed } = buildScene(game, { roomId: 'local', seed: spec.seed });
  if (!markers.length) return null;
  const runner = new FrameRunner(game.frame, createStore(initialWorld(game), seed), seed, scene, camera);
  const pose = time => { runner.seek(time); runner.run(0, 0, true); };
  return scan(scene, camera, pose, markers, spec);
}
