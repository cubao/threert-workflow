import {
  BoxGeometry, BufferGeometry, CylinderGeometry, Mesh, MeshStandardMaterial, Object3D,
  SphereGeometry, Vector3,
} from '@threert/scene';

export type XYZ = [number, number, number];
export const paint = (color: number, roughness = 0.55, metalness = 0) =>
  new MeshStandardMaterial({ color, roughness, metalness });

export function place(parent: Object3D, geometry: BufferGeometry, material: MeshStandardMaterial, at: XYZ) {
  const mesh = new Mesh(geometry, material);
  mesh.position.set(...at);
  parent.add(mesh);
  return mesh;
}

// Grid lines crowd the fillet. Project vertices onto the nearest edge sphere,
// sharing tangent normals across box faces even where their UVs are split.
function fillet([w, h, d]: XYZ, r: number) {
  const g = new BoxGeometry(w, h, d, 9, 9, 9);
  const p = g.getAttribute('position')!, n = g.getAttribute('normal')!;
  const max = new Vector3(w / 2 - r, h / 2 - r, d / 2 - r);
  const min = max.clone().multiplyScalar(-1);
  const project = (v: number, span: number) =>
    Math.sign(v) * (span / 2 - r + r * (Math.abs(v) / span * 9 - 0.5) / 4);
  for (let i = 0; i < p.count; i++) {
    const v = new Vector3(project(p.getX(i), w), project(p.getY(i), h), project(p.getZ(i), d));
    const nearest = v.clone().clamp(min, max);
    const normal = v.sub(nearest).normalize();
    const point = nearest.addScaledVector(normal, r);
    p.setXYZ(i, point.x, point.y, point.z);
    n.setXYZ(i, normal.x, normal.y, normal.z);
  }
  return g;
}

const cube = new BoxGeometry();
const sphere = new SphereGeometry(1, 32, 20);
const cylinder = new CylinderGeometry(1, 1, 1, 64);
const rounded = new Map<string, BufferGeometry>();

export function box(parent: Object3D, mat: MeshStandardMaterial, size: XYZ, at: XYZ, r = 0) {
  if (r > 0) {
    if (r > Math.min(...size) / 2) throw Error('Fillet exceeds half the smallest dimension');
    const key = [...size, r].join(',');
    if (!rounded.has(key)) rounded.set(key, fillet(size, r));
    return place(parent, rounded.get(key)!, mat, at);
  }
  const mesh = place(parent, cube, mat, at);
  mesh.scale.set(...size);
  return mesh;
}

export function oval(parent: Object3D, mat: MeshStandardMaterial, radii: XYZ, at: XYZ) {
  const mesh = place(parent, sphere, mat, at);
  mesh.scale.set(...radii);
  return mesh;
}

export function drum(parent: Object3D, mat: MeshStandardMaterial, radius: number, h: number, at: XYZ) {
  const mesh = place(parent, cylinder, mat, at);
  mesh.scale.set(radius, h, radius);
  return mesh;
}
