import { createCoordinateMap, type Affine, type Point3 } from './coordinates';

export const caseBase = `${import.meta.env.BASE_URL}cases/ucsf-0004/`;

type CaseMetadata = {
  finding: Point3;
  voxelToScan: Affine;
  scanToMesh: Affine;
};

export async function loadCase(signal: AbortSignal) {
  const response = await fetch(`${caseBase}case.json`, { signal });
  if (!response.ok) throw new Error('Could not load the MRI case metadata.');
  const metadata: CaseMetadata = await response.json();
  return {
    finding: metadata.finding,
    coordinates: createCoordinateMap(metadata.voxelToScan, metadata.scanToMesh),
  };
}

export type MriCase = Awaited<ReturnType<typeof loadCase>>;
