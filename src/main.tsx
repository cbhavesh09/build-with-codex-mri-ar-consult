import { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { createViewer } from './viewer';
import { demoCoordinates, demoFinding } from './demo-case';
import './style.css';

function App() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const viewer = useRef<ReturnType<typeof createViewer>>(null);
  const [supported, setSupported] = useState(false);
  const [status, setStatus] = useState('Drag to rotate. Scroll or pinch to zoom.');
  const [starting, setStarting] = useState(false);
  const [findingSelected, setFindingSelected] = useState(false);

  useEffect(() => {
    let cancelled = false;
    try {
      viewer.current = createViewer(canvas.current!, setStatus, () => setFindingSelected(true));
    } catch {
      setStatus('This browser could not start the 3D viewer.');
      return;
    }
    void navigator.xr?.isSessionSupported('immersive-ar')
      .then((available) => { if (!cancelled) setSupported(available); })
      .catch(() => {});
    return () => {
      cancelled = true;
      viewer.current?.dispose();
      viewer.current = null;
    };
  }, []);

  async function startAR() {
    setStarting(true);
    try {
      await viewer.current?.startAR();
    } catch {
      setStatus('Could not start AR. Check camera permission and Google Play Services for AR.');
    } finally {
      setStarting(false);
    }
  }

  return (
    <main>
      <header>
        <h1>Brain Scan Viewer</h1>
        <p>Tabletop placement prototype using a synthetic model.</p>
      </header>
      <canvas ref={canvas} aria-label="Interactive 3D model with a finding marker" />
      <div className="actions">
        <button disabled={!supported || starting} onClick={() => void startAR()}>View in AR</button>
        <span>{supported ? 'Point at a table and tap to place.' : 'AR requires a compatible device and browser over HTTPS.'}</span>
      </div>
      <p role="status">{status}</p>
      <button onClick={() => setFindingSelected(true)}>Inspect sample marker</button>
      {findingSelected && (
        <p aria-live="polite">
          Synthetic scan voxel (i, j, k): {demoCoordinates.toVoxel(demoFinding).join(', ')}.
        </p>
      )}
    </main>
  );
}

createRoot(document.getElementById('root')!).render(<App />);
