import { useEffect, useRef, useState } from 'react';
import { Matrix4, Vector3 } from 'three';
import type { Point3 } from './coordinates';
import { axialImage } from './axial-image';
import { caseBase } from './mri-case';

async function loadAxialVolume(signal: AbortSignal) {
  const { NVImage } = await import('@niivue/niivue');
  const response = await fetch(`${caseBase}scan.nii.gz`, { signal });
  if (!response.ok) throw new Error('Could not download the MRI.');
  const data = await response.arrayBuffer();
  const image = await NVImage.loadFromFile({ file: new File([data], 'scan.nii.gz') });
  if (!image.matRAS || !image.dimsRAS) throw new Error('MRI has no spatial grid.');
  const transform = image.matRAS;
  function world(i: number, j: number, k: number) {
    const [x, y, z] = image.vox2mm([i, j, k], transform);
    return new Vector3(x, y, z);
  }
  const origin = world(0, 0, 0);
  const voxelToScan = new Matrix4().makeBasis(
    world(1, 0, 0).sub(origin), world(0, 1, 0).sub(origin), world(0, 0, 1).sub(origin),
  ).setPosition(origin);
  const values = image.img2RAS();
  const dimensions = image.dimsRAS.slice(1, 4) as [number, number, number];
  const low = image.cal_min ?? 0;
  const high = image.cal_max ?? low + 1;
  return {
    values, dimensions, voxelToScan,
    intensity: {
      low, high: high > low ? high : low + 1,
      slope: image.hdr?.scl_slope || 1, intercept: image.hdr?.scl_inter || 0,
    },
  };
}

export function ArAxial({ point, onClose }: { point: Point3; onClose: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [volume, setVolume] = useState<Awaited<ReturnType<typeof loadAxialVolume>>>();
  const [status, setStatus] = useState('Loading MRI…');
  const [index, setIndex] = useState<number>();

  useEffect(() => {
    const controller = new AbortController();
    void loadAxialVolume(controller.signal).then((data) => {
      if (!controller.signal.aborted) setVolume(data);
    }).catch(() => {
      if (!controller.signal.aborted) setStatus('Could not load the axial MRI.');
    });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (!volume || !canvas.current) return;
    const { values, dimensions, voxelToScan, intensity } = volume;
    const image = axialImage(values, dimensions, voxelToScan, point, intensity);
    const context = canvas.current.getContext('2d');
    if (!context) {
      setStatus('Axial preview is unavailable on this device.');
      return;
    }
    canvas.current.width = image.width;
    canvas.current.height = image.height;
    context.putImageData(new ImageData(new Uint8ClampedArray(image.pixels), image.width, image.height), 0, 0);
    const [x, y] = image.crosshair;
    context.strokeStyle = '#67e8f9';
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(x - 14, y);
    context.lineTo(x + 14, y);
    context.moveTo(x, y - 14);
    context.lineTo(x, y + 14);
    context.stroke();
    setIndex(image.index);
    setStatus('');
  }, [point, volume]);

  return (
    <section className="ar-axial" aria-label="Axial MRI preview">
      <div className="ar-axial-heading">
        <strong>Axial MRI{index !== undefined && ` · ${index + 1}`}</strong>
        <button onClick={onClose} aria-label="Close axial MRI preview">×</button>
      </div>
      {status && <p role="status">{status}</p>}
      <canvas ref={canvas} hidden={!!status} aria-label="Axial MRI with a crosshair at the selected point" />
      {index !== undefined && <div className="ar-axial-sides" aria-label="Left and right orientation"><span>L</span><span>R</span></div>}
    </section>
  );
}
