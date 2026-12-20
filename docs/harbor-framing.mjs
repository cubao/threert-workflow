// Replay only the two known harbor layouts from Git, without checking either one out.
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { buildScene } from '../.cache/ThreeRT/packages/gameplay/src/index.ts';
import { Matrix4, Vector3 } from '../.cache/ThreeRT/packages/scene/src/math.ts';
import { checkEngine, engine, output } from '../tools/engine.mjs';
import { keyframes } from '../tools/media.mjs';

const width = 480, height = 270;

function measure(game, fps, count) {
  const { scene, camera } = buildScene(game, { roomId: 'harbor', seed: 42 });
  // Both revisions have four unnamed groups: beacon, two cottages and tug.
  const groups = scene.children.filter(o => o.isGroup);
  assert.deepEqual(groups.map(o => o.children.length), [42, 13, 13, 15]);
  const tower = groups[0].children, boat = groups[3].children;
  const sea = scene.children.find(o => o.isMesh && o.scale.x > 150);
  assert.equal(camera.aspect, width / height);

  function sample(i) {
    game.frame({ time: i / fps });
    scene.updateMatrixWorld();
    const view = new Matrix4().copy(camera.matrixWorld).invert();
    const tan = Math.tan(camera.fov * Math.PI / 360);
    const focal = height / (2 * tan);
    function margins(meshes) {
      let bottom = Infinity, top = Infinity, right = Infinity;
      const v = new Vector3();
      for (const mesh of meshes) {
        const transform = new Matrix4().multiplyMatrices(view, mesh.matrixWorld);
        const positions = mesh.geometry.getAttribute('position');
        for (let j = 0; j < positions.count; j++) {
          v.fromBufferAttribute(positions, j).applyMatrix4(transform);
          assert.ok(-v.z > camera.near && -v.z < camera.far);
          const x = width / 2 - focal * v.x / v.z;
          const y = height / 2 + focal * v.y / v.z;
          bottom = Math.min(bottom, height - y);
          top = Math.min(top, y);
          right = Math.min(right, width - x);
        }
      }
      return { bottom, top, right };
    }
    // The water surface in these shots is a flat, centered rectangle at y = 0.
    let waterCovered = true;
    for (const x of [-1, 1]) for (const y of [-1, 1]) {
      const origin = camera.position;
      const ray = new Vector3(x * camera.aspect * tan, y * tan, -1).applyMatrix4(camera.matrixWorld).sub(origin);
      assert.ok(ray.y < 0);
      const hit = origin.clone().addScaledVector(ray, -origin.y / ray.y);
      if (Math.abs(hit.x) > sea.scale.x / 2 || Math.abs(hit.z) > sea.scale.z / 2) waterCovered = false;
    }
    const hull = margins(boat.slice(0, -2));
    const wake = margins(boat.slice(-2));
    return { frame: i, hullBottom: hull.bottom, hullRight: hull.right, wakeBottom: wake.bottom,
      wakeRight: wake.right, tipTop: margins(tower.slice(-1)).top, waterCovered };
  }

  const rows = Array.from({ length: count }, (_, i) => sample(i));
  for (const i of [95, 0, 48, 95, 0]) assert.deepEqual(sample(i), rows[i]);
  const board = keyframes(count).map(i => rows[i]);
  console.table(['hullBottom', 'hullRight', 'wakeBottom', 'wakeRight', 'tipTop'].map(edge => {
    const worst = list => list.reduce((a, b) => a[edge] <= b[edge] ? a : b);
    const at = r => r[edge].toFixed(2) + ' px @ ' + r.frame;
    return { edge, frame38: at(rows[38]), minimum: at(worst(rows)), board: at(worst(board)),
      outside: rows.filter(r => r[edge] < 0).length };
  }));
  const misses = rows.filter(r => !r.waterCovered);
  console.log('Water coverage misses:', misses.length, 'first:', misses[0]?.frame ?? 'none');
}

checkEngine();
const temp = mkdtempSync(join(tmpdir(), 'harbor-framing-'));
try {
  symlinkSync(join(engine, 'node_modules'), join(temp, 'node_modules'), 'junction');
  for (const rev of ['447a9642ca838af227bd436e2a2fd7c380d8929a', '43eaf33b6668d721675c4a109ca20e531289baa5']) {
    console.log(rev);
    const dir = join(temp, rev);
    for (const folder of ['shots', 'assets']) mkdirSync(join(dir, folder), { recursive: true });
    for (const file of ['shots/harbor.ts', 'shots/shot.ts', 'shots/cuts.ts', 'assets/coast.ts', 'assets/shapes.ts'])
      writeFileSync(join(dir, file), output('git', 'show', rev + ':' + file));
    const { default: game } = await import(pathToFileURL(join(dir, 'shots/harbor.ts')));
    const { fps, seconds } = await import(pathToFileURL(join(dir, 'shots/cuts.ts')));
    measure(game, fps, seconds.harbor * fps);
  }
} finally {
  rmSync(temp, { recursive: true, force: true });
}
