import * as THREE from 'three';

export const SPOOL_CONSTANTS = {
  R_MAX: 1.0, // Outer flange radius
  R_CORE: 0.40, // Kraft cardboard core radius
  R_HUB: 0.20, // Narrow solid hub exposes the core and winding.
  R_HOLE: 0.15, // Spool holder hole
  WIDTH: 0.48, // Distance between flanges (winding width)
  FLANGE_THICKNESS: 0.034, // Plastic flange thickness
};

let cachedFlangeGeometry: THREE.BufferGeometry | null = null;
let cachedCoreGeometry: THREE.BufferGeometry | null = null;
let cachedContactShadowGeometry: THREE.BufferGeometry | null = null;
let cachedContactShadowCanvas: HTMLCanvasElement | null = null;

/** Hexagonal flanges inspired by reusable Bambu Lab and MasterSpool spools expose the winding in both themes. */
export function createFlangeGeometry(): THREE.BufferGeometry {
  const { R_MAX, R_HOLE, FLANGE_THICKNESS } = SPOOL_CONSTANTS;
  const shape = new THREE.Shape();

  // Circular outer flange outline
  shape.absarc(0, 0, R_MAX, 0, Math.PI * 2, false);

  // Center hole for the spool holder shaft
  const centerHole = new THREE.Path();
  centerHole.absarc(0, 0, R_HOLE, 0, Math.PI * 2, true);
  shape.holes.push(centerHole);

  // Thin hexagonal cells maximize open area.
  const hexRadius = 0.078;
  const wallThickness = 0.007; // Thin walls reveal the filament color.
  const holeRadius = hexRadius - wallThickness / 2;

  const dx = Math.sqrt(3) * hexRadius; // Horizontal pitch
  const dy = 1.5 * hexRadius; // Vertical pitch
  const rIn = 0.21; // Thin collar around the holder hole (0.15).
  const rOut = R_MAX - 0.024; // Narrow outer rim keeps the lattice near the edge.

  const maxI = Math.ceil(R_MAX / dy);
  const maxJ = Math.ceil(R_MAX / dx) + 1;

  for (let row = -maxI; row <= maxI; row++) {
    const cy = row * dy;
    const xOffset = Math.abs(row) % 2 === 1 ? dx / 2 : 0;

    for (let col = -maxJ; col <= maxJ; col++) {
      const cx = col * dx + xOffset;
      const distCenter = Math.sqrt(cx * cx + cy * cy);

      // Skip cells outside the annulus.
      if (distCenter > rOut + hexRadius || distCenter < rIn - hexRadius) continue;

      // Compute all six vertices.
      let allInside = true;
      const vertices: { x: number; y: number }[] = [];

      for (let k = 0; k < 6; k++) {
        const angle = (k * Math.PI) / 3 + Math.PI / 6;
        const vx = cx + holeRadius * Math.cos(angle);
        const vy = cy + holeRadius * Math.sin(angle);
        const rV = Math.sqrt(vx * vx + vy * vy);

        if (rV < rIn || rV > rOut) {
          allInside = false;
          break;
        }
        vertices.push({ x: vx, y: vy });
      }

      // Cut the hexagonal hole only if all vertices lie inside the annulus.
      if (allInside && vertices.length === 6) {
        const hexPath = new THREE.Path();
        hexPath.moveTo(vertices[0].x, vertices[0].y);
        for (let k = 1; k < 6; k++) {
          hexPath.lineTo(vertices[k].x, vertices[k].y);
        }
        hexPath.closePath();
        shape.holes.push(hexPath);
      }
    }
  }

  const extrudeSettings: THREE.ExtrudeGeometryOptions = {
    depth: FLANGE_THICKNESS,
    bevelEnabled: false,
    steps: 1,
    curveSegments: 10,
  };

  const geom = new THREE.ExtrudeGeometry(shape, extrudeSettings);
  geom.center(); // Center on Z for precise placement.
  return geom;
}

export function getFlangeGeometry(): THREE.BufferGeometry {
  if (cachedFlangeGeometry) return cachedFlangeGeometry;
  cachedFlangeGeometry = createFlangeGeometry();
  return cachedFlangeGeometry;
}

/** Kraft cardboard cylinder */
export function createCoreGeometry(): THREE.BufferGeometry {
  const { R_CORE, WIDTH } = SPOOL_CONSTANTS;
  const geom = new THREE.CylinderGeometry(R_CORE, R_CORE, WIDTH, 32, 1, true);
  // Rotate the cylinder axis onto Z.
  geom.rotateX(Math.PI / 2);
  return geom;
}

export function getCoreGeometry(): THREE.BufferGeometry {
  if (cachedCoreGeometry) return cachedCoreGeometry;
  cachedCoreGeometry = createCoreGeometry();
  return cachedCoreGeometry;
}

/** Floor plane for the contact shadow. */
export function createContactShadowGeometry(): THREE.BufferGeometry {
  const geom = new THREE.PlaneGeometry(2.4, 2.4);
  geom.rotateX(-Math.PI / 2);
  return geom;
}

export function getContactShadowGeometry(): THREE.BufferGeometry {
  if (cachedContactShadowGeometry) return cachedContactShadowGeometry;
  cachedContactShadowGeometry = createContactShadowGeometry();
  return cachedContactShadowGeometry;
}

/** Shared geometry for low and critical stock rings. */
export function createRimGlowGeometry(): THREE.BufferGeometry {
  const { R_MAX, WIDTH } = SPOOL_CONSTANTS;
  const pts: THREE.Vector3[] = [];
  const segs = 48;
  for (let i = 0; i < segs; i++) {
    const a = (i / segs) * Math.PI * 2;
    pts.push(new THREE.Vector3(Math.cos(a) * (R_MAX + 0.02), Math.sin(a) * (R_MAX + 0.02), WIDTH / 2 + 0.02));
  }
  return new THREE.BufferGeometry().setFromPoints(pts);
}

/** Build an annular filament cylinder using the outer radius derived from winding volume. */
export function createFilamentGeometry(rFill: number): THREE.BufferGeometry {
  const { R_CORE, WIDTH } = SPOOL_CONSTANTS;
  const segments = 32;
  const halfW = WIDTH * 0.495; // Make it slightly narrower to avoid overlapping the flanges.

  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  // Outer winding surface
  for (let i = 0; i <= segments; i++) {
    const theta = (i / segments) * Math.PI * 2;
    const cos = Math.cos(theta);
    const sin = Math.sin(theta);

    // Front vertex
    positions.push(cos * rFill, sin * rFill, halfW);
    normals.push(cos, sin, 0);
    uvs.push(i / segments, 1);

    // Rear vertex
    positions.push(cos * rFill, sin * rFill, -halfW);
    normals.push(cos, sin, 0);
    uvs.push(i / segments, 0);
  }

  for (let i = 0; i < segments; i++) {
    const i2 = i * 2;
    indices.push(i2, i2 + 1, i2 + 2);
    indices.push(i2 + 1, i2 + 3, i2 + 2);
  }

  // Side faces visible through flange openings at Z = ±halfW.
  const offsetFront = positions.length / 3;
  for (let i = 0; i <= segments; i++) {
    const theta = (i / segments) * Math.PI * 2;
    const cos = Math.cos(theta);
    const sin = Math.sin(theta);

    // Outer edge
    positions.push(cos * rFill, sin * rFill, halfW);
    normals.push(0, 0, 1);
    uvs.push(0.5 + cos * 0.5, 0.5 + sin * 0.5);

    // Inner edge
    positions.push(cos * R_CORE, sin * R_CORE, halfW);
    normals.push(0, 0, 1);
    uvs.push(0.5 + cos * 0.5 * (R_CORE / rFill), 0.5 + sin * 0.5 * (R_CORE / rFill));
  }

  for (let i = 0; i < segments; i++) {
    const i2 = offsetFront + i * 2;
    indices.push(i2, i2 + 2, i2 + 1);
    indices.push(i2 + 1, i2 + 2, i2 + 3);
  }

  // Rear face
  const offsetBack = positions.length / 3;
  for (let i = 0; i <= segments; i++) {
    const theta = (i / segments) * Math.PI * 2;
    const cos = Math.cos(theta);
    const sin = Math.sin(theta);

    positions.push(cos * rFill, sin * rFill, -halfW);
    normals.push(0, 0, -1);
    uvs.push(0.5 + cos * 0.5, 0.5 + sin * 0.5);

    positions.push(cos * R_CORE, sin * R_CORE, -halfW);
    normals.push(0, 0, -1);
    uvs.push(0.5 + cos * 0.5 * (R_CORE / rFill), 0.5 + sin * 0.5 * (R_CORE / rFill));
  }

  for (let i = 0; i < segments; i++) {
    const i2 = offsetBack + i * 2;
    indices.push(i2, i2 + 1, i2 + 2);
    indices.push(i2 + 1, i2 + 3, i2 + 2);
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geom.setIndex(indices);
  return geom;
}

/** Globally cached contact-shadow canvas. */
export function getContactShadowCanvas(): HTMLCanvasElement {
  if (cachedContactShadowCanvas) return cachedContactShadowCanvas;

  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.55)');
  grad.addColorStop(0.35, 'rgba(0, 0, 0, 0.3)');
  grad.addColorStop(0.7, 'rgba(0, 0, 0, 0.08)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);

  cachedContactShadowCanvas = canvas;
  return canvas;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  return new THREE.CanvasTexture(getContactShadowCanvas());
}

/** Soft floor contact-shadow texture. */
let contactShadowTexture: THREE.CanvasTexture | null = null;
export function getContactShadowTexture(): THREE.CanvasTexture {
  if (contactShadowTexture) return contactShadowTexture;
  contactShadowTexture = createContactShadowTexture();
  return contactShadowTexture;
}
