import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BoxGeometry, Group, InstancedMesh, Matrix4, Mesh, MeshStandardMaterial, PerspectiveCamera, Scene } from '../.cache/ThreeRT/packages/scene/src/index.ts';
import { framing, scan } from '../tools/framing.mjs';

const spec = { name: 'fixture', id: 'draft-test', width: 480, height: 270, count: 96, fps: 24, seed: 42 };

function fixture() {
  const scene = new Scene();
  const camera = new PerspectiveCamera(90, 16 / 9, 0.1, 100);
  const box = new Mesh(new BoxGeometry(2, 2, 2), new MeshStandardMaterial());
  box.position.z = -4;
  scene.add(camera, box);
  return { scene, camera, box };
}

test('tracks all four signed margins at i / fps, coalesces runs and respects inclusive ranges', () => {
  const { scene, camera, box } = fixture();
  const pose = time => { box.position.y = [0, 1.9, 1.95, 2.5, 2.5, 0, 2.5][time * 24]; };
  const rule = { label: 'box', object: box, options: { range: [0, 5] } };
  const { checks: [c], picks } = scan(scene, camera, pose, [rule], { ...spec, count: 7 });
  const { left, top, right, bottom } = c.samples[0].margins;
  assert.deepEqual([left, top, right, bottom].map(Math.round), [195, 90, 195, 90]);
  assert.equal(c.worst.edge, 'top');
  assert(Math.abs(c.worst.px + 22.5) < 1e-6);
  assert.deepEqual(picks, [3]);
  assert.deepEqual(c.ranges, [{ status: 'close', start: 1, end: 2 }, { status: 'outside', start: 3, end: 4 }]);
  rule.options.edges = ['bottom'];
  assert.deepEqual(scan(scene, camera, pose, [rule], { ...spec, count: 7 }).checks[0].ranges, []);
  rule.options.range = [-1, 4];
  assert.throws(() => scan(scene, camera, pose, [rule], spec), /Invalid/);
});

test('nested subjects and instance transforms, hidden and behind-camera objects', () => {
  const { scene, camera, box } = fixture();
  const parent = new Group();
  const marks = new InstancedMesh(box.geometry, box.material, 2);
  parent.position.x = 1;
  parent.add(box, marks);
  scene.add(parent);
  marks.position.z = -4;
  marks.setMatrixAt(1, new Matrix4().setPosition(4, 0, 0));
  const pose = t => {
    marks.visible = t === 0;
    box.position.z = t ? 4 : -4;
  };
  const { checks: [a, b] } = scan(scene, camera, pose, [
    { label: 'parent', object: parent }, { label: 'marks', object: marks },
  ], { ...spec, count: 2 });
  assert.equal(Math.round(a.samples[0].margins.right), 150);
  assert.equal(Math.round(b.samples[0].margins.right), -30);
  assert.equal(a.samples[1].status, 'depth');
  assert.equal(b.samples[1].status, 'missing');
});

test('coverage checks a finite water surface, including an uncovered corner', () => {
  const { scene, camera } = fixture();
  const ocean = new Mesh(new BoxGeometry(), new MeshStandardMaterial());
  ocean.position.y = -0.5;
  scene.add(ocean);
  camera.position.set(0, 4, 0.01);
  camera.lookAt(0, 0, 0);
  const { checks: [water] } = scan(scene, camera, t => ocean.scale.set(t ? 4 : 100, 1, 100),
    [{ label: 'ocean', object: ocean, options: { cover: true } }], { ...spec, count: 2 });
  assert.equal(water.samples[0].status, 'covered');
  assert.equal(water.samples[1].status, 'uncovered');
  assert.equal(water.worst.frame, 1);
});

test('actual shots reproduce the harbor measurements and scale the warning with resolution', async () => {
  for (const [name, picks] of [['camera', [0, 64]], ['harbor', [50, 55, 82]], ['valley', [95]]]) {
    const result = await framing({ ...spec, name });
    assert.deepEqual(result.picks, picks);
    for (const check of result.checks) {
      assert.equal(check.samples.length, 96);
      assert.equal(check.ranges.length, check.label === '尾迹' ? 1 : 0);
    }
    if (name !== 'harbor') continue;
    const find = label => result.checks.find(c => c.label === label);
    assert.equal(find('船身').samples[38].px.toFixed(2), '22.18');
    assert.equal(find('塔尖').worst.frame, 50);
    const wake = find('尾迹');
    assert.equal(wake.worst.px.toFixed(2), '5.22');
    assert.deepEqual(wake.ranges, [{ status: 'close', start: 78, end: 84 }]);
    const full = await framing({ ...spec, name, width: 960, height: 540 });
    const larger = full.checks.find(c => c.label === '尾迹');
    assert.deepEqual(larger.ranges, wake.ranges);
    assert.equal(larger.worst.px, wake.worst.px * 2);
  }
});
