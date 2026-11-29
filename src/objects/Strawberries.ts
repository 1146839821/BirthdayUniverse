import { BufferGeometry, DoubleSide, Float32BufferAttribute, Group, InstancedMesh,
  LatheGeometry, Object3D, SphereGeometry, Vector2 } from 'three';
import { coating } from './ritualMaterials';

export type BerryPlacement = { x: number; y: number; z: number; scale: number; angle: number };

export function addStrawberries(root: Group, places: readonly BerryPlacement[]) {
  const profile = [[0, 0], [.019, .005], [.038, .025], [.067, .062], [.086, .101],
    [.091, .129], [.086, .151], [.068, .171], [.044, .177], [0, .174]];
  const flesh = new InstancedMesh(new LatheGeometry(profile.map(([r, y]) => new Vector2(r, y)), 18),
    coating('#d63b5e', .015, .41), places.length);
  const leaves: number[] = [];
  const indices: number[] = [];
  for (let i = 0; i < 5; i++) {
    const angle = i * Math.PI * .4;
    const outer = (radius: number, offset: number, y: number) =>
      [Math.cos(angle + offset) * radius, y, Math.sin(angle + offset) * radius];
    leaves.push(0, .181, 0, ...outer(.053, -.30, .17), ...outer(.073, 0, .158), ...outer(.053, .30, .17));
    indices.push(i * 4, i * 4 + 2, i * 4 + 1, i * 4, i * 4 + 3, i * 4 + 2);
  }
  const foliage = new BufferGeometry().setAttribute('position', new Float32BufferAttribute(leaves, 3)).setIndex(indices);
  foliage.computeVertexNormals();
  const green = coating('#75925d', 0, .68);
  green.side = DoubleSide;
  const tops = new InstancedMesh(foliage, green, places.length);
  const seedRows = [{ height: .066, radius: .071, count: 5 }, { height: .103, radius: .086, count: 7 },
    { height: .137, radius: .091, count: 7 }];
  const seedCount = 19;
  const seeds = new InstancedMesh(new SphereGeometry(.006, 6, 4), coating('#ffc787', .06, .57), places.length * seedCount);
  const marker = new Object3D();
  for (const [index, place] of places.entries()) {
    const { x, y, z, scale, angle } = place;
    marker.position.set(x, y, z);
    marker.rotation.set(0, angle, .1 * Math.sin(angle));
    marker.scale.setScalar(scale);
    marker.updateMatrix();
    flesh.setMatrixAt(index, marker.matrix);
    tops.setMatrixAt(index, marker.matrix);
    let offset = index * seedCount;
    for (const [row, specification] of seedRows.entries()) {
      for (let seed = 0; seed < specification.count; seed++) {
        const direction = (seed + row * .32) * Math.PI * 2 / specification.count + angle;
        marker.position.set(x + Math.cos(direction) * specification.radius * scale,
          y + specification.height * scale, z + Math.sin(direction) * specification.radius * scale);
        marker.rotation.set(0, -direction, .30);
        marker.scale.set(scale, 1.55 * scale, scale);
        marker.updateMatrix();
        seeds.setMatrixAt(offset++, marker.matrix);
      }
    }
  }
  root.add(flesh, tops, seeds);
}
