import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import type { Point3 } from './coordinates';
import type { PredictionSurface } from './prediction-surface';

export function createViewer(
  canvas: HTMLCanvasElement,
  setStatus: (status: string) => void,
  selectFinding: (point: Point3) => void,
  anatomy: THREE.Group,
  markerPosition: Point3 | undefined,
  overlay: HTMLElement,
  setARState: (state: 'inactive' | 'placing' | 'placed' | 'selected') => void,
  reference: THREE.Group,
  annotation: THREE.Group,
  inspectRegion: (point: THREE.Vector3) => void,
  { frameFromFront = false, magnification = 1 }: { frameFromFront?: boolean; magnification?: number } = {},
) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
  renderer.xr.enabled = true;
  // Three.js defaults to local-floor, which our session does not request.
  // Table height and orientation already come from the hit-test pose.
  renderer.xr.setReferenceSpaceType('local');
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(45, 1, 0.01, 20);
  camera.position.set(0.34, 0.26, 0.46);
  const controls = new OrbitControls(camera, canvas);
  controls.target.set(0, 0.09, 0);
  controls.update();
  const browserCamera = camera.clone();

  const model = new THREE.Group();
  const pivot = new THREE.Group();
  const contents = new THREE.Group();
  const anatomyBounds = new THREE.Box3().setFromObject(anatomy);
  if (!markerPosition) {
    const bounds = anatomyBounds.getBoundingSphere(new THREE.Sphere());
    controls.target.copy(bounds.center);
    const direction = frameFromFront ? new THREE.Vector3(0.27, 0.16, -1) : new THREE.Vector3(0.8, 0.6, 1);
    camera.position.copy(bounds.center).addScaledVector(direction.normalize(), (frameFromFront ? 3.4 : 4) * bounds.radius);
    controls.update();
    browserCamera.copy(camera);
  }
  pivot.position.y = markerPosition ? 0.08 : anatomyBounds.getCenter(new THREE.Vector3()).y;
  pivot.rotation.order = 'YXZ';
  contents.position.y = -pivot.position.y;
  contents.add(anatomy);
  contents.add(annotation);
  const cutPlane = new THREE.Plane();
  const localCutPlane = new THREE.Plane(new THREE.Vector3(0, -1, 0));
  anatomy.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) return;
    for (const material of Array.isArray(object.material) ? object.material : [object.material]) {
      material.clippingPlanes = [cutPlane];
    }
  });
  const predictionMaterial = new THREE.MeshStandardMaterial({
    color: '#3cc9e8', emissive: '#10576b', emissiveIntensity: 0.55, side: THREE.DoubleSide,
  });
  let predictionMesh: THREE.Mesh | undefined;
  let predictionMarker: Point3 | undefined;
  pivot.add(contents);
  model.add(pivot);
  const marker = new THREE.Mesh(
    new THREE.SphereGeometry(0.004, 16, 12),
    new THREE.MeshBasicMaterial({ color: '#fff09b', depthTest: false }),
  );
  marker.visible = !!markerPosition;
  if (markerPosition) marker.position.fromArray(markerPosition);
  marker.renderOrder = 3;
  contents.add(marker);
  scene.add(model, new THREE.HemisphereLight(0xffffff, 0x506078, 2.5));
  scene.add(reference);
  reference.position.x = 0.11;
  reference.visible = false;
  const comparisonDotGeometry = new THREE.SphereGeometry(0.0035, 16, 12);
  const comparisonDotMaterial = new THREE.MeshBasicMaterial({ color: '#e6a0ff', depthTest: false });
  const caseDot = new THREE.Mesh(comparisonDotGeometry, comparisonDotMaterial);
  const referenceDot = new THREE.Mesh(comparisonDotGeometry, comparisonDotMaterial);
  for (const dot of [caseDot, referenceDot]) {
    dot.renderOrder = 4;
    dot.visible = false;
  }
  contents.add(caseDot);
  reference.add(referenceDot);
  let hasComparisonPoint = false;
  let comparing = false;

  const reticle = new THREE.Mesh(
    new THREE.RingGeometry(0.045, 0.05, 32).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide }),
  );
  reticle.matrixAutoUpdate = false;
  reticle.visible = false;
  scene.add(reticle);

  let source: XRHitTestSource | undefined;
  let session: XRSession | undefined;
  let placed = false;
  let hasOverlay = false;
  const position = new THREE.Vector3();
  const rotation = new THREE.Quaternion();
  const scale = new THREE.Vector3();
  const ray = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  const press = new THREE.Vector2();
  const markerTarget = new THREE.Sphere(new THREE.Vector3(), 0.012);
  function pickMarker() {
    if (!marker.visible) return false;
    marker.getWorldPosition(markerTarget.center);
    markerTarget.radius = 0.012 * model.scale.x;
    return ray.ray.intersectsSphere(markerTarget);
  }
  function pickRegion() {
    anatomy.updateWorldMatrix(true, true);
    const hit = ray.intersectObject(anatomy, true).find(({ point }) =>
      !renderer.localClippingEnabled || cutPlane.distanceToPoint(point) >= 0);
    let point: THREE.Vector3 | undefined;
    if (reference.visible) {
      reference.updateWorldMatrix(true, true);
      const referenceHit = ray.intersectObject(reference, true).find(({ object }) => object !== referenceDot);
      if (referenceHit && (!hit || referenceHit.distance < hit.distance)) {
        point = reference.worldToLocal(referenceHit.point);
      }
    }
    if (!point && hit) point = contents.worldToLocal(hit.point);
    if (!point) return;
    if (reference.visible) {
      hasComparisonPoint = true;
      caseDot.position.copy(point);
      referenceDot.position.copy(point);
      caseDot.visible = referenceDot.visible = true;
    }
    inspectRegion(point);
  }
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
    if (pickMarker()) selectFinding(marker.position.toArray());
    else pickRegion();
  }
  canvas.addEventListener('pointerdown', startClick);
  canvas.addEventListener('pointerup', endClick);
  function preventOverlaySelect(event: Event) {
    if (event.target instanceof Element && event.target.closest('button, input, label, .ar-gesture')) {
      event.preventDefault();
    }
  }
  overlay.addEventListener('beforexrselect', preventOverlaySelect);
  function place() {
    if (!reticle.visible) return;
    reticle.matrix.decompose(position, rotation, scale);
    model.position.copy(position);
    model.quaternion.copy(rotation);
    model.visible = true;
    placed = true;
    reticle.visible = false;
    if (hasOverlay) setARState('placed');
  }

  function inspectInAR() {
    selectFinding(marker.position.toArray());
    if (hasOverlay) setARState('selected');
    else void session?.end().catch(() => {});
  }

  function resize() {
    if (renderer.xr.isPresenting) return;
    const { clientWidth, clientHeight } = canvas;
    camera.aspect = clientWidth / Math.max(clientHeight, 1);
    const compareZoom = magnification > 1 ? 1.05 : 0.72;
    camera.zoom = comparing ? Math.min(compareZoom, camera.aspect * compareZoom) : magnification;
    camera.updateProjectionMatrix();
    renderer.setSize(clientWidth, clientHeight, false);
  }
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  resize();
  function restoreBrowserFrame() {
    camera.copy(browserCamera);
    controls.update();
    resize();
    renderer.render(scene, camera);
  }
  renderer.xr.addEventListener('sessionend', restoreBrowserFrame);
  renderer.setAnimationLoop((_time, frame) => {
    if (frame && source && !placed) {
      const space = renderer.xr.getReferenceSpace();
      const result = frame.getHitTestResults(source)[0];
      const pose = space && result?.getPose(space);
      reticle.visible = !!pose;
      if (pose) {
        reticle.matrix.fromArray(pose.transform.matrix);
        reticle.matrixWorldNeedsUpdate = true;
      }
    }
    if (renderer.localClippingEnabled) {
      contents.updateWorldMatrix(true, false);
      cutPlane.copy(localCutPlane).applyMatrix4(contents.matrixWorld);
    }
    renderer.render(scene, camera);
  });

  return {
    setARSection(level?: number) {
      renderer.localClippingEnabled = placed && level !== undefined;
      if (level !== undefined) {
        localCutPlane.constant = THREE.MathUtils.lerp(anatomyBounds.min.y, anatomyBounds.max.y, level);
      }
    },
    setPrediction(surface: PredictionSurface) {
      if (predictionMesh) {
        contents.remove(predictionMesh);
        predictionMesh.geometry.dispose();
      }
      predictionMesh = new THREE.Mesh(surface.geometry, predictionMaterial);
      predictionMesh.visible = false;
      predictionMarker = surface.markerPosition;
      contents.add(predictionMesh);
    },
    showPrediction(enabled: boolean) {
      if (!predictionMesh || !predictionMarker || !markerPosition) return;
      predictionMesh.visible = enabled;
      annotation.visible = !enabled;
      marker.position.fromArray(enabled ? predictionMarker : markerPosition);
    },
    compareReference(enabled: boolean) {
      comparing = enabled;
      reference.visible = enabled;
      caseDot.visible = referenceDot.visible = enabled && hasComparisonPoint;
      model.position.x = enabled ? -0.11 : 0;
      resize();
    },
    rotateAR(dx: number, dy: number) {
      if (!placed) return;
      pivot.rotation.y += dx * 0.012;
      pivot.rotation.x = THREE.MathUtils.clamp(pivot.rotation.x + dy * 0.012, -Math.PI / 2, Math.PI / 2);
    },
    tapAR(x: number, y: number) {
      if (!placed) return;
      const view = renderer.xr.getCamera().cameras[0];
      if (!view?.isPerspectiveCamera) return;
      ray.setFromCamera(pointer.set(x, y), view);
      if (pickMarker()) inspectInAR();
      else pickRegion();
    },
    zoomAR(direction: -1 | 1) {
      if (placed) {
        model.scale.setScalar(THREE.MathUtils.clamp(model.scale.x * 1.25 ** direction, 0.5, 3));
      }
    },
    repositionAR() {
      if (!session || !placed) return;
      placed = false;
      model.visible = false;
      setARState('placing');
    },
    async endAR() {
      await session?.end();
    },
    getView() {
      return { position: camera.position.toArray(), target: controls.target.toArray() };
    },
    restoreView(view: { position: Point3; target: Point3 }) {
      camera.position.fromArray(view.position);
      controls.target.fromArray(view.target);
      controls.update();
    },
    async startAR() {
      if (!navigator.xr || session) return;
      browserCamera.copy(camera);
      let active: XRSession;
      try {
        active = await navigator.xr.requestSession('immersive-ar', {
          requiredFeatures: ['hit-test'],
          optionalFeatures: ['dom-overlay'],
          domOverlay: { root: overlay },
        });
      } catch (error) {
        throw startupError('opening the AR session', error);
      }
      session = active;
      hasOverlay = !!active.domOverlayState;
      active.addEventListener('end', () => {
        source?.cancel();
        source = undefined;
        session = undefined;
        placed = false;
        hasOverlay = false;
        setARState('inactive');
        controls.enabled = true;
        model.position.set(comparing ? -0.11 : 0, 0, 0);
        model.quaternion.identity();
        model.scale.setScalar(1);
        renderer.localClippingEnabled = false;
        pivot.rotation.set(0, 0, 0);
        model.visible = true;
        reference.visible = comparing;
        caseDot.visible = comparing && hasComparisonPoint;
        reticle.visible = false;
        setStatus('Drag to rotate. Scroll or pinch to zoom.');
      }, { once: true });
      active.addEventListener('select', (event) => {
        if (!placed) {
          place();
          return;
        }
        const space = renderer.xr.getReferenceSpace();
        const pose = space && event.frame.getPose(event.inputSource.targetRaySpace, space);
        if (pose && model.visible) {
          const { position, orientation } = pose.transform;
          ray.ray.origin.set(position.x, position.y, position.z);
          ray.ray.direction.set(0, 0, -1).applyQuaternion(
            rotation.set(orientation.x, orientation.y, orientation.z, orientation.w),
          );
          if (pickMarker()) inspectInAR();
          else pickRegion();
        }
      });
      let stage = 'starting tabletop tracking';
      try {
        const viewerSpace = await active.requestReferenceSpace('viewer');
        source = await active.requestHitTestSource?.({ space: viewerSpace });
        if (!source) throw new Error('Hit testing unavailable');
        model.visible = false;
        reference.visible = false;
        caseDot.visible = false;
        controls.enabled = false;
        stage = 'starting the 3D renderer';
        await renderer.xr.setSession(active);
        if (hasOverlay) setARState('placing');
      } catch (error) {
        if (session === active) await active.end().catch(() => {});
        throw startupError(stage, error);
      }
    },
    dispose() {
      renderer.xr.removeEventListener('sessionend', restoreBrowserFrame);
      overlay.removeEventListener('beforexrselect', preventOverlaySelect);
      canvas.removeEventListener('pointerdown', startClick);
      canvas.removeEventListener('pointerup', endClick);
      observer.disconnect();
      void session?.end().catch(() => {});
      renderer.setAnimationLoop(null);
      controls.dispose();
      marker.geometry.dispose();
      marker.material.dispose();
      predictionMesh?.geometry.dispose();
      predictionMaterial.dispose();
      comparisonDotGeometry.dispose();
      comparisonDotMaterial.dispose();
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
