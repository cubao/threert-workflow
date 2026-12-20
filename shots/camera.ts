import { LatheGeometry, RectAreaLight, SkyColor } from '@threert/scene';
import { rangefinder } from '../assets/camera.ts';
import { place, paint, type XYZ } from '../assets/shapes.ts';
import { watch } from '../assets/framing.ts';
import { shot, smooth } from './shot.ts';

export default shot('camera', (scene, camera) => {
  const { body, lens } = rangefinder();
  scene.add(body);
  watch('机身', body);
  watch('镜筒', lens);
  // The sweep curls up behind the product throughout the camera arc.
  const sweep = [{ x: 0, y: 0 }];
  for (let i = 0; i <= 16; i++) {
    const a = Math.PI / 2 * i / 16;
    sweep.push({ x: 5 + 3 * Math.sin(a), y: 3 - 3 * Math.cos(a) });
  }
  sweep.push({ x: 8, y: 14 });
  place(scene, new LatheGeometry(sweep.reverse(), 96), paint(0xffc58b, 0.8), [0, 0, 0]);
  scene.environment = new SkyColor(0xfff5e4, 270);
  function bank(pos: XYZ, width: number, height: number, intensity: number) {
    const light = new RectAreaLight(0xffffff, intensity, width, height);
    light.card = false;
    light.position.set(...pos);
    light.lookAt(0, 1, 0);
    scene.add(light);
  }
  bank([-3.5, 5.3, 4], 3.2, 4, 2300);
  bank([4, 4.8, -3], 2, 4, 2850);
  bank([2.2, 5.4, 5.6], 1.4, 2.4, 2300);
  camera.setManualExposure(8.65);
  camera.fov = 27;

  return p => {
    const angle = -0.66 + 1.22 * smooth(p);
    camera.position.set(Math.sin(angle) * 7.9, 3.31 - 0.85 * p, Math.cos(angle) * 7.9);
    camera.lookAt(0, 1.12, 0.25);
    const focus = smooth((p - 0.24) / 0.51);
    lens.position.z = 0.48 + 0.26 * focus;
    lens.rotation.z = 0.85 - 1.45 * focus;
  };
});
