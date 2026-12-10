import { createCoordinateMap, type Affine, type Point3 } from './coordinates.ts';

export type LocalCaseFiles = { scan: File; mask: File; brain: File; finding: File; manifest: File };

export async function readLocalCase(files: LocalCaseFiles) {
  const metadata = JSON.parse(await files.manifest.text()) as {
    finding: Point3; voxelToScan: Affine; scanToMesh: Affine; sha256?: Record<string, string>;
  };
  if (!metadata || !Array.isArray(metadata.finding) || metadata.finding.length !== 3 || !metadata.finding.every(Number.isFinite)) {
    throw new Error('The export has no valid finding point.');
  }
  if (metadata.voxelToScan?.length !== 16 || metadata.scanToMesh?.length !== 16) {
    throw new Error('The export is missing a valid coordinate transform.');
  }
  const map = createCoordinateMap(metadata.voxelToScan, metadata.scanToMesh);
  if (!metadata.sha256) throw new Error('Regenerate this export to include its file checksums.');
  const inputs = {
    'scan.nii.gz': files.scan, 'mask.nii.gz': files.mask, 'brain.glb': files.brain, 'tumor.glb': files.finding,
  };
  await Promise.all(Object.entries(inputs).map(async ([name, file]) => {
    const bytes = await crypto.subtle.digest('SHA-256', await file.arrayBuffer());
    const digest = Array.from(new Uint8Array(bytes), (value) => value.toString(16).padStart(2, '0')).join('');
    if (digest !== metadata.sha256?.[name]) throw new Error(`The selected file does not match the export: ${name}.`);
  }));
  return { finding: metadata.finding, marker: map.toMesh(metadata.finding) };
}
