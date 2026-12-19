import {
  BoxGeometry, Group, InstancedMesh, Object3D, TorusGeometry, type MeshStandardMaterial,
} from '@threert/scene';
import { box, drum, oval, paint, place } from './shapes.ts';

// A single draw description for a full ring of milled grooves or dial ticks.
function ticks(parent: Object3D, mat: MeshStandardMaterial, radius: number, z: number, count: number) {
  const ring = new InstancedMesh(new BoxGeometry(0.021, 0.03, 0.18), mat, count);
  const mark = new Object3D();
  for (let i = 0; i < count; i++) {
    const a = 2 * Math.PI * i / count;
    mark.position.set(-Math.sin(a) * radius, Math.cos(a) * radius, z);
    mark.rotation.z = a;
    mark.updateMatrix();
    ring.setMatrixAt(i, mark.matrix);
  }
  ring.instanceMatrix.needsUpdate = true;
  parent.add(ring);
}

export function rangefinder() {
  const body = new Group(), lens = new Group();
  body.add(lens);
  const enamel = paint(0xfff2ce, 0.36, 0.12);
  const leather = paint(0x12635e, 0.65);
  const graphite = paint(0x192730, 0.38, 0.35);
  const black = paint(0x071322, 0.23, 0.38);
  const silver = paint(0xdde4e2, 0.24, 0.84);
  const orange = paint(0xff4c19, 0.29);
  const glass = paint(0x3571a0, 0.14, 0.58);

  box(body, enamel, [3.64, 2.22, 1.03], [0, 1.11, 0], 0.2);
  box(body, leather, [3.67, 1.49, 1.06], [0, 0.955, 0], 0.15);
  box(body, silver, [3.62, 0.065, 1.035], [0, 1.71, 0], 0.03);
  // Raised grip, strap lugs and viewfinder.
  box(body, leather, [0.54, 1.45, 0.47], [-1.49, 0.95, 0.46], 0.16);
  for (let i = -2; i <= 2; i++) box(body, graphite, [0.023, 1.12, 0.04], [-1.49 + i * 0.071, 0.95, 0.682], 0.01);
  for (const sign of [-1, 1]) {
    place(body, new TorusGeometry(0.105, 0.029, 8, 28), silver, [sign * 1.84, 1.78, 0]);
  }
  box(body, graphite, [0.64, 0.35, 0.16], [1.2, 1.96, 0.494], 0.075);
  box(body, glass, [0.49, 0.23, 0.08], [1.2, 1.96, 0.547], 0.036);
  box(body, silver, [0.64, 0.07, 0.53], [0.05, 2.24, 0], 0.03);
  for (const x of [-0.2, 0.3]) box(body, graphite, [0.08, 0.04, 0.5], [x, 2.29, 0]);
  for (const x of [-1.25, 1.17]) {
    drum(body, graphite, 0.295, 0.085, [x, 2.25, 0]);
    drum(body, silver, 0.263, 0.09, [x, 2.33, 0]);
  }
  drum(body, orange, 0.188, 0.065, [-1.25, 2.4, 0]);
  box(body, graphite, [0.035, 0.012, 0.135], [1.17, 2.379, 0.15]);
  for (const [x, mat] of [[-1.3, orange], [-0.94, graphite]] as const) {
    drum(body, mat, 0.113, 0.086, [x, 1.965, 0.513]).rotation.x = Math.PI / 2;
  }

  function barrel(part: Group, mat: MeshStandardMaterial, radius: number, z: number, depth: number) {
    drum(part, mat, radius, depth, [0, 0, z]).rotation.x = Math.PI / 2;
  }
  const mount = new Group();
  body.add(mount);
  mount.position.set(0.13, 1.08, 0.48);
  barrel(mount, graphite, 0.928, 0.087, 0.174);
  barrel(mount, silver, 0.891, 0.206, 0.085);
  barrel(mount, orange, 0.84, 0.273, 0.056);
  barrel(mount, black, 0.677, 0.432, 0.31);
  lens.position.copy(mount.position);
  barrel(lens, graphite, 0.785, 0.446, 0.288);
  ticks(lens, black, 0.787, 0.45, 96);
  barrel(lens, silver, 0.765, 0.615, 0.055);
  barrel(lens, black, 0.735, 0.657, 0.047);
  for (const r of [0.535, 0.57, 0.691]) {
    place(lens, new TorusGeometry(r, 0.013, 8, 72), graphite, [0, 0, 0.682]);
  }
  oval(lens, glass, [0.51, 0.51, 0.149], [0, 0, 0.676]);
  oval(lens, black, [0.294, 0.294, 0.072], [0, 0, 0.768]);
  box(lens, orange, [0.067, 0.091, 0.02], [0, 0.628, 0.687], 0.009);
  // Enamel registration stripes and the front meter.
  for (let i = 0; i < 3; i++) {
    box(body, [orange, enamel, silver][i], [0.28 - 0.05 * i, 0.047, 0.018], [1.414, 1.37 - i * 0.086, 0.535]);
  }
  return { body, lens };
}
