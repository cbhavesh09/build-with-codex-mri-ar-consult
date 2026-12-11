import { createCoordinateMap, type Affine, type Point3 } from './coordinates.ts';

export type LocalCaseFiles = { scan: File; mask: File; brain: File; finding: File; manifest: File };

async function verifyFiles(inputs: Record<string, File>, hashes?: Record<string, string>) {
  if (!hashes) throw new Error('Regenerate this export to include its file checksums.');
  await Promise.all(Object.entries(inputs).map(async ([name, file]) => {
    const bytes = await crypto.subtle.digest('SHA-256', await file.arrayBuffer());
    const digest = Array.from(new Uint8Array(bytes), (value) => value.toString(16).padStart(2, '0')).join('');
    if (digest !== hashes[name]) throw new Error(`The selected file does not match the export: ${name}.`);
  }));
}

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
  await verifyFiles({
    'scan.nii.gz': files.scan, 'mask.nii.gz': files.mask, 'brain.glb': files.brain, 'tumor.glb': files.finding,
  }, metadata.sha256);
  return { finding: metadata.finding, marker: map.toMesh(metadata.finding) };
}

export async function readLocalCt(scan: File, skull: File, manifest: File) {
  const metadata = JSON.parse(await manifest.text()) as {
    modality: string; voxelToScan: Affine; scanToMesh: Affine; sha256?: Record<string, string>;
  };
  if (metadata?.modality !== 'CT' || metadata.voxelToScan?.length !== 16 || metadata.scanToMesh?.length !== 16) {
    throw new Error('Choose the ct-case.json manifest from the CT exporter.');
  }
  const coordinates = createCoordinateMap(metadata.voxelToScan, metadata.scanToMesh);
  await verifyFiles({ 'scan.nii.gz': scan, 'skull.glb': skull }, metadata.sha256);
  return coordinates;
}
