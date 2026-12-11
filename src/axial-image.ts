import { Matrix4, Vector3 } from 'three';
import type { Point3 } from './coordinates';

export const slicePlanes = {
  axial: [0, 1, 2],
  coronal: [0, 2, 1],
  sagittal: [1, 2, 0],
} as const;

export type SlicePlane = keyof typeof slicePlanes;

export function axialImage(
  values: ArrayLike<number>,
  dimensions: Point3,
  voxelToScan: Matrix4,
  point: Point3,
  intensity: { low: number; high: number; slope: number; intercept: number },
  plane: SlicePlane = 'axial',
) {
  const [horizontal, vertical, normal] = slicePlanes[plane];
  const width = dimensions[horizontal];
  const height = dimensions[vertical];
  const voxel = new Vector3(...point).applyMatrix4(voxelToScan.clone().invert()).toArray();
  const index = Math.max(0, Math.min(dimensions[normal] - 1, Math.round(voxel[normal])));
  const strides = [1, dimensions[0], dimensions[0] * dimensions[1]];
  const pixels = new Uint8ClampedArray(width * height * 4);
  const { low, high, slope, intercept } = intensity;
  for (let row = 0; row < height; row++) {
    const source = index * strides[normal] + (height - 1 - row) * strides[vertical];
    for (let x = 0; x < width; x++) {
      const output = 4 * (row * width + x);
      const gray = 255 * ((values[source + x * strides[horizontal]] * slope + intercept - low) / (high - low));
      pixels[output] = pixels[output + 1] = pixels[output + 2] = gray;
      pixels[output + 3] = 255;
    }
  }
  return { pixels, width, height, index, crosshair: [voxel[horizontal] + 0.5, height - voxel[vertical] - 0.5] };
}
