/**
 * Capability-based input and graphics tier detector.
 * Avoids relying purely on user-agent strings or fixed screen widths.
 */

export function hasTouchCapability() {
  if (typeof window === 'undefined') {
    return false;
  }
  const coarsePointer =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(pointer: coarse)').matches;
  const maxTouch = typeof navigator !== 'undefined' && (navigator.maxTouchPoints ?? 0) > 0;
  return 'ontouchstart' in window || maxTouch || coarsePointer;
}

export function isPrimarilyTouchDevice() {
  if (typeof window === 'undefined') {
    return false;
  }
  const coarse =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(pointer: coarse)').matches;
  const noHover =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(hover: none)').matches;
  return coarse && noHover;
}

/**
 * Returns true if the device should enforce portrait-first gameplay
 * (smartphones and tablets, NEVER normal desktop or laptop computers).
 */
export function shouldPreferPortraitOrientation() {
  return isPrimarilyTouchDevice();
}

/**
 * Selects an adaptive visual quality tier ('high' | 'medium' | 'low')
 * purely for decorative density — never affects gameplay speed or hitboxes.
 * @returns {'high' | 'medium' | 'low'}
 */
export function detectQualityTier() {
  if (typeof navigator === 'undefined' || typeof window === 'undefined') {
    return 'high';
  }

  const cores = navigator.hardwareConcurrency ?? 4;
  const memory = navigator.deviceMemory ?? 4;
  const touchOnly = isPrimarilyTouchDevice();

  if (cores <= 2 || memory <= 2) {
    return 'low';
  }
  if (touchOnly || cores <= 4 || Math.min(window.innerWidth, window.innerHeight) < 520) {
    return 'medium';
  }
  return 'high';
}

export const QUALITY_PRESETS = Object.freeze({
  high: Object.freeze({
    particleDensity: 1.0,
    enableGlow: true,
    enableNebula: true,
    enablePlanets: true,
    enableAsteroids: true,
    enableShootingStars: true,
    enableExhaustTrails: true,
    enableDebris: true,
  }),
  medium: Object.freeze({
    particleDensity: 0.7,
    enableGlow: true,
    enableNebula: true,
    enablePlanets: true,
    enableAsteroids: true,
    enableShootingStars: true,
    enableExhaustTrails: true,
    enableDebris: true,
  }),
  low: Object.freeze({
    particleDensity: 0.42,
    enableGlow: false,
    enableNebula: true,
    enablePlanets: true,
    enableAsteroids: false,
    enableShootingStars: false,
    enableExhaustTrails: false,
    enableDebris: false,
  }),
});
