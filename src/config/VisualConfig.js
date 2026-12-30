import { detectQualityTier, QUALITY_PRESETS } from '../utils/DeviceDetector.js';

/**
 * Internal visual quality and debug configuration.
 * Automatically picks high / medium / low decorative preset based on device capability
 * without altering gameplay speeds, hitboxes, scoring, or difficulty.
 */

const activeTier = detectQualityTier();

export const VISUAL_CONFIG = Object.freeze({
  qualityTier: activeTier,
  quality: QUALITY_PRESETS[activeTier] ?? QUALITY_PRESETS.high,

  background: {
    distantStarCount: 150,
    nearStarCount: 65,
    dustCount: 45,
    asteroidCount: 7,
    shootingStarMinIntervalMs: 3200,
    shootingStarMaxIntervalMs: 7800,
  },

  restrictedZone: {
    safetyMarginPx: 14,
    avoidanceBufferPx: 68,
    avoidanceTurnRateRadPerSec: 4.6,
    resumeTurnRateRadPerSec: 2.2,
    debugVisualization: false,
  },

  turret: {
    recoilDistancePx: 7.5,
    recoilRecoveryRate: 18,
  },
});
