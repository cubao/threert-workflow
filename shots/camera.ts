import { RectAreaLight, SkyColor } from '@threert/scene';
import { rangefinder } from '../assets/camera.ts';
import { box, paint, type XYZ } from '../assets/shapes.ts';
import { shot, smooth } from './shot.ts';

export default shot('camera', (scene, camera) => {
  const { body, lens } = rangefinder();
  scene.add(body);
  box(scene, paint(0xffbc75, 0.76), [80, 0.2, 80], [0, -0.101, 0]);
  scene.environment = new SkyColor(0xfff5e4, 115);
  function bank(pos: XYZ, width: number, height: number, intensity: number) {
    const light = new RectAreaLight(0xffffff, intensity, width, height);
    light.position.set(...pos);
    light.lookAt(0, 1, 0);
    scene.add(light);
  }
  bank([-3.5, 5.3, 4], 3.2, 4, 2300);
  bank([4, 4.8, -3], 2, 4, 2850);
  camera.setManualExposure(9.2);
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
