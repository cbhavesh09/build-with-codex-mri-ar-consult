import { useEffect, useRef, useState } from 'react';
import type { Niivue, NVImage } from '@niivue/niivue';
import { caseBase } from './mri-case';
import type { Point3 } from './coordinates';
import { buildPredictionSurface, type PredictionSurface } from './prediction-surface';
import { Icon } from './icon';

function centerFinding(viewer: Niivue, finding: Point3) {
  viewer.scene.crosshairPos = viewer.mm2frac([...finding]);
  viewer.drawScene();
}

function sharesGrid(scan: NVImage, mask: NVImage) {
  const scanDimensions = scan.dimsRAS?.slice(1, 4);
  const maskDimensions = mask.dimsRAS?.slice(1, 4);
  const scanTransform = scan.matRAS;
  const maskTransform = mask.matRAS;
  return !!(scanDimensions?.length === 3 && maskDimensions?.length === 3 &&
    scanTransform && maskTransform &&
    scanDimensions.every((size, axis) => size === maskDimensions[axis]) &&
    Array.from(scanTransform).every((value, index) => Math.abs(value - maskTransform[index]) < 0.001));
}

export function Slices({
  finding, focus, selection = 0, ctSource, ctWindow, localMri, toMesh, onPrediction, onOverlayChange,
}: {
  finding?: Point3;
  focus?: Point3;
  selection?: number;
  ctSource?: string | File;
  ctWindow?: readonly [number, number];
  localMri?: { scan: File; mask?: File; prior?: File };
  toMesh?: (point: Point3) => Point3;
  onPrediction?: (surface: PredictionSurface) => void;
  onOverlayChange?: (source: 'annotation' | 'prediction') => void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const section = useRef<HTMLElement>(null);
  const readyViewer = useRef<Niivue>(null);
  const prediction = useRef<NVImage>(null);
  const predictionFinding = useRef<Point3>(null);
  const activeFinding = useRef<Point3 | undefined>(finding);
  const currentFocus = useRef(focus);
  const modality = ctSource ? 'CT' : 'MRI';
  const [status, setStatus] = useState(`Loading ${modality} slices…`);
  const [localMaskStatus, setLocalMaskStatus] = useState('');
  const localVolumes = useRef<{ current: NVImage; prior?: NVImage; mask?: NVImage }>(null);
  const [priorStatus, setPriorStatus] = useState('');
  const [canCompare, setCanCompare] = useState(false);
  const [timepoint, setTimepoint] = useState<'current' | 'prior' | 'blend'>('current');
  const [priorBlend, setPriorBlend] = useState(0.5);
  const [ready, setReady] = useState(false);
  const [predictionName, setPredictionName] = useState('');
  const [overlay, setOverlay] = useState<'annotation' | 'prediction'>('annotation');
  const [loadingPrediction, setLoadingPrediction] = useState(false);
  const [predictionError, setPredictionError] = useState('');

  useEffect(() => {
    let cancelled = false;
    let viewer: Niivue | undefined;
    const target = canvas.current!;
    const localFile = localMri?.scan ?? (ctSource instanceof File ? ctSource : undefined);
    const localUrl = localFile ? URL.createObjectURL(localFile) : undefined;
    async function load() {
      try {
        const { Niivue, NVImage, SLICE_TYPE } = await import('@niivue/niivue');
        if (cancelled) return;
        viewer = new Niivue({
          show3Dcrosshair: false, crosshairColor: [0.3, 0.9, 1, 1], fontColor: [0.93, 0.96, 1, 1],
        });
        await viewer.attachToCanvas(target);
        if (cancelled) return;
        viewer.setSliceType(SLICE_TYPE.MULTIPLANAR);
        if (localMri && localUrl) {
          await viewer.loadVolumes([{ url: localUrl, name: localMri.scan.name }]);
        } else if (ctSource) {
          await viewer.loadVolumes([{
            url: localUrl ?? String(ctSource), name: 'scan.nii.gz', cal_min: ctWindow?.[0] ?? -10, cal_max: ctWindow?.[1] ?? 90,
          }]);
        } else {
          await viewer.loadVolumes([
            { url: `${caseBase}scan.nii.gz` },
            { url: `${caseBase}mask.nii.gz`, colormap: 'warm', opacity: 0.5, cal_min: 0, cal_max: 1 },
          ]);
        }
        if (cancelled) return;
        if (localMri) {
          const scan = viewer.volumes[0];
          if (!scan || (scan.nFrame4D ?? 1) > 1) throw new Error('Choose one three-dimensional MRI volume.');
          const volumes: NonNullable<typeof localVolumes.current> = { current: scan };
          localVolumes.current = volumes;
          if (localMri.mask) {
            try {
              const mask = await NVImage.loadFromFile({
                file: localMri.mask, colormap: 'warm', opacity: 0.5, cal_min: 0, cal_max: 1,
              });
              if (cancelled) return;
              if ((mask.nFrame4D ?? 1) > 1 || !sharesGrid(scan, mask)) {
                setLocalMaskStatus('The annotation must match the MRI grid and orientation. The scan is open by itself.');
              } else {
                viewer.addVolume(mask);
                volumes.mask = mask;
                setLocalMaskStatus('Local annotation shown.');
              }
            } catch {
              if (!cancelled) setLocalMaskStatus('Could not open the annotation. The scan is open by itself.');
            }
          }
          if (localMri.prior) {
            try {
              const prior = await NVImage.loadFromFile({ file: localMri.prior, opacity: 0 });
              if (cancelled) return;
              if ((prior.nFrame4D ?? 1) > 1 || !sharesGrid(scan, prior)) {
                setPriorStatus('The prior scan must share the current MRI grid. The current scan is open by itself.');
              } else {
                viewer.addVolume(prior);
                volumes.prior = prior;
                setCanCompare(true);
              }
            } catch {
              if (!cancelled) setPriorStatus('Could not open the prior MRI. The current scan is open by itself.');
            }
          }
        }
        readyViewer.current = viewer;
        const initialPoint = currentFocus.current ?? finding;
        if (initialPoint) centerFinding(viewer, initialPoint);
        setStatus('');
        setReady(true);
      } catch (error) {
        if (!cancelled) setStatus(localMri && error instanceof Error
          ? `Could not open local MRI: ${error.message}`
          : `Could not render the ${modality} slices on this device.`);
      } finally {
        if (cancelled || readyViewer.current !== viewer) viewer?.cleanup();
      }
    }
    void load();
    return () => {
      cancelled = true;
      readyViewer.current?.cleanup();
      readyViewer.current = null;
      if (localUrl) URL.revokeObjectURL(localUrl);
    };
  }, [finding, ctSource, ctWindow, localMri, modality]);

  useEffect(() => {
    currentFocus.current = focus;
    const point = focus ?? activeFinding.current;
    if (readyViewer.current && point) centerFinding(readyViewer.current, point);
    if (focus) section.current?.scrollIntoView({ block: 'start' });
  }, [finding, focus, selection]);

  function showTimepoint(next: 'current' | 'prior' | 'blend', blend = priorBlend) {
    const viewer = readyViewer.current;
    const volumes = localVolumes.current;
    if (!viewer || !volumes?.prior) return;
    const crosshair = [...viewer.scene.crosshairPos] as typeof viewer.scene.crosshairPos;
    const background = next === 'prior' ? volumes.prior : volumes.current;
    if (viewer.volumes[0] !== background) viewer.moveVolumeToBottom(background);
    viewer.setOpacity(viewer.volumes.indexOf(volumes.current), next === 'prior' ? 0 : 1);
    const priorOpacity = next === 'blend' ? blend : Number(next === 'prior');
    viewer.setOpacity(viewer.volumes.indexOf(volumes.prior), priorOpacity);
    if (volumes.mask) viewer.setOpacity(viewer.volumes.indexOf(volumes.mask), next === 'current' ? 0.5 : 0);
    viewer.scene.crosshairPos = crosshair;
    viewer.drawScene();
    setTimepoint(next);
  }

  function switchOverlay(source: 'annotation' | 'prediction') {
    const viewer = readyViewer.current;
    const mask = prediction.current;
    if (!viewer || !mask) return;
    viewer.setOpacity(1, source === 'annotation' ? 0.5 : 0);
    viewer.setOpacity(viewer.volumes.indexOf(mask), source === 'prediction' ? 0.5 : 0);
    viewer.drawScene();
    activeFinding.current = source === 'prediction' ? predictionFinding.current ?? undefined : finding;
    setOverlay(source);
    onOverlayChange?.(source);
  }

  async function openPrediction(input: File | 'bundled') {
    const viewer = readyViewer.current;
    if (!viewer || !finding || !toMesh || !onPrediction) return;
    setPredictionError('');
    setLoadingPrediction(true);
    try {
      let file = input;
      if (file === 'bundled') {
        const response = await fetch(`${caseBase}prediction.nii.gz`);
        if (!response.ok) throw new Error('Could not download the bundled prediction.');
        file = new File([await response.arrayBuffer()], 'Bundled prediction.nii.gz');
      }
      if (readyViewer.current !== viewer) return;
      if (!/\.nii(\.gz)?$/i.test(file.name)) throw new Error('Choose the prediction NIfTI file.');
      const { NVImage } = await import('@niivue/niivue');
      const mask = await NVImage.loadFromFile({
        file, colormap: 'winter', opacity: 0, cal_min: 0, cal_max: 1,
      });
      if (readyViewer.current !== viewer) return;
      if ((mask.nFrame4D ?? 1) > 1 || !sharesGrid(viewer.volumes[0], mask)) {
        throw new Error('The prediction must match the demo MRI grid and orientation.');
      }
      const dimensions = mask.dimsRAS!.slice(1, 4) as [number, number, number];
      const affine = mask.matRAS!;
      const surface = buildPredictionSurface(
        mask.img2RAS(), dimensions, (voxel) => {
          const [x, y, z] = mask.vox2mm([...voxel], affine);
          return [x, y, z];
        }, toMesh, finding,
      );
      const crosshair = [...viewer.scene.crosshairPos] as typeof viewer.scene.crosshairPos;
      viewer.addVolume(mask);
      if (prediction.current) viewer.removeVolume(prediction.current);
      prediction.current = mask;
      predictionFinding.current = surface.finding;
      onPrediction(surface);
      viewer.scene.crosshairPos = crosshair;
      setPredictionName(file.name);
      switchOverlay('prediction');
    } catch (error) {
      if (readyViewer.current === viewer) {
        setPredictionError(error instanceof Error ? error.message : 'Could not open the prediction.');
      }
    } finally {
      if (readyViewer.current === viewer) setLoadingPrediction(false);
    }
  }

  return (
    <section ref={section} className="scan-panel" aria-label={`${modality} cross-sections`}>
      <h2 className="icon-label"><Icon name="layers" />{localMri ? 'Local MRI' : modality} cross-sections</h2>
      {localMri && timepoint !== 'blend' && <p>{timepoint === 'prior' ? localMri.prior?.name : localMri.scan.name}</p>}
      {localMri && timepoint === 'blend' && <p>Current: {localMri.scan.name} · Prior: {localMri.prior?.name}</p>}
      {focus && <p>{localMri ? 'Opened at the exported finding.' : 'Opened at the tapped surface point.'}</p>}
      {status && <p role="status">{status}</p>}
      {localMaskStatus && timepoint === 'current' && <p role="status">{localMaskStatus}</p>}
      {priorStatus && <p role="status">{priorStatus}</p>}
      {canCompare && ready && (
        <div className="actions" role="group" aria-label="MRI scan timepoint">
          <button aria-pressed={timepoint === 'current'} onClick={() => showTimepoint('current')}>Current MRI</button>
          <button aria-pressed={timepoint === 'prior'} onClick={() => showTimepoint('prior')}>Prior MRI</button>
          <button aria-pressed={timepoint === 'blend'} onClick={() => showTimepoint('blend')}>Blend scans</button>
        </div>
      )}
      {timepoint === 'blend' && (
        <div className="mri-blend">
          <label>
            Prior visibility {Math.round(priorBlend * 100)}%
            <input type="range" min="0" max="100" value={Math.round(priorBlend * 100)}
              onChange={(event) => {
                const blend = event.currentTarget.valueAsNumber / 100;
                setPriorBlend(blend);
                showTimepoint('blend', blend);
              }} />
          </label>
          <p>Fade between scans to check alignment at anatomical landmarks.</p>
        </div>
      )}
      {!localMri && !ctSource && ready && (
        <fieldset className="overlay-controls">
          <legend>MRI overlay</legend>
          <p>Compare the supplied annotation with a precomputed research result for this MRI.</p>
          {!predictionName && <button disabled={loadingPrediction} onClick={() => void openPrediction('bundled')}>
            Try bundled AI prediction
          </button>}
          {import.meta.env.DEV && <label>
            Open local AI prediction{' '}
            <input type="file" accept=".nii,.gz" disabled={loadingPrediction} onChange={(event) => {
              const file = event.currentTarget.files?.[0];
              if (file) void openPrediction(file);
              event.currentTarget.value = '';
            }} />
          </label>}
          {predictionName && (
            <div className="actions" role="group" aria-label="Choose MRI overlay">
              <button aria-pressed={overlay === 'annotation'} onClick={() => switchOverlay('annotation')}>Original annotation</button>
              <button aria-pressed={overlay === 'prediction'} onClick={() => switchOverlay('prediction')}>AI prediction</button>
            </div>
          )}
          <p role="status">{loadingPrediction ? 'Preparing prediction overlay…' : `Showing ${overlay === 'annotation' ? 'the original annotation' : 'the precomputed research prediction'}.`}</p>
          {predictionError && <p role="alert">{predictionError}</p>}
          <p>This choice also changes the 3D surface and marker in the browser and in AR.</p>
        </fieldset>
      )}
      <div className="slice-frame">
        <canvas className="slice-canvas" ref={canvas} aria-label={`Axial, coronal, and sagittal ${modality} slices`} />
      </div>
    </section>
  );
}
