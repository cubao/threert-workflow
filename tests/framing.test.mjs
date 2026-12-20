import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BoxGeometry, Group, InstancedMesh, Matrix4, Mesh, MeshStandardMaterial, PerspectiveCamera, Scene } from '../.cache/ThreeRT/packages/scene/src/index.ts';
import { framing, scan } from '../tools/framing.mjs';
import { fps, seconds } from '../shots/cuts.ts';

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

test('groups only added children and deduplicates shared frames without merging their margins', () => {
  const { scene, camera, box } = fixture();
  const group = new Group();
  group.add(box);
  scene.add(group);
  const before = new Set(group.children);
  const tail = new Mesh(box.geometry, box.material);
  tail.position.set(0, -1.9, -4);
  group.add(tail);
  const markers = [{ label: 'body', object: group }, { label: 'tail', object: group, before }];
  const run = rules => scan(scene, camera, () => {}, rules, { ...spec, count: 1 });
  const { checks: [body, wake], picks } = run(markers);
  assert.deepEqual(picks, [0]);
  assert.equal(body.worst.status, 'inside');
  assert.equal(wake.worst.status, 'close');
  assert.throws(() => run([...markers, { label: 'extra', object: tail }]), /Duplicate/);
  assert.throws(() => run([...markers, { label: 'tail', object: box }]), /duplicate/);
});

test('shot markers survive bundling and scale with resolution independently of camera edits', async () => {
  const subjects = {
    camera: ['机身', '镜筒'],
    harbor: ['海面', '塔尖', '船身', '尾迹'],
    valley: ['后车', '前车', '受电弓顶'],
  };
  for (const [name, names] of Object.entries(subjects)) {
    const shot = { ...spec, name, fps, count: seconds[name] * fps };
    const result = await framing(shot);
    assert.deepEqual(result.checks.map(c => c.label).sort(), names.sort());
    const full = await framing({ ...shot, width: 960, height: 540 });
    assert.deepEqual(full.picks, result.picks);
    for (const [i, c] of result.checks.entries()) {
      const larger = full.checks[i];
      assert.equal(c.samples.length, c.end - c.start + 1);
      assert.deepEqual(larger.ranges, c.ranges);
      assert.equal(larger.marginPx, c.marginPx * 2);
      if (c.cover) continue;
      assert(c.samples.some(s => s.margins));
      if (c.worst.margins) {
        assert.equal(c.worst.px, Math.min(...c.samples.map(s => s.px)));
        assert.equal(larger.worst.px, c.worst.px * 2);
      }
    }
  }
});
