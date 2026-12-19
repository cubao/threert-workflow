import { CylinderGeometry, SkyGradient } from '@threert/scene';
import { chalk, cottage, daylight, grass, pines, rock, stone } from '../assets/coast.ts';
import { train, viaduct } from '../assets/rail.ts';
import { box, paint, place } from '../assets/shapes.ts';
import { shot } from './shot.ts';

export default shot('valley', (scene, camera) => {
  daylight(scene);
  scene.environment = new SkyGradient({ zenith: 0x3992ff, horizon: 0x9ae1ff, ground: 0xffeedb, intensity: 16700 });
  camera.setManualExposure(14.15);
  camera.fov = 29.5;
  box(scene, paint(0x23889c, 0.34), [160, 0.2, 120], [0, -0.1, 0]);
  const peaks = paint(0x83b3c8);
  peaks.flatShading = true;
  for (let i = -4; i <= 4; i++) {
    const h = 6.55 + 1.57 * Math.cos(i * 14.16);
    const x = 6.41 * i + 1.5, z = -22 + 2 * Math.sin(12 * i);
    const base = new CylinderGeometry(1.72, 7.46, h * 0.77, 7);
    place(scene, base, peaks, [x, h * 0.385, z]);
    place(scene, new CylinderGeometry(0, 1.72, h * 0.23, 7), chalk, [x, h * 0.885, z]);
  }
  const haze = paint(0x92baca);
  for (let i = -6; i <= 6; i++) {
    const ridge = place(scene, rock, haze, [i * 8, -0.5, -37]);
    ridge.scale.set(12, 6 + 1.5 * Math.sin(i * 4), 8);
  }
  box(scene, grass, [60, 0.87, 21], [0, -0.07, -14.3]);
  const grove: [number, number, number, number][] = [];
  for (let row = 0; row < 12; row++) {
    for (let col = 0; col < 36; col++) {
      const x = col * 1.09 - 19 + 0.35 * Math.cos(col * row + row);
      const z = -5.05 - row * 1.07 + 0.26 * Math.sin(7 * col);
      if (row < 3 && Math.abs(x + 3) < 3.6) continue;
      const h = 1.49 + row * 0.153 + Math.sin(381 * col + 29 * row) * 0.82;
      grove.push([x, 0.355, z, h]);
    }
  }
  pines(scene, grove);
  box(scene, grass, [6.65, 1.7, 3.61], [-3.23, 1.2, -6.11], 0.68);
  for (let i = 0; i < 4; i++) cottage(scene, [-5.62 + 1.65 * i, 2.05, -5.65 - i % 2], 1.06);
  for (let i = -40; i < 40; i++) {
    const crag = place(scene, rock, stone, [i * 0.52, 0.09, -3.87 + Math.sin(i) * 0.24]);
    crag.scale.set(0.61, 0.56, 0.64);
    crag.rotation.y = i;
  }
  viaduct(scene);
  const roll = train();
  scene.add(roll(-5));
  return p => {
    const x = -5 + 10 * p;
    roll(x);
    camera.position.set(6.4 + x * 0.38, 5.78 - 1.62 * p, 13.29);
    camera.lookAt(x * 0.82 + 0.53, 3.17 - 0.27 * p, 0);
  };
});
