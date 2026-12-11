import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { gunzipSync } from 'node:zlib';
import { Matrix4, Vector3 } from 'three';
import { NVImage } from '@niivue/niivue';
import { createCoordinateMap, type Affine, type Point3 } from '../src/coordinates.ts';
import { buildPredictionSurface } from '../src/prediction-surface.ts';
import { createRegionLookup } from '../src/regions.ts';
import { generateDemoExplanation } from '../scripts/demo-ai.ts';
import { readLocalCase, readLocalCt } from '../src/local-case.ts';
import { axialImage } from '../src/axial-image.ts';

test('axial preview selects a scan plane and maps the crosshair to the displayed row', () => {
  const values = [0, 0, 0, 0, 10, 20, 30, 40];
  const affine = new Matrix4().makeScale(2, 3, 4).setPosition(8, 9, 10);
  const { index, pixels, crosshair } = axialImage(values, [2, 2, 2], affine, [10, 12, 14], {
    low: 0, high: 40, slope: 1, intercept: 0,
  });
  assert.equal(index, 1);
  assert.deepEqual(crosshair, [1.5, 0.5]);
  assert.deepEqual([pixels[0], pixels[4], pixels[8], pixels[12]], [191, 255, 64, 128]);
});

test('coronal and sagittal views intersect the same scan point', () => {
  const values = [0, 0, 0, 0, 10, 20, 30, 40];
  const intensity = { low: 0, high: 40, slope: 1, intercept: 0 };
  const point: Point3 = [1, 0, 1];
  const coronal = axialImage(values, [2, 2, 2], new Matrix4(), point, intensity, 'coronal');
  const sagittal = axialImage(values, [2, 2, 2], new Matrix4(), point, intensity, 'sagittal');
  assert.equal(coronal.index, 0);
  assert.equal(sagittal.index, 1);
  assert.deepEqual(coronal.crosshair, [1.5, 0.5]);
  assert.deepEqual(sagittal.crosshair, [0.5, 0.5]);
  assert.equal(coronal.pixels[4], 128);
  assert.equal(sagittal.pixels[0], 128);
});

test('bundled synthetic CT files pass the same checks as local CT exports', async () => {
  const source = new URL('../public/cases/synthetic-head-ct/', import.meta.url);
  const file = (name: string) => new File([readFileSync(new URL(name, source))], name);
  const scan = file('scan.nii.gz');
  const map = await readLocalCt(scan, file('skull.glb'), file('ct-case.json'));
  const point: Point3 = [18, 0, 10];
  const result = map.toScan(map.toMesh(point));
  result.forEach((coordinate, axis) => assert.ok(Math.abs(coordinate - point[axis]) < 0.001));
  const header = gunzipSync(new Uint8Array(await scan.arrayBuffer()));
  assert.equal(header.readInt16LE(40), 3);
  assert.equal(header.readInt16LE(42), 64);
  assert.equal(header.readInt16LE(46), 80);
  const offset = header.readFloatLE(108);
  const valueAt = (x: number, y: number, z: number) =>
    header.readInt16LE(offset + 2 * (x + 64 * (y + 80 * z)));
  assert.equal(valueAt(32, 62, 12), 950, 'the jaw includes a distinct chin');
  assert.ok(valueAt(43, 64, 41) < 350, 'the eye socket is open');
});

test('bundled real CT matches its public derivative manifest', async () => {
  const source = new URL('../public/cases/head-ct/', import.meta.url);
  const file = (name: string) => new File([readFileSync(new URL(name, source))], name);
  const scan = file('scan.nii.gz');
  const map = await readLocalCt(scan, file('skull.glb'), file('ct-case.json'));
  const point: Point3 = [0, 0, 100];
  assert.deepEqual(map.toScan(map.toMesh(point)).map(Math.round), point);
  const volume = gunzipSync(new Uint8Array(await scan.arrayBuffer()));
  assert.equal(volume.readInt16LE(46), 131, 'the export covers the source scan depth');
  const firstVoxel = volume.readFloatLE(108);
  let bone = 0;
  for (let offset = firstVoxel; offset < volume.length; offset += 2) {
    const value = volume.readInt16LE(offset);
    if (value >= 1400) bone++;
    else if (value !== -1000) assert.fail('found a non-bone voxel in the published derivative');
  }
  assert.ok(bone > 100000);
});

const bundle = new URL('../public/cases/ucsf-0004/', import.meta.url);
const reference = new URL('../public/reference/mni152/', import.meta.url);

test('downloadable MRI verifies in the local case importer and its simulated prior shares the scan grid', async () => {
  const file = (name: string) => new File([readFileSync(new URL(name, bundle))], name);
  const imported = await readLocalCase({
    scan: file('scan.nii.gz'), mask: file('mask.nii.gz'), brain: file('brain.glb'),
    finding: file('tumor.glb'), manifest: file('case.json'),
  });
  assert.equal(imported.finding.length, 3);
  const scan = readNifti('scan.nii.gz');
  const prior = readNifti('prior-demo.nii.gz');
  assert.deepEqual(prior.dimensions, scan.dimensions);
  assert.deepEqual(prior.sform.map((value) => value + 0), scan.sform.map((value) => value + 0));
  assert.ok(!prior.data.equals(scan.data));
});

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

test('bundled research prediction aligns with the public MRI in the viewer grid', async () => {
  const load = (name: string) => NVImage.loadFromFile({
    file: new File([readFileSync(new URL(name, bundle))], name),
  });
  const [scan, prediction] = await Promise.all([load('scan.nii.gz'), load('prediction.nii.gz')]);
  assert.deepEqual(prediction.dimsRAS, scan.dimsRAS);
  assert.deepEqual(Array.from(prediction.matRAS!, (value) => value + 0), Array.from(scan.matRAS!, (value) => value + 0));
  assert.equal(prediction.img2RAS().reduce((count, value) => count + Number(value > 0), 0), 35592);
});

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
  const scanPoint = map.toScan(map.toMesh(manifest.finding));
  assert.ok(scanPoint.every((value, axis) => Math.abs(value - manifest.finding[axis]) < 0.001));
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

test('release includes the GLB surfaces and the reference copyright notice', () => {
  const meshes = [new URL('brain.glb', bundle), new URL('tumor.glb', bundle),
    new URL('brain.glb', reference), new URL('symmetric-atlas-grid.glb', reference)];
  for (const mesh of meshes) {
    const data = readFileSync(mesh);
    assert.equal(data.toString('ascii', 0, 4), 'glTF', mesh.pathname);
    assert.equal(data.readUInt32LE(4), 2, mesh.pathname);
    assert.equal(data.readUInt32LE(8), data.length, mesh.pathname);
    const jsonEnd = 20 + data.readUInt32LE(12);
    assert.equal(data.toString('ascii', 16, 20), 'JSON', mesh.pathname);
    const { meshes: definitions } = JSON.parse(data.toString('utf8', 20, jsonEnd));
    assert.ok(definitions.some((definition: { primitives: { attributes: { POSITION?: number } }[] }) =>
      definition.primitives.some((primitive) => Number.isInteger(primitive.attributes.POSITION))));
    assert.equal(data.toString('ascii', jsonEnd + 4, jsonEnd + 7), 'BIN', mesh.pathname);
    assert.equal(jsonEnd + 8 + data.readUInt32LE(jsonEnd), data.length, mesh.pathname);
  }
  const license = readFileSync(new URL('LICENSE.txt', reference), 'utf8');
  assert.match(license, /Copyright.*Louis Collins/);
  assert.match(license, /Permission to use, copy, modify, and distribute/);
});

test('prediction surface places a marker on a positive voxel and omits internal faces', () => {
  const result = buildPredictionSurface(
    [0, 1, 1], [3, 1, 1],
    ([x, y, z]) => [x + 10, y, z],
    ([x, y, z]) => [x * 0.001, y * 0.001, z * 0.001],
    [10, 0, 0],
  );
  assert.deepEqual(result.finding, [11, 0, 0]);
  assert.deepEqual(result.markerPosition, [0.011, 0, 0]);
  assert.equal(result.geometry.getAttribute('position').count, 60);
  result.geometry.dispose();
  assert.throws(() => buildPredictionSurface([0], [1, 1, 1], (point) => point, (point) => point, [0, 0, 0]),
    /no labeled voxels/);
});

test('atlas lookup preserves atlas coordinates and leaves distant points unnamed', () => {
  const metadata = JSON.parse(readFileSync(new URL('regions.json', bundle), 'utf8'));
  const labels = gunzipSync(readFileSync(new URL('regions.bin.gz', bundle)));
  const names = Object.values(metadata.names);
  assert.ok(metadata.annotatedRegions.length > 0 && metadata.annotatedRegions.length < names.length);
  for (const name of metadata.annotatedRegions) assert.ok(names.includes(name));
  const lookup = createRegionLookup(metadata, labels);
  const [width, height] = metadata.dimensions;
  const meshFromAtlas = new Matrix4().set(...(metadata.meshToAtlas as Affine)).invert();
  for (const name of ['Left Superior Frontal', 'Right Superior Frontal']) {
    const id = Number(Object.keys(metadata.names).find((key) =>
      metadata.names[key].toLowerCase() === name.toLowerCase()));
    const index = labels.indexOf(id);
    assert.ok(index >= 0, name);
    const point = new Vector3(index % width, Math.floor(index / width) % height,
      Math.floor(index / (width * height))).applyMatrix4(meshFromAtlas);
    assert.equal(lookup(point), metadata.names[id]);
  }
  assert.equal(lookup(new Vector3(10, 10, 10)), undefined);
});

test('every region and consultation explanation has a bundled audio clip', () => {
  const { names } = JSON.parse(readFileSync(new URL('regions.json', bundle), 'utf8'));
  for (const clip of [...Object.keys(names).map((id) => `region-${id}`), 'annotation', 'prediction']) {
    const audio = readFileSync(new URL(`narration/${clip}.mp3`, bundle));
    assert.ok(audio.length > 1000, clip);
    assert.equal(audio.toString('ascii', 0, 3), 'ID3', clip);
  }
});

test('Groq sends fixed demo text and reads the explanation response', async () => {
  const result = await generateDemoExplanation('test-key', async (url, options) => {
    assert.equal(String(url), 'https://api.groq.com/openai/v1/chat/completions');
    assert.equal(new Headers(options?.headers).get('authorization'), 'Bearer test-key');
    const payload = JSON.parse(String(options?.body));
    assert.equal(payload.model, 'openai/gpt-oss-20b');
    assert.equal(payload.messages.length, 2);
    assert.match(payload.messages[1].content, /public research brain MRI/);
    return Response.json({ choices: [{ message: { content: 'A sample explanation.' } }] });
  });
  assert.equal(result, 'A sample explanation.');
  await assert.rejects(generateDemoExplanation('test-key', async () => new Response(null, { status: 429 })), /quota/);
  await assert.rejects(generateDemoExplanation('test-key', async () => new Response(null, { status: 403 })), { status: 403 });
});

test('imported case verifies all four files before returning a linked marker', async () => {
  const source = 'same export';
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(source));
  const checksum = Buffer.from(bytes).toString('hex');
  const matrix = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
  const files = {
    scan: new File([source], 'scan.nii.gz'),
    mask: new File([source], 'mask.nii.gz'),
    brain: new File([source], 'brain.glb'),
    finding: new File([source], 'tumor.glb'),
    manifest: new File([JSON.stringify({
      finding: [1, 2, 3], voxelToScan: matrix, scanToMesh: matrix,
      sha256: Object.fromEntries(['scan.nii.gz', 'mask.nii.gz', 'brain.glb', 'tumor.glb'].map((name) => [name, checksum])),
    })], 'case.json'),
  };
  assert.deepEqual(await readLocalCase(files), { finding: [1, 2, 3], marker: [1, 2, 3] });
  await assert.rejects(readLocalCase({ ...files, mask: new File(['different export'], 'mask.nii.gz') }), /mask\.nii\.gz/);
});

test('CT linking verifies its two files and maps surface points back to scan millimetres', async () => {
  const data = 'test CT export';
  const checksum = Buffer.from(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(data))).toString('hex');
  const scan = new File([data], 'scan.nii.gz');
  const skull = new File([data], 'skull.glb');
  const manifest = new File([JSON.stringify({
    modality: 'CT',
    voxelToScan: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1],
    scanToMesh: [0.001, 0, 0, 0.01, 0, 0, 0.001, 0.02, 0, -0.001, 0, 0.03, 0, 0, 0, 1],
    sha256: { 'scan.nii.gz': checksum, 'skull.glb': checksum },
  })], 'ct-case.json');
  const point = (await readLocalCt(scan, skull, manifest)).toScan([0.01, 0.02, 0.03]);
  assert.ok(point.every((value) => Math.abs(value) < 1e-9));
  await assert.rejects(readLocalCt(new File(['other CT'], 'scan.nii.gz'), skull, manifest), /scan\.nii\.gz/);
});
