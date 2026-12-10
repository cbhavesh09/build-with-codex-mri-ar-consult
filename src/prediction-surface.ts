import { BufferGeometry, Float32BufferAttribute } from 'three';
import type { Point3 } from './coordinates';

const faces = [
  { axis: 0, sign: -1, corners: [[-1, -1, -1], [-1, -1, 1], [-1, 1, 1], [-1, 1, -1]] },
  { axis: 0, sign: 1, corners: [[1, -1, -1], [1, 1, -1], [1, 1, 1], [1, -1, 1]] },
  { axis: 1, sign: -1, corners: [[-1, -1, -1], [1, -1, -1], [1, -1, 1], [-1, -1, 1]] },
  { axis: 1, sign: 1, corners: [[-1, 1, -1], [-1, 1, 1], [1, 1, 1], [1, 1, -1]] },
  { axis: 2, sign: -1, corners: [[-1, -1, -1], [-1, 1, -1], [1, 1, -1], [1, -1, -1]] },
  { axis: 2, sign: 1, corners: [[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]] },
];

export function buildPredictionSurface(
  values: ArrayLike<number>,
  dimensions: Point3,
  voxelToScan: (point: Point3) => Point3,
  toMesh: (point: Point3) => Point3,
  originalFinding: Point3,
) {
  const [width, height, depth] = dimensions;
  if (values.length !== width * height * depth) throw new Error('Unexpected prediction volume size.');
  const strides = [1, width, width * height];
  const positions: number[] = [];
  let finding: Point3 | undefined;
  let closestDistance = Infinity;

  for (let z = 0; z < depth; z++) {
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const index = x + width * (y + height * z);
        if (!(values[index] > 0)) continue;
        const voxel: Point3 = [x, y, z];
        const scan = voxelToScan(voxel);
        const distance = scan.reduce((sum, value, axis) => sum + (value - originalFinding[axis]) ** 2, 0);
        if (distance < closestDistance) {
          closestDistance = distance;
          finding = scan;
        }
        for (const { axis, sign, corners } of faces) {
          const neighbor = voxel[axis] + sign;
          if (neighbor >= 0 && neighbor < dimensions[axis] && values[index + sign * strides[axis]] > 0) continue;
          if (positions.length >= 1_800_000) throw new Error('This prediction is too complex for the 3D viewer.');
          const points = corners.map(([dx, dy, dz]) =>
            toMesh(voxelToScan([x + dx / 2, y + dy / 2, z + dz / 2])));
          for (const corner of [0, 1, 2, 0, 2, 3]) positions.push(...points[corner]);
        }
      }
    }
  }
  if (!finding) throw new Error('The prediction contains no labeled voxels.');
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.computeVertexNormals();
  return { geometry, finding, markerPosition: toMesh(finding) };
}

export type PredictionSurface = ReturnType<typeof buildPredictionSurface>;
