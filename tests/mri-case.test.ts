import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { gunzipSync } from 'node:zlib';
import { createCoordinateMap, type Affine, type Point3 } from '../src/coordinates.ts';

const bundle = new URL('../public/cases/ucsf-0004/', import.meta.url);

function readNifti(name: string) {
  const data = gunzipSync(readFileSync(new URL(name, bundle)));
  assert.equal(data.readInt32LE(0), 348, 'expected a little-endian NIfTI-1 header');
  assert.equal(data.toString('ascii', 344, 347), 'n+1');
  assert.equal(data.readInt16LE(40), 3);
  assert.ok(data.readInt16LE(254) > 0, 'expected a defined sform');
  return {
    data,
    dimensions: [42, 44, 46].map((offset) => data.readInt16LE(offset)),
    sform: Array.from({ length: 12 }, (_, index) => data.readFloatLE(280 + index * 4)),
  };
}

test('published MRI and segmentation agree on the finding location', () => {
  const scan = readNifti('scan.nii.gz');
  const mask = readNifti('mask.nii.gz');
  const manifest = JSON.parse(readFileSync(new URL('case.json', bundle), 'utf8')) as {
    finding: Point3;
    voxelToScan: Affine;
    scanToMesh: Affine;
  };
  assert.deepEqual(mask.dimensions, scan.dimensions);
  // A signed zero represents the same affine coefficient as positive zero.
  assert.deepEqual(mask.sform.map((value) => value + 0), scan.sform.map((value) => value + 0));
  assert.deepEqual(manifest.voxelToScan.map((value) => value + 0), [...scan.sform.map((value) => value + 0), 0, 0, 0, 1]);
  const map = createCoordinateMap(manifest.voxelToScan, manifest.scanToMesh);
  const voxel = map.toVoxel(manifest.finding);
  const [i, j, k] = voxel.map(Math.round);
  const [width, height, depth] = mask.dimensions;
  assert.ok(i >= 0 && i < width && j >= 0 && j < height && k >= 0 && k < depth);
  assert.equal(mask.data.readInt16LE(70), 2, 'expected an unsigned 8-bit segmentation');
  const offset = mask.data.readFloatLE(108);
  assert.ok(Number.isInteger(offset) && offset >= 352);
  assert.ok(mask.data.length >= offset + width * height * depth);
  assert.ok(mask.data[offset + i + width * (j + height * k)] > 0, 'finding must be inside the supplied mask');
});
