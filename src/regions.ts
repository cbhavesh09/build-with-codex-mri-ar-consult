import { Matrix4, Vector3 } from 'three';
import type { Affine, Point3 } from './coordinates';

type RegionMetadata = {
  dimensions: Point3;
  names: Record<number, string>;
  meshToAtlas: Affine;
};

export function createRegionLookup(metadata: RegionMetadata, labels: Uint8Array) {
  const [width, height, depth] = metadata.dimensions;
  if (labels.length !== width * height * depth) throw new Error('Invalid region atlas dimensions');
  const transform = new Matrix4().set(...metadata.meshToAtlas);
  const atlasPoint = new Vector3();
  return (meshPoint: Vector3) => {
    atlasPoint.copy(meshPoint).applyMatrix4(transform);
    const { x, y, z } = atlasPoint;
    const [i, j, k] = [x, y, z].map(Math.round);
    let nearest: string | undefined;
    // The atlas grid is 2 mm. Look only within 6 mm of the surface intersection.
    let nearestSquared = 9;
    for (let c = Math.max(0, k - 3); c <= Math.min(depth - 1, k + 3); c++) {
      for (let b = Math.max(0, j - 3); b <= Math.min(height - 1, j + 3); b++) {
        for (let a = Math.max(0, i - 3); a <= Math.min(width - 1, i + 3); a++) {
          const squared = (a - x) ** 2 + (b - y) ** 2 + (c - z) ** 2;
          if (squared > nearestSquared) continue;
          const label = metadata.names[labels[a + width * (b + height * c)]];
          if (!label) continue;
          nearest = label;
          nearestSquared = squared;
        }
      }
    }
    return nearest;
  };
}

export async function loadRegions(caseBase: string, signal: AbortSignal) {
  const [metadata, atlas] = await Promise.all([
    fetch(`${caseBase}regions.json`, { signal }),
    fetch(`${caseBase}regions.bin.gz`, { signal }),
  ]);
  if (!metadata.ok || !atlas.ok || !atlas.body) throw new Error('Could not load anatomical labels');
  const bytes = await new Response(atlas.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  const info: RegionMetadata & { annotatedRegions: string[] } = await metadata.json();
  const lookup = createRegionLookup(info, new Uint8Array(bytes));
  const annotatedRegions = new Set(info.annotatedRegions);
  const ids = new Map(Object.entries(info.names).map(([id, name]) => [name, id]));
  return {
    atlasToMesh: new Matrix4().set(...info.meshToAtlas).invert(),
    lookup(point: Vector3) {
      const name = lookup(point);
      return name ? { name, id: ids.get(name)!, hasAnnotation: annotatedRegions.has(name) } : undefined;
    },
  };
}
