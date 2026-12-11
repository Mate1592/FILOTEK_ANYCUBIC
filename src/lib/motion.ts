import type { Transition } from 'motion/react';

/** Shared motion settings keep animation behavior consistent. */
export const ease = {
  outSoft: [0.22, 1, 0.36, 1] as const,
  inOutSoft: [0.65, 0, 0.35, 1] as const,
  snap: [0.3, 1.4, 0.5, 1] as const,
};

export const dur = {
  instant: 0.08,
  fast: 0.16,
  base: 0.26,
  slow: 0.42,
  gauge: 1.1,
};

export const spring = {
  /** Slight spring on spool hover. */
  lift: { type: 'spring', stiffness: 360, damping: 22, mass: 0.7 } satisfies Transition,
  /** Layout and shared-element transitions with little bounce. */
  layout: { type: 'spring', stiffness: 420, damping: 38, mass: 0.9 } satisfies Transition,
  /** Panels and dialogs. */
  panel: { type: 'spring', stiffness: 300, damping: 32 } satisfies Transition,
  /** Button and toggle interactions. */
  press: { type: 'spring', stiffness: 600, damping: 30 } satisfies Transition,
  /** Spool fill and counters. */
  fill: { type: 'spring', stiffness: 70, damping: 20, mass: 1 } satisfies Transition,
  /** 3D tilt follows the pointer. */
  tilt: { stiffness: 260, damping: 20, mass: 0.5 },
};

export const fade: Transition = { duration: dur.base, ease: ease.outSoft };

export const stagger = (i: number, base = 0.035, max = 0.6) => Math.min(i * base, max);
