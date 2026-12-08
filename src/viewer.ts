import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { demoCoordinates, demoFinding } from './demo-case';

export function createViewer(
  canvas: HTMLCanvasElement,
  setStatus: (status: string) => void,
  selectFinding: () => void,
) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
  renderer.xr.enabled = true;
  // Three.js defaults to local-floor, which our session does not request.
  // Table height and orientation already come from the hit-test pose.
  renderer.xr.setReferenceSpaceType('local');
  const scene = new THREE.Scene();
  const background = new THREE.Color('#1b2a3c');
  scene.background = background;
  const camera = new THREE.PerspectiveCamera(45, 1, 0.01, 20);
  camera.position.set(0.34, 0.26, 0.46);
  const controls = new OrbitControls(camera, canvas);
  controls.target.set(0, 0.09, 0);
  controls.update();

  const model = new THREE.Group();
  const brainGeometry = new THREE.SphereGeometry(1, 32, 24);
  const brainMaterial = new THREE.MeshStandardMaterial({ color: '#99becb', roughness: 0.8 });
  for (const side of [-1, 1]) {
    const hemisphere = new THREE.Mesh(brainGeometry, brainMaterial);
    hemisphere.position.set(side * 0.045, 0.082, 0);
    hemisphere.scale.set(0.052, 0.067, 0.105);
    model.add(hemisphere);
  }
  const marker = new THREE.Mesh(
    new THREE.SphereGeometry(0.012, 16, 12),
    new THREE.MeshBasicMaterial({ color: '#ff793b' }),
  );
  marker.position.fromArray(demoCoordinates.toMesh(demoFinding));
  model.add(marker);
  scene.add(model, new THREE.HemisphereLight(0xffffff, 0x506078, 2.5));

  const reticle = new THREE.Mesh(
    new THREE.RingGeometry(0.045, 0.05, 32).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide }),
  );
  reticle.matrixAutoUpdate = false;
  reticle.visible = false;
  scene.add(reticle);

  let source: XRHitTestSource | undefined;
  let session: XRSession | undefined;
  const position = new THREE.Vector3();
  const rotation = new THREE.Quaternion();
  const scale = new THREE.Vector3();
  const ray = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  const press = new THREE.Vector2();
  function startClick(event: PointerEvent) {
    press.set(event.clientX, event.clientY);
  }
  function endClick(event: PointerEvent) {
    if (session || event.button !== 0 || press.distanceTo(pointer.set(event.clientX, event.clientY)) > 5) return;
    const bounds = canvas.getBoundingClientRect();
    pointer.set(
      (event.clientX - bounds.left) / bounds.width * 2 - 1,
      1 - (event.clientY - bounds.top) / bounds.height * 2,
    );
    ray.setFromCamera(pointer, camera);
    if (ray.intersectObject(marker, false).length) selectFinding();
  }
  canvas.addEventListener('pointerdown', startClick);
  canvas.addEventListener('pointerup', endClick);
  function place() {
    if (!reticle.visible) return;
    reticle.matrix.decompose(position, rotation, scale);
    model.position.copy(position);
    model.quaternion.copy(rotation);
    model.visible = true;
  }

  function resize() {
    if (renderer.xr.isPresenting) return;
    const { clientWidth, clientHeight } = canvas;
    camera.aspect = clientWidth / Math.max(clientHeight, 1);
    camera.updateProjectionMatrix();
    renderer.setSize(clientWidth, clientHeight, false);
  }
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  resize();
  renderer.setAnimationLoop((_time, frame) => {
    if (frame && source) {
      const space = renderer.xr.getReferenceSpace();
      const result = frame.getHitTestResults(source)[0];
      const pose = space && result?.getPose(space);
      reticle.visible = !!pose;
      if (pose) {
        reticle.matrix.fromArray(pose.transform.matrix);
        reticle.matrixWorldNeedsUpdate = true;
      }
    }
    renderer.render(scene, camera);
  });

  return {
    async startAR() {
      if (!navigator.xr || session) return;
      let active: XRSession;
      try {
        active = await navigator.xr.requestSession('immersive-ar', { requiredFeatures: ['hit-test'] });
      } catch (error) {
        throw startupError('opening the AR session', error);
      }
      session = active;
      active.addEventListener('end', () => {
        source?.cancel();
        source = undefined;
        session = undefined;
        scene.background = background;
        controls.enabled = true;
        model.position.set(0, 0, 0);
        model.quaternion.identity();
        model.visible = true;
        reticle.visible = false;
        resize();
        setStatus('Drag to rotate. Scroll or pinch to zoom.');
      }, { once: true });
      active.addEventListener('select', (event) => {
        const space = renderer.xr.getReferenceSpace();
        const pose = space && event.frame.getPose(event.inputSource.targetRaySpace, space);
        if (pose && model.visible) {
          const { position, orientation } = pose.transform;
          ray.ray.origin.set(position.x, position.y, position.z);
          ray.ray.direction.set(0, 0, -1).applyQuaternion(
            rotation.set(orientation.x, orientation.y, orientation.z, orientation.w),
          );
          if (ray.intersectObject(marker, false).length) {
            selectFinding();
            return;
          }
        }
        place();
      });
      let stage = 'starting tabletop tracking';
      try {
        const viewerSpace = await active.requestReferenceSpace('viewer');
        source = await active.requestHitTestSource?.({ space: viewerSpace });
        if (!source) throw new Error('Hit testing unavailable');
        scene.background = null;
        model.visible = false;
        controls.enabled = false;
        stage = 'starting the 3D renderer';
        await renderer.xr.setSession(active);
      } catch (error) {
        if (session === active) await active.end().catch(() => {});
        throw startupError(stage, error);
      }
    },
    dispose() {
      canvas.removeEventListener('pointerdown', startClick);
      canvas.removeEventListener('pointerup', endClick);
      observer.disconnect();
      void session?.end().catch(() => {});
      renderer.setAnimationLoop(null);
      controls.dispose();
      brainGeometry.dispose();
      brainMaterial.dispose();
      marker.geometry.dispose();
      marker.material.dispose();
      reticle.geometry.dispose();
      reticle.material.dispose();
      renderer.dispose();
    },
  };
}

function startupError(stage: string, cause: unknown) {
  const details = cause instanceof Error ? ` (${cause.name}: ${cause.message})` : '';
  return new Error(`AR stopped while ${stage}${details}.`, { cause });
}
