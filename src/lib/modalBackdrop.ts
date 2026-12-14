import { useCallback, useRef } from 'react';
import type React from 'react';

/** Evita cerrar el diálogo si se empieza a seleccionar texto dentro y se suelta el puntero sobre el fondo. */
export function useBackdropClose(onClose: () => void) {
  const startedInsideRef = useRef(false);

  const onPointerDown = useCallback((e: React.PointerEvent<HTMLElement>) => {
    startedInsideRef.current = e.target !== e.currentTarget;
  }, []);

  const onMouseDown = useCallback((e: React.MouseEvent<HTMLElement>) => {
    startedInsideRef.current = e.target !== e.currentTarget;
  }, []);

  const onClick = useCallback(
    (e: React.MouseEvent<HTMLElement>) => {
      const startedInside = startedInsideRef.current;
      startedInsideRef.current = false;
      if (!startedInside && e.target === e.currentTarget) {
        onClose();
      }
    },
    [onClose],
  );

  return { onPointerDown, onMouseDown, onClick };
}
