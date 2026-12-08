import { useEffect, useRef, useState } from 'react';
import type { Niivue } from '@niivue/niivue';
import { caseBase } from './mri-case';
import type { Point3 } from './coordinates';

function centerFinding(viewer: Niivue, finding: Point3) {
  viewer.scene.crosshairPos = viewer.mm2frac([...finding]);
  viewer.drawScene();
}

export function Slices({ finding, selection }: { finding: Point3; selection: number }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const readyViewer = useRef<Niivue>(null);
  const [status, setStatus] = useState('Loading MRI slices…');

  useEffect(() => {
    let cancelled = false;
    let viewer: Niivue | undefined;
    const target = canvas.current!;
    async function load() {
      try {
        const { Niivue, SLICE_TYPE } = await import('@niivue/niivue');
        if (cancelled) return;
        viewer = new Niivue({ show3Dcrosshair: false, crosshairColor: [0.3, 0.9, 1, 1] });
        await viewer.attachToCanvas(target);
        if (cancelled) return;
        viewer.setSliceType(SLICE_TYPE.MULTIPLANAR);
        await viewer.loadVolumes([
          { url: `${caseBase}scan.nii.gz` },
          { url: `${caseBase}mask.nii.gz`, colormap: 'warm', opacity: 0.5, cal_min: 0, cal_max: 1 },
        ]);
        if (cancelled) return;
        readyViewer.current = viewer;
        centerFinding(viewer, finding);
        setStatus('');
      } catch {
        if (!cancelled) setStatus('Could not render the MRI slices on this device.');
      } finally {
        if (cancelled) viewer?.cleanup();
      }
    }
    void load();
    return () => {
      cancelled = true;
      readyViewer.current?.cleanup();
      readyViewer.current = null;
    };
  }, [finding]);

  useEffect(() => {
    if (readyViewer.current) centerFinding(readyViewer.current, finding);
  }, [finding, selection]);

  return (
    <section aria-labelledby="slices-heading">
      <h2 id="slices-heading">MRI cross-sections</h2>
      {status && <p role="status">{status}</p>}
      <canvas className="slice-canvas" ref={canvas} aria-label="Axial, coronal, and sagittal MRI slices" />
    </section>
  );
}
