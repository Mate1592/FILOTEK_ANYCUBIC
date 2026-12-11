import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { SpoolObject } from './SpoolObject';
import { createSpoolResourcePool } from './resources';
import type { Finish } from '../../shared/types';
import type { StockLevel } from '../../lib/roll';
import { useI18n } from '../../lib/i18n';

interface InteractiveSpool3DProps {
  color: string;
  finish: Finish;
  fraction: number;
  level: StockLevel;
  className?: string;
}

export function InteractiveSpool3D({
  color,
  finish,
  fraction,
  level,
  className = '',
}: InteractiveSpool3DProps) {
  const { t } = useI18n();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const propsRef = useRef({ color, finish, fraction, level });
  const isDraggingRef = useRef(false);
  const lastMouseRef = useRef({ x: 0, y: 0 });
  const rotVelRef = useRef({ x: 0, y: 0 });
  const rotCurrentRef = useRef({
    x: THREE.MathUtils.degToRad(10),
    y: THREE.MathUtils.degToRad(32),
  });
  const invalidateRef = useRef<(immediate?: boolean) => void>(() => {});

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        canvas,
        alpha: true,
        antialias: true,
        powerPreference: 'high-performance',
      });
    } catch {
      return;
    }

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 50);
    camera.position.set(0, 0.25, 4.3);
    camera.lookAt(0, -0.05, 0);

    // Iluminación de estudio equilibrada de 3 puntos
    const hemiLight = new THREE.HemisphereLight(0xf4f7ff, 0x9aa3b2, 2.1);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfffaea, 2.7);
    keyLight.position.set(2.5, 4.2, 4.5);
    scene.add(keyLight);

    const rimFillLight = new THREE.DirectionalLight(0xdde8ff, 2.1);
    rimFillLight.position.set(-3.5, 3.0, -2.5);
    scene.add(rimFillLight);

    // Pool aislado para este WebGLRenderer (evita fugas de listeners 'dispose' con ShelfView)
    const pool = createSpoolResourcePool({ maxFilamentMaterials: 24 });
    const spool = new SpoolObject(pool);
    scene.add(spool);

    let running = true;
    let frameRequested = false;
    let rafId = 0;

    const TARGET_FPS = 30;
    const FRAME_MS = 1000 / TARGET_FPS;
    let lastRenderTime = 0;
    let animTimeout: ReturnType<typeof setTimeout> | null = null;

    const resize = () => {
      const parent = canvas.parentElement;
      const rect = canvas.getBoundingClientRect();
      // Usar medidas de layout no deformadas por escalas CSS/motion
      const width = canvas.clientWidth || (parent ? parent.clientWidth : 0) || (rect.width > 0 ? rect.width : 224);
      const height = canvas.clientHeight || (parent ? parent.clientHeight : 0) || (rect.height > 0 ? rect.height : 224);
      if (width <= 0 || height <= 0) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
      renderer.setPixelRatio(dpr);
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      invalidate(true);
    };

    const renderFrame = () => {
      frameRequested = false;
      rafId = 0;
      if (animTimeout !== null) {
        clearTimeout(animTimeout);
        animTimeout = null;
      }
      if (!running) return;
      lastRenderTime = performance.now();

      // Inercia si no se está arrastrando
      if (!isDraggingRef.current) {
        rotCurrentRef.current.x += rotVelRef.current.x;
        rotCurrentRef.current.y += rotVelRef.current.y;
        rotVelRef.current.x *= 0.92;
        rotVelRef.current.y *= 0.92;
        if (Math.abs(rotVelRef.current.x) < 1e-4) rotVelRef.current.x = 0;
        if (Math.abs(rotVelRef.current.y) < 1e-4) rotVelRef.current.y = 0;
      }

      // Actualizar el spool in-place con los props y ángulos actuales
      const { color: c, finish: f, fraction: fr, level: lv } = propsRef.current;
      spool.baseRotX = rotCurrentRef.current.x;
      spool.baseRotY = rotCurrentRef.current.y;
      spool.update(c, f, fr, lv, 0, 0, 0, 1.0);
      renderer.render(scene, camera);

      // Render bajo demanda: continuar solo mientras haya movimiento por inercia
      const moving = !isDraggingRef.current && (rotVelRef.current.x !== 0 || rotVelRef.current.y !== 0);
      if (moving) {
        invalidate(false);
      }
    };

    function invalidate(immediate = false) {
      if (!running || (typeof document !== 'undefined' && document.hidden)) return;
      if (immediate) {
        if (animTimeout !== null) {
          clearTimeout(animTimeout);
          animTimeout = null;
        }
        if (!frameRequested) {
          frameRequested = true;
          rafId = requestAnimationFrame(renderFrame);
        }
        return;
      }
      if (frameRequested || animTimeout !== null) return;

      const now = performance.now();
      const elapsed = now - lastRenderTime;
      const remaining = Math.max(0, FRAME_MS - elapsed);
      if (remaining > 4) {
        animTimeout = setTimeout(() => {
          animTimeout = null;
          if (!running || frameRequested) return;
          frameRequested = true;
          rafId = requestAnimationFrame(renderFrame);
        }, remaining);
      } else {
        frameRequested = true;
        rafId = requestAnimationFrame(renderFrame);
      }
    }

    invalidateRef.current = invalidate;
    resize();

    // Settle timers para redimensionar tras las transiciones CSS de apertura/cierre de modales
    const settleTimers = [60, 150, 300, 500].map((ms) => setTimeout(resize, ms));

    let resizeObserver: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(resize);
      resizeObserver.observe(canvas);
    }
    window.addEventListener('resize', resize);
    invalidate(true);

    return () => {
      running = false;
      invalidateRef.current = () => {};
      settleTimers.forEach(clearTimeout);
      if (rafId) cancelAnimationFrame(rafId);
      if (animTimeout !== null) clearTimeout(animTimeout);
      resizeObserver?.disconnect();
      window.removeEventListener('resize', resize);
      spool.dispose();
      pool.dispose();
      renderer.dispose();
    };
  }, []);

  // Actualizar apariencia del carrete in-place sin recrear el WebGLRenderer (inmediato)
  useEffect(() => {
    propsRef.current = { color, finish, fraction, level };
    invalidateRef.current(true);
  }, [color, finish, fraction, level]);

  const handlePointerDown = (e: React.PointerEvent) => {
    isDraggingRef.current = true;
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    lastMouseRef.current = { x: e.clientX, y: e.clientY };
    rotVelRef.current = { x: 0, y: 0 };
    invalidateRef.current(true);
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!isDraggingRef.current) return;
    const dx = e.clientX - lastMouseRef.current.x;
    const dy = e.clientY - lastMouseRef.current.y;
    lastMouseRef.current = { x: e.clientX, y: e.clientY };

    const speed = 0.009;
    rotCurrentRef.current.y += dx * speed;
    rotCurrentRef.current.x += dy * speed;

    rotVelRef.current = { x: dy * speed, y: dx * speed };
    invalidateRef.current(false);
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    isDraggingRef.current = false;
    try {
      (e.target as HTMLElement).releasePointerCapture(e.pointerId);
    } catch {
      // ignorar si se perdió captura
    }
    invalidateRef.current(); // arranca la inercia
  };

  const handleResetPose = () => {
    rotCurrentRef.current = {
      x: THREE.MathUtils.degToRad(10),
      y: THREE.MathUtils.degToRad(32),
    };
    rotVelRef.current = { x: 0, y: 0 };
    invalidateRef.current();
  };

  return (
    <div className={`relative ${className} select-none group`}>
      <canvas
        ref={canvasRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        className="w-full h-full cursor-grab active:cursor-grabbing touch-none block"
      />
      <div className="absolute bottom-1 right-2 flex items-center gap-1.5 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none text-[10px] text-faint font-mono bg-surface-1/80 px-2 py-0.5 rounded-full border border-line">
        <span>{t('spool3dDragHint')}</span>
        <button
          type="button"
          onClick={handleResetPose}
          className="pointer-events-auto text-accent-text hover:underline ml-1"
        >
          {t('spool3dResetBtn')}
        </button>
      </div>
    </div>
  );
}
