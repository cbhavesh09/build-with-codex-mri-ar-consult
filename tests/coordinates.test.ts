import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createCoordinateMap } from '../src/coordinates.ts';

test('maps a scan landmark through a reflected, reordered voxel grid', () => {
  const map = createCoordinateMap(
    [0, -2, 0, 90, 3, 0, 0, -50, 0, 0, -4, 100, 0, 0, 0, 1],
    [0.001, 0, 0, 0, 0, 0, 0.001, 0, 0, -0.001, 0, 0, 0, 0, 0, 1],
  );
  assert.deepEqual(map.toVoxel([70, -35, 80]).map(value => Number(value.toFixed(10))), [5, 10, 5]);
  assert.deepEqual(map.toMesh([70, -35, 80]), [0.07, 0.08, 0.035]);
});

test('rejects a transform that collapses a scan axis', () => {
  assert.throws(() => createCoordinateMap(
    [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1],
    [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1],
  ), /invertible/);
});
