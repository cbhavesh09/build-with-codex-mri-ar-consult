import { useEffect, useRef, useState } from 'react';
import { Matrix4, Vector3 } from 'three';
import type { Point3 } from './coordinates';
import { axialImage, slicePlanes, type SlicePlane } from './axial-image';
import { caseBase } from './mri-case';

async function loadAxialVolume(signal: AbortSignal, source: string | File, modality: 'MRI' | 'CT',
  windowMin?: number, windowMax?: number) {
  const { NVImage } = await import('@niivue/niivue');
  let file = source;
  if (typeof file === 'string') {
    const response = await fetch(file, { signal });
    if (!response.ok) throw new Error('Could not download the scan.');
    file = new File([await response.arrayBuffer()], 'scan.nii.gz');
  }
  const image = await NVImage.loadFromFile({ file });
  if (!image.matRAS || !image.dimsRAS) throw new Error('Scan has no spatial grid.');
  const transform = image.matRAS;
  function world(i: number, j: number, k: number) {
    const [x, y, z] = image.vox2mm([i, j, k], transform);
    return new Vector3(x, y, z);
  }
  const origin = world(0, 0, 0);
  const axes = [world(1, 0, 0).sub(origin), world(0, 1, 0).sub(origin), world(0, 0, 1).sub(origin)] as const;
  const voxelToScan = new Matrix4().makeBasis(
    ...axes,
  ).setPosition(origin);
  const values = image.img2RAS();
  const dimensions = image.dimsRAS.slice(1, 4) as [number, number, number];
  const low = windowMin ?? (modality === 'CT' ? 0 : image.cal_min ?? 0);
  const high = windowMax ?? (modality === 'CT' ? 1500 : image.cal_max ?? low + 1);
  return {
    values, dimensions, voxelToScan, spacing: axes.map((axis) => axis.length()),
    intensity: {
      low, high: high > low ? high : low + 1,
      slope: image.hdr?.scl_slope || 1, intercept: image.hdr?.scl_inter || 0,
    },
  };
}

export function ArAxial({ point, onClose, source = `${caseBase}scan.nii.gz`, modality = 'MRI', windowMin, windowMax }: {
  point: Point3; onClose: () => void; source?: string | File; modality?: 'MRI' | 'CT'; windowMin?: number; windowMax?: number;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [volume, setVolume] = useState<Awaited<ReturnType<typeof loadAxialVolume>>>();
  const [status, setStatus] = useState('Loading scan…');
  const [plane, setPlane] = useState<SlicePlane>('axial');
  const [index, setIndex] = useState<number>();

  useEffect(() => {
    const controller = new AbortController();
    void loadAxialVolume(controller.signal, source, modality, windowMin, windowMax).then((data) => {
      if (!controller.signal.aborted) setVolume(data);
    }).catch(() => {
      if (!controller.signal.aborted) setStatus('Could not load the scan.');
    });
    return () => controller.abort();
  }, [source, modality, windowMin, windowMax]);

  useEffect(() => {
    if (!volume || !canvas.current) return;
    const { values, dimensions, voxelToScan, intensity } = volume;
    const image = axialImage(values, dimensions, voxelToScan, point, intensity, plane);
    const context = canvas.current.getContext('2d');
    if (!context) {
      setStatus('Axial preview is unavailable on this device.');
      return;
    }
    canvas.current.width = image.width;
    canvas.current.height = image.height;
    const [horizontal, vertical] = slicePlanes[plane];
    canvas.current.style.aspectRatio = `${image.width * volume.spacing[horizontal]} / ${image.height * volume.spacing[vertical]}`;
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
  }, [point, volume, plane]);

  const orientation = plane === 'sagittal' ? ['P', 'A'] : ['L', 'R'];
  return (
    <section className="ar-axial" aria-label={`${modality} slice preview`}>
      <div className="ar-axial-heading">
        <strong>{modality}{index !== undefined && ` · ${index + 1}`}</strong>
        <button onClick={onClose} aria-label="Close scan slice preview">×</button>
      </div>
      <div className="ar-plane-controls" role="group" aria-label="Scan plane">
        {(Object.keys(slicePlanes) as SlicePlane[]).map((name) => (
          <button key={name} aria-label={name} aria-pressed={plane === name} onClick={() => setPlane(name)}>
            {name.slice(0, 3)}
          </button>
        ))}
      </div>
      {status && <p role="status">{status}</p>}
      <canvas ref={canvas} hidden={!!status} aria-label={`${plane} ${modality} with a crosshair at the selected point`} />
      {index !== undefined && <div className="ar-axial-sides"><span>{orientation[0]}</span><span>{orientation[1]}</span></div>}
    </section>
  );
}
