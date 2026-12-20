import {
  CylinderGeometry, DirectionalLight, Group, IcosahedronGeometry,
  InstancedMesh, Matrix4, SkyGradient, type Object3D, type Scene,
} from '@threert/scene';
import { watch } from './framing.ts';
import { box, drum, oval, paint, place, type XYZ } from './shapes.ts';

export const chalk = paint(0xfff5dc), tile = paint(0xd73919), ink = paint(0x193446);
export const ochre = paint(0xffae23), timber = paint(0x78432b);
export const stone = paint(0x657989), grass = paint(0x95bf56);
export const rock = new IcosahedronGeometry(1, 0);

export function daylight(scene: Scene) {
  const sun = new DirectionalLight(0xffefcb, 64000);
  sun.setSunAngles(43, -48);
  sun.angularDiameter = 5;
  scene.environment = new SkyGradient({ zenith: 0x77c9fc, horizon: 0xe4faff, ground: 0xffedd2, intensity: 10500 });
  scene.add(sun);
}

// Each stand uses three shared meshes regardless of tree count. Tuples are x, ground, z, height.
export function pines(parent: Object3D, positions: [number, number, number, number][]) {
  const tiers = [
    new InstancedMesh(new CylinderGeometry(0.04, 0.05, 0.42, 7), timber, positions.length),
    new InstancedMesh(new CylinderGeometry(0.01, 0.28, 0.65, 9), paint(0x126058), positions.length),
    new InstancedMesh(new CylinderGeometry(0, 0.215, 0.58, 9), paint(0x329266), positions.length),
  ];
  tiers.forEach((mesh, tier) => {
    positions.forEach(([x, y, z, h], i) => {
      mesh.setMatrixAt(i, new Matrix4().makeScale(h, h, h).setPosition(x, y + [0.21, 0.495, 0.71][tier] * h, z));
    });
    mesh.instanceMatrix.needsUpdate = true;
    parent.add(mesh);
  });
}

export function cottage(parent: Object3D, at: XYZ, scale: number) {
  const g = new Group();
  g.position.set(...at);
  g.scale.setScalar(scale);
  parent.add(g);
  box(g, chalk, [1.4, 0.88, 1], [0, 0.44, 0]);
  const gable = box(g, chalk, [1.4, 0.7, 0.7], [0, 0.87, 0]);
  gable.rotation.x = Math.PI / 4;
  for (const side of [-1, 1]) {
    box(g, tile, [1.63, 0.11, 0.9], [0, 1.13, side * 0.3]).rotation.x = side * Math.PI / 4;
    box(g, ink, [0.245, 0.29, 0.06], [side * 0.43, 0.52, 0.51]);
    box(g, ochre, [0.28, 0.04, 0.11], [side * 0.43, 0.36, 0.54]);
    box(g, ink, [0.03, 0.25, 0.27], [side * 0.7, 0.6, 0]);
  }
  box(g, tile, [0.29, 0.61, 0.1], [0, 0.31, 0.51]);
  box(g, chalk, [0.185, 0.62, 0.21], [-0.4, 1.36, -0.15]);
  box(g, ink, [0.22, 0.09, 0.25], [-0.4, 1.68, -0.15]);
}

export function beacon() {
  const g = new Group();
  drum(g, stone, 0.855, 0.19, [0, 0.095, 0]);
  for (let i = 0; i < 5; i++) {
    const r = 0.725 - i * 0.053;
    place(g, new CylinderGeometry(r - 0.053, r, 0.565, 40), i % 2 ? tile : chalk, [0, 0.4725 + i * 0.565, 0]);
    if (i % 2 === 0) box(g, ink, [0.18, 0.28, 0.09], [0, 0.46 + i * 0.565, r - 0.03], 0.04);
  }
  drum(g, ink, 0.78, 0.13, [0, 3.06, 0]);
  drum(g, chalk, 0.74, 0.07, [0, 3.16, 0]);
  drum(g, ink, 0.45, 0.28, [0, 3.32, 0]);
  drum(g, ochre, 0.39, 0.65, [0, 3.735, 0]);
  for (let i = 0; i < 16; i++) {
    const a = i / 8 * Math.PI;
    drum(g, ink, 0.018, 0.39, [0.7 * Math.sin(a), 3.38, 0.7 * Math.cos(a)]);
    if (i % 2 === 0) drum(g, ink, 0.039, 0.7, [0.39 * Math.sin(a), 3.74, 0.39 * Math.cos(a)]);
  }
  place(g, new CylinderGeometry(0.714, 0.714, 0.046, 32, 1, true), ink, [0, 3.57, 0]);
  drum(g, ink, 0.575, 0.1, [0, 4.07, 0]);
  place(g, new CylinderGeometry(0.11, 0.587, 0.394, 32), tile, [0, 4.31, 0]);
  drum(g, ink, 0.044, 0.32, [0, 4.58, 0]);
  oval(g, ochre, [0.09, 0.09, 0.09], [0, 4.75, 0]);
  return g;
}

export function tug() {
  const g = new Group();
  for (const [y, mat, r] of [[0.05, tile, 1.12], [0.19, ink, 1.18], [0.26, chalk, 1.14]] as const)
    drum(g, mat, 1, 0.15, [0, y, 0]).scale.set(r, 0.15, 0.45);
  box(g, ochre, [0.92, 0.41, 0.64], [-0.16, 0.51, 0], 0.04);
  box(g, chalk, [1.035, 0.079, 0.755], [-0.16, 0.754, 0], 0.03);
  for (const z of [-0.32, 0.32]) for (const x of [-0.44, -0.16, 0.12])
    box(g, ink, [0.19, 0.21, 0.03], [x, 0.56, z]);
  drum(g, tile, 0.14, 0.61, [0.47, 0.6, 0]);
  drum(g, ink, 0.155, 0.11, [0.47, 0.9, 0]);
  watch('尾迹', g, { addedChildren: true });
  for (const z of [-0.32, 0.32])
    box(g, chalk, [1.7, 0.03, 0.065], [1.23, 0.03, z * 1.7]).rotation.y = -z * 0.65;
  return g;
}
