/**
 * Motion presets — Apple "Designing Fluid Interfaces" springs for the web.
 *
 * The house style is a critically-damped spring (no overshoot) for anything that
 * simply appears or repositions, and a lightly under-damped spring (a little
 * bounce) reserved for motion that a physical gesture set going — a flick, a
 * drag release, a throw. Overshoot on a menu that just faded in feels wrong;
 * overshoot on a card you flicked feels right.
 *
 * Motion / Framer Motion's `{ bounce, duration }` spring API maps closely to
 * Apple's `damping` + `response`:  bounce 0 == critically damped;  duration is
 * the perceptual settle time, not a fixed keyframe duration (a spring has none).
 *
 * Import from '@/lib/motion' — never hand-roll spring numbers in a component.
 */
import type { Transition } from 'motion/react';

/** Critically damped, no overshoot. The default for anything that just moves/appears. */
export const springDefault: Transition = {
  type: 'spring',
  bounce: 0,
  duration: 0.35,
};

/** Snappy, no overshoot — press feedback, toggles, small state flips. */
export const springSnappy: Transition = {
  type: 'spring',
  bounce: 0,
  duration: 0.22,
};

/**
 * Momentum spring — a little bounce, ONLY for motion a gesture threw:
 * flicked cards, drag releases, thrown sheets. Hand off the release velocity too.
 */
export const springMomentum: Transition = {
  type: 'spring',
  bounce: 0.2,
  duration: 0.4,
};

/** Drawer / bottom sheet — Apple ships damping ~0.8, response ~0.3 here. */
export const springSheet: Transition = {
  type: 'spring',
  bounce: 0.18,
  duration: 0.3,
};

/** Reduced-motion equivalent: a gentle, non-vestibular cross-fade. */
export const reducedFade: Transition = {
  type: 'tween',
  ease: 'easeOut',
  duration: 0.2,
};

/**
 * Enter/exit variants for glass surfaces — materialize (blur + scale together),
 * don't just fade, so the surface reads as a real material arriving.
 * `custom` lets a component pass `prefersReducedMotion` to swap in a plain fade.
 */
export const glassRise = {
  initial: { opacity: 0, y: 12, scale: 0.98 },
  animate: { opacity: 1, y: 0, scale: 1 },
  exit: { opacity: 0, y: 8, scale: 0.98 },
};

/** Staggered list children — small, quick, no bounce. */
export const staggerContainer = {
  animate: { transition: { staggerChildren: 0.04, delayChildren: 0.02 } },
};
export const staggerItem = {
  initial: { opacity: 0, y: 10 },
  animate: { opacity: 1, y: 0 },
};

/**
 * Momentum projection — where a flick lands, à la scroll deceleration.
 * Project the resting point from release velocity, THEN snap to the nearest
 * target to that projection (never snap from the release point itself).
 *   px/s in → px offset from current position.
 */
export function project(initialVelocity: number, decelerationRate = 0.998): number {
  return ((initialVelocity / 1000) * decelerationRate) / (1 - decelerationRate);
}

/**
 * Rubber-banding — progressive resistance past a boundary. A hard stop reads as
 * "frozen"; increasing resistance reads as "responsive, but nothing more here."
 */
export function rubberband(overshoot: number, dimension: number, constant = 0.55): number {
  return (overshoot * dimension * constant) / (dimension + constant * Math.abs(overshoot));
}

/** Pick the snap point nearest a (projected) position. */
export function nearestSnapPoint(position: number, points: number[]): number {
  return points.reduce((a, b) => (Math.abs(b - position) < Math.abs(a - position) ? b : a));
}
