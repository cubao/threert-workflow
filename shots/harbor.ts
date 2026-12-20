import { BoxGeometry, CylinderGeometry, InstancedMesh, Matrix4 } from '@threert/scene';
import { beacon, chalk, tile, cottage, daylight, grass, pines, rock, stone, timber, tug } from '../assets/coast.ts';
import { box, drum, paint, place } from '../assets/shapes.ts';
import { watch } from '../assets/framing.ts';
import { shot, smooth } from './shot.ts';

export default shot('harbor', (scene, camera) => {
  daylight(scene);
  camera.setManualExposure(14.25);
  camera.fov = 27;
  watch('海面', box(scene, paint(0x09869a, 0.26), [560, 0.2, 560], [0, -0.1, 0]), { cover: true });
  const glints = new InstancedMesh(new BoxGeometry(), paint(0x71d9d3, 0.2), 260);
  for (let i = 0; i < glints.count; i++) {
    const x = Math.sin(73 * i) * 11, z = Math.sin(31 * i) * 10 - 4;
    glints.setMatrixAt(i, new Matrix4().makeScale(0.15 + i % 6 * 0.088, 0.01, 0.055).setPosition(x, 0.006, z));
  }
  glints.instanceMatrix.needsUpdate = true;
  scene.add(glints);
  for (const [y, r, mat] of [[0.24, 3.9, stone], [0.59, 3.66, grass]] as const) {
    const land = place(scene, new CylinderGeometry(r - 0.17, r, 0.39, 24), mat, [-1.25, y, 0]);
    land.scale.z = 0.59;
  }
  for (let i = 0; i < 57; i++) {
    const a = 2 * Math.PI * i / 57;
    const crag = place(scene, rock, stone, [-1.25 + Math.cos(a) * 3.71, 0.2, Math.sin(a) * 2.19]);
    crag.scale.set(0.47 + 0.13 * Math.sin(i), 0.45 + 0.17 * Math.sin(i * 12), 0.47);
    crag.rotation.set(i, 2 * i, 0.8);
  }
  const tower = beacon();
  tower.position.set(-1.91, 0.785, 0.27);
  scene.add(tower);
  watch('塔尖', tower, { edges: ['top'] });
  cottage(scene, [-0.13, 0.785, 0.38], 1.04);
  cottage(scene, [1.15, 0.785, -0.16], 0.75);
  pines(scene, [[-4, 0.78, 0.2, 1.51], [-3.41, 0.78, -0.21, 2.18], [-3.15, 0.78, 0.69, 1.01],
    [-2.77, 0.78, -0.96, 2.32], [-0.69, 0.78, -1.03, 1.85], [0.42, 0.78, -1.29, 2.23],
    [1.69, 0.78, 0.68, 1.34], [1.99, 0.78, 0.05, 1.1]]);
  for (let i = 0; i < 14; i++) {
    box(scene, timber, [0.87, 0.126, 0.14], [0.33, 0.789, 1.35 + i * 0.15]);
    if (i % 4 === 1) for (const x of [-0.105, 0.765]) drum(scene, chalk, 0.062, 1.02, [x, 0.51, 1.35 + i * 0.15]);
  }
  // A rocky outcrop on a second depth plane, beyond the ferry lane.
  for (let i = 0; i < 11; i++) {
    const stonelet = place(scene, rock, stone, [4.51 + Math.sin(i * 8) * 1.2, 0.05, -5.4 + 0.62 * Math.cos(i)]);
    stonelet.scale.set(0.84, 0.71 + 0.27 * Math.sin(i), 0.9);
    stonelet.rotation.y = i;
  }
  pines(scene, [[4.2, 0.38, -5.49, 1.55], [4.92, 0.44, -5.68, 2.05], [5.41, 0.41, -5.2, 1.23]]);
  for (const [x, z] of [[-4.84, 2.38], [-3.37, 3.53], [4.92, 1.09]]) {
    drum(scene, tile, 0.185, 0.23, [x, 0.1, z]);
    drum(scene, chalk, 0.147, 0.16, [x, 0.28, z]);
    drum(scene, tile, 0.095, 0.13, [x, 0.405, z]);
  }
  const boat = tug();
  scene.add(boat);
  watch('船身', boat);
  return p => {
    const u = smooth(p);
    camera.position.set(-3.1 + 7.5 * u, 7.65 - 0.4 * u, 17.5);
    camera.lookAt(-0.15 - u * 0.25, 1.94, 0.54);
    boat.position.set(3.18 - 2.68 * p, 0.035 + 0.029 * Math.sin(19 * p), 3.89);
    boat.rotation.z = 0.04 * Math.sin(19 * p + 1.2);
    glints.position.x = -p * 0.6;
  };
});
