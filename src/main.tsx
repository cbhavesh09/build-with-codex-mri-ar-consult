import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { createRoot } from 'react-dom/client';
import { Group, Mesh, MeshStandardMaterial, type Matrix4 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { createViewer } from './viewer';
import { caseBase, loadCase, type MriCase } from './mri-case';
import { Slices } from './slices';
import { LocalCaseSurface } from './local-case-surface';
import { LocalMri } from './local-mri';
import { loadRegions } from './regions';
import { playNarration, stopSpeech } from './speech';
import { explainRegion } from './narration-text';
import type { Point3 } from './coordinates';
import { ArAxial } from './ar-axial';
import { CtSample } from './ct-sample';
import { Walkthrough } from './walkthrough';
import { Icon } from './icon';
import { AdvancedDownloads } from './advanced-downloads';
import { Consultation } from './consultation';
import { ConsultationSummary } from './consultation-summary';
import { readBookmark, saveBookmark } from './bookmark';
import './style.css';

function App() {
  const localTools = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    if (window.location.hash !== '#sample-downloads' || !localTools.current) return;
    localTools.current.open = true;
    const frame = requestAnimationFrame(() => {
      document.getElementById('sample-downloads')?.scrollIntoView({ block: 'start' });
    });
    return () => cancelAnimationFrame(frame);
  }, []);
  const canvas = useRef<HTMLCanvasElement>(null);
  const arOverlay = useRef<HTMLDivElement>(null);
  const swipe = useRef<{ id: number; x: number; y: number; dragging: boolean }>(null);
  const [arState, setARState] = useState<'inactive' | 'placing' | 'placed' | 'selected'>('inactive');
  const arPhase = useRef<typeof arState>('inactive');
  const [arSection, setARSection] = useState<number>();
  const [region, setRegion] = useState('');
  const [regionExplanation, setRegionExplanation] = useState('');
  const [regionClip, setRegionClip] = useState('');
  const [regionPoint, setRegionPoint] = useState<Point3>();
  const [arAxialPoint, setArAxialPoint] = useState<Point3>();
  const [slicePoint, setSlicePoint] = useState<Point3>();
  const [regionSpeechStatus, setRegionSpeechStatus] = useState('');
  const viewer = useRef<ReturnType<typeof createViewer>>(null);
  const [supported, setSupported] = useState(false);
  const [status, setStatus] = useState('Loading the MRI case…');
  const [starting, setStarting] = useState(false);
  const [mriCase, setMriCase] = useState<MriCase>();
  const [selection, setSelection] = useState(0);
  const [consultation, setConsultation] = useState(false);
  const [summaryOpen, setSummaryOpen] = useState(false);
  const [bookmarkStatus, setBookmarkStatus] = useState('');
  const [referenceAvailable, setReferenceAvailable] = useState(false);
  const [compare, setCompare] = useState(false);
  const [showInside, setShowInside] = useState(true);
  const [predictionVisible, setPredictionVisible] = useState(false);
  const [ctSource, setCtSource] = useState<string | File>();
  const [ctSurface, setCtSurface] = useState<File>();
  const [ctManifest, setCtManifest] = useState<File>();
  const [ctFocus, setCtFocus] = useState<Point3>();
  const [ctSelection, setCtSelection] = useState(0);
  const [ctRevision, setCtRevision] = useState(0);
  const caseSurface = useRef<MeshStandardMaterial>(null);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    let lookupRegion: Awaited<ReturnType<typeof loadRegions>>['lookup'] | undefined;
    let regionLoadFailed = false;
    const anatomy = new Group();
    const annotation = new Group();
    const reference = new Group();
    const brainMaterial = new MeshStandardMaterial({
      color: '#b0bdd2', transparent: true, opacity: 0.68, depthWrite: false,
    });
    caseSurface.current = brainMaterial;
    const tumorMaterial = new MeshStandardMaterial({
      color: '#ff6735', emissive: '#9e2c0b', emissiveIntensity: 0.55, roughness: 0.75,
    });
    const referenceMaterial = new MeshStandardMaterial({ color: '#c5b5ad', roughness: 0.8 });
    async function addMesh(url: string, target: Group, material: MeshStandardMaterial, renderOrder: number, transform?: Matrix4) {
      const response = await fetch(url, { signal });
      if (!response.ok) throw new Error('Could not download the MRI mesh.');
      const gltf = await new GLTFLoader().parseAsync(await response.arrayBuffer(), caseBase);
      gltf.scene.traverse((object) => {
        if (!(object instanceof Mesh)) return;
        if (signal.aborted) object.geometry.dispose();
        const materials = Array.isArray(object.material) ? object.material : [object.material];
        materials.forEach((original) => original.dispose());
        object.material = material;
        object.renderOrder = renderOrder;
      });
      if (!signal.aborted) {
        if (transform) {
          // Preserve the full affine, including shear, in the atlas mesh transform.
          gltf.scene.matrix.copy(transform);
          gltf.scene.matrixAutoUpdate = false;
        }
        target.add(gltf.scene);
      }
    }
    void Promise.all([
      loadCase(signal),
      addMesh(`${caseBase}brain.glb`, anatomy, brainMaterial, 1),
      addMesh(`${caseBase}tumor.glb`, annotation, tumorMaterial, 0),
    ]).then(([data]) => {
      if (signal.aborted) return;
      viewer.current = createViewer(
        canvas.current!, setStatus, (point) => {
          setArAxialPoint(data.coordinates.toScan(point));
          stopSpeech();
          setRegion('');
          setRegionExplanation('');
          setRegionClip('');
          setRegionPoint(undefined);
          setSlicePoint(undefined);
          setRegionSpeechStatus('');
          setSelection((value) => value + 1);
          if (arPhase.current === 'inactive') revealPanel('mri-results');
        },
        anatomy, data.coordinates.toMesh(data.finding),
        arOverlay.current!, (state) => {
          arPhase.current = state;
          setARState(state);
          if (state === 'inactive') {
            setARSection(undefined);
            setArAxialPoint(undefined);
          }
        }, reference, annotation, (point) => {
          const scanPoint = data.coordinates.toScan([point.x, point.y, point.z]);
          setRegionPoint(scanPoint);
          setArAxialPoint(scanPoint);
          setRegionExplanation('');
          setRegionClip('');
          setRegionSpeechStatus('');
          if (!lookupRegion) {
            setRegion(regionLoadFailed ? 'Atlas labels are unavailable on this device.' : 'Atlas labels are loading. Tap again shortly.');
            return;
          }
          const result = lookupRegion(point);
          if (!result) {
            stopSpeech();
            setRegion('No nearby atlas label for this point.');
            return;
          }
          const explanation = explainRegion(result.hasAnnotation);
          const clip = `region-${result.id}`;
          setRegion(result.name);
          setRegionExplanation(explanation);
          setRegionClip(clip);
          playNarration(clip, setRegionSpeechStatus);
        }, { magnification: 2.05 },
      );
      setMriCase(data);
      setStatus('Drag to rotate. Scroll or pinch to zoom.');
      void loadRegions(caseBase, signal).then(({ lookup, atlasToMesh }) => {
        lookupRegion = lookup;
        void addMesh(`${import.meta.env.BASE_URL}reference/mni152/symmetric-atlas-grid.glb`,
          reference, referenceMaterial, 0, atlasToMesh)
          .then(() => { if (!signal.aborted) setReferenceAvailable(true); })
          .catch(() => {});
      }).catch(() => { regionLoadFailed = true; });
    }).catch(() => {
      if (!signal.aborted) setStatus('Could not load the MRI case or start the 3D viewer.');
    });
    void navigator.xr?.isSessionSupported('immersive-ar')
      .then((available) => { if (!signal.aborted) setSupported(available); })
      .catch(() => {});
    return () => {
      controller.abort();
      stopSpeech();
      viewer.current?.dispose();
      viewer.current = null;
      anatomy.traverse((object) => { if (object instanceof Mesh) object.geometry.dispose(); });
      annotation.traverse((object) => { if (object instanceof Mesh) object.geometry.dispose(); });
      reference.traverse((object) => { if (object instanceof Mesh) object.geometry.dispose(); });
      caseSurface.current = null;
      brainMaterial.dispose();
      tumorMaterial.dispose();
      referenceMaterial.dispose();
    };
  }, []);

  useEffect(() => {
    const material = caseSurface.current;
    if (!material) return;
    material.transparent = showInside;
    material.opacity = showInside ? 0.68 : 1;
    material.depthWrite = !showInside;
    material.needsUpdate = true;
  }, [showInside]);

  async function startAR() {
    setArAxialPoint(undefined);
    setStarting(true);
    try {
      await viewer.current?.startAR();
    } catch (error) {
      setStatus(error instanceof Error ? error.message : 'Could not start AR.');
    } finally {
      setStarting(false);
    }
  }

  async function openSlicesFromAR() {
    try {
      await viewer.current?.endAR();
      openSlices(regionPoint);
    } catch {
      setStatus('Could not close AR. Use the browser’s exit control.');
    }
  }

  function revealPanel(id: string) {
    requestAnimationFrame(() => {
      const panel = document.getElementById(id);
      panel?.focus({ preventScroll: true });
      panel?.scrollIntoView({ block: 'start' });
    });
  }

  function openSlices(point?: Point3, reveal = true) {
    setSlicePoint(point);
    setSelection((value) => value + 1);
    if (reveal) revealPanel('mri-results');
  }

  function openPatientView() {
    setConsultation(true);
    openSlices(undefined, false);
    revealPanel('consultation-heading');
  }

  function changeARSection(level?: number) {
    viewer.current?.setARSection(level);
    setARSection(level);
  }

  function startSwipe(event: PointerEvent<HTMLDivElement>) {
    if (!event.isPrimary) return;
    swipe.current = { id: event.pointerId, x: event.clientX, y: event.clientY, dragging: false };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function moveSwipe(event: PointerEvent<HTMLDivElement>) {
    const gesture = swipe.current;
    if (gesture?.id !== event.pointerId) return;
    const dx = event.clientX - gesture.x;
    const dy = event.clientY - gesture.y;
    if (!gesture.dragging && Math.hypot(dx, dy) < 8) return;
    gesture.dragging = true;
    gesture.x = event.clientX;
    gesture.y = event.clientY;
    viewer.current?.rotateAR(dx, dy);
  }

  function endSwipe(event: PointerEvent<HTMLDivElement>) {
    const gesture = swipe.current;
    if (gesture?.id !== event.pointerId) return;
    swipe.current = null;
    if (gesture.dragging || Math.hypot(event.clientX - gesture.x, event.clientY - gesture.y) >= 8) return;
    const { left, top, width, height } = event.currentTarget.getBoundingClientRect();
    viewer.current?.tapAR(
      2 * (event.clientX - left) / width - 1,
      1 - 2 * (event.clientY - top) / height,
    );
  }

  function saveView() {
    if (!viewer.current) return;
    try {
      saveBookmark(viewer.current.getView());
      setBookmarkStatus('Finding and camera view saved on this device.');
    } catch {
      setBookmarkStatus('Could not save the view in this browser.');
    }
  }

  function restoreView() {
    if (!viewer.current) return;
    try {
      const saved = readBookmark();
      if (!saved) {
        setBookmarkStatus('No saved view on this device.');
        return;
      }
      viewer.current.restoreView(saved);
      openSlices();
      setBookmarkStatus('Saved view restored.');
    } catch {
      setBookmarkStatus('Could not open the saved view.');
    }
  }

  return (
    <main className={summaryOpen ? 'print-summary' : undefined}>
      <nav className="topbar" aria-label="Viewer navigation">
        <a className="brand" href="#overview"><span className="brand-mark"><Icon name="scan" /></span> BrainLens AR</a>
        <div className="topbar-actions">
          <a href="#viewer">MRI viewer</a>
          <a href="#samples">CT library</a>
          <Walkthrough />
        </div>
      </nav>
      <div className="hero" id="overview">
        <header className="viewer-intro">
          <p className="eyebrow">MRI &amp; CT consultation viewer</p>
          <h1>See what a<br className="wide-break" /> brain scan <em>shows.</em></h1>
          <p>BrainLens AR helps clinicians explain scan findings and gives patients and caregivers a way to explore them. Follow a highlighted area from the 3D model to its scan slices, or place the model on a table in Android AR.</p>
          <div className="actions hero-actions">
            <a className="button-link" href="#viewer">Explore the MRI case <span aria-hidden="true">↘</span></a>
            <a className="button-link secondary-button" href="#how-it-works">How it works</a>
          </div>
          <p className="hero-note">Built-in samples · No account or uploads needed</p>
        </header>
        <section className="viewer-stage" aria-label="Interactive MRI preview">
          <div className="stage-top"><span>Interactive MRI</span><span>UCSF-PDGM-0004</span></div>
          <canvas ref={canvas} aria-label="Interactive 3D model with a finding marker" />
          <div className="stage-bottom">
            <span><i className="marker-dot" aria-hidden="true" /> Finding marker</span>
          <span>Drag to rotate · Pinch or scroll to zoom</span>
          </div>
          <div className="stage-actions" role="group" aria-label="3D model tools">
            <button className="secondary-button" disabled={!referenceAvailable} aria-pressed={compare} onClick={() => {
              viewer.current?.compareReference(!compare);
              setCompare(!compare);
            }}><Icon name="layers" />Compare reference</button>
            <button className="secondary-button" disabled={!mriCase} aria-pressed={showInside} onClick={() => setShowInside((visible) => !visible)}>Show inside</button>
            <button className="secondary-button" aria-describedby="ar-requirements"
              disabled={!mriCase || !supported || starting} onClick={() => void startAR()}><Icon name="cube" />View in AR</button>
          </div>
          {region && <p className="stage-region" aria-live="polite">
            {regionExplanation ? `Approximate region · ${region}` : region}
          </p>}
          {regionPoint && <button className="secondary-button stage-region-button" onClick={() => openSlices(regionPoint)}>
            Open slices at this point
          </button>}
        </section>
      </div>
      <div ref={arOverlay} className="ar-overlay">
        {(arState === 'placed' || arState === 'selected') && (
          <div className="ar-gesture" aria-hidden="true" onPointerDown={startSwipe}
            onPointerMove={moveSwipe} onPointerUp={endSwipe} onLostPointerCapture={() => { swipe.current = null; }} />
        )}
        {(arState === 'placed' || arState === 'selected') && arAxialPoint && (
          <ArAxial point={arAxialPoint} onClose={() => setArAxialPoint(undefined)} />
        )}
        {arState !== 'inactive' && (
          <section className="ar-panel">
            <p>{predictionVisible ? 'AI prediction' : 'Original annotation'}</p>
            <p role="status">{{
              placing: 'Aim at a table and tap when the ring appears.',
              placed: 'Swipe to rotate. Tap the brain for its region or the yellow marker for the finding.',
              selected: 'Annotated finding selected. Swipe to rotate.',
            }[arState]}</p>
            {region && <p aria-live="polite">{regionExplanation ? `Approximate atlas region: ${region}` : region}</p>}
            {regionExplanation && (
              <>
                <p>{regionExplanation}</p>
                <button onClick={() => playNarration(regionClip, setRegionSpeechStatus)}>Read region</button>
              </>
            )}
            {regionSpeechStatus && <p role="status">{regionSpeechStatus}</p>}
            {arState !== 'placing' && (
              <div className="actions" role="group" aria-label="Adjust AR model">
                <button onClick={() => viewer.current?.zoomAR(-1)}>Zoom out</button>
                <button onClick={() => viewer.current?.zoomAR(1)}>Zoom in</button>
                <button aria-pressed={arSection !== undefined}
                  onClick={() => changeARSection(arSection === undefined ? 0.65 : undefined)}>
                  Cutaway
                </button>
              </div>
            )}
            {arState !== 'placing' && arSection !== undefined && (
              <label className="ar-section">
                Cut height{' '}
                <input type="range" min="0.1" max="0.98" step="0.01" value={arSection}
                  onChange={(event) => changeARSection(event.currentTarget.valueAsNumber)} />
              </label>
            )}
            <div className="actions">
              {arState !== 'placing' && (
                <>
                  <button onClick={() => void openSlicesFromAR()}>
                    {regionPoint ? 'View tapped region on MRI' : 'View MRI slices'}
                  </button>
                  <button onClick={() => {
                    changeARSection(undefined);
                    setArAxialPoint(undefined);
                    viewer.current?.repositionAR();
                  }}>Reposition</button>
                </>
              )}
              <button onClick={() => void viewer.current?.endAR().catch(() => setStatus('Use the browser’s exit control to close AR.'))}>Exit AR</button>
            </div>
          </section>
        )}
      </div>
      <section className="workspace" id="viewer" aria-labelledby="workspace-heading">
        <header className="section-heading">
          <h2 id="workspace-heading">MRI viewer</h2>
          <p>Review the original scan and its supplied tumor annotation.</p>
        </header>
        <div className="actions">
          <button disabled={!mriCase} onClick={() => openSlices()}><Icon name="scan" />Inspect annotated finding</button>
          <button className="secondary-button" disabled={!mriCase} onClick={openPatientView}><Icon name="info" />Read the finding explanation</button>
        </div>
        <p className="control-note" id="ar-requirements">{supported ? 'In AR, point at a table and tap the placement ring.' : 'The 3D viewer works here. Tabletop AR requires a compatible Android phone.'}</p>
        <div className="region-panel">
          <p role="status">{status}</p>
          <p aria-live="polite">{regionExplanation ? `Approximate atlas region: ${region}` : region || 'Tap the brain surface to identify an approximate atlas region.'}</p>
          {regionExplanation && (
            <>
              <p>{regionExplanation}</p>
              <div className="actions">
                <button onClick={() => playNarration(regionClip, setRegionSpeechStatus)}>Read region</button>
                <button onClick={stopSpeech}>Stop reading</button>
              </div>
            </>
          )}
          {regionSpeechStatus && <p role="status">{regionSpeechStatus}</p>}
          {regionPoint && <button onClick={() => openSlices(regionPoint)}>View tapped region on MRI</button>}
          {predictionVisible && <p>Showing the experimental AI prediction in 3D and AR.</p>}
        </div>
        {compare && (
          <section aria-label="Comparison legend">
            <ul className="comparison-legend">
              <li><span className="swatch case-swatch" aria-hidden="true" /> MRI case</li>
              <li><span className={`swatch ${predictionVisible ? 'prediction-swatch' : 'finding-swatch'}`} aria-hidden="true" />
                {predictionVisible ? 'AI prediction' : 'Annotated tumor'}
              </li>
              <li><span className="swatch reference-swatch" aria-hidden="true" /> MNI152 reference</li>
            </ul>
            <p>Tap either brain to mark the corresponding point in both. The reference is aligned with a whole-brain affine fit, so fine anatomical boundaries may differ.</p>
            <p><a href="https://www.templateflow.org/templates/MNI152NLin2009cSym/">Reference source</a>
              {' · '}<a href={`${import.meta.env.BASE_URL}reference/mni152/LICENSE.txt`}>Reference license</a>
            </p>
          </section>
        )}
        <div className="actions">
          <button className="secondary-button" disabled={!mriCase} onClick={restoreView}>Restore saved view</button>
          {!!selection && <button onClick={saveView}>Save current view</button>}
          {!!selection && (
            <button aria-pressed={consultation} onClick={() => setConsultation(!consultation)}>
              Consultation mode
            </button>
          )}
          {!!selection && (
            <button aria-expanded={summaryOpen} onClick={() => setSummaryOpen((open) => !open)}>
              Consultation summary
            </button>
          )}
        </div>
        {bookmarkStatus && <p role="status">{bookmarkStatus}</p>}
        {consultation && <Consultation prediction={predictionVisible} />}
        {summaryOpen && (
          <ConsultationSummary prediction={predictionVisible} region={regionExplanation ? region : undefined}
            regionExplanation={regionExplanation} point={regionPoint} onClose={() => setSummaryOpen(false)} />
        )}
        {!!selection && mriCase && (
          <div id="mri-results" tabIndex={-1}>
            <Slices finding={mriCase.finding} focus={slicePoint} selection={selection} toMesh={mriCase.coordinates.toMesh}
              onPrediction={(surface) => viewer.current?.setPrediction(surface)}
              onOverlayChange={(source) => {
                const isPrediction = source === 'prediction';
                viewer.current?.showPrediction(isPrediction);
                setPredictionVisible(isPrediction);
              }} />
          </div>
        )}
        <p className="source-note">MRI and annotation from <a href="https://doi.org/10.7937/tcia.bdgf-8v37">UCSF-PDGM via The Cancer Imaging Archive</a> (CC BY 4.0).</p>
      </section>
      <section className="getting-started" id="how-it-works" aria-labelledby="workflow-heading">
        <header className="section-heading">
          <h2 id="workflow-heading">From model to conversation</h2>
          <p>Start anywhere. The sample opens in a regular browser and supports tabletop AR on compatible Android phones.</p>
        </header>
        <div className="workflow-grid">
          <article><h3>Explore</h3><p>Rotate the brain or skull. Tap the MRI surface to look up its approximate region.</p></article>
          <article><h3>Trace</h3><p>Tap a yellow finding marker or a point on the CT skull to open its linked scan slices.</p></article>
          <article><h3>Explain</h3><p>Read or listen to the MRI explanation, or use AR to show the model and its slices together.</p></article>
        </div>
        <div className="audience-grid">
          <article className="clinician-path">
            <h3>For clinicians</h3>
            <p>Review the annotated finding across three scan planes, compare with a reference brain, and open a printable consultation summary.</p>
            <a href="#viewer">Open MRI review <span aria-hidden="true">↗</span></a>
          </article>
          <article className="patient-path">
            <h3>For patients and caregivers</h3>
            <p>See where the finding is, hear it explained in plain language, and find questions to bring to your appointment.</p>
            <button className="text-action" disabled={!mriCase} onClick={openPatientView}>Read the sample explanation <span aria-hidden="true">↗</span></button>
          </article>
        </div>
      </section>
      <section className="sample-library" id="samples" aria-labelledby="sample-heading">
        <header className="section-heading">
          <h2 id="sample-heading">CT sample library</h2>
          <p>Open a built-in scan and tap the skull to find the same point in its CT slices.</p>
        </header>
        <div className="sample-grid">
          <CtSample real />
          <CtSample />
        </div>
      </section>
      <details ref={localTools} className="local-scan-tools">
        <summary>Advanced local scan tools</summary>
        <AdvancedDownloads />
        <LocalMri />
        <section aria-labelledby="ct-heading">
          <h2 id="ct-heading">CT viewer</h2>
          <p>Try the synthetic CT sample or open a local CT volume converted by the DICOM import script.</p>
          <div className="actions">
            <button onClick={() => { setCtFocus(undefined); setCtSource(`${import.meta.env.BASE_URL}cases/ct-phantom/scan.nii.gz`); setCtRevision((n) => n + 1); }}>Open synthetic CT sample</button>
          </div>
          <div className="file-fields">
            <label>
              Open local CT (.nii.gz){' '}
              <input type="file" accept=".gz" onChange={(event) => {
                const file = event.currentTarget.files?.[0];
                if (!file) return;
                setCtFocus(undefined);
                setCtSource(file);
                setCtRevision((n) => n + 1);
                event.currentTarget.value = '';
              }} />
            </label>
            <label>
              Open local CT surface (.glb){' '}
              <input type="file" accept=".glb" onChange={(event) => {
                setCtFocus(undefined);
                setCtSurface(event.currentTarget.files?.[0]);
                event.currentTarget.value = '';
              }} />
            </label>
            <label>
              CT manifest for linked slices (.json){' '}
              <input type="file" accept=".json" onChange={(event) => {
                setCtFocus(undefined);
                setCtManifest(event.currentTarget.files?.[0]);
                event.currentTarget.value = '';
              }} />
            </label>
          </div>
          {(ctSurface || ctSource) && <div className="actions">
            {ctSurface && <button onClick={() => { setCtSurface(undefined); setCtFocus(undefined); }}>Close CT surface</button>}
            {ctSource && <button onClick={() => { setCtSource(undefined); setCtFocus(undefined); }}>Close CT</button>}
          </div>}
          {ctSurface && (
            <>
              <p>This CT crop shows the upper skull. The 3D surface follows bone density.</p>
              <LocalCaseSurface key={`${ctSurface.name}-${ctSurface.lastModified}`} ct={ctSurface}
                ctManifest={ctManifest} ctScan={ctSource instanceof File ? ctSource : undefined}
                onFinding={(point) => {
                  setCtFocus(point);
                  setCtSelection((value) => value + 1);
                }} />
            </>
          )}
          {ctSource && <Slices key={ctRevision} ctSource={ctSource} focus={ctFocus} selection={ctSelection} />}
        </section>
      </details>
      <footer className="site-footer">
        <p>BrainLens AR is an educational consultation demo using sample scans.</p>
        <a href="https://github.com/cbhavesh09/build-with-codex-mri-ar-consult">Project source and documentation ↗</a>
      </footer>
    </main>
  );
}

createRoot(document.getElementById('root')!).render(<App />);
