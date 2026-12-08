import { createCoordinateMap, type Point3 } from './coordinates';

// Synthetic coordinates used to verify the interaction before loading MRI data.
export const demoFinding: Point3 = [77, 120, 56];
export const demoCoordinates = createCoordinateMap(
  [
    2, 0, 0, -23,
    0, 3, 0, 0,
    0, 0, 4, -4,
    0, 0, 0, 1,
  ],
  [
    0.001, 0, 0, 0,
    0, 0.001, 0, 0,
    0, 0, 0.001, 0,
    0, 0, 0, 1,
  ],
);
