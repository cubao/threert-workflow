import { defineGame } from '@threert/gameplay';
import { PerspectiveCamera, Scene } from '@threert/scene';
import { seconds } from './cuts.ts';

type Pose = (progress: number) => void;
type Build = (scene: Scene, camera: PerspectiveCamera) => Pose;

export function shot(name: keyof typeof seconds, build: Build) {
  let pose: Pose;
  return defineGame({
    state: {}, handlers: {}, pointer: 'free',
    setup() {
      const scene = new Scene();
      const camera = new PerspectiveCamera(32, 16 / 9, 0.02, 500);
      scene.add(camera);
      pose = build(scene, camera);
      pose(0);
      return { scene, camera, options: { name, preset: 'preview',
        overrides: { post: { vignette: 0.16, bloom: { intensity: 0.18 } } } } };
    },
    frame({ time }) {
      pose(Math.min(time / seconds[name], 1));
    },
  });
}

export function smooth(t: number) {
  const x = Math.max(0, Math.min(1, t));
  return x * x * (3 - 2 * x);
}
