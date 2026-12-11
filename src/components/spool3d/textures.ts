import * as THREE from 'three';

let cachedWindingCanvas: HTMLCanvasElement | null = null;
let cachedGlitterCanvas: HTMLCanvasElement | null = null;
let windingNormalMap: THREE.CanvasTexture | null = null;
let glitterNormalMap: THREE.CanvasTexture | null = null;

/** Cache the winding bump-map canvas globally. */
export function getWindingNormalCanvas(): HTMLCanvasElement {
  if (cachedWindingCanvas) return cachedWindingCanvas;

  const width = 512;
  const height = 512;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = 'rgb(128, 128, 255)'; // Flat normal (0, 0, 1)
  ctx.fillRect(0, 0, width, height);

  // Horizontal ridges represent the wound strands.
  const strandCount = 72;
  const strandHeight = height / strandCount;

  for (let i = 0; i < strandCount; i++) {
    const y = i * strandHeight;
    const grad = ctx.createLinearGradient(0, y, 0, y + strandHeight);
    grad.addColorStop(0, 'rgb(128, 60, 240)'); // Upward normal
    grad.addColorStop(0.5, 'rgb(128, 128, 255)'); // Flat center
    grad.addColorStop(1, 'rgb(128, 195, 240)'); // Downward normal

    ctx.fillStyle = grad;
    ctx.fillRect(0, y, width, strandHeight);
  }

  cachedWindingCanvas = canvas;
  return canvas;
}

/** Cache the glitter noise canvas globally. */
export function getGlitterCanvas(): HTMLCanvasElement {
  if (cachedGlitterCanvas) return cachedGlitterCanvas;

  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = 'rgb(128, 128, 255)';
  ctx.fillRect(0, 0, size, size);

  const imgData = ctx.getImageData(0, 0, size, size);
  const data = imgData.data;

  for (let i = 0; i < size * size; i++) {
    if (Math.random() > 0.88) {
      const idx = i * 4;
      const nx = Math.floor(Math.random() * 255);
      const ny = Math.floor(Math.random() * 255);
      data[idx] = nx;
      data[idx + 1] = ny;
      data[idx + 2] = 255;
    }
  }

  ctx.putImageData(imgData, 0, 0);
  cachedGlitterCanvas = canvas;
  return canvas;
}

/** Create an independent winding CanvasTexture. */
export function createWindingNormalTexture(): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(getWindingNormalCanvas());
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 4);
  return tex;
}

/** Create an independent glitter CanvasTexture. */
export function createGlitterTexture(): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(getGlitterCanvas());
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  return tex;
}

/** Generate fine parallel winding ridges procedurally. */
export function getWindingNormalTexture(): THREE.CanvasTexture {
  if (windingNormalMap) return windingNormalMap;
  windingNormalMap = createWindingNormalTexture();
  return windingNormalMap;
}

/** Noise map with bright glitter particles. */
export function getGlitterTexture(): THREE.CanvasTexture {
  if (glitterNormalMap) return glitterNormalMap;
  glitterNormalMap = createGlitterTexture();
  return glitterNormalMap;
}
