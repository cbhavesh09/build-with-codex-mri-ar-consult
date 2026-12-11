import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { Box3, Group, Mesh, MeshStandardMaterial } from 'three';
import type { Point3 } from './coordinates';
import { readLocalCase, readLocalCt, type LocalCaseFiles } from './local-case';
import { loadLocalGlb } from './local-surface';
import { createViewer } from './viewer';
import { ArAxial } from './ar-axial';

type Props = { files: LocalCaseFiles; onFinding: (point: Point3) => void; ct?: never; ctScan?: never; ctManifest?: never }
  | { ct: File; ctScan?: File; ctManifest?: File; files?: never; onFinding: (point: Point3) => void; sample?: boolean; ctWindow?: readonly [number, number] };

export function LocalCaseSurface(props: Props) {
  const { files, onFinding, ct, ctScan, ctManifest } = props;
  const modality = ct ? 'CT' : 'MRI';
  const ctWindow = 'ctWindow' in props ? props.ctWindow : undefined;
  const sample = 'sample' in props && props.sample === true;
  const title = sample ? 'Head CT' : `Local ${modality}`;
  const canvas = useRef<HTMLCanvasElement>(null);
  const overlay = useRef<HTMLDivElement>(null);
  const viewer = useRef<ReturnType<typeof createViewer>>(null);
  const finding = useRef<Point3>(null);
  const onFindingRef = useRef(onFinding);
  onFindingRef.current = onFinding;
  const [status, setStatus] = useState('Checking the local export…');
  const [supported, setSupported] = useState(false);
  const [ready, setReady] = useState(false);
  const [linkedCt, setLinkedCt] = useState(false);
  const [hasCtPoint, setHasCtPoint] = useState(false);
  const [previewPoint, setPreviewPoint] = useState<Point3>();
  const [linkStatus, setLinkStatus] = useState('');
  const [ar, setAR] = useState<'inactive' | 'placing' | 'placed' | 'selected'>('inactive');
  const drag = useRef<{ id: number; x: number; y: number; moved: boolean }>(null);

  useEffect(() => {
    let closed = false;
    const anatomy = new Group();
    const annotation = new Group();
    const brainMaterial = new MeshStandardMaterial({
      color: ct ? '#e0cbbb' : '#b0bdd2',
      transparent: !ct, opacity: ct ? 1 : 0.66, depthWrite: !!ct,
    });
    const tumorMaterial = new MeshStandardMaterial({ color: '#ff6735' });
    setReady(false);
    setLinkedCt(false);
    setHasCtPoint(false);
    setPreviewPoint(undefined);
    setLinkStatus('');
    async function addSurface(input: File, group: Group, material: MeshStandardMaterial) {
      const model = await loadLocalGlb(input);
      model.traverse((part) => {
        if (!(part instanceof Mesh)) return;
        for (const original of Array.isArray(part.material) ? part.material : [part.material]) original.dispose();
        if (closed) part.geometry.dispose();
        else part.material = material;
      });
      if (!closed) group.add(model);
    }
    async function initialize() {
      const data = files ? await readLocalCase(files) : undefined;
      let ctCoordinates: Awaited<ReturnType<typeof readLocalCt>> | undefined;
      if (ct && ctScan && ctManifest) {
        try {
          ctCoordinates = await readLocalCt(ctScan, ct, ctManifest);
        } catch (error) {
          if (!closed) setLinkStatus(error instanceof Error ? error.message : 'Could not verify the CT export.');
        }
      }
      if (closed) return;
      if (ct) await addSurface(ct, anatomy, brainMaterial);
      else if (files) await Promise.all([addSurface(files.brain, anatomy, brainMaterial), addSurface(files.finding, annotation, tumorMaterial)]);
      if (closed) return;
      if (new Box3().setFromObject(anatomy).isEmpty()) throw new Error('The file contains no visible surface.');
      finding.current = data?.finding ?? null;
      viewer.current = createViewer(canvas.current!, setStatus, () => {
        if (data) {
          setPreviewPoint(data.finding);
          onFindingRef.current?.(data.finding);
        }
      }, anatomy, data?.marker, overlay.current!, (state) => {
        setAR(state);
        if (state === 'inactive' || state === 'placing') setPreviewPoint(undefined);
      }, new Group(), annotation, (point) => {
        if (!ctCoordinates) return;
        const scanPoint = ctCoordinates.toScan([point.x, point.y, point.z]);
        finding.current = scanPoint;
        setHasCtPoint(true);
        setPreviewPoint(scanPoint);
        onFindingRef.current(scanPoint);
      }, { frameFromFront: sample });
      setReady(true);
      setLinkedCt(!!ctCoordinates);
      setStatus(ctCoordinates ? 'Tap the skull to inspect that location on the CT slices.' :
        ct ? 'Drag to rotate. Scroll or pinch to zoom.' : 'Tap the yellow marker to inspect its MRI slices.');
    }
    void initialize().catch((error: unknown) => {
      if (!closed) setStatus(error instanceof Error ? error.message : 'Could not open the local 3D case.');
    });
    void navigator.xr?.isSessionSupported('immersive-ar')
      .then((value) => { if (!closed) setSupported(value); })
      .catch(() => {});
    return () => {
      closed = true;
      viewer.current?.dispose();
      viewer.current = null;
      for (const group of [anatomy, annotation]) {
        group.traverse((part) => { if (part instanceof Mesh) part.geometry.dispose(); });
      }
      brainMaterial.dispose();
      tumorMaterial.dispose();
    };
  }, [files, ct, ctScan, ctManifest, sample]);

  function move(event: PointerEvent<HTMLDivElement>) {
    const gesture = drag.current;
    if (gesture?.id !== event.pointerId) return;
    const dx = event.clientX - gesture.x;
    const dy = event.clientY - gesture.y;
    if (!gesture.moved && Math.hypot(dx, dy) < 8) return;
    drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY, moved: true };
    viewer.current?.rotateAR(dx, dy);
  }
  function release(event: PointerEvent<HTMLDivElement>) {
    const gesture = drag.current;
    drag.current = null;
    if (gesture?.id !== event.pointerId || gesture.moved ||
      Math.hypot(event.clientX - gesture.x, event.clientY - gesture.y) >= 8) return;
    const { left, top, width, height } = event.currentTarget.getBoundingClientRect();
    viewer.current?.tapAR(2 * (event.clientX - left) / width - 1, 1 - 2 * (event.clientY - top) / height);
  }

  async function exit(showFinding: boolean) {
    try {
      await viewer.current?.endAR();
      if (showFinding && finding.current) onFinding?.(finding.current);
    } catch {
      setStatus('Use the browser’s exit control to close AR.');
    }
  }

  return (
    <section aria-label={`${title} 3D and AR`}>
      <h3>{title} 3D and AR</h3>
      <canvas ref={canvas} aria-label={`Interactive ${modality} model`} />
      <p role="status">{status}</p>
      {linkStatus && <p role="status">{linkStatus}</p>}
      <div className="actions">
        <button disabled={!ready || !supported} onClick={() => void viewer.current?.startAR().catch((error: Error) => setStatus(error.message))}>View {title.toLowerCase()} in AR</button>
        {!ct && <button disabled={!ready} onClick={() => { if (finding.current) onFinding(finding.current); }}>Inspect local finding</button>}
      </div>
      <div ref={overlay} className="ar-overlay">
        {(ar === 'placed' || ar === 'selected') && (
          <div className="ar-gesture" aria-hidden="true"
            onPointerDown={(event) => {
              if (!event.isPrimary) return;
              drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY, moved: false };
              event.currentTarget.setPointerCapture(event.pointerId);
            }}
            onPointerMove={move} onPointerUp={release} onLostPointerCapture={() => { drag.current = null; }} />
        )}
        {(ar === 'placed' || ar === 'selected') && previewPoint && (ctScan || files) && (
          <ArAxial point={previewPoint} source={ctScan ?? files?.scan} modality={modality}
            windowMin={ctWindow?.[0]} windowMax={ctWindow?.[1]}
            onClose={() => setPreviewPoint(undefined)} />
        )}
        {ar !== 'inactive' && (
          <section className="ar-panel">
            <p>{ar === 'placing' ? 'Aim at a table and tap when the ring appears.' :
              ct ? (linkedCt ? 'Swipe to rotate. Tap the skull to select a scan location.' : 'Swipe to rotate the skull surface.') :
                'Swipe to rotate. Tap the yellow marker for the finding.'}</p>
            <div className="actions">
              {ar !== 'placing' && (
                <>
                  <button onClick={() => viewer.current?.zoomAR(-1)}>Zoom out</button>
                  <button onClick={() => viewer.current?.zoomAR(1)}>Zoom in</button>
                  <button onClick={() => viewer.current?.repositionAR()}>Reposition</button>
                  {!ct && <button onClick={() => void exit(true)}>View local MRI slices</button>}
                  {ct && hasCtPoint && <button onClick={() => void exit(true)}>View tapped point on CT</button>}
                </>
              )}
              <button onClick={() => void exit(false)}>Exit AR</button>
            </div>
          </section>
        )}
      </div>
    </section>
  );
}
