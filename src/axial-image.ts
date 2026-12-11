import { Matrix4, Vector3 } from 'three';
import type { Point3 } from './coordinates';

export function axialImage(
  values: ArrayLike<number>,
  dimensions: Point3,
  voxelToScan: Matrix4,
  point: Point3,
  intensity: { low: number; high: number; slope: number; intercept: number },
) {
  const [width, height, depth] = dimensions;
  const voxel = new Vector3(...point).applyMatrix4(voxelToScan.clone().invert());
  const z = Math.max(0, Math.min(depth - 1, Math.round(voxel.z)));
  const pixels = new Uint8ClampedArray(width * height * 4);
  const { low, high, slope, intercept } = intensity;
  for (let row = 0; row < height; row++) {
    const source = width * (height - 1 - row + height * z);
    for (let x = 0; x < width; x++) {
      const output = 4 * (row * width + x);
      const gray = 255 * ((values[source + x] * slope + intercept - low) / (high - low));
      pixels[output] = pixels[output + 1] = pixels[output + 2] = gray;
      pixels[output + 3] = 255;
    }
  }
  return { pixels, width, height, index: z, crosshair: [voxel.x + 0.5, height - voxel.y - 0.5] };
}
