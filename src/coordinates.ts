import { Matrix4, Vector3 } from 'three';

export type Point3 = readonly [number, number, number];

// Case manifests store row-major affine matrices. Three.js .set() accepts
// that order even though its internal storage is column-major.
export type Affine = Parameters<Matrix4['set']>;

function affine(values: Affine) {
  if (
    !values.every(Number.isFinite) ||
    values[12] !== 0 || values[13] !== 0 ||
    values[14] !== 0 || values[15] !== 1
  ) {
    throw new Error('Expected a finite affine transform');
  }
  const matrix = new Matrix4().set(...values);
  const determinant = matrix.determinant();
  if (determinant === 0 || !Number.isFinite(determinant)) {
    throw new Error('Expected an invertible affine transform');
  }
  return matrix;
}

export function createCoordinateMap(voxelToScan: Affine, scanToMesh: Affine) {
  const scanToVoxel = affine(voxelToScan).invert();
  const meshFromScan = affine(scanToMesh);
  const scanFromMesh = meshFromScan.clone().invert();
  return {
    toVoxel: (point: Point3): Point3 =>
      new Vector3(...point).applyMatrix4(scanToVoxel).toArray(),
    toMesh: (point: Point3): Point3 =>
      new Vector3(...point).applyMatrix4(meshFromScan).toArray(),
    toScan: (point: Point3): Point3 =>
      new Vector3(...point).applyMatrix4(scanFromMesh).toArray(),
  };
}
