import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

export function LocalSurface({ file, finding, title }: { file: File; finding?: File; title: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [status, setStatus] = useState('Loading 3D surfaces…');

  useEffect(() => {
    const target = canvas.current!;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas: target, antialias: true });
    } catch {
      setStatus('3D rendering is unavailable. You can still inspect the slices.');
      return;
    }
    const controller = new AbortController();
    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#1b2a3c');
    scene.add(new THREE.HemisphereLight(0xffffff, 0x586375, 2.2));
    const light = new THREE.DirectionalLight(0xffffff, 1.4);
    light.position.set(0.2, 0.3, 0.35);
    scene.add(light);
    const camera = new THREE.PerspectiveCamera(45, 1, 0.005, 4);
    const controls = new OrbitControls(camera, target);
    const material = new THREE.MeshStandardMaterial({
      color: finding ? '#b0bdd2' : '#e0cbbb', roughness: 0.75, side: THREE.DoubleSide,
      transparent: !!finding, opacity: finding ? 0.42 : 1, depthWrite: !finding,
    });
    const findingMaterial = new THREE.MeshStandardMaterial({ color: '#ff6735', roughness: 0.75 });
    function render() {
      renderer.render(scene, camera);
    }
    const observer = new ResizeObserver(() => {
      const width = target.clientWidth;
      const height = target.clientHeight;
      if (!width || !height) return;
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      render();
    });
    observer.observe(target);
    controls.addEventListener('change', render);
    const model = new THREE.Group();
    const manager = new THREE.LoadingManager();
    manager.setURLModifier((url) => {
      if (url.startsWith('blob:') || url.startsWith('data:')) return url;
      throw new Error('The local viewer only supports self-contained GLB files.');
    });
    const loader = new GLTFLoader(manager);
    async function loadMesh(input: File, surfaceMaterial: THREE.Material) {
      const bytes = await input.arrayBuffer();
      if (controller.signal.aborted) return;
      const { scene: loaded } = await loader.parseAsync(bytes, '');
      const aborted = controller.signal.aborted;
      loaded.traverse((object) => {
        if (!(object instanceof THREE.Mesh)) return;
        const originals = Array.isArray(object.material) ? object.material : [object.material];
        originals.forEach((original) => original.dispose());
        if (aborted) object.geometry.dispose();
        else object.material = surfaceMaterial;
      });
      if (!aborted) model.add(loaded);
    }

    const sources = [loadMesh(file, material)];
    if (finding) sources.push(loadMesh(finding, findingMaterial));
    void Promise.allSettled(sources).then(([outline, annotation]) => {
      if (controller.signal.aborted) return;
      if (outline.status === 'rejected') {
        setStatus('Could not load the main 3D surface. Choose an exported, self-contained GLB.');
        return;
      }
      if (annotation?.status === 'rejected') {
        material.transparent = false;
        material.opacity = 1;
        material.depthWrite = true;
        material.needsUpdate = true;
      }
      const bounds = new THREE.Box3().setFromObject(model).getBoundingSphere(new THREE.Sphere());
      if (bounds.isEmpty() || bounds.radius <= 0) {
        setStatus('The 3D files do not contain a visible surface.');
        return;
      }
      controls.target.copy(bounds.center);
      camera.position.copy(bounds.center).addScaledVector(new THREE.Vector3(0.8, 0.6, 1).normalize(), 4 * bounds.radius);
      scene.add(model);
      controls.update();
      render();
      setStatus(annotation?.status === 'rejected' ? 'The main surface is open. Could not load the finding surface.' : '');
    });
    return () => {
      controller.abort();
      observer.disconnect();
      controls.dispose();
      model.traverse((object) => { if (object instanceof THREE.Mesh) object.geometry.dispose(); });
      material.dispose();
      findingMaterial.dispose();
      renderer.dispose();
    };
  }, [file, finding]);

  return (
    <section aria-label={title}>
      <h3>{title}</h3>
      <p>Drag to rotate. Scroll or pinch to zoom.</p>
      {status && <p role="status">{status}</p>}
      <canvas ref={canvas} aria-label={title} />
    </section>
  );
}
