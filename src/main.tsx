import { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Group, Mesh, MeshStandardMaterial } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { createViewer } from './viewer';
import { caseBase, loadCase, type MriCase } from './mri-case';
import { Slices } from './slices';
import { Consultation } from './consultation';
import { readBookmark, saveBookmark } from './bookmark';
import './style.css';

function App() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const arOverlay = useRef<HTMLDivElement>(null);
  const [arState, setARState] = useState<'inactive' | 'placing' | 'placed' | 'selected'>('inactive');
  const viewer = useRef<ReturnType<typeof createViewer>>(null);
  const [supported, setSupported] = useState(false);
  const [status, setStatus] = useState('Loading the MRI case…');
  const [starting, setStarting] = useState(false);
  const [mriCase, setMriCase] = useState<MriCase>();
  const [selection, setSelection] = useState(0);
  const [consultation, setConsultation] = useState(false);
  const [bookmarkStatus, setBookmarkStatus] = useState('');
  const [referenceAvailable, setReferenceAvailable] = useState(false);
  const [compare, setCompare] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    const anatomy = new Group();
    const reference = new Group();
    const brainMaterial = new MeshStandardMaterial({
      color: '#99becb', transparent: true, opacity: 0.28, depthWrite: false,
    });
    const tumorMaterial = new MeshStandardMaterial({ color: '#ff793b', roughness: 0.75 });
    const referenceMaterial = new MeshStandardMaterial({ color: '#a5e6dc', roughness: 0.8 });
    async function addMesh(url: string, target: Group, material: MeshStandardMaterial, renderOrder: number) {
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
      if (!signal.aborted) target.add(gltf.scene);
    }
    void Promise.all([
      loadCase(signal),
      addMesh(`${caseBase}brain.glb`, anatomy, brainMaterial, 1),
      addMesh(`${caseBase}tumor.glb`, anatomy, tumorMaterial, 0),
    ]).then(([data]) => {
      if (signal.aborted) return;
      viewer.current = createViewer(
        canvas.current!, setStatus, () => setSelection((value) => value + 1),
        anatomy, data.coordinates.toMesh(data.finding),
        arOverlay.current!, setARState, reference,
      );
      setMriCase(data);
      setStatus('Drag to rotate. Scroll or pinch to zoom.');
      void addMesh(`${import.meta.env.BASE_URL}reference/mni152/brain.glb`, reference, referenceMaterial, 0)
        .then(() => { if (!signal.aborted) setReferenceAvailable(true); })
        .catch(() => {});
    }).catch(() => {
      if (!signal.aborted) setStatus('Could not load the MRI case or start the 3D viewer.');
    });
    void navigator.xr?.isSessionSupported('immersive-ar')
      .then((available) => { if (!signal.aborted) setSupported(available); })
      .catch(() => {});
    return () => {
      controller.abort();
      viewer.current?.dispose();
      viewer.current = null;
      anatomy.traverse((object) => { if (object instanceof Mesh) object.geometry.dispose(); });
      reference.traverse((object) => { if (object instanceof Mesh) object.geometry.dispose(); });
      brainMaterial.dispose();
      tumorMaterial.dispose();
      referenceMaterial.dispose();
    };
  }, []);

  async function startAR() {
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
      setSelection((value) => value + 1);
    } catch {
      setStatus('Could not close AR. Use the browser’s exit control.');
    }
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
      setSelection((value) => value + 1);
      setBookmarkStatus('Saved view restored.');
    } catch {
      setBookmarkStatus('Could not open the saved view.');
    }
  }

  return (
    <main>
      <header>
        <h1>Brain Scan Viewer</h1>
        <p>Annotated MRI case UCSF-PDGM-0004</p>
      </header>
      <canvas ref={canvas} aria-label="Interactive 3D model with a finding marker" />
      <div ref={arOverlay} className="ar-overlay">
        {arState !== 'inactive' && (
          <section className="ar-panel">
            <p role="status">{{
              placing: 'Aim at a table and tap when the ring appears.',
              placed: 'Model placed. Tap the yellow marker to select the finding.',
              selected: 'Annotated finding selected.',
            }[arState]}</p>
            {arState !== 'placing' && (
              <div className="actions" role="group" aria-label="Adjust AR model">
                <button onClick={() => viewer.current?.rotateAR(-1)}>Rotate left</button>
                <button onClick={() => viewer.current?.rotateAR(1)}>Rotate right</button>
                <button onClick={() => viewer.current?.zoomAR(-1)}>Zoom out</button>
                <button onClick={() => viewer.current?.zoomAR(1)}>Zoom in</button>
              </div>
            )}
            <div className="actions">
              {arState !== 'placing' && (
                <>
                  <button onClick={() => void openSlicesFromAR()}>View MRI slices</button>
                  <button onClick={() => viewer.current?.repositionAR()}>Reposition</button>
                </>
              )}
              <button onClick={() => void viewer.current?.endAR().catch(() => setStatus('Use the browser’s exit control to close AR.'))}>Exit AR</button>
            </div>
          </section>
        )}
      </div>
      <div className="actions">
        <button disabled={!mriCase || !supported || starting} onClick={() => void startAR()}>View in AR</button>
        <button disabled={!referenceAvailable} aria-pressed={compare} onClick={() => {
          viewer.current?.compareReference(!compare);
          setCompare(!compare);
        }}>Compare reference brain</button>
        <span>{supported ? 'Point at a table and tap to place.' : 'AR requires a compatible device and browser over HTTPS.'}</span>
      </div>
      <p role="status">{status}</p>
      {compare && (
        <p>Blue with orange finding: UCSF-PDGM case. Green: average adult reference brain.
          The models are shown side by side without anatomical registration.
          {' '}<a href="https://www.templateflow.org/templates/MNI152NLin2009cAsym/">Reference source</a>
          {' · '}<a href={`${import.meta.env.BASE_URL}reference/mni152/LICENSE.txt`}>Reference license</a>
        </p>
      )}
      <div className="actions">
        <button disabled={!mriCase} onClick={() => setSelection((value) => value + 1)}>Inspect annotated finding</button>
        <button disabled={!mriCase} onClick={restoreView}>Restore saved view</button>
        {!!selection && <button onClick={saveView}>Save current view</button>}
        {!!selection && (
          <button aria-pressed={consultation} onClick={() => setConsultation(!consultation)}>
            Consultation mode
          </button>
        )}
      </div>
      {bookmarkStatus && <p role="status">{bookmarkStatus}</p>}
      {consultation && <Consultation />}
      {!!selection && mriCase && <Slices finding={mriCase.finding} selection={selection} />}
      <p>Source annotation and MRI from <a href="https://doi.org/10.7937/tcia.bdgf-8v37">UCSF-PDGM via The Cancer Imaging Archive</a> (CC BY 4.0).</p>
    </main>
  );
}

createRoot(document.getElementById('root')!).render(<App />);
