import { useCallback, useRef } from 'react';
import type React from 'react';

/**
 * Prevents accidental modal dismissal when the user presses the pointer inside
 * an input/content element and drags outside onto the backdrop while selecting text.
 */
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
