import {
  AmbientLight, Color, DirectionalLight, Mesh, MeshStandardMaterial, OrthographicCamera, Scene, Vector3, WebGLRenderer,
} from 'three';
import { STLLoader } from 'three/addons/loaders/STLLoader.js';

const VIEWS = [
  [0, 0.12, 1], [1, 0.72, 1], [1, 0.12, 0], [0, 0.12, -1], [-1, 0.12, 0], [0, 1, 0],
] as const;

export async function renderListingImages(bytes: Uint8Array): Promise<Uint8Array[]> {
  const geometry = new STLLoader().parse(Uint8Array.from(bytes).buffer);
  const material = new MeshStandardMaterial({ color: 0x374151, roughness: 0.67, metalness: 0.04 });
  let renderer: WebGLRenderer | undefined;
  try {
    geometry.rotateX(-Math.PI / 2);
    geometry.center();
    geometry.computeVertexNormals();
    geometry.computeBoundingSphere();
    const radius = geometry.boundingSphere?.radius ?? 0;
    if (!Number.isFinite(radius) || radius <= 0 || !geometry.attributes.position?.count) {
      throw new Error('El STL no contiene un modelo 3D válido.');
    }
    geometry.scale(1 / radius, 1 / radius, 1 / radius);
    renderer = new WebGLRenderer({ antialias: true, preserveDrawingBuffer: true, alpha: false });
    renderer.setSize(1200, 1200);
    const canvas = renderer.domElement;
    const scene = new Scene();
    scene.background = new Color(0xffffff);
    scene.add(new Mesh(geometry, material), new AmbientLight(0xe2e8f0, 2.1));
    const camera = new OrthographicCamera(-1.24, 1.24, 1.24, -1.24, 0.1, 12);
    const lighting = new DirectionalLight(0xfff6ea, 3.2);
    scene.add(lighting);
    const images: Uint8Array[] = [];
    for (const [x, y, z] of VIEWS) {
      camera.position.set(x, y, z).normalize().multiplyScalar(4);
      camera.up.set(0, y === 1 ? 0 : 1, y === 1 ? -1 : 0);
      camera.lookAt(0, 0, 0);
      lighting.position.copy(camera.position).add(new Vector3(-2, 3, 1));
      renderer.render(scene, camera);
      const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob(
        (image) => image ? resolve(image) : reject(new Error('No se pudo exportar la imagen.')), 'image/png',
      ));
      images.push(new Uint8Array(await blob.arrayBuffer()));
    }
    return images;
  } finally {
    renderer?.dispose();
    renderer?.forceContextLoss();
    geometry.dispose();
    material.dispose();
  }
}
