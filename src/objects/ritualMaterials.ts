import { Group, Mesh, MeshStandardMaterial } from 'three';
import type { BufferGeometry, Material } from 'three';

export const coating = (color: string, metalness = 0, roughness = .54) => new MeshStandardMaterial({ color, metalness, roughness });

export function put(parent: Group, geometry: BufferGeometry, material: Material, x: number, y: number, z: number) {
  const mesh = new Mesh(geometry, material);
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}

export function disposeMeshes(root: Group) {
  const materials = new Set<Material>();
  const geometries = new Set<BufferGeometry>();
  root.traverse((object) => {
    if (!(object instanceof Mesh)) return;
    geometries.add(object.geometry);
    for (const material of Array.isArray(object.material) ? object.material : [object.material]) materials.add(material);
    if ('isInstancedMesh' in object && object.isInstancedMesh && 'dispose' in object && typeof object.dispose === 'function') object.dispose();
  });
  geometries.forEach((geometry) => geometry.dispose());
  materials.forEach((material) => material.dispose());
  root.removeFromParent();
}
