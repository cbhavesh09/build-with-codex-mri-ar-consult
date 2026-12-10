import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

export function CtSurface({ file }: { file: File }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [status, setStatus] = useState('Loading the CT skull surface…');

  useEffect(() => {
    const target = canvas.current!;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas: target, antialias: true });
    } catch {
      setStatus('3D rendering is unavailable. You can still inspect the CT slices.');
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
    const material = new THREE.MeshStandardMaterial({ color: '#e0cbbb', roughness: 0.75, side: THREE.DoubleSide });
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
    let model: THREE.Group | undefined;
    void file.arrayBuffer().then((bytes) => new GLTFLoader().parseAsync(bytes, '')).then(({ scene: loaded }) => {
      const aborted = controller.signal.aborted;
      loaded.traverse((object) => {
        if (!(object instanceof THREE.Mesh)) return;
        const originals = Array.isArray(object.material) ? object.material : [object.material];
        originals.forEach((original) => original.dispose());
        if (aborted) object.geometry.dispose();
        else object.material = material;
      });
      if (aborted) return;
      model = loaded;
      const bounds = new THREE.Box3().setFromObject(model).getBoundingSphere(new THREE.Sphere());
      controls.target.copy(bounds.center);
      camera.position.copy(bounds.center).addScaledVector(new THREE.Vector3(0.8, 0.6, 1).normalize(), 4 * bounds.radius);
      scene.add(model);
      controls.update();
      render();
      setStatus('');
    }).catch(() => {
      if (!controller.signal.aborted) setStatus('Could not load the CT skull surface.');
    });
    return () => {
      controller.abort();
      observer.disconnect();
      controls.dispose();
      model?.traverse((object) => { if (object instanceof THREE.Mesh) object.geometry.dispose(); });
      material.dispose();
      renderer.dispose();
    };
  }, [file]);

  return (
    <section aria-label="3D skull surface">
      <h3>3D skull surface</h3>
      <p>Drag to rotate. Scroll or pinch to zoom.</p>
      {status && <p role="status">{status}</p>}
      <canvas ref={canvas} aria-label="Interactive CT skull surface" />
    </section>
  );
}
