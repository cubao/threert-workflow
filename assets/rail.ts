import { BufferGeometry, BoxGeometry, Group, InstancedMesh, Matrix4, type Scene } from '@threert/scene';
import { watch } from './framing.ts';
import { chalk, ink, ochre, tile, timber } from './coast.ts';
import { box, drum, paint, place, type XYZ } from './shapes.ts';

// Extrude a semicircular soffit. Individual quads keep the stone facets flat.
function span() {
  const positions: number[] = [], index: number[] = [];
  function face(a: XYZ, b: XYZ, c: XYZ, d: XYZ) {
    const i = positions.length / 3;
    positions.push(...a, ...b, ...c, ...d);
    index.push(i, i + 1, i + 2, i, i + 2, i + 3);
  }
  for (let i = 0; i < 24; i++) {
    const a = i * Math.PI / 24, b = (i + 1) * Math.PI / 24;
    const x = -1.47 * Math.cos(a), u = -1.47 * Math.cos(b);
    const y = 0.66 + 1.47 * Math.sin(a), v = 0.66 + 1.47 * Math.sin(b);
    const z = 0.72;
    face([x, y, z], [u, v, z], [u, 2.39, z], [x, 2.39, z]);
    face([u, v, -z], [x, y, -z], [x, 2.39, -z], [u, 2.39, -z]);
    face([x, y, -z], [u, v, -z], [u, v, z], [x, y, z]);
  }
  const g = new BufferGeometry().setData(positions, [], [], index);
  g.computeVertexNormals();
  return g;
}

export function viaduct(scene: Scene) {
  const sandstone = paint(0xe8be89);
  const cap = paint(0xaf7751);
  const arch = span();
  box(scene, ink, [40.7, 0.031, 0.031], [0, 4.94, 0]);
  for (let i = -5; i <= 5; i++) {
    const x = i * 3.7;
    if (i % 2 === 0) {
      box(scene, ink, [0.061, 2.71, 0.061], [x + 1.85, 3.85, -0.78]);
      box(scene, ink, [0.047, 0.046, 1.04], [x + 1.85, 4.97, -0.35]);
    }
    place(scene, arch, sandstone, [x, 0, 0]);
    box(scene, sandstone, [0.76, 2.64, 1.44], [x + 1.85, 1.07, 0]);
    box(scene, cap, [0.91, 0.18, 1.57], [x + 1.85, 0.646, 0]);
    box(scene, cap, [0.98, 0.34, 1.69], [x + 1.85, 0.094, 0]);
    box(scene, cap, [0.24, 0.32, 1.53], [x, 2.225, 0]);
  }
  box(scene, cap, [40.7, 0.16, 1.65], [0, 2.45, 0]);
  const sleepers = new InstancedMesh(new BoxGeometry(0.14, 0.08, 1.34), timber, 150);
  for (let i = 0; i < sleepers.count; i++)
    sleepers.setMatrixAt(i, new Matrix4().setPosition((i - 75) * 0.27, 2.56, 0));
  sleepers.instanceMatrix.needsUpdate = true;
  scene.add(sleepers);
  for (const z of [-0.435, 0.435]) box(scene, ink, [40.7, 0.08, 0.07], [0, 2.64, z]);
}

export function train() {
  const convoy = new Group();
  const glass = paint(0x12364a, 0.2, 0.32);
  const door = paint(0x9f2b1b);
  const roof = paint(0x536976, 0.44, 0.53);
  const wheels: { wheel: Group; sign: number }[] = [];
  for (const sign of [-1, 1]) {
    const car = new Group();
    car.position.x = sign * 1.685;
    car.rotation.y = sign === 1 ? 0 : Math.PI;
    convoy.add(car);
    watch(sign === 1 ? '前车' : '后车', car);
    box(car, ink, [3.07, 0.21, 0.98], [0, 0.29, 0], 0.07);
    box(car, tile, [3.19, 0.61, 1.21], [0, 0.665, 0], 0.115);
    box(car, chalk, [3.19, 0.71, 1.21], [0, 1.198, 0], 0.1);
    box(car, roof, [3.19, 0.2, 1.255], [0, 1.569, 0], 0.098);
    box(car, ink, [0.94, 0.14, 0.82], [-0.6, 1.698, 0], 0.04);
    for (let i = 0; i < 6; i++) box(car, roof, [0.067, 0.12, 0.7], [-0.99 + i * 0.153, 1.735, 0]);
    for (const s of [-1, 1]) {
      for (const x of [-1.19, 1.19]) {
        box(car, door, [0.41, 1.03, 0.02], [x, 0.911, s * 0.609]);
        box(car, chalk, [0.06, 0.11, 0.02], [x + 0.091, 0.793, s * 0.627]);
      }
      for (let i = 0; i < 6; i++)
        box(car, glass, [0.335, 0.411, 0.045], [i * 0.476 - 1.19, 1.191, s * 0.622], 0.022);
      box(car, ochre, [1.971, 0.06, 0.03], [0, 0.745, s * 0.604]);
      box(car, glass, [0.06, 0.451, 0.442], [1.582, 1.175, s * 0.252], 0.028);
      box(car, ochre, [0.055, 0.149, 0.137], [1.59, 0.673, s * 0.4], 0.026);
      for (const x of [-1.15, -0.72, 0.72, 1.15]) {
        const wheel = new Group();
        car.add(wheel);
        wheel.position.set(x, 0.183, s * 0.435);
        drum(wheel, ink, 0.183, 0.135, [0, 0, 0]).rotation.x = Math.PI / 2;
        box(wheel, roof, [0.237, 0.06, 0.028], [0, 0, s * 0.067]);
        wheels.push({ wheel, sign });
      }
    }
  }
  // The collectors fold into a diamond above the leading car.
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
    const bar = box(convoy, ink, [0.426, 0.042, 0.07], [2.22 + sx * 0.162, 1.962 + sy * 0.134, 0]);
    bar.rotation.z = -sx * sy * 0.69;
  }
  watch('受电弓顶', box(convoy, ink, [0.12, 0.043, 1.08], [2.22, 2.231, 0]));
  box(convoy, ink, [0.27, 1.04, 0.81], [0, 0.93, 0]);
  return (x: number) => {
    convoy.position.set(x, 2.68, 0);
    for (const { wheel, sign } of wheels) wheel.rotation.z = -sign * x / 0.183;
    return convoy;
  };
}
