import type { Object3D } from '@threert/scene';

export type FramingOptions = {
  edges?: ('left' | 'top' | 'right' | 'bottom')[];
  range?: [number, number];
  margin?: number;
  cover?: boolean;
  addedChildren?: boolean;
};

// Authoring annotations. The render bundle strips empty calls. The framing pass
// supplies a collector instead, so the checks never enter the native game.
export function watch(label: string, object: Object3D, options?: FramingOptions) {}
